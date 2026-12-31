import mongoose, { Schema } from "mongoose";

export interface ITrialAssignment {
  tenantId: string;
  trialId: string;
  studentRecordId: string;
  studentId?: string;
  student: {
    studentRecordId: string;
    studentId?: string;
    firstName: string;
    lastName: string;
    email: string;
    phoneNumber: number;
  };
  courseId: string;
  courseName: string;
  trialMode: string;
  scheduledStartDate: Date;
  scheduledFrom: string;
  scheduledTo: string;
  teacherId: string;
  teacherName: string;
  teacherEmail: string;
  assignmentNotes: string;
  assignmentStatus: "assigned";
  trialWorkflowStatus:
    | "scheduled"
    | "rescheduled"
    | "feedback_pending"
    | "completed";
  studentFeedbackStatus: "pending" | "submitted";
  teacherFeedbackStatus: "pending" | "submitted";
  interestStatus?: "interested" | "not_interested" | "need_more_time";
}

const trialAssignmentSchema = new Schema<ITrialAssignment>(
  {
    tenantId: { type: String, required: true },
    trialId: { type: String, required: true },
    studentRecordId: { type: String, required: true },
    studentId: { type: String, required: false },
    student: {
      studentRecordId: { type: String, required: true },
      studentId: { type: String, required: false },
      firstName: { type: String, required: true },
      lastName: { type: String, required: true },
      email: { type: String, required: true },
      phoneNumber: { type: Number, required: true },
    },
    courseId: { type: String, required: true },
    courseName: { type: String, required: true },
    trialMode: { type: String, required: true },
    scheduledStartDate: { type: Date, required: true },
    scheduledFrom: { type: String, required: true },
    scheduledTo: { type: String, required: true },
    teacherId: { type: String, required: true },
    teacherName: { type: String, required: true },
    teacherEmail: { type: String, required: true },
    assignmentNotes: { type: String, maxlength: 2000, default: "" },
    assignmentStatus: {
      type: String,
      enum: ["assigned"],
      default: "assigned",
      required: true,
    },
    trialWorkflowStatus: {
      type: String,
      enum: ["scheduled", "rescheduled", "feedback_pending", "completed"],
      default: "scheduled",
      required: true,
    },
    studentFeedbackStatus: {
      type: String,
      enum: ["pending", "submitted"],
      default: "pending",
      required: true,
    },
    teacherFeedbackStatus: {
      type: String,
      enum: ["pending", "submitted"],
      default: "pending",
      required: true,
    },
    interestStatus: {
      type: String,
      enum: ["interested", "not_interested", "need_more_time"],
      required: false,
    },
  },
  {
    collection: "trialAssignments",
    timestamps: true,
  }
);

trialAssignmentSchema.index({ tenantId: 1, trialId: 1 }, { unique: true });

export default mongoose.model<ITrialAssignment>(
  "TrialAssignment",
  trialAssignmentSchema
);
