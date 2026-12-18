import { badRequest, forbidden, notFound } from "@hapi/boom";
import { Types } from "mongoose";
import SupervisorAttendanceModel, {
  ISupervisorAttendance,
  ISupervisorAttendanceSession,
} from "../models/supervisorAttendance";
import OtherEmployeeModel from "../models/otheremployee";
import TenantModel from "../models/tenants";
import UserModel from "../models/users";

export type SupervisorAttendanceAction = "CHECK_IN" | "CHECK_OUT";
type AttendanceStatus =
  | "Present"
  | "Half Day"
  | "Absent"
  | "In Progress"
  | "Late"
  | null;
type RecordedAttendanceStatus = Exclude<AttendanceStatus, null>;
type CheckInStatus = "On Time" | "Late" | "Outside Shift" | null;

type OtherEmployeeAttendanceProfile = {
  employeeId?: string;
  preferedShiftFrom?: string;
  preferedShiftTo?: string;
  preferedWorkingHours: number;
  expectedSalary: number;
  salaryType?: string;
  preferedWorkingDays?: string;
  currency?: string;
};

type EmployeeAttendanceSchedule = OtherEmployeeAttendanceProfile & {
  shiftStartMinutes: number;
  shiftEndMinutes: number;
  scheduledWeekdays: Set<number>;
};

const CHECK_IN_GRACE_MINUTES = 10;

const weekdayNames = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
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

// const formatLocalTime = (date: Date, timeZone: string): string => {
//   const parts = new Intl.DateTimeFormat("en-GB", {
//     timeZone,
//     year: "numeric",
//     month: "2-digit",
//     day: "2-digit",
//     hour: "2-digit",
//     minute: "2-digit",
//     second: "2-digit",
//     hourCycle: "h23",
//   }).formatToParts(date);
//   const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
//   return `${values.year}-${values.month}-${values.day} ${values.hour}:${values.minute}:${values.second} ${timeZone}`;
// };

const getSessions = (
  attendance: Pick<
    ISupervisorAttendance,
    | "sessions"
    | "checkInTime"
    | "checkOutTime"
    | "timeZone"
  >
): ISupervisorAttendanceSession[] => {
  if (attendance.sessions.length > 0) {
    return attendance.sessions;
  }
  if (!attendance.checkInTime) {
    return [];
  }
  return [{
    checkInTime: attendance.checkInTime,
    checkOutTime: attendance.checkOutTime,
    workingMinutes: attendance.checkOutTime
      ? Math.floor(
          Math.max(
            0,
            attendance.checkOutTime.getTime() - attendance.checkInTime.getTime()
          ) / 60_000
        )
      : undefined,
  }];
};

const getAttendanceStatus = (
  sessions: ISupervisorAttendanceSession[]
): "Checked In" | "Checked Out" => {
  return sessions.some((session) => !session.checkOutTime)
    ? "Checked In"
    : "Checked Out";
};

const closeOpenSessions = (
  sessions: ISupervisorAttendanceSession[],
  time: Date,
): void => {
  for (const session of sessions) {
    if (!session.checkOutTime) {
      session.checkOutTime = time;
    }
  }
};

const updateWorkingTotals = (
  attendance: ISupervisorAttendance,
  sessions: ISupervisorAttendanceSession[]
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

const parseShiftTime = (value: string | undefined, fieldName: string): number => {
  const match = value?.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!match) {
    throw badRequest(`Employee ${fieldName} must use HH:MM format`);
  }
  return Number(match[1]) * 60 + Number(match[2]);
};

const parsePreferredWorkingDays = (value: string | undefined): Set<number> => {
  if (!value?.trim()) {
    throw badRequest("Employee preferred working days are missing");
  }

  const dayIndexes = new Map(
    weekdayNames.map((day, index) => [day.toLowerCase(), index])
  );
  const scheduledDays = new Set<number>();

  for (const entry of value.split(/[,;|]/)) {
    const range = entry.trim().split(/\s*(?:-|to)\s*/i);
    if (range.length === 1) {
      const dayIndex = dayIndexes.get(range[0].toLowerCase());
      if (dayIndex === undefined) {
        throw badRequest(`Invalid preferred working day: ${range[0]}`);
      }
      scheduledDays.add(dayIndex);
      continue;
    }

    if (range.length !== 2) {
      throw badRequest(`Invalid preferred working day range: ${entry}`);
    }
    const startDay = dayIndexes.get(range[0].toLowerCase());
    const endDay = dayIndexes.get(range[1].toLowerCase());
    if (startDay === undefined || endDay === undefined) {
      throw badRequest(`Invalid preferred working day range: ${entry}`);
    }

    for (let day = startDay; ; day = (day + 1) % weekdayNames.length) {
      scheduledDays.add(day);
      if (day === endDay) {
        break;
      }
    }
  }

  if (scheduledDays.size === 0) {
    throw badRequest("Employee preferred working days are missing");
  }
  return scheduledDays;
};

