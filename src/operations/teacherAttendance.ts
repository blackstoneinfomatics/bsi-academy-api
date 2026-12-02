import { badRequest, forbidden, notFound } from "@hapi/boom";
import { Types } from "mongoose";
import { RecruitmentEmployment, RecruitmentDays } from "../shared/enum";
import RecruitmentModel from "../models/recruitment";
import SalaryWagesModel from "../models/salaryandwages";
import TeacherAttendanceModel, {
  ITeacherAttendance,
  ITeacherAttendanceSession,
  TeacherAttendanceCategory,
} from "../models/teacherAttendance";
import TenantModel from "../models/tenants";
import UserModel from "../models/users";

export type TeacherAttendanceAction = "CHECK_IN" | "CHECK_OUT";
export type TeacherAttendancePeriod = "daily" | "weekly" | "monthly";

const weekdayNames = [
  RecruitmentDays.SUNDAY,
  RecruitmentDays.MONDAY,
  RecruitmentDays.TUESDAY,
  RecruitmentDays.WEDNESDAY,
  RecruitmentDays.THURSDAY,
  RecruitmentDays.FRIDAY,
  RecruitmentDays.SATURDAY,
];

const getAttendanceDate = (date: Date, timeZone: string): string => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
};

const formatLocalTime = (date: Date, timeZone: string): string => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day} ${values.hour}:${values.minute}:${values.second} ${timeZone}`;
};

const getIdentityFilter = (subject: string) =>
  Types.ObjectId.isValid(subject) ? { _id: subject } : { userId: subject };

const loadRequesterTenant = async (
  requesterSubject: string,
  tenantId?: string
) => {
  const requester = await UserModel.findOne({
    ...getIdentityFilter(requesterSubject),
    ...(tenantId ? { tenantId } : {}),
    status: "Active",
  })
    .select("tenantId")
    .lean()
    .exec();

  if (!requester?.tenantId) {
    throw forbidden("Authenticated user is not active in this tenant");
  }

  return requester.tenantId;
};

const loadTeacherContext = async (
  subject: string,
  tenantId?: string
) => {
  const teacher = await UserModel.findOne({
    ...getIdentityFilter(subject),
    ...(tenantId ? { tenantId } : {}),
    role: "TEACHER",
    status: "Active",
  })
    .select("_id userId tenantId userName email role profileImage position")
    .lean()
    .exec();

  const userId = teacher?.userId;
  const teacherTenantId = teacher?.tenantId;
  if (!teacher || !userId || !teacherTenantId) {
    throw forbidden("Only active teachers can record attendance");
  }
  const authenticatedTeacher = {
    ...teacher,
    userId,
    tenantId: teacherTenantId,
  };

  const recruitment = await RecruitmentModel.findOne({
    tenantId: teacherTenantId,
    candidateId: userId,
    applicationStatus: "APPROVED",
  })
    .select(
      "employmentType expectedSalary salaryType preferedWorkingHours availableWorkingDays position positionApplied teachingMode currency joiningAvailability"
    )
    .lean()
    .exec();

  if (!recruitment) {
    throw forbidden("Teacher attendance is available only for approved applicants");
  }
  if (
    !recruitment.employmentType ||
    !Object.values(RecruitmentEmployment).includes(recruitment.employmentType)
  ) {
    throw badRequest("Approved teacher is missing a valid employment type");
  }
  const employmentType = recruitment.employmentType;
  const employmentDetails = {
    employmentType: recruitment.employmentType,
    expectedSalary: recruitment.expectedSalary,
    salaryType: recruitment.salaryType,
    preferedWorkingHours: recruitment.preferedWorkingHours,
    availableWorkingDays: recruitment.availableWorkingDays,
    position: recruitment.position,
    positionApplied: recruitment.positionApplied,
    teachingMode: recruitment.teachingMode,
    currency: recruitment.currency,
    joiningAvailability: recruitment.joiningAvailability,
  };

  const tenant = await TenantModel.findOne({ tenantCode: teacherTenantId })
    .select("tenantCode timeZone")
    .lean()
    .exec();
  if (!tenant) {
    throw notFound("Tenant was not found");
  }

  return {
    teacher: authenticatedTeacher,
    recruitment,
    tenant,
    employmentType,
    employmentDetails,
  };
};

const getPeriodDateRange = (
  period: TeacherAttendancePeriod,
  referenceDate: string
): { startDate: string; endDate: string } => {
  const parsedDate = new Date(`${referenceDate}T00:00:00.000Z`);
  if (
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== referenceDate
  ) {
    throw badRequest("Attendance date must be a valid YYYY-MM-DD date");
  }

  if (period === "daily") {
    return { startDate: referenceDate, endDate: referenceDate };
  }

  if (period === "weekly") {
    const daysSinceMonday = (parsedDate.getUTCDay() + 6) % 7;
    const monday = new Date(parsedDate);
    monday.setUTCDate(parsedDate.getUTCDate() - daysSinceMonday);
    const sunday = new Date(monday);
    sunday.setUTCDate(monday.getUTCDate() + 6);
    return {
      startDate: monday.toISOString().slice(0, 10),
      endDate: sunday.toISOString().slice(0, 10),
    };
  }

  const year = parsedDate.getUTCFullYear();
  const month = parsedDate.getUTCMonth();
  return {
    startDate: new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10),
    endDate: new Date(Date.UTC(year, month + 1, 0))
      .toISOString()
      .slice(0, 10),
  };
};

const getDateRangeDays = (startDate: string, endDate: string): string[] => {
  const days: string[] = [];
  const cursor = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);
  while (cursor <= end) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
};

const formatClockTime = (date: Date, timeZone: string): string =>
  new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);

const formatDuration = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}h ${String(
    minutes % 60
  ).padStart(2, "0")}m`;

