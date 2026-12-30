import mongoose, { Schema } from "mongoose";

export interface ITrialAssignment {
  tenantId: string;
  trialId: string;
  studentId: string;
  courseId: string;
  courseName: string;
  teacherId: string;
  teacherName: string;
  teacherEmail: string;
  assignmentNotes: string;
  assignmentStatus: "assigned";
  trialWorkflowStatus: "scheduled" | "feedback_pending" | "completed";
  studentFeedbackStatus: "pending" | "submitted";
  teacherFeedbackStatus: "pending" | "submitted";
  interestStatus?: "interested" | "not_interested" | "need_more_time";
}

const trialAssignmentSchema = new Schema<ITrialAssignment>(
  {
    tenantId: { type: String, required: true },
    trialId: { type: String, required: true },
    studentId: { type: String, required: true },
    courseId: { type: String, required: true },
    courseName: { type: String, required: true },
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
      enum: ["scheduled", "feedback_pending", "completed"],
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
