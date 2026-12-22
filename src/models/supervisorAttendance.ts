import mongoose, { Document, Schema } from "mongoose";

export type SupervisorAttendanceStatus =
  | "Present"
  | "Half Day"
  | "Absent"
  | "In Progress"
  | "Late"
  | "Checked In"
  | "Checked Out";

export type SupervisorCheckInStatus = "On Time" | "Late" | "Outside Shift";

export interface ISupervisorAttendanceSession {
  checkInTime: Date;
  checkOutTime?: Date;
  workingMinutes?: number;
}

export interface ISupervisorAttendance extends Document {
  supervisorId: string;
  employeeId?: string;
  userId?: string;
  supervisorName: string;
  supervisorRole: string;
  roles?: string[];
  tenantId: string;
  tenantCode: string;
  tenantName: string;
  timeZone: string;
  attendanceDate: string;
  checkInTime?: Date;
  checkOutTime?: Date;
  sessions: ISupervisorAttendanceSession[];
  totalWorkingMinutes: number;
  workingHours: string;
  attendanceStatus: SupervisorAttendanceStatus;
  checkInStatus?: SupervisorCheckInStatus;
  attendancePay?: number;
  hourlyRate?: number;
  payableWorkingMinutes?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

const supervisorAttendanceSessionSchema = new Schema<ISupervisorAttendanceSession>(
  {
    checkInTime: { type: Date, required: true },
    checkOutTime: { type: Date, required: false },
    workingMinutes: { type: Number, required: false },
  },
  { _id: false }
);

const supervisorAttendanceSchema = new Schema<ISupervisorAttendance>(
  {
    supervisorId: { type: String, required: true },
    employeeId: { type: String, required: false },
    userId: { type: String, required: false },
    supervisorName: { type: String, required: true },
    supervisorRole: { type: String, required: true },
    roles: { type: [String], required: false, default: [] },
    tenantId: { type: String, required: true },
    tenantCode: { type: String, required: true },
    tenantName: { type: String, required: true },
    timeZone: { type: String, required: true, default: "UTC" },
    attendanceDate: { type: String, required: true },
    checkInTime: { type: Date, required: false },
    checkOutTime: { type: Date, required: false },
    sessions: {
      type: [supervisorAttendanceSessionSchema],
      default: [],
    },
    totalWorkingMinutes: { type: Number, required: true, default: 0 },
    workingHours: { type: String, required: true, default: "0h 0m" },
    checkInStatus: {
      type: String,
      enum: ["On Time", "Late", "Outside Shift"],
      required: false,
    },
    attendancePay: { type: Number, required: false },
    hourlyRate: { type: Number, required: false },
    payableWorkingMinutes: { type: Number, required: false },
    attendanceStatus: {
      type: String,
      enum: ["Present", "Half Day", "Absent", "In Progress", "Late", "Checked In", "Checked Out"],
      required: true,
    },
  },
  {
    collection: "supervisorAttendance",
    timestamps: true,
  }
);

supervisorAttendanceSchema.index(
  { supervisorId: 1, attendanceDate: 1 },
  { unique: true }
);

export default mongoose.model<ISupervisorAttendance>(
  "SupervisorAttendance",
  supervisorAttendanceSchema
);