const getEmployeeSchedule = (
  profile: OtherEmployeeAttendanceProfile
): EmployeeAttendanceSchedule => {
  const shiftStartMinutes = parseShiftTime(
    profile.preferedShiftFrom,
    "preferred shift start"
  );
  const shiftEndMinutes = parseShiftTime(
    profile.preferedShiftTo,
    "preferred shift end"
  );
  if (shiftEndMinutes <= shiftStartMinutes) {
    throw badRequest("Employee preferred shift end must be after shift start");
  }

  const expectedSalary = Number(profile.expectedSalary);
  if (!Number.isFinite(expectedSalary) || expectedSalary < 0) {
    throw badRequest("Employee expected salary is invalid");
  }
  const preferedWorkingHours = Number(profile.preferedWorkingHours);
  if (!Number.isFinite(preferedWorkingHours) || preferedWorkingHours <= 0) {
    throw badRequest("Employee preferred working hours must be greater than zero");
  }
  if (
    profile.salaryType &&
    profile.salaryType.trim().toLowerCase() !== "monthly"
  ) {
    throw badRequest("Supervisor attendance pay calculation requires monthly salary");
  }

  return {
    ...profile,
    expectedSalary,
    preferedWorkingHours,
    shiftStartMinutes,
    shiftEndMinutes,
    scheduledWeekdays: parsePreferredWorkingDays(profile.preferedWorkingDays),
  };
};

const getMonthlyScheduledWorkdayCount = (
  attendanceDate: string,
  scheduledWeekdays: Set<number>
): number => {
  const [year, month] = attendanceDate.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  let count = 0;
  for (let day = 1; day <= daysInMonth; day += 1) {
    if (
      scheduledWeekdays.has(
        new Date(Date.UTC(year, month - 1, day)).getUTCDay()
      )
    ) {
      count += 1;
    }
  }
  return count;
};

const getScheduleBasedAttendanceStatus = (
  sessions: ISupervisorAttendanceSession[],
  schedule: EmployeeAttendanceSchedule,
  attendanceDate: string,
  timeZone: string,
  now: Date
): AttendanceStatus => {
  const weekday = new Date(`${attendanceDate}T00:00:00.000Z`).getUTCDay();
  if (!schedule.scheduledWeekdays.has(weekday)) {
    return "Absent";
  }

  const firstSession = sessions[0];
  if (!firstSession) {
    return getLocalMinutes(now, timeZone) >= schedule.shiftEndMinutes
      ? "Absent"
      : null;
  }

  if (
    getLocalMinutes(firstSession.checkInTime, timeZone) >
    schedule.shiftEndMinutes
  ) {
    return "Absent";
  }

  const payableWorkingMinutes = getPayableWorkingMinutes(
    sessions,
    schedule,
    timeZone,
    now
  );
  const preferredWorkingMinutes = schedule.preferedWorkingHours * 60;
  if (payableWorkingMinutes >= preferredWorkingMinutes * 0.75) {
    return "Present";
  }
  if (payableWorkingMinutes >= preferredWorkingMinutes * 0.5) {
    return "Half Day";
  }

  const shiftHasEnded =
    getLocalMinutes(now, timeZone) >= schedule.shiftEndMinutes;
  const allSessionsClosed = sessions.every((session) => session.checkOutTime);
  return shiftHasEnded || allSessionsClosed ? "Absent" : "In Progress";
};

