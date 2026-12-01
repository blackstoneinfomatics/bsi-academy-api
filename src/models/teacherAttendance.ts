import mongoose, { Document, Schema } from "mongoose";
import { RecruitmentEmployment } from "../shared/enum";

export type TeacherAttendanceStatus =
  | "Present"
  | "Absent"
  | "Late"
  | "Checked In"
  | "Checked Out";
export type TeacherAttendanceCategory = "FULL_DAY" | "HALF_DAY" | "HOURLY";

export interface ITeacherAttendanceSession {
  checkInTime: Date;
  checkInTimeLocal: string;
  checkOutTime?: Date;
  checkOutTimeLocal?: string;
  workingMinutes?: number;
}

export interface ITeacherAttendance extends Document {
  tenantId: string;
  userId: string;
  teacherName: string;
  employmentType: RecruitmentEmployment;
  salaryType?: string;
  attendanceDate: string;
  timeZone: string;
  checkInTime?: Date;
  checkInTimeLocal?: string;
  checkOutTime?: Date;
  checkOutTimeLocal?: string;
  sessions: ITeacherAttendanceSession[];
  totalWorkingMinutes: number;
  workingHours: string;
  attendanceStatus: TeacherAttendanceStatus;
  attendanceCategory?: TeacherAttendanceCategory;
  salaryAmount?: number;
}

const sessionSchema = new Schema<ITeacherAttendanceSession>(
  {
    checkInTime: { type: Date, required: true },
    checkInTimeLocal: { type: String, required: true },
    checkOutTime: { type: Date, required: false },
    checkOutTimeLocal: { type: String, required: false },
    workingMinutes: { type: Number, required: false },
  },
  { _id: false }
);

const teacherAttendanceSchema = new Schema<ITeacherAttendance>(
  {
    tenantId: { type: String, required: true },
    userId: { type: String, required: true },
    teacherName: { type: String, required: true },
    employmentType: {
      type: String,
      enum: Object.values(RecruitmentEmployment),
      required: true,
    },
    salaryType: { type: String, required: false },
    attendanceDate: { type: String, required: true },
    timeZone: { type: String, required: true },
    checkInTime: { type: Date, required: false },
    checkInTimeLocal: { type: String, required: false },
    checkOutTime: { type: Date, required: false },
    checkOutTimeLocal: { type: String, required: false },
    sessions: { type: [sessionSchema], default: [] },
    totalWorkingMinutes: { type: Number, required: true, default: 0 },
    workingHours: { type: String, required: true, default: "0h 0m" },
    attendanceStatus: {
      type: String,
      enum: ["Present", "Absent", "Late", "Checked In", "Checked Out"],
      required: true,
      default: "Absent",
    },
    attendanceCategory: {
      type: String,
      enum: ["FULL_DAY", "HALF_DAY", "HOURLY"],
      required: false,
    },
    salaryAmount: { type: Number, required: false },
  },
  {
    collection: "teacherAttendance",
    timestamps: true,
  }
);

teacherAttendanceSchema.index(
  { tenantId: 1, userId: 1, attendanceDate: 1 },
  { unique: true }
);

export default mongoose.model<ITeacherAttendance>(
  "TeacherAttendance",
  teacherAttendanceSchema
);
