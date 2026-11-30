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
    .select("_id userId tenantId userName email role")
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
      "employmentType expectedSalary salaryType preferedWorkingHours availableWorkingDays"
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

  const tenant = await TenantModel.findOne({ tenantCode: teacherTenantId })
    .select("tenantCode timeZone")
    .lean()
    .exec();
  if (!tenant) {
    throw notFound("Tenant was not found");
  }

  return { teacher: authenticatedTeacher, recruitment, tenant, employmentType };
};

const parsePreferredHours = (value?: string): number => {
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

  return endMinutes - start.minutes;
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

  const expectedMinutes = parsePreferredHours(recruitment.preferedWorkingHours);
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

export const getTodayTeacherAttendance = async (
  subject: string,
  tenantId?: string,
  period: TeacherAttendancePeriod = "daily"
) => {
  const { teacher, tenant } = await loadTeacherContext(subject, tenantId);
  const timeZone = tenant.timeZone || "UTC";
  const today = getAttendanceDate(new Date(), timeZone);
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

  return attendance ?? {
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
    attendanceStatus: "Checked Out" as const,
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
      attendanceStatus: "Checked In",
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
    attendance.attendanceStatus = "Checked In";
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

  attendance.attendanceStatus = "Checked Out";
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