const formatVariance = (minutes: number): string => {
  const sign = minutes > 0 ? "+" : minutes < 0 ? "-" : "";
  const absoluteMinutes = Math.abs(minutes);
  if (absoluteMinutes < 60) {
    return `${sign}${absoluteMinutes}m`;
  }
  return `${sign}${Math.floor(absoluteMinutes / 60)}h ${String(
    absoluteMinutes % 60
  ).padStart(2, "0")}m`;
};

const parsePreferredHours = (
  value?: string
): { startMinutes: number; endMinutes: number; durationMinutes: number } => {
  if (!value) {
    throw badRequest("Approved teacher is missing preferred working hours");
  }

  const range = value.trim().match(/^(.+?)\s*(?:-|–|—|\bto\b)\s*(.+)$/i);
  if (!range) {
    throw badRequest("Preferred working hours must be a start-to-end range");
  }

  const parseClock = (input: string) => {
    const match = input
      .trim()
      .match(/^(\d{1,2})(?:[:.]([0-9]{2}))?\s*(AM|PM)?$/i);
    if (!match) {
      return null;
    }

    let hours = Number(match[1]);
    const minutes = Number(match[2] ?? "0");
    const meridiem = match[3]?.toUpperCase();
    if (minutes > 59 || hours > 24) {
      return null;
    }
    if (meridiem) {
      if (hours < 1 || hours > 12) {
        return null;
      }
      hours = (hours % 12) + (meridiem === "PM" ? 12 : 0);
    } else if (hours > 23) {
      return null;
    }

    return { minutes: hours * 60 + minutes, rawHours: Number(match[1]), meridiem };
  };

  const start = parseClock(range[1]);
  const end = parseClock(range[2]);
  if (!start || !end) {
    throw badRequest("Preferred working hours contain an invalid time");
  }

  let endMinutes = end.minutes;
  if (
    endMinutes <= start.minutes &&
    !start.meridiem &&
    !end.meridiem &&
    start.rawHours <= 12 &&
    end.rawHours < start.rawHours
  ) {
    endMinutes += 12 * 60;
  }
  if (endMinutes <= start.minutes) {
    throw badRequest("Preferred working-hours end must be after its start");
  }

  return {
    startMinutes: start.minutes,
    endMinutes,
    durationMinutes: endMinutes - start.minutes,
  };
};