const getCheckInStatus = (
  sessions: ISupervisorAttendanceSession[],
  schedule: EmployeeAttendanceSchedule,
  timeZone: string
): CheckInStatus => {
  const firstSession = sessions[0];
  if (!firstSession) {
    return null;
  }
  const checkInDate = getAttendanceDate(firstSession.checkInTime, timeZone);
  const weekday = new Date(`${checkInDate}T00:00:00.000Z`).getUTCDay();
  if (!schedule.scheduledWeekdays.has(weekday)) {
    return "Outside Shift";
  }
  const checkInMinutes = getLocalMinutes(firstSession.checkInTime, timeZone);
  if (checkInMinutes > schedule.shiftEndMinutes) {
    return "Outside Shift";
  }
  return checkInMinutes >
    schedule.shiftStartMinutes + CHECK_IN_GRACE_MINUTES
    ? "Late"
    : "On Time";
};

const omitCheckInStatus = <T extends { checkInStatus?: unknown }>(
  attendance: T
): Omit<T, "checkInStatus"> => {
  const { checkInStatus: _checkInStatus, ...attendanceDetails } = attendance;
  return attendanceDetails;
};

const getPayableWorkingMinutes = (
  sessions: ISupervisorAttendanceSession[],
  schedule: EmployeeAttendanceSchedule,
  timeZone: string,
  now: Date
): number => {
  const totalWorkedMinutes = sessions.reduce((total, session) => {
    const sessionStart = Math.max(
      getLocalMinutes(session.checkInTime, timeZone),
      schedule.shiftStartMinutes
    );
    const sessionEnd = Math.min(
      getLocalMinutes(session.checkOutTime ?? now, timeZone),
      schedule.shiftEndMinutes
    );
    return total + Math.max(0, sessionEnd - sessionStart);
  }, 0);

  return Math.min(
    Math.floor(totalWorkedMinutes),
    Math.floor(schedule.preferedWorkingHours * 60)
  );
};

const getAttendancePayDetails = (
  status: AttendanceStatus,
  schedule: EmployeeAttendanceSchedule,
  attendanceDate: string,
  sessions: ISupervisorAttendanceSession[],
  timeZone: string,
  now: Date
): {
  hourlyRate: number;
  dailySalary: number;
  payableWorkingMinutes: number;
  paidWorkingHours: number;
  attendancePay: number;
} => {
  const scheduledWorkdays = getMonthlyScheduledWorkdayCount(
    attendanceDate,
    schedule.scheduledWeekdays
  );
  if (scheduledWorkdays === 0) {
    throw badRequest("Employee has no scheduled workdays this month");
  }
  const hourlyRate =
    schedule.expectedSalary /
    (scheduledWorkdays * schedule.preferedWorkingHours);
  const rawDailySalary = schedule.expectedSalary / scheduledWorkdays;
  const dailySalary = Math.round(rawDailySalary * 100) / 100;
  const payableWorkingMinutes = getPayableWorkingMinutes(
    sessions,
    schedule,
    timeZone,
    now
  );
  const paidWorkingHours =
    Math.round((payableWorkingMinutes / 60) * 100) / 100;
  const attendancePay = status === "Present"
    ? dailySalary
    : status === "Half Day"
      ? Math.round((rawDailySalary / 2) * 100) / 100
      : 0;

  return {
    hourlyRate: Math.round(hourlyRate * 10_000) / 10_000,
    dailySalary,
    payableWorkingMinutes,
    paidWorkingHours,
    attendancePay,
  };
};

const withEmployeeAttendanceDetails = (
  attendance: ISupervisorAttendance,
  employee: OtherEmployeeAttendanceProfile,
  schedule: EmployeeAttendanceSchedule,
  attendanceStatus: AttendanceStatus,
  timeZone: string,
  now: Date
) => {
  const sessions = getSessions(attendance);
  const calculatedAttendanceStatus = getScheduleBasedAttendanceStatus(
    sessions,
    schedule,
    attendance.attendanceDate,
    timeZone,
    now
  );
  const payDetails = getAttendancePayDetails(
    calculatedAttendanceStatus,
    schedule,
    attendance.attendanceDate,
    sessions,
    timeZone,
    now
  );

  return {
    ...omitCheckInStatus(attendance.toObject()),
    employeeId: employee.employeeId,
    preferedShiftFrom: employee.preferedShiftFrom,
    preferedShiftTo: employee.preferedShiftTo,
    preferedWorkingHours: schedule.preferedWorkingHours,
    preferedWorkingDays: employee.preferedWorkingDays,
    expectedSalary: schedule.expectedSalary,
    salaryType: employee.salaryType ?? "Monthly",
    currency: employee.currency ?? null,
    ...payDetails,
    attendanceStatus,
    sessionStatus: getAttendanceStatus(sessions),
  };
};

