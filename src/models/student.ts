import mongoose, { Schema } from "mongoose";
import { v4 as uuidv4 } from "uuid";
import { IStudents } from "../../types/models.types";

import CustomEnumerator, { NumberOfStudents } from "../shared/enum";
import { z } from "zod";
import { appStatus,appRegexPatterns, commonMessages, evaluationStatus, learningInterest, numberOfStudents,preferredTeacher, referenceSource, professionalStatus } from "../config/messages";

const studentSchema = new Schema<IStudents>(
  {
    tenantId: {
      type: String,
      required: true,
    },
    studentId: {
      type: String,
      required: false,
    },
    trialId: {
      type: String,
      required: true,
      unique: true,
    },
    courseId: { type: String, required: false },
    courseName: { type: String, required: false },
    trialMode: { type: String, required: false },
    studentStatus: {
      type: String,
      enum: ["pending", "scheduled", "rescheduled", "feedback_pending", "completed"],
      default: "pending",
      required: true,
    },
    firstName: {
      type: String,
      required: true,
      minlength: 3,
      maxlength: 50,
    },
    lastName: {
      type: String,
      required: true,
      minlength: 1,
      maxlength: 50,
    
    },
    academicCoach: {
      academicCoachId: {
          type: String,
          required: true,
      },
      name: {
          type: String,
          required: true,
      },
      role: {
        type: String,
        required: true,
    },
    email: {
      type: String,
      required: true,
    },
  },
    email: {
      type: String,
      required: true,
      match: /\S+@\S+\.\S+/,
      unique: true,
    },
    gender: {
      type: String,
      required: false
    },
    phoneNumber: {
      type: Number,
      required: true,
      minlength: 10
    },
    whatsappNumber: {
      type: Number,
      required: false,
    },
    city:{
      type: String,
      required: false
    },
    state: {
      type: String,
      required: false,
    },
    country: {
      type: String,
      required: true
    },
    countryCode: {
      type: String,
      required: true
    },
    qualification: {
      type: String,
      required: true,
    },
    professionalStatus: {
      type: String,
      required: true,
    },
    degree: {
      type: String,
      required: true,
    },
    specialization: {
      type: String,
      required: false,
    },
    institutionName: {
      type: String,
      required: false,
    },
    ExpGraduationYear: {
      type: Number,
      required: true,
    },
    YearOfCompletion: {
      type: Number,
      required: true,
    },
    CompanyName: {
      type: String,
      required: false,
    },
    Designation: {
      type: String,
      required: false,
    },
    Industry: {
      type: String,
      required: false,
    },
    TotalExperience: {
      type: Number,
      required: true,
    },
    trialClassMode: {
      type: String,
      required: true,
    },
    trialClassSchedule: {
      type: Date,
      required: true,
    },
    availableFromTime: {
      type: String,
      required: true,
    },
    availableToTime: {
      type: String,
      required: true,
    },
    learningInterest: {
      type: String,
      required: true
    },
    numberOfStudents: {
      type: Number,
      required: true,
    },
    preferredTeacher:{
      type: String,
      required: false
    },
    preferredFromTime:{
      type: String,
      required: false
    },
    preferredToTime:{
      type: String,
      required: false
    },
    timeZone:{
      type: String,
      required: false
    },
    referralSource:{
      type: String,
      required: false
    },
    startDate:{
      type: Date,
      default: () => new Date()
    },
    evaluationStatus:{
      type: String,
      enum: Object.values(CustomEnumerator.EvaluationStatus),
      required: false
    },
    refernceId: {
      type: String,
      required: false
    },
    referredBy:{  type:String,
    required: false,},

    status: {
      type: String,
      enum: Object.values(CustomEnumerator.Status),
      required: true
    },
    createdDate: {
      type: Date,
      required: true,
      default: Date.now
    },
    createdBy: {
      type: String,
      required: true
    },
    lastUpdatedDate: {
      type: Date,
      required: true,
      default: Date.now
    },
    lastUpdatedBy: {
      type: String,
      required: false
    },
  },
  {
    collection: "students",
    timestamps: false,
  }
);

export const zodStudentSchema = z.object({
  tenantId: z.string(),
  trialId: z.string().trim().min(1).optional(),
  courseId: z.string().optional(),
  courseName: z.string().optional(),
  trialMode: z.string().optional(),
  firstName: z.string().min(3),
  lastName: z.string().min(1),
  academicCoach: z.object({
    academicCoachId : z.string()
  }),
  email: z.string().email(),
  gender: z.string(),
  phoneNumber: z.number().min(10),
  whatsappNumber: z.number().min(10).nullable().optional(),
  qualification: z.string(),
  professionalStatus:z.enum([professionalStatus.STUDENT, professionalStatus.FRESHER, professionalStatus.WORKING]),
  degree: z.string(),
  specialization: z.string(),
  institutionName: z.string(),
  ExpGraduationYear: z.number(),
  YearOfCompletion: z.number(),
  CompanyName: z.string(),
  Designation: z.string(),
  Industry: z.string(),
  TotalExperience: z.number(),
  trialClassMode: z.string(),
  trialClassSchedule: z.coerce.date(),
  availableFromTime: z.string(),
  availableToTime: z.string(),
  city: z.string().optional(),
  state: z.string().optional(),
  country: z.string().min(3),
  countryCode: z.string().min(1),
  learningInterest: z.string(),
  numberOfStudents: z.nativeEnum(NumberOfStudents).default(NumberOfStudents.ONE),
 preferredTeacher: z.string().optional(),
 preferredFromTime: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Time must be in 24-hour format HH:MM").optional(),
 preferredToTime: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Time must be in 24-hour format HH:MM").optional(),
 timeZone: z.string().min(1),
 referralSource: z.string().optional(),
  startDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: commonMessages.INVALID_DATE_FORMAT,
  }).transform((val) => new Date(val)).optional(),
  evaluationStatus: z.enum([evaluationStatus.PENDING, evaluationStatus.INPROGRESS, evaluationStatus.COMPLETED]).optional(),
  refernceId: z.string().optional(),
  referredBy:z.string().optional(),
  status: z.enum([appStatus.ACTIVE, appStatus.IN_ACTIVE]),
  createdDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: commonMessages.INVALID_DATE_FORMAT,
  }).transform((val) => new Date(val)).optional(),
  createdBy: z.string(),
  lastUpdatedDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: commonMessages.INVALID_DATE_FORMAT,
  }).transform((val) => new Date(val)).optional(),
  lastUpdatedBy: z.string(),
})



export default mongoose.model<IStudents>("Students", studentSchema);