const getLocalMinutes = (date: Date, timeZone: string): number => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return (
    Number(values.hour) * 60 +
    Number(values.minute) +
    Number(values.second) / 60
  );
};

const getCheckInStatus = (
  checkInTime: Date,
  timeZone: string,
  preferredWorkingHours?: string
): "Present" | "Late" => {
  const { startMinutes } = parsePreferredHours(preferredWorkingHours);
  return getLocalMinutes(checkInTime, timeZone) > startMinutes
    ? "Late"
    : "Present";
};

const getScheduledDays = (availableWorkingDays?: string[]): Set<number> => {
  const selected = new Set(
    (availableWorkingDays ?? []).map((day) => day.trim().toLowerCase())
  );
  const weekdayIndexes = new Set(
    weekdayNames
      .map((day, index) => (selected.has(day.toLowerCase()) ? index : -1))
      .filter((index) => index >= 0)
  );
  if (weekdayIndexes.size === 0) {
    throw badRequest("Approved teacher is missing available working days");
  }
  return weekdayIndexes;
};

const getPeriodWorkdayCount = (
  salaryType: string | undefined,
  attendanceDate: string,
  scheduledDays: Set<number>
): number => {
  const normalizedSalaryType = salaryType?.trim().toLowerCase();
  if (normalizedSalaryType === "weekly") {
    return scheduledDays.size;
  }
  if (normalizedSalaryType !== "monthly") {
    throw badRequest("Teacher salary type must be Monthly or Weekly");
  }

  const [year, month] = attendanceDate.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  let scheduledWorkdays = 0;
  for (let day = 1; day <= daysInMonth; day += 1) {
    if (scheduledDays.has(new Date(Date.UTC(year, month - 1, day)).getUTCDay())) {
      scheduledWorkdays += 1;
    }
  }
  return scheduledWorkdays;
};

const calculateAttendancePay = (
  attendance: Pick<ITeacherAttendance, "attendanceDate" | "totalWorkingMinutes">,
  recruitment: {
    employmentType?: string;
    expectedSalary: number;
    salaryType?: string;
    preferedWorkingHours?: string;
    availableWorkingDays?: string[];
  }
): { category: TeacherAttendanceCategory; amount: number } => {
  const expectedSalary = Number(recruitment.expectedSalary);
  if (!Number.isFinite(expectedSalary) || expectedSalary < 0) {
    throw badRequest("Approved teacher has an invalid expected salary");
  }

  if (recruitment.employmentType === RecruitmentEmployment.HOURLY) {
    return {
      category: "HOURLY",
      amount: Math.round(
        (attendance.totalWorkingMinutes / 60) * expectedSalary * 100
      ) / 100,
    };
  }

  if (
    recruitment.employmentType !== RecruitmentEmployment.FULL_TIME &&
    recruitment.employmentType !== RecruitmentEmployment.HALF_TIME
  ) {
    throw badRequest("Approved teacher has an unsupported employment type");
  }

  const { durationMinutes: expectedMinutes } = parsePreferredHours(
    recruitment.preferedWorkingHours
  );
  const scheduledDays = getScheduledDays(recruitment.availableWorkingDays);
  const periodWorkdayCount = getPeriodWorkdayCount(
    recruitment.salaryType,
    attendance.attendanceDate,
    scheduledDays
  );
  if (periodWorkdayCount === 0) {
    throw badRequest("Teacher has no scheduled workdays in the salary period");
  }

  const category =
    attendance.totalWorkingMinutes / expectedMinutes > 0.5
      ? "FULL_DAY"
      : "HALF_DAY";
  const dailySalary = expectedSalary / periodWorkdayCount;
  const amount = category === "FULL_DAY" ? dailySalary : dailySalary / 2;

  return { category, amount: Math.round(amount * 100) / 100 };
};

