import mongoose, { Schema } from "mongoose";

export interface ITeacherTrialFeedback {
  tenantId: string;
  trialId: string;
  teacherId: string;
  studentRecordId: string;
  studentId?: string;
  learningLevel: "beginner" | "intermediate" | "advanced";
  understanding: "excellent" | "good" | "average";
  participation: "active" | "moderate" | "low";
  overallFeedback: string;
  submittedAt: Date;
}

const teacherTrialFeedbackSchema = new Schema<ITeacherTrialFeedback>(
  {
    tenantId: { type: String, required: true },
    trialId: { type: String, required: true },
    teacherId: { type: String, required: true },
    studentRecordId: { type: String, required: true },
    studentId: { type: String, required: false },
    learningLevel: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      required: true,
    },
    understanding: {
      type: String,
      enum: ["excellent", "good", "average"],
      required: true,
    },
    participation: {
      type: String,
      enum: ["active", "moderate", "low"],
      required: true,
    },
    overallFeedback: { type: String, required: true, maxlength: 5000 },
    submittedAt: { type: Date, required: true, default: Date.now },
  },
  { collection: "teacherTrialFeedback", timestamps: false }
);

teacherTrialFeedbackSchema.index(
  { tenantId: 1, trialId: 1 },
  { unique: true }
);

export default mongoose.model<ITeacherTrialFeedback>(
  "TeacherTrialFeedback",
  teacherTrialFeedbackSchema
);