const addCheckInSession = (
  attendance: ISupervisorAttendance,
  now: Date
): void => {
  const sessions = getSessions(attendance);
  closeOpenSessions(sessions, now);
  sessions.push({
    checkInTime: now,
    workingMinutes: 0,
  });
  attendance.checkInTime = now;
  attendance.checkOutTime = undefined;
  attendance.attendanceStatus = "Checked In";
  updateWorkingTotals(attendance, sessions);
};

export const getTodaySupervisorAttendance = async (tenantId: string) => {
  const tenant = await TenantModel.findOne({ tenantCode: tenantId })
    .select("tenantCode tenantName timeZone")
    .lean()
    .exec();
  if (!tenant) {
    throw notFound("Tenant was not found");
  }

  const now = new Date();
  const timeZone = tenant.timeZone || "UTC";
  const attendanceDate = getAttendanceDate(now, timeZone);
  const users = await UserModel.find({
    tenantId,
    status: "Active",
  })
    .select("_id userId userName role")
    .sort({ userName: 1 })
    .lean()
    .exec();
  const attendanceUsers = users.filter(
    (user) => Array.isArray(user.role) && user.role.length > 0
  );
  const employeeIds = attendanceUsers
    .map((user) => user.userId)
    .filter((userId): userId is string => Boolean(userId));
  const employees = await OtherEmployeeModel.find({
    tenantId,
    employeeId: { $in: employeeIds },
  })
    .select(
      "employeeId preferedShiftFrom preferedShiftTo preferedWorkingHours preferedWorkingDays expectedSalary salaryType currency"
    )
    .lean()
    .exec();
  const employeeById = new Map(
    employees.map((employee) => [employee.employeeId, employee])
  );
  const attendanceRecords = await SupervisorAttendanceModel.find({
    tenantId,
    attendanceDate,
    supervisorId: { $in: attendanceUsers.map(({ _id }) => String(_id)) },
  })
    .lean()
    .exec();
  const attendanceBySupervisorId = new Map(
    attendanceRecords.map((record) => [record.supervisorId, record])
  );

  return attendanceUsers.map((user) => {
    const supervisorId = String(user._id);
    const roles = user.role;
    const attendance = attendanceBySupervisorId.get(supervisorId);
    const sessions = attendance ? getSessions(attendance) : [];
    const employee = user.userId
      ? employeeById.get(user.userId)
      : undefined;

    if (!employee?.employeeId) {
      return {
        ...(attendance ? omitCheckInStatus(attendance) : {
          supervisorId,
          tenantId,
          tenantCode: tenant.tenantCode,
          tenantName: tenant.tenantName,
          attendanceDate,
          checkInTime: null,
          checkOutTime: null,
          sessions: [],
          totalWorkingMinutes: 0,
          workingHours: "0h 0m",
        }),
        userId: user.userId,
        supervisorName: user.userName,
        supervisorRole: roles[0],
        roles,
        attendanceStatus: attendance?.attendanceStatus ?? null,
        sessionStatus: attendance
          ? getAttendanceStatus(sessions)
          : "Not Checked In",
        scheduleMissing: true,
        attendancePay: null,
      };
    }

    const schedule = getEmployeeSchedule(employee);
    const calculatedAttendanceStatus = getScheduleBasedAttendanceStatus(
      sessions,
      schedule,
      attendanceDate,
      timeZone,
      now
    );
    const attendanceStatus =
      getCheckInStatus(sessions, schedule, timeZone) === "Late"
        ? "Late"
        : calculatedAttendanceStatus;
    const payDetails = getAttendancePayDetails(
      calculatedAttendanceStatus,
      schedule,
      attendanceDate,
      sessions,
      timeZone,
      now
    );

    return {
      ...(attendance ? omitCheckInStatus(attendance) : {
        supervisorId,
        tenantId,
        tenantCode: tenant.tenantCode,
        tenantName: tenant.tenantName,
        attendanceDate,
        checkInTime: null,
        checkOutTime: null,
        sessions: [],
        totalWorkingMinutes: 0,
        workingHours: "0h 0m",
      }),
      employeeId: employee.employeeId,
      userId: user.userId,
      supervisorName: user.userName,
      supervisorRole: roles[0],
      roles,
      preferedShiftFrom: employee.preferedShiftFrom,
      preferedShiftTo: employee.preferedShiftTo,
      preferedWorkingHours: schedule.preferedWorkingHours,
      preferedWorkingDays: employee.preferedWorkingDays,
      expectedSalary: schedule.expectedSalary,
      salaryType: employee.salaryType ?? "Monthly",
      currency: employee.currency ?? null,
      ...payDetails,
      attendanceStatus,
      sessionStatus: attendance
        ? getAttendanceStatus(sessions)
        : "Not Checked In",
    };
  });
};