const updateWorkingTotals = (
  attendance: ITeacherAttendance,
  sessions: ITeacherAttendanceSession[]
): void => {
  const totalMilliseconds = sessions.reduce((total, session) => {
    if (!session.checkOutTime) {
      return total;
    }
    const duration = Math.max(
      0,
      session.checkOutTime.getTime() - session.checkInTime.getTime()
    );
    session.workingMinutes = Math.floor(duration / 60_000);
    return total + duration;
  }, 0);
  const totalWorkingMinutes = Math.floor(totalMilliseconds / 60_000);
  attendance.sessions = sessions;
  attendance.totalWorkingMinutes = totalWorkingMinutes;
  attendance.workingHours =
    `${Math.floor(totalWorkingMinutes / 60)}h ${totalWorkingMinutes % 60}m`;
};

const saveAttendanceSalaryRecord = async (
  attendance: ITeacherAttendance,
  teacher: { tenantId: string; userId: string; userName: string; email: string },
  salaryAmount: number,
  category: TeacherAttendanceCategory
) => {
  const identity = {
    employeeId: teacher.userId,
    salarySource: "TEACHER_ATTENDANCE",
    attendanceDate: attendance.attendanceDate,
  };
  const description =
    `Teacher attendance pay for ${attendance.attendanceDate} ` +
    `(${attendance.employmentType}, ${category})`;
  let salaryRecord = await SalaryWagesModel.findOne(identity).exec();

  if (salaryRecord) {
    if (salaryRecord.paymentStatus !== "Pending") {
      return salaryRecord;
    }
    salaryRecord.salaryAmount = salaryAmount;
    salaryRecord.balanceAmount = salaryAmount;
    salaryRecord.description = description;
    return salaryRecord.save();
  }

  try {
    return await SalaryWagesModel.create({
      tenantId: teacher.tenantId,
      ...identity,
      employeeName: teacher.userName,
      employeeMail: teacher.email,
      designation: "TEACHER",
      salaryAmount,
      balanceAmount: salaryAmount,
      deductionAmount: 0,
      paymentMethod: "Bank Transfer",
      paymentStatus: "Pending",
      status: "Active",
      description,
      createdDate: new Date(),
      createdBy: "TeacherAttendance",
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      salaryRecord = await SalaryWagesModel.findOne(identity).exec();
      if (!salaryRecord) {
        throw error;
      }
      if (salaryRecord.paymentStatus !== "Pending") {
        return salaryRecord;
      }
      salaryRecord.salaryAmount = salaryAmount;
      salaryRecord.balanceAmount = salaryAmount;
      salaryRecord.description = description;
      return salaryRecord.save();
    }
    throw error;
  }
};

const getTeacherAttendanceForPeriod = async (
  teacherId: string,
  tenantId: string,
  period: TeacherAttendancePeriod = "daily"
) => {
  const { teacher, recruitment, tenant, employmentDetails } =
    await loadTeacherContext(teacherId, tenantId);
  const timeZone = tenant.timeZone || "UTC";
  const now = new Date();
  const today = getAttendanceDate(now, timeZone);
  const [year, month, day] = today.split("-").map(Number);
  const todayUtc = new Date(Date.UTC(year, month - 1, day));
  let startDate = today;
  let endDate = today;

  if (period === "weekly") {
    const daysSinceMonday = (todayUtc.getUTCDay() + 6) % 7;
    const monday = new Date(todayUtc);
    monday.setUTCDate(todayUtc.getUTCDate() - daysSinceMonday);
    const sunday = new Date(monday);
    sunday.setUTCDate(monday.getUTCDate() + 6);
    startDate = monday.toISOString().slice(0, 10);
    endDate = sunday.toISOString().slice(0, 10);
  } else if (period === "monthly") {
    startDate = `${today.slice(0, 7)}-01`;
    endDate = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  }

  const filter = {
    tenantId: teacher.tenantId,
    userId: teacher.userId,
    attendanceDate: { $gte: startDate, $lte: endDate },
  };

  if (period !== "daily") {
    const records = await TeacherAttendanceModel.find(filter)
      .sort({ attendanceDate: 1 })
      .lean()
      .exec();
    return {
      period,
      startDate,
      endDate,
      employmentDetails,
      records,
      summary: {
        totalDays: records.length,
        totalWorkingMinutes: records.reduce(
          (total, record) => total + record.totalWorkingMinutes,
          0
        ),
        totalSalaryAmount: Math.round(
          records.reduce((total, record) => total + (record.salaryAmount ?? 0), 0) *
            100
        ) / 100,
      },
    };
  }

  const attendance = await TeacherAttendanceModel.findOne({
    ...filter,
  })
    .lean()
    .exec();

  if (attendance) {
    return { ...attendance, employmentDetails };
  }

  const scheduledDays = getScheduledDays(recruitment.availableWorkingDays);
  const attendanceWeekday = new Date(`${today}T00:00:00.000Z`).getUTCDay();
  const isScheduledWorkday = scheduledDays.has(attendanceWeekday);
  const preferredHours = parsePreferredHours(recruitment.preferedWorkingHours);
  const isPastWorkdayEnd =
    getLocalMinutes(now, timeZone) >= preferredHours.endMinutes;

  if (isScheduledWorkday && isPastWorkdayEnd) {
    const absentAttendance = new TeacherAttendanceModel({
      tenantId: teacher.tenantId,
      userId: teacher.userId,
      teacherName: teacher.userName,
      employmentType: recruitment.employmentType,
      salaryType: recruitment.salaryType,
      attendanceDate: today,
      timeZone,
      sessions: [],
      totalWorkingMinutes: 0,
      workingHours: "0h 0m",
      attendanceStatus: "Absent",
    });
    try {
      await absentAttendance.save();
      return { ...absentAttendance.toObject(), employmentDetails };
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 11000
      ) {
        const concurrentAttendance = await TeacherAttendanceModel.findOne(
          filter
        )
          .lean()
          .exec();
        if (concurrentAttendance) {
          return { ...concurrentAttendance, employmentDetails };
        }
      }
      throw error;
    }
  }

  return {
    tenantId: teacher.tenantId,
    userId: teacher.userId,
    teacherName: teacher.userName,
    attendanceDate: today,
    timeZone,
    checkInTime: null,
    checkInTimeLocal: null,
    checkOutTime: null,
    checkOutTimeLocal: null,
    sessions: [],
    totalWorkingMinutes: 0,
    workingHours: "0h 0m",
    attendanceStatus: null,
    employmentDetails,
  };
};

