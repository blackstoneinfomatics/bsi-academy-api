import mongoose, { Document, Schema } from "mongoose";

export type SupervisorAttendanceStatus =
  | "Present"
  | "Absent"
  | "Checked In"
  | "Checked Out";

export interface ISupervisorAttendanceSession {
  checkInTime: Date;
  checkInTimeLocal?: string;
  checkOutTime?: Date;
  checkOutTimeLocal?: string;
  workingMinutes?: number;
}

export interface ISupervisorAttendance extends Document {
  supervisorId: string;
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
  checkInTimeLocal?: string;
  checkOutTime?: Date;
  checkOutTimeLocal?: string;
  sessions: ISupervisorAttendanceSession[];
  totalWorkingMinutes: number;
  workingHours: string;
  attendanceStatus: SupervisorAttendanceStatus;
}

const supervisorAttendanceSessionSchema = new Schema<ISupervisorAttendanceSession>(
  {
    checkInTime: { type: Date, required: true },
    checkInTimeLocal: { type: String, required: false },
    checkOutTime: { type: Date, required: false },
    checkOutTimeLocal: { type: String, required: false },
    workingMinutes: { type: Number, required: false },
  },
  { _id: false }
);

const supervisorAttendanceSchema = new Schema<ISupervisorAttendance>(
  {
    supervisorId: { type: String, required: true },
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
    checkInTimeLocal: { type: String, required: false },
    checkOutTime: { type: Date, required: false },
    checkOutTimeLocal: { type: String, required: false },
    sessions: {
      type: [supervisorAttendanceSessionSchema],
      default: [],
    },
    totalWorkingMinutes: { type: Number, required: true, default: 0 },
    workingHours: { type: String, required: true, default: "0h 0m" },
    attendanceStatus: {
      type: String,
      enum: ["Present", "Absent", "Checked In", "Checked Out"],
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