export const getMySupervisorAttendanceHistory = async (
  subject: string,
  tenantId: string,
  roles: string[]
) => {
  const identityFilter = Types.ObjectId.isValid(subject)
    ? { _id: new Types.ObjectId(subject) }
    : { userId: subject };
  const user = await UserModel.findOne({
    ...identityFilter,
    tenantId,
    status: "Active",
    role: { $in: roles },
  })
    .select("_id")
    .lean()
    .exec();
  if (!user) {
    throw notFound("Authenticated tenant user was not found");
  }

  const attendanceRecords = await SupervisorAttendanceModel.find({
    tenantId,
    supervisorId: String(user._id),
  })
    .sort({ attendanceDate: -1, createdAt: -1 })
    .lean()
    .exec();

  return attendanceRecords.map((attendance) => {
    const sessions = getSessions(attendance);
    return {
      _id: attendance._id,
      createdAt: attendance.createdAt,
      sessions,
      checkInTime: sessions[0]?.checkInTime ?? null,
      checkOutTime: sessions[sessions.length - 1]?.checkOutTime ?? null,
      attendanceStatus: attendance.attendanceStatus,
    };
  });
};

export const getMyCurrentMonthSupervisorAttendanceSummary = async (
  subject: string,
  tenantId: string,
  roles: string[]
) => {
  const identityFilter = Types.ObjectId.isValid(subject)
    ? { _id: new Types.ObjectId(subject) }
    : { userId: subject };
  const user = await UserModel.findOne({
    ...identityFilter,
    tenantId,
    status: "Active",
    role: { $in: roles },
  })
    .select("_id userId")
    .lean()
    .exec();
  if (!user?.userId) {
    throw notFound("Authenticated tenant user was not found");
  }

  const employee = await OtherEmployeeModel.findOne({
    tenantId,
    employeeId: user.userId,
  })
    .select(
      "employeeId preferedShiftFrom preferedShiftTo preferedWorkingHours preferedWorkingDays expectedSalary"
    )
    .lean()
    .exec();
  if (!employee?.employeeId) {
    throw notFound("Employee schedule was not found for this tenant user");
  }

  const tenant = await TenantModel.findOne({ tenantCode: tenantId })
    .select("timeZone")
    .lean()
    .exec();
  if (!tenant) {
    throw notFound("Tenant was not found");
  }

  const now = new Date();
  const timeZone = tenant.timeZone || "UTC";
  const today = getAttendanceDate(now, timeZone);
  const [year, month, dayOfMonth] = today.split("-").map(Number);
  const schedule = getEmployeeSchedule(employee);
  const totalWorkingDays = getMonthlyScheduledWorkdayCount(
    today,
    schedule.scheduledWeekdays
  );
  const monthStart = `${today.slice(0, 7)}-01`;
  const attendanceRecords = await SupervisorAttendanceModel.find({
    tenantId,
    supervisorId: String(user._id),
    attendanceDate: { $gte: monthStart, $lte: today },
  })
    .lean()
    .exec();
  const recordsByDate = new Map(
    attendanceRecords.map((record) => [record.attendanceDate, record])
  );

  let presentCount = 0;
  let absentCount = 0;
  for (let day = 1; day <= dayOfMonth; day += 1) {
    const date = `${today.slice(0, 7)}-${String(day).padStart(2, "0")}`;
    const weekday = new Date(`${date}T00:00:00.000Z`).getUTCDay();
    if (!schedule.scheduledWeekdays.has(weekday)) {
      continue;
    }

    const attendance = recordsByDate.get(date);
    if (attendance) {
      if (
        attendance.attendanceStatus === "Present" ||
        attendance.attendanceStatus === "Late" ||
        attendance.attendanceStatus === "Half Day"
      ) {
        presentCount += 1;
      } else if (attendance.attendanceStatus === "Absent") {
        absentCount += 1;
      }
      continue;
    }

    if (getLocalMinutes(now, timeZone) >= schedule.shiftEndMinutes) {
      absentCount += 1;
    }
  }

  const attendancePercentage = totalWorkingDays === 0
    ? 0
    : Math.min(
        100,
        Math.round((presentCount / totalWorkingDays) * 10_000) / 100
      );

  return {
    month: today.slice(0, 7),
    totalWorkingDays,
    presentCount,
    absentCount,
    attendancePercentage,
  };
};