export const getTodayTeacherAttendance = async (
  requesterSubject: string,
  requesterTenantId: string | undefined,
  period: TeacherAttendancePeriod = "daily"
) => {
  const tenantId = await loadRequesterTenant(requesterSubject, requesterTenantId);
  const teachers = await UserModel.find({
    tenantId,
    role: "TEACHER",
    status: "Active",
  })
    .select("userId")
    .lean()
    .exec();
  const teacherIds = teachers
    .map((teacher) => teacher.userId)
    .filter(
      (teacherId): teacherId is string =>
        typeof teacherId === "string" && teacherId.length > 0
    );
  if (teacherIds.length === 0) {
    return [];
  }

  const approvedTeachers = await RecruitmentModel.find({
    tenantId,
    candidateId: { $in: teacherIds },
    applicationStatus: "APPROVED",
  })
    .select("candidateId")
    .lean()
    .exec();
  const approvedTeacherIds = new Set(
    approvedTeachers.map((teacher) => teacher.candidateId)
  );

  return Promise.all(
    teacherIds
      .filter((teacherId) => approvedTeacherIds.has(teacherId))
      .map((teacherId) =>
        getTeacherAttendanceForPeriod(teacherId, tenantId, period)
      )
  );
};

export const getTeacherAttendanceDetailsById = async (
  requesterSubject: string,
  tenantId: string | undefined,
  teacherId: string,
  period: TeacherAttendancePeriod = "daily",
  requestedDate?: string
) => {
  const requesterTenantId = await loadRequesterTenant(requesterSubject, tenantId);
  const { teacher, recruitment, tenant } = await loadTeacherContext(
    teacherId,
    requesterTenantId
  );
  const timeZone = tenant.timeZone || "UTC";
  const now = new Date();
  const referenceDate = requestedDate ?? getAttendanceDate(now, timeZone);
  const { startDate, endDate } = getPeriodDateRange(period, referenceDate);
  const preferredHours = parsePreferredHours(recruitment.preferedWorkingHours);
  const scheduledDays = getScheduledDays(recruitment.availableWorkingDays);
  const records = await TeacherAttendanceModel.find({
    tenantId: teacher.tenantId,
    userId: teacher.userId,
    attendanceDate: { $gte: startDate, $lte: endDate },
  })
    .sort({ attendanceDate: 1 })
    .lean()
    .exec();
  const recordsByDate = new Map<
    string,
    (typeof records)[number]
  >();
  records.forEach((record) => {
    recordsByDate.set(record.attendanceDate, record);
  });
  const today = getAttendanceDate(now, timeZone);
  const currentLocalMinutes = getLocalMinutes(now, timeZone);

  const days = getDateRangeDays(startDate, endDate).map((date) => {
    const weekday = new Date(`${date}T00:00:00.000Z`).getUTCDay();
    const record = recordsByDate.get(date);
    const isScheduledWorkday = scheduledDays.has(weekday);
    const checkInTime = record?.checkInTime;
    const checkOutTime = record?.checkOutTime;
    let attendanceStatus: string | null = null;

    if (checkInTime) {
      attendanceStatus = getCheckInStatus(
        checkInTime,
        timeZone,
        recruitment.preferedWorkingHours
      );
    } else if (record?.attendanceStatus === "Absent") {
      attendanceStatus = "Absent";
    } else if (!isScheduledWorkday) {
      attendanceStatus = "Weekly Off";
    } else if (
      date < today ||
      (date === today && currentLocalMinutes >= preferredHours.endMinutes)
    ) {
      attendanceStatus = "Absent";
    }

    const openSessionMinutes =
      record?.sessions.reduce((total, session) => {
        if (session.checkOutTime) {
          return total;
        }
        return (
          total +
          Math.max(
            0,
            Math.floor((now.getTime() - session.checkInTime.getTime()) / 60_000)
          )
        );
      }, 0) ?? 0;
    const workedMinutes =
      (record?.totalWorkingMinutes ?? 0) + openSessionMinutes;
    const expectedMinutes = isScheduledWorkday
      ? preferredHours.durationMinutes
      : 0;
    const isHalfDay =
      record?.attendanceCategory === "HALF_DAY" ||
      (recruitment.employmentType !== RecruitmentEmployment.HOURLY &&
        workedMinutes > 0 &&
        workedMinutes <= expectedMinutes / 2);
    const isLate = attendanceStatus === "Late";
    const isEarlyLogout =
      isScheduledWorkday &&
      !!checkOutTime &&
      getLocalMinutes(checkOutTime, timeZone) < preferredHours.endMinutes;
    const varianceMinutes = workedMinutes - expectedMinutes;

    return {
      date,
      day: new Intl.DateTimeFormat("en-US", {
        weekday: "long",
        timeZone: "UTC",
      }).format(new Date(`${date}T00:00:00.000Z`)),
      isScheduledWorkday,
      attendanceStatus,
      loginTime: checkInTime ? formatClockTime(checkInTime, timeZone) : null,
      logoutTime: checkOutTime ? formatClockTime(checkOutTime, timeZone) : null,
      checkInTime: checkInTime ?? null,
      checkOutTime: checkOutTime ?? null,
      workedMinutes,
      workedDuration: formatDuration(workedMinutes),
      expectedMinutes,
      expectedDuration: formatDuration(expectedMinutes),
      varianceMinutes,
      variance: formatVariance(varianceMinutes),
      attendanceCategory: record?.attendanceCategory ?? null,
      isHalfDay,
      isLate,
      isEarlyLogout,
      sessions: record?.sessions ?? [],
    };
  });

  const totalWorkingDays = days.filter(
    (day) => day.isScheduledWorkday
  ).length;
  const presentDays = days.filter(
    (day) =>
      day.attendanceStatus === "Present" || day.attendanceStatus === "Late"
  ).length;
  const absentDays = days.filter(
    (day) => day.attendanceStatus === "Absent"
  ).length;
  const halfDays = days.filter((day) => day.isHalfDay).length;
  const lateArrivals = days.filter((day) => day.isLate).length;
  const earlyLogouts = days.filter((day) => day.isEarlyLogout).length;
  const weeklyOffDays = days.filter(
    (day) => !day.isScheduledWorkday
  ).length;
  const totalWorkingMinutes = days.reduce(
    (total, day) => total + day.workedMinutes,
    0
  );
  const expectedWorkingMinutes =
    preferredHours.durationMinutes * totalWorkingDays;
  const performancePercent =
    expectedWorkingMinutes > 0
      ? Math.min(
          100,
          Math.round((totalWorkingMinutes / expectedWorkingMinutes) * 100)
        )
      : 0;
  const summary = {
    totalWorkingDays,
    presentDays,
    absentDays,
    halfDays,
    lateArrivals,
    earlyLogouts,
    weeklyOffDays,
    totalWorkingMinutes,
    totalWorkingDuration: formatDuration(totalWorkingMinutes),
    expectedWorkingMinutes,
    expectedWorkingDuration: formatDuration(expectedWorkingMinutes),
    performancePercent,
  };
  const dailyDetails = days[0];
  const latestStatus =
    [...days].reverse().find((day) => day.attendanceStatus)?.attendanceStatus ??
    null;

  return {
    period,
    startDate,
    endDate,
    teacher: {
      id: teacher.userId,
      name: teacher.userName,
      email: teacher.email,
      profileImage: teacher.profileImage ?? null,
      status: latestStatus,
    },
    employmentDetails: {
      employmentType: recruitment.employmentType,
      teachingMode: recruitment.teachingMode ?? [],
      position: recruitment.position ?? recruitment.positionApplied ?? null,
      expectedSalary: recruitment.expectedSalary,
      currency: recruitment.currency ?? null,
      salaryType: recruitment.salaryType ?? null,
      preferedWorkingHours: recruitment.preferedWorkingHours,
      availableWorkingDays: recruitment.availableWorkingDays ?? [],
      joiningAvailability: recruitment.joiningAvailability ?? null,
    },
    attendanceInformation:
      period === "daily"
        ? {
            date: dailyDetails.date,
            day: dailyDetails.day,
            attendanceStatus: dailyDetails.attendanceStatus,
            shiftTiming: recruitment.preferedWorkingHours,
            loginTime: dailyDetails.loginTime,
            logoutTime: dailyDetails.logoutTime,
          }
        : {
            period:
              period === "weekly"
                ? `${startDate} to ${endDate}`
                : `${startDate.slice(0, 7)}`,
            shiftTiming: recruitment.preferedWorkingHours,
          },
    attendancePerformance: summary,
    dayWiseWorkingHours: days,
    overallWorkingHours: {
      totalMinutes: totalWorkingMinutes,
      totalDuration: formatDuration(totalWorkingMinutes),
      expectedMinutes: expectedWorkingMinutes,
      expectedDuration: formatDuration(expectedWorkingMinutes),
      performancePercent,
    },
  };
};

