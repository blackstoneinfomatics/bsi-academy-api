import mongoose, { Schema } from "mongoose";

export type StudentInterestStatus =
  | "interested"
  | "not_interested"
  | "need_more_time";

export interface IStudentTrialFeedback {
  tenantId: string;
  trialId: string;
  studentRecordId: string;
  studentId?: string;
  interestStatus: StudentInterestStatus;
  overallRating: number;
  feedbackComments: string;
  submittedAt: Date;
}

const studentTrialFeedbackSchema = new Schema<IStudentTrialFeedback>(
  {
    tenantId: { type: String, required: true },
    trialId: { type: String, required: true },
    studentRecordId: { type: String, required: true },
    studentId: { type: String, required: false },
    interestStatus: {
      type: String,
      enum: ["interested", "not_interested", "need_more_time"],
      required: true,
    },
    overallRating: { type: Number, min: 1, max: 5, required: true },
    feedbackComments: { type: String, required: true, maxlength: 5000 },
    submittedAt: { type: Date, required: true, default: Date.now },
  },
  { collection: "studentTrialFeedback", timestamps: false }
);

studentTrialFeedbackSchema.index(
  { tenantId: 1, trialId: 1 },
  { unique: true }
);

export default mongoose.model<IStudentTrialFeedback>(
  "StudentTrialFeedback",
  studentTrialFeedbackSchema
);