export const getSupervisorAttendanceRecordById = async (
  id: string,
  tenantId: string
) => {
  if (!Types.ObjectId.isValid(id)) {
    throw badRequest("Invalid supervisor attendance ID");
  }

  const attendance = await SupervisorAttendanceModel.findOne({
    _id: new Types.ObjectId(id),
    tenantId,
  })
    .lean()
    .exec();
  if (!attendance) {
    throw notFound("Supervisor attendance record was not found");
  }

  const employeeId = attendance.employeeId ?? attendance.userId;
  const employee = employeeId
    ? await OtherEmployeeModel.findOne({ tenantId, employeeId })
        .select("preferedWorkingHours preferedShiftFrom preferedShiftTo")
        .lean()
        .exec()
    : null;
  const sessions = getSessions(attendance);

  return {
    supervisorName: attendance.supervisorName,
    supervisorRole: attendance.supervisorRole,
    createdAt: attendance.createdAt,
    attendanceStatus: attendance.attendanceStatus,
    checkInTime: sessions[0]?.checkInTime ?? attendance.checkInTime ?? null,
    checkOutTime:
      sessions[sessions.length - 1]?.checkOutTime ??
      attendance.checkOutTime ??
      null,
    workingHours: attendance.workingHours,
    preferedWorkingHours: employee?.preferedWorkingHours ?? null,
    preferedShiftFrom: employee?.preferedShiftFrom ?? null,
    preferedShiftTo: employee?.preferedShiftTo ?? null,
  };
};