export const recordTeacherAttendance = async (
  subject: string,
  tenantId: string | undefined,
  action: TeacherAttendanceAction
) => {
  const { teacher, recruitment, tenant, employmentType } =
    await loadTeacherContext(subject, tenantId);
  const timeZone = tenant.timeZone || "UTC";
  const now = new Date();
  const attendanceDate = getAttendanceDate(now, timeZone);
  if (action === "CHECK_IN") {
    calculateAttendancePay(
      { attendanceDate, totalWorkingMinutes: 0 },
      recruitment
    );
  }
  const filter = {
    tenantId: teacher.tenantId,
    userId: teacher.userId,
    attendanceDate,
  };

  let attendance = await TeacherAttendanceModel.findOne(filter).exec();
  if (!attendance) {
    if (action === "CHECK_OUT") {
      throw notFound("Check-in is required before check-out");
    }
    attendance = new TeacherAttendanceModel({
      ...filter,
      teacherName: teacher.userName,
      employmentType,
      salaryType: recruitment.salaryType,
      timeZone,
      checkInTime: now,
      checkInTimeLocal: formatLocalTime(now, timeZone),
      sessions: [{
        checkInTime: now,
        checkInTimeLocal: formatLocalTime(now, timeZone),
      }],
      attendanceStatus: getCheckInStatus(
        now,
        timeZone,
        recruitment.preferedWorkingHours
      ),
    });
    try {
      await attendance.save();
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 11000
      ) {
        throw badRequest("You are already checked in");
      }
      throw error;
    }
    return { attendance };
  }

  attendance.teacherName = teacher.userName;
  attendance.employmentType = employmentType;
  attendance.salaryType = recruitment.salaryType;
  attendance.timeZone = timeZone;
  const sessions = attendance.sessions;
  const openSession = sessions.find((session) => !session.checkOutTime);

  if (action === "CHECK_IN") {
    if (openSession) {
      throw badRequest("Check out before starting another attendance session");
    }
    sessions.push({
      checkInTime: now,
      checkInTimeLocal: formatLocalTime(now, timeZone),
    });
    attendance.checkInTime = attendance.checkInTime ?? now;
    attendance.checkInTimeLocal =
      attendance.checkInTimeLocal ?? formatLocalTime(now, timeZone);
    attendance.checkOutTime = undefined;
    attendance.checkOutTimeLocal = undefined;
    attendance.attendanceStatus = getCheckInStatus(
      now,
      timeZone,
      recruitment.preferedWorkingHours
    );
    await attendance.save();
    return { attendance };
  }

  if (openSession) {
    openSession.checkOutTime = now;
    openSession.checkOutTimeLocal = formatLocalTime(now, timeZone);
    attendance.checkOutTime = now;
    attendance.checkOutTimeLocal = formatLocalTime(now, timeZone);
  } else if (sessions.length === 0) {
    throw notFound("Check-in is required before check-out");
  }

  attendance.attendanceStatus = getCheckInStatus(
    attendance.checkInTime ?? sessions[0].checkInTime,
    timeZone,
    recruitment.preferedWorkingHours
  );
  updateWorkingTotals(attendance, sessions);
  const calculatedPay = calculateAttendancePay(attendance, recruitment);
  attendance.attendanceCategory = calculatedPay.category;
  attendance.salaryAmount = calculatedPay.amount;
  await attendance.save();
  const salaryRecord = await saveAttendanceSalaryRecord(
    attendance,
    teacher,
    calculatedPay.amount,
    calculatedPay.category
  );

  return { attendance, salaryRecord };
};
