import { forbidden, notFound } from "@hapi/boom";
import { Types } from "mongoose";
import SupervisorAttendanceModel, {
  ISupervisorAttendance,
  ISupervisorAttendanceSession,
} from "../models/supervisorAttendance";
import TenantModel from "../models/tenants";
import UserModel from "../models/users";

export type SupervisorAttendanceAction = "CHECK_IN" | "CHECK_OUT";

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

const getSessions = (
  attendance: Pick<
    ISupervisorAttendance,
    | "sessions"
    | "checkInTime"
    | "checkInTimeLocal"
    | "checkOutTime"
    | "checkOutTimeLocal"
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
    checkInTimeLocal:
      attendance.checkInTimeLocal ??
      formatLocalTime(attendance.checkInTime, attendance.timeZone || "UTC"),
    checkOutTime: attendance.checkOutTime,
    checkOutTimeLocal: attendance.checkOutTimeLocal,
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
  timeZone: string
): void => {
  for (const session of sessions) {
    if (!session.checkOutTime) {
      session.checkOutTime = time;
      session.checkOutTimeLocal = formatLocalTime(time, timeZone);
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

const addCheckInSession = (
  attendance: ISupervisorAttendance,
  now: Date
): void => {
  const timeZone = attendance.timeZone || "UTC";
  const sessions = getSessions(attendance);
  closeOpenSessions(sessions, now, timeZone);
  sessions.push({
    checkInTime: now,
    checkInTimeLocal: formatLocalTime(now, timeZone),
    workingMinutes: 0,
  });
  attendance.checkInTime = now;
  attendance.checkInTimeLocal = formatLocalTime(now, timeZone);
  attendance.checkOutTime = undefined;
  attendance.checkOutTimeLocal = undefined;
  attendance.attendanceStatus = "Checked In";
  updateWorkingTotals(attendance, sessions);
};

export const getTodaySupervisorAttendance = async (tenantId: string) => {
  const tenant = await TenantModel.findOne({ tenantCode: tenantId })
    .select("tenantCode tenantName timeZone")
    .lean()
    .exec();
  if (!tenant) {
    throw notFound("Supervisor tenant was not found");
  }

  const attendanceDate = getAttendanceDate(new Date(), tenant.timeZone || "UTC");
  const supervisors = await UserModel.find({
    tenantId,
    role: "SUPERVISOR",
    status: "Active",
  })
    .select("_id userName")
    .sort({ userName: 1 })
    .lean()
    .exec();
  const attendanceRecords = await SupervisorAttendanceModel.find({
    tenantId,
    attendanceDate,
    supervisorId: { $in: supervisors.map(({ _id }) => String(_id)) },
  })
    .lean()
    .exec();
  const attendanceBySupervisorId = new Map(
    attendanceRecords.map((record) => [record.supervisorId, record])
  );

  return supervisors.map((supervisor) => {
    const supervisorId = String(supervisor._id);
    const attendance = attendanceBySupervisorId.get(supervisorId);
    if (attendance) {
      const sessions = getSessions(attendance);
      return {
        ...attendance,
        attendanceStatus: getAttendanceStatus(sessions),
      };
    }

    return {
      supervisorId,
      supervisorName: supervisor.userName,
      supervisorRole: "SUPERVISOR" as const,
      tenantId,
      tenantCode: tenant.tenantCode,
      tenantName: tenant.tenantName,
      attendanceDate,
      checkInTime: null,
      checkInTimeLocal: null,
      checkOutTime: null,
      checkOutTimeLocal: null,
      sessions: [],
      totalWorkingMinutes: 0,
      workingHours: "0h 0m",
      attendanceStatus: "Checked Out" as const,
    };
  });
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
    role: "SUPERVISOR",
    status: "Active",
  })
    .select("_id tenantId userName role")
    .lean()
    .exec();

  if (!supervisor || !supervisor.tenantId) {
    throw forbidden("Only active supervisors can record attendance");
  }

  const tenant = await TenantModel.findOne({ tenantCode: supervisor.tenantId })
    .select("tenantCode tenantName timeZone")
    .lean()
    .exec();
  if (!tenant) {
    throw notFound("Supervisor tenant was not found");
  }

  const now = new Date();
  const timeZone = tenant.timeZone || "UTC";
  const attendanceDate = getAttendanceDate(now, timeZone);
  const attendanceFilter = {
    supervisorId: String(supervisor._id),
    attendanceDate,
  };

  if (action === "CHECK_IN") {
    let attendance = await SupervisorAttendanceModel.findOne(attendanceFilter).exec();
    if (attendance) {
      attendance.timeZone = timeZone;
      addCheckInSession(attendance, now);
    } else {
      attendance = new SupervisorAttendanceModel({
        ...attendanceFilter,
        supervisorName: supervisor.userName,
        supervisorRole: "SUPERVISOR",
        tenantId: supervisor.tenantId,
        tenantCode: tenant.tenantCode,
        tenantName: tenant.tenantName,
        timeZone,
        attendanceDate,
        checkInTime: now,
        checkInTimeLocal: formatLocalTime(now, timeZone),
        sessions: [{
          checkInTime: now,
          checkInTimeLocal: formatLocalTime(now, timeZone),
          workingMinutes: 0,
        }],
        totalWorkingMinutes: 0,
        workingHours: "0h 0m",
        attendanceStatus: "Checked In",
      });
    }

    try {
      return await attendance.save();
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
        addCheckInSession(attendance, now);
        return attendance.save();
      }
      throw error;
    }
  }

  const attendance = await SupervisorAttendanceModel.findOne(attendanceFilter).exec();
  if (!attendance) {
    throw notFound("Check-in is required before check-out");
  }

  attendance.timeZone = timeZone;
  const sessions = getSessions(attendance);
  if (sessions.some((session) => !session.checkOutTime)) {
    closeOpenSessions(sessions, now, timeZone);
    attendance.checkOutTime = now;
    attendance.checkOutTimeLocal = formatLocalTime(now, timeZone);
    attendance.attendanceStatus = "Checked Out";
    updateWorkingTotals(attendance, sessions);
    return attendance.save();
  }

  return attendance;
};