export const recordSupervisorAttendance = async (
  subject: string,
  tenantId: string | undefined,
  action: SupervisorAttendanceAction
) => {
  const identityFilter = Types.ObjectId.isValid(subject)
    ? { _id: subject }
    : { userId: subject };
  const supervisor = await UserModel.findOne({
    ...identityFilter,
    ...(tenantId ? { tenantId } : {}),
    status: "Active",
  })
    .select("_id userId tenantId userName role")
    .lean()
    .exec();

  if (
    !supervisor ||
    !supervisor.tenantId ||
    !supervisor.userId ||
    !Array.isArray(supervisor.role) ||
    supervisor.role.length === 0
  ) {
    throw forbidden("Only active tenant users with an assigned role can record attendance");
  }

  const tenant = await TenantModel.findOne({ tenantCode: supervisor.tenantId })
    .select("tenantCode tenantName timeZone")
    .lean()
    .exec();
  if (!tenant) {
    throw notFound("Tenant was not found");
  }

  const employee = await OtherEmployeeModel.findOne({
    tenantId: supervisor.tenantId,
    employeeId: supervisor.userId,
  })
    .select(
      "employeeId preferedShiftFrom preferedShiftTo preferedWorkingHours preferedWorkingDays expectedSalary salaryType currency"
    )
    .lean()
    .exec();
  if (!employee?.employeeId) {
    throw notFound("Employee schedule was not found for this tenant user");
  }
  const schedule = getEmployeeSchedule(employee);

  const now = new Date();
  const timeZone = tenant.timeZone || "UTC";
  const attendanceDate = getAttendanceDate(now, timeZone);
  const attendanceFilter = {
    supervisorId: String(supervisor._id),
    attendanceDate,
  };
  const setAttendanceClassification = (
    attendance: ISupervisorAttendance
  ): RecordedAttendanceStatus => {
    const calculatedStatus = getScheduleBasedAttendanceStatus(
      getSessions(attendance),
      schedule,
      attendanceDate,
      timeZone,
      now
    );
    if (calculatedStatus === null) {
      throw badRequest("Attendance status cannot be calculated without a check-in");
    }
    const checkInStatus = getCheckInStatus(
      getSessions(attendance),
      schedule,
      timeZone
    );
    const status = checkInStatus === "Late" ? "Late" : calculatedStatus;
    const payDetails = getAttendancePayDetails(
      calculatedStatus,
      schedule,
      attendanceDate,
      getSessions(attendance),
      timeZone,
      now
    );
    attendance.employeeId = employee.employeeId;
    attendance.attendanceStatus = status;
    attendance.checkInStatus = checkInStatus ?? undefined;
    attendance.hourlyRate = payDetails.hourlyRate;
    attendance.payableWorkingMinutes = payDetails.payableWorkingMinutes;
    attendance.attendancePay = payDetails.attendancePay;
    return status;
  };
  const respondWithAttendanceDetails = (
    attendance: ISupervisorAttendance,
    status: RecordedAttendanceStatus
  ) =>
    withEmployeeAttendanceDetails(
      attendance,
      employee,
      schedule,
      status,
      timeZone,
      now
    );

  if (action === "CHECK_IN") {
    let attendance = await SupervisorAttendanceModel.findOne(attendanceFilter).exec();
    if (attendance) {
      attendance.timeZone = timeZone;
      attendance.userId = employee.employeeId;
      attendance.supervisorName = supervisor.userName;
      attendance.supervisorRole = supervisor.role[0];
      attendance.roles = supervisor.role;
      addCheckInSession(attendance, now);
    } else {
      attendance = new SupervisorAttendanceModel({
        ...attendanceFilter,
        employeeId: employee.employeeId,
        userId: employee.employeeId,
        supervisorName: supervisor.userName,
        supervisorRole: supervisor.role[0],
        roles: supervisor.role,
        tenantId: supervisor.tenantId,
        tenantCode: tenant.tenantCode,
        tenantName: tenant.tenantName,
        timeZone,
        attendanceDate,
        checkInTime: now,
        sessions: [{
          checkInTime: now,
          workingMinutes: 0,
        }],
        totalWorkingMinutes: 0,
        workingHours: "0h 0m",
        attendanceStatus: "Absent",
        attendancePay: 0,
      });
    }

    try {
      const attendanceStatus = setAttendanceClassification(attendance);
      await attendance.save();
      return respondWithAttendanceDetails(attendance, attendanceStatus);
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 11000
      ) {
        attendance = await SupervisorAttendanceModel.findOne(attendanceFilter).exec();
        if (!attendance) {
          throw error;
        }
        attendance.timeZone = timeZone;
        attendance.userId = employee.employeeId;
        attendance.supervisorName = supervisor.userName;
        attendance.supervisorRole = supervisor.role[0];
        attendance.roles = supervisor.role;
        addCheckInSession(attendance, now);
        const attendanceStatus = setAttendanceClassification(attendance);
        await attendance.save();
        return respondWithAttendanceDetails(attendance, attendanceStatus);
      }
      throw error;
    }
  }

  const attendance = await SupervisorAttendanceModel.findOne(attendanceFilter).exec();
  if (!attendance) {
    throw notFound("Check-in is required before check-out");
  }

  attendance.timeZone = timeZone;
  attendance.userId = employee.employeeId;
  attendance.supervisorName = supervisor.userName;
  attendance.supervisorRole = supervisor.role[0];
  attendance.roles = supervisor.role;
  const sessions = getSessions(attendance);
  attendance.employeeId = employee.employeeId;
  if (sessions.some((session) => !session.checkOutTime)) {
    closeOpenSessions(sessions, now);
    attendance.checkOutTime = now;
    updateWorkingTotals(attendance, sessions);
    const attendanceStatus = setAttendanceClassification(attendance);
    await attendance.save();
    return respondWithAttendanceDetails(attendance, attendanceStatus);
  }

  const attendanceStatus = setAttendanceClassification(attendance);
  return respondWithAttendanceDetails(attendance, attendanceStatus);
};
