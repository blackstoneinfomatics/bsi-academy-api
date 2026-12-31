import { Document, Types } from "mongoose";
import CustomEnumerator, {
  AssignmentStatus,
  BillingCycle,
  BillingStatus,
  PaymentGateway,
  PaymentStatus,
  PaymentType,
  RefundApprovalStatus,
  RefundStatus,
  Status as ModuleStatus,
  SubscriptionInvoiceStatus,
  SubscriptionStatus,
  SubscriptionTrialStatus,
  RoleType,
  PortalType,
  PortalStatus,
  ChatRoomType,
  ChatRoomStatus,
  ChatMessageType,
  ChatSendAccess,
  RequestStatus,
  PortalRequestType,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  PurchaseActivationMode,
  PurchasePaymentStatus,
  PurchaseRequestStatus,
  BackupFormat,
  BackupStatus,
  RecruitmentEmployment,
  RecruitmentExperience,
  RecruitmentPositions,
  RecruitmentTeaching,
  RecruitmentDays,
  RecruitmentInterviewMode,
  RecruitmentInterviewPlatform,
} from "../src/shared/enum";


enum Status {
  ACTIVE = "Active",
  IN_ACTIVE = "Inactive",
  NEW = "New",
}

enum LearningInterest {
  QURAN = "Quran",
  ISLAMIC = "Islamic Studies",
  ARANIC = "Arabic",
}
enum notificationStatus {
  SEEN = "Seen",
  UN_SEEN = "Unseen",
}
enum NumberOfStudents {
  ONE = 1,
  TWO = 2,
  THREE = 3,
  FOUR = 4,
  FIVE = 5,
}
enum PreferredTeacher {
  TEACHER_1 = "Male",
  TEACHER_2 = "Female",
  TEACHER_3 = "Either",
}

enum ReferalResource {
  FRIENDS = "Friend",
  SOCIALMEDIA = "Social Media",
  EMAIL = "E-Mail",
  GOOGLE = "Google",
  OTHER = "Other",
}
enum EvaluationStatus {
  PENDING = "PENDING",
  INPROGRESS = "INPROGRESS",
  COMPLETED = "COMPLETED",
}

export interface IUser extends Document {
  tenantId?: string;
  userId?: string;
  userName: string;
  gender: string;
  email: string;
  password: string;
  role: string[];
  position: string;
  profileImage?: string | null;
  lastLoginDate?: Date;
  country?: string;
  status: Status;
  createdDate?: Date;
  createdBy: string;
  lastUpdatedDate?: Date;
  lastUpdatedBy: string;
}

export interface IUserCreate {
  tenantId?: string;
  userId?: string;
  userName: string;
  gender: string;
  email: string;
  password: string;
  role: string[];
  profileImage?: string | null;
  lastLoginDate?: Date;
  country?: string;
  status: Status;
  createdDate?: Date;
  createdBy: string;
  lastUpdatedDate?: Date;
  lastUpdatedBy: string;
}

export interface IStudents extends Document {
  tenantId: string;
  studentId: string;
  trialId?: string;
  courseId?: string;
  courseName?: string;
  trialMode?: string;
  studentStatus:
    | "pending"
    | "scheduled"
    | "rescheduled"
    | "feedback_pending"
    | "completed";
  firstName: string;
  lastName: string;
  academicCoach: {
    academicCoachId: string;
    name: string;
    role: string;
    email: string;
  };

  email: string;
  gender: string;
  phoneNumber: number;
  whatsappNumber?: number | null;
  city?: string;
  state?: string;
  country: string;
  countryCode: string;
  qualification: string;
  professionalStatus: string;
  degree: string;
  specialization?: string;
  institutionName?: string;
  ExpGraduationYear: number;
  YearOfCompletion: number;
  CompanyName?: string;
  Designation?: string;
  Industry?: string;
  TotalExperience: number;
  trialClassMode: string;
  trialClassSchedule: Date;
  availableFromTime: string;
  availableToTime: string;
  learningInterest: LearningInterest;
  numberOfStudents: NumberOfStudents;
  preferredTeacher?: PreferredTeacher;
  preferredFromTime?: string;
  preferredToTime?: string;
  timeZone: string;
  referralSource?: ReferalResource;
  startDate: Date;
  evaluationStatus?: EvaluationStatus;
  refernceId?: string;
  referredBy?: string;
  status: Status;
  createdDate: Date;
  createdBy: string;
  lastUpdatedDate?: Date;
  lastUpdatedBy: string;
}

export interface IStudentCreate {
  firstName: string;
  tenantId: string;
  trialId?: string;
  courseId?: string;
  courseName?: string;
  trialMode?: string;
  lastName: string;
  academicCoach: {
    academicCoachId: string;
  };
  profilepic?: Buffer;

  email: string;
  gender: string;
  phoneNumber: number;
  whatsappNumber?: number | null;
  qualification: string;
  professionalStatus: string;
  degree: string;
  specialization: string;
  institutionName: string;
  ExpGraduationYear: number;
  YearOfCompletion: number,
  CompanyName: string,
  Designation: string,
  Industry: string,
  TotalExperience: number,
  trialClassMode: string;
  trialClassSchedule: Date;
  availableFromTime: string;
  availableToTime: string;
  city?: string;
  state?: string;
  country: string;
  countryCode: string;
  learningInterest: string;
  numberOfStudents: NumberOfStudents;
  preferredTeacher?: string;
  preferredFromTime?: string;
  preferredToTime?: string;
  timeZone: string;
  referralSource?: string;
  startDate: Date;
  evaluationStatus?: EvaluationStatus;
  refernceId?: string;
  referredBy?: string;
  status: Status;
  createdDate: Date;
  createdBy: string;
  lastUpdatedDate?: Date;
  lastUpdatedBy: string;
}

export interface IUsershiftschedule extends Document {
  tenantId: string;
  academicCoachId: string;
  teacherId: string;
  supervisorId: string;
  employeeId: string;
  name: string;
  email: string;
  role: string;
  position: string;
  workhrs: string;
  startdate: Date;
  enddate: Date;
  fromtime: string;
  totime: string;
  status: string;
  createdDate: Date;
  createdBy: string;
  lastUpdatedDate: Date;
  lastUpdatedBy: string;
}

export interface IUsershiftscheduleCreate {
  tenantId: string;
  academicCoachId: string;
  teacherId: string;
  supervisorId: string;
  employeeId: string;
  name: string;
  email: string;
  role: string;
  workhrs: string;
  startdate: Date;
  enddate: Date;
  fromtime: string;
  totime: string;
  status: string;
  createdDate: Date;
  createdBy: string;
  lastUpdatedDate: Date;
  lastUpdatedBy: string;
}

export interface IMeetingSchedule extends Document {
  tenantId: string;
  academicCoach: {
    academicCoachId: string;
    name: string;
    email: string;
  };
  teacher?: {
    teacherId: string;
    name: string;
    email: string;
  };
  student: {
    studentId: string;
    name: string;
    email: string;
    city: string;
    country: string;
    phonenumber: string;
  };
  trialId: string;
  classStatus: string;
  subject: string;
  meetingLocation: string;
  course: {
    courseId: string;
    courseName: string;
  };
  classType: string;
  meetingType: string;
  meetingLink: string;
  isScheduledMeeting: boolean;
  scheduledStartDate: Date;
  scheduledEndDate: Date;
  scheduledFrom: string;
  scheduledTo: string;
  timeZone: string;
  remainderInMinutes: number;
  description: string;
  meetingStatus: string;
  meetingRoomId?: string;
  meetingStartedAt?: Date;
  meetingEndedAt?: Date;
  studentEmailStatus?: "pending" | "sent" | "failed";
  teacherEmailStatus?: "pending" | "sent" | "failed";
  studentResponse: string;
  status: string;
  createdDate: Date;
  createdBy: string;
  lastUpdatedDate: Date;
  lastUpdatedBy: string;
}

export interface IMeetingScheduleCreate {
  academicCoach: {
    academicCoachId: string;
    name: string;
    email: string;
  };
  teacher: {
    teacherId: string;
    name: string;
    email: string;
  };
  student: {
    studentId: string;
    name: string;
    email: string;
    city: string;
    country: string;
    phonenumber: string;
  };
  trialId: string;
  classStatus: string;
  subject: string;
  meetingLocation: string;
  course: {
    courseId: string;
    courseName: string;
  };
  classType: string;
  meetingType: string;
  meetingLink: string;
  isScheduledMeeting: boolean;
  scheduledStartDate: Date;
  scheduledEndDate: Date;
  scheduledFrom: string;
  scheduledTo: string;
  timeZone: string;
  remainderInMinutes: number;
  description: string;
  meetingStatus: string;
  candidateResponse: string;
  status: string;
  createdDate: Date;
  createdBy: string;
  lastUpdatedDate: Date;
  lastUpdatedBy: string;
}

export interface ICourse extends Document {
  tenantId: string;
  course: {
    courseId?: string;
    courseTitle: string;
    courseDuration: string;
    courseDescription: string;
    courseLevel: string;
  };
  level: string;
  courseName: string;
  status: string;
  createdDate: Date;
  createdBy: string;
  lastUpdatedDate: Date;
  lastUpdatedBy: string;
}

export interface ILevel extends Document {
  tenantId: string;
  courseId: string;
  level: string;
  duration: string;
  description: Buffer;
  createdDate: Date;
  createdBy: string;
}

export interface ILevelCreate {
  courseId: string;
  level: string;
  duration: Buffer;
  description: string;
  createdDate: Date;
  createdBy: string;
}

export interface ICourseCreate {
  course: {
    courseId?: string;
    courseTitle: string;
    courseDuration: string;
    courseDescription: string;
    courseLevel: string;
  };
  level: string;
  courseName: string;
  status: string;
  createdDate: Date;
  createdBy: string;
  lastUpdatedDate: Date;
  lastUpdatedBy: string;
}

export interface IEvaluation extends Document {
  tenantId: string;
  trialId?: string;
  academicCoachId: string;
  student: {
    studentId: string;
    studentRegisterId: string;
    studentFirstName: string;
    studentLastName: string;
    studentEmail: string;
    studentGender: string;
    studentPhone: number;
    studentCity?: string;
    studentCountry: string;
    studentCountryCode: string;
    learningInterest: LearningInterest;
    numberOfStudents: number;
    preferredTeacher: PreferredTeacher;
    preferredFromTime: string;
    preferredToTime: string;
    timeZone: string;
    referralSource: ReferalResource;
    preferredDate: Date;
    evaluationStatus: EvaluationStatus;
    amount?: string;
    currency?: string;
    status: Status;
    createdDate: Date;
    createdBy: string;
  };
  classType: string;
  teacher: {
    teacherId: string;
    teacherName: string;
    teacherEmail: string;
  };
  joiningDate: Date;
  classDay: any;
  startTime: any;
  endTime: any;
  isLanguageLevel: boolean;
  languageLevel: string;
  isReadingLevel: boolean;
  readingLevel?: string;
  isGrammarLevel: boolean;
  grammarLevel: string;
  hours: number;
  subscription: {
    subscriptionId: string;
    subscriptionName: string;
    subscriptionPricePerHr: number;
    subscriptionDays: number;
    subscriptionStartDate: Date;
    subscriptionEndDate: Date;
  };
  planTotalPrice: number;
  classStartDate: Date;
  weeklySlots?: {
    [day: string]: {
      from: string;
      to: string;
    }[];
  };
  classEndDate: Date;
  classStartTime: string;
  classEndTime: string;
  accomplishmentTime?: string;
  studentRate: number;
  expectedFinishingDate: number;
  gardianName: string;
  gardianEmail: string;
  gardianPhone: string;
  gardianCity: string;
  gardianCountry: string;
  gardianTimeZone: string;
  gardianLanguage: string;
  assignedTeacher: string;
  assignedTeacherId: string;
  assignedTeacherEmail: string;
  studentStatus: string;
  classStatus: string;
  comments?: string;
  trialClassStatus?: string;
  trialWorkflowStatus?: "scheduled" | "rescheduled" | "feedback_pending" | "completed";
  assignmentNotes?: string;
  interestStatus?: "interested" | "not_interested" | "need_more_time";
  studentFeedbackStatus?: "pending" | "submitted";
  teacherFeedbackStatus?: "pending" | "submitted";
  invoiceStatus?: string;
  paymentLink: string;
  paymentStatus?: string;
  teacherStatus?: string;
  amount?: string;
  currency?: string;
  status?: string;
  createdDate: Date;
  createdBy?: string;
  updatedDate?: Date;
  updatedBy?: string;
}

export interface IEvaluationCreate {
  trialId?: string;
  academicCoachId: string;
  student: {
    studentId?: string;
    familyId?: string;
    studentRegisterId?: string;
    studentFirstName: string;
    studentLastName: string;
    studentEmail: string;
    studentGender: string;
    studentPhone: number;
    studentCity?: string;
    studentCountry: string;
    studentCountryCode: string;
    learningInterest: LearningInterest;
    numberOfStudents: number;
    preferredTeacher: PreferredTeacher;
    preferredFromTime?: string;
    preferredToTime?: string;
    timeZone: string;
    referralSource: ReferalResource;
    preferredDate?: Date;
    evaluationStatus: any;
    status: Status;
    createdDate: Date;
    createdBy?: string;
  };
  classType: string;
  teacher: {
    teacherId: string;
    teacherName: string;
    teacherEmail: string;
  };
  joiningDate?: Date;
  classDay?: string[];
  startTime?: string[];
  endTime?: string[];
  isLanguageLevel: boolean;
  languageLevel: string;
  isReadingLevel: boolean;
  readingLevel?: string;
  isGrammarLevel: boolean;
  grammarLevel: string;
  hours: number;
  subscription: {
    subscriptionName: string;
  };
  planTotalPrice: number;
  classStartDate: Date;
  classEndDate: Date;
  classStartTime: string;
  weeklySlots?: {
    [day: string]: {
      from: string;
      to: string;
    }[];
  };
  classEndTime: string;
  gardianName: string;
  gardianEmail: string;
  gardianPhone: string;
  gardianCity: string;
  gardianCountry: string;
  gardianTimeZone: string;
  gardianLanguage: string;
  assignedTeacher: string;
  accomplishmentTime?: string;
  studentRate: number;
  studentStatus: string;
  classStatus: string;
  comments?: string;
  trialClassStatus?: string;
  invoiceStatus?: string;
  paymentLink?: string;
  paymentStatus?: string;
  teacherStatus?: string;
  amount?: string;
  currency?: string;
  preferredTrialFromTime?: string;
  preferredTrialToTime?: string;
  preferredTrialDate?: Date;
  status?: string;
  createdDate: Date;
  createdBy?: string;
  updatedDate?: Date;
  updatedBy?: string;
}

export interface ISubscritions extends Document {
  tenantId: string;
  subscriptionName: string;
  subscriptionPricePerHr: number;
  subscriptionDays: number;
  subscriptionStartDate: Date;
  subscriptionEndDate: Date;
  status: string;
  createdDate: Date;
  createdBy: string;
  updatedDate: Date;
  updatedBy: string;
}

export interface IClassSchedule extends Document {
  tenantId: string;
  classId?: string;
  student: {
    id: string;
    studentId: string;
    studentFirstName: string;
    studentLastName: string;
    studentEmail: string;
    gender: string;
    level: string;
    studnetSessionStart: any;
    studnetSessionEnd: any;
  };
  teacher: {
    teacherId: string;
    teacherName: string;
    teacherEmail: string;
    teacherSessionStart: any;
    teacherSessionEnd: any;
  };
  classDay: any;
  package: string;
  preferedTeacher: string;
  course: string;
  totalHourse: number;
  classhour: string;
  amount: string;
  currency: string;
  sessionClassType: string;
  sessionStarttime: string;
  sessionsEndtime: string;
  sessionStatus: string;
  startDate: Date;
  endDate: Date;
  startTime: any;
  endTime: any;
  scheduleStatus: string;
  scheduledStartDate: Date;
  classStatus: string;
  classType: string;
  classLink: string;
  isScheduledMeeting: boolean;
  timeZone: string;
  remainderInMinutes: number;
  description: string;
  meetingStatus: string;
  studentResponse: string;
  status: string;
  createdDate: Date;
  createdBy: string;
  lastUpdatedDate: Date;
  lastUpdatedBy: string;
  teacherAttendee: string;
  studentAttendee: string;
  earnings?: number;
  isSalaryProcessed?: boolean;
}
export type QuestionType =
  | "quiz"
  | "writing"
  | "reading"
  | "image"
  | "wordmatch";
export type ContentType = "text" | "audio" | "image";
export type AnswerType = "choose" | "trueorfalse" | "nooption";
export interface IAdminAssignmentCreate {
  levelId: string;
  levelName: string;
  courseId: string;
  courseName: string;
  assignmentName: string;
  questions: {
    assignmentType: QuestionType;
    questionName: string;
    question: {
      contentType: ContentType;
      question: string | string[] | Buffer;
      answerType: AnswerType;
      options?: string[];
      correctAnswer: string | string[];
    };
  }[];
}
export interface IAdminAssignment extends Document {
  tenantId: string;
  levelId: string;
  levelName: string;
  courseId: string;
  courseName: string;
  assignmentId: string;
  assignmentName: string;
  assignmentType: string;
  questionName: string;
  chooseType?: boolean;
  trueorfalseType?: boolean;
  question?: string;
  options?: string[];
  audioFile?: Buffer;
  uploadFile?: Buffer;
  answerValidation: string;
  createdDate: Date;
  createdBy: string;
  updatedDate: Date;
  updatedBy: string;
}
export interface IClassScheduleCreate {
  classId?: string;
  student: {
    id: string;
    studentId?: string;
    studentFirstName: string;
    studentLastName: string;
    studentEmail: string;
    gender: string;
    level: string;
    studnetSessionStart: any;
    studnetSessionEnd: any;
  };
  teacher: {
    teacherId: string;
    teacherName: string;
    teacherEmail: string;
    teacherSessionStart: any;
    teacherSessionEnd: any;
  };
  classhour: string;
  amount: string;
  currency: string;
  weeklySlots: {
    [day: string]: {
      from: string;
      to: string;
    }[];
  };
  sessionClassType: string;
  sessionStarttime: string;
  sessionsEndtime: string;
  sessionStatus: string;
  classDay: string[];
  classLink: string;
  classStatus: string;
  package: string;
  preferedTeacher: string;
  course: string;
  totalHourse: number;
  startDate: Date;
  endDate: Date;
  startTime: string[];
  endTime: string[];
  scheduleStatus: string;
  teacherAttendee: string;
  studentAttendee: string;
}

export interface IActiveSession extends Document {
  tenantId: string;
  userId: string;
  loginDate: Date;
  isActive: boolean;
  refreshToken?: string;
  accessToken: string;
}

export interface IErrorDetail {
  fileName: string;
  jobId: string;
  email: string;
  error: string;
}

export interface IEmailTemplate {
  tenantId: string;
  templateKey: string;
  templateContent: string;
  status?: keyof typeof CustomEnumerator.Status;
  createdDate?: Date;
  createdBy: string;
  lastUpdatedDate?: Date;
  lastUpdatedBy?: string;
}

export interface MeetingSchedulePayload {
  tenantId: string;
  organizer: { userId: string; name: string; email: string };
  candidates: {
    id: string;
    candidateId: number;
    candidateName: string;
    jobProfilingCandidateDataId?: string;
    email: string;
  }[];
  users?: { userId?: string; userName?: string; email?: string }[];
  subject: string;
  jobId: string;
  jobName: string;
  meetingLocation?: string;
  tenantSettingId?: string;
  externalSourceType?: string;
  externalMeetingReferenceId?: string;
  applicationStatus: string;
  isInterviewScheduled: boolean;
  interviewRoundType?: string;
  isAssessment: boolean;
  assessmentType?: string;
  assessmentTenantSettingId?: string;
  assessmentLink?: string;
  isAiVideoEnabled: boolean;
  keyFocusedArea?: string[];
  additionalDetails?: string;
  isScheduledMeeting: boolean;
  meetingStatus?: string;
  candidateResponse?: string;
  scheduledStartDate?: Date;
  scheduledEndDate?: Date;
  scheduledFrom?: string;
  scheduledTo?: string;
  timeZone?: string;
  remainderInMinutes?: number;
  status: string;
  description?: string;
  meetingLink?: string | null;
  createdBy?: string;
  lastUpdatedBy?: string;
  referenceId?: string;
  referenceType: string;
  remarks?: string;
}

export interface IAlStudents extends Document {
  tenantId: string;
  student: {
    studentId: string;
    studentEmail: string;
    studentPhone: number;
    gender: string;
    course: string;
    package: string;
    city: string;
    country: string;
  };
  profilepic?: Buffer;
  referredBy?: string;
  refernceId?: string;
  level?: string;
  username: string;
  password: string;
  role: string;
  sessionClassType: string;
  startDate: Date;
  endDate: Date;
  status: string;
  createdDate: Date;
  createdBy: string;
  updatedDate: Date;
  updatedBy: string;
}

export interface IAlStudentCreate {
  student: {
    studentId: string;
    studentEmail: string;
    studentPhone: number;
    gender: string;
  };
  profilepic?: Buffer;
  level?: string;
  username: string;
  role: string;
}

export interface IPaymentDetails extends Document {
  tenantId: string;
  userId: string;
  userName: string;
  paymentStatus: string;
  paymentAmount: string;
  paymentResponse: JSON;
  paymentResponseId: string;
  paymentDate?: Date;
  status: string;
  createdDate: Date;
  createdBy: string;
  lastUpdatedDate: Date;
  lastUpdatedBy: string;
}

export interface CreatePaymentDetails {
  userId: string;
  userName: string;
  paymentStatus: string;
  paymentAmount: string;
  paymentResponse: JSON;
  paymentResponseId: string;
  status: string;
  createdDate: Date;
  createdBy: string;
  lastUpdatedDate: Date;
  lastUpdatedBy: string;
}

export interface IAssignment extends Document {
  tenantId: string;
  assignmentId: string;
  studentId: string;
  studentName: string;
  sessionClassType?: string;
  questionName?: string;
  questionType?: string;
  typeofQuestion?: string;
  title: string;
  course?: string;
  groupId?: string;
  assignmentName: string;
  assignedTeacher: string;
  assignedTeacherId: string;
  assignmentType: {
    type:
      | "quiz"
      | "writing"
      | "reading"
      | "image identification"
      | "word match"
      | "reading comprehension";
    name?: string;
  };
  chooseType?: boolean;
  trueorfalseType?: boolean;
  question?: string;
  hasOptions?: boolean;
  options?: {
    optionOne?: string;
    optionTwo?: string;
    optionThree?: string;
    optionFour?: string;
  };
  audioFile?: Buffer;
  uploadFile?: Buffer;
  status: Status;
  createdDate: Date;
  createdBy: string;
  updatedDate: Date;
  updatedBy: string;
  level?: string;
  assignedDate: Date;
  dueDate: Date;
  answer: string;
  answerValidation?: string;
  assignmentStatus: AssignmentStatus;
  commends?: string;
  score: number;
  rating: string;
}
export interface IallAssignment {
  studentId: string;
  studentName: string;
  title: string;
  groupId?: string;
  sessionClassType?: string;
  questionName?: string;
  questionType?: string;
  typeofQuestion?: string;
  assignmentName: string;
  assignedTeacher: string;
  assignedTeacherId: string;
  assignmentType: {
    type:
      | "quiz"
      | "writing"
      | "reading"
      | "image identification"
      | "word match"
      | "reading comprehension";
    name?: string;
  };
  chooseType: boolean;
  trueorfalseType: boolean;
  question?: string;
  hasOptions: boolean;
  options: {
    optionOne?: string;
    optionTwo?: string;
    optionThree?: string;
    optionFour?: string;
  };
  audioFile?: Buffer;
  uploadFile?: Buffer;
  status: string;
  createdDate: Date;
  createdBy: string;
  updatedDate: Date;
  updatedBy: string;
  level: string;
  courses: string;
  assignedDate: Date;
  dueDate: Date;
  assignmentStatus: string;
  commends?: string;
  score: number;
  rating: string;
}
export interface IAssignmentCreate {
  studentId?: string;
  studentName: string;
  sessionClassType: string;
  questionName?: string;
  questionType?: string;
  typeofQuestion?: string;
  title: string;
  groupId?: string;
  assignmentName: string;
  assignedTeacher?: string;
  assignmentType: {
    type:
      | "quiz"
      | "writing"
      | "reading"
      | "image identification"
      | "word match";
    name?: string;
  };
  chooseType: boolean;
  trueorfalseType: boolean;
  question?: string;
  hasOptions: boolean;
  options: {
    optionOne?: string;
    optionTwo?: string;
    optionThree?: string;
    optionFour?: string;
  };
  audioFile?: Buffer;
  uploadFile?: Buffer;
  status: string;
  createdDate: Date;
  createdBy: string;
  updatedDate: Date;
  updatedBy: string;
  level: string;
  courses: string;
  assignedDate?: Date;
  dueDate?: Date;
  answer: string;
  answerValidation?: string;
  assignmentStatus: string;
  commends?: string;
  score: number;
  rating: string;
}
export interface IStudentInvoice extends Document {
  tenantId: string;
  student: {
    studentId: string;
    studentName: string;
    studentEmail: string;
    studentPhone: string;
    country: string;
    city: string;
  };
  evaluationData: any;
  paymentDate?: Date;
  courseName: string;
  amount: number;
  packageType: string;
  itemDescription: string;
  duration: string;
  rate: string;
  description: string;
  attachFile?: Buffer;
  dueDate?: string;
  invoiceStatus: string;
  paymentStatus: string;

  status: string;
  createdDate?: string;
  createdBy: string;
  lastUpdatedDate?: string;
  lastUpdatedBy: string;
  invoiceNumber?: number; // <-- Added this line
}

export interface IMessageCreate {
  sender: string;
  receiver: string;
  roomId: string;
  student?: {
    // <-- Made student optional
    studentId: string;
    studentFirstName: string;
    studentLastName: string;
    studentEmail: string;
  };
  supervisor?: {
    supervisorId: string;
    supervisorFirstName: string;
    supervisorLastName: string;
    supervisorEmail: string;
  };
  teacher: {
    teacherId: string;
    teacherName: string;
    teacherEmail: string;
  };
  timeZone: string;
  status: string;
  message: string;
  assigments?: string;
  createdDate: Date;
  createdBy: string;
  updatedDate: Date;
  updatedBy: string;
  attachmentsType: {
    fileName: string;
    fileType: string;
    fileUrl: string;
  }[];
  group: {
    groupId: string;
    groupName: string;
    members: {
      userId: string;
      userName: string;
    }[];
  }[];
}

export interface IMessage extends Document {
  tenantId: string;
  roomId: string; // Identifier for the chat room
  student: {
    studentId: string; // Unique identifier for the student
    studentFirstName: string; // Student's first name
    studentLastName: string; // Student's last name
    studentEmail: string; // Student's email address
  };
  supervisor: {
    supervisorId: string; // Unique identifier for the student
    supervisorFirstName: string; // Student's first name
    supervisorLastName: string; // Student's last name
    supervisorEmail: string; // Student's email address
  };
  teacher: {
    teacherId: string; // Unique identifier for the teacher
    teacherName: string; // Teacher's full name
    teacherEmail: string; // Teacher's email address
  };
  message: string; // The content of the message
  attachmentsType: {
    fileName: string;
    fileType: string;
    fileUrl: string;
  }[];
  sender: string;
  status: string;
  timeZone: string;
  receiver: string;
  createdDate: Date; // Timestamp when the message was created
  createdBy: string; // Identifier of the user who created the message
  updatedDate: Date; // Timestamp when the message was last updated
  updatedBy: string; // Identifier of the user who last updated the message
  group: {
    groupId: string;
    groupName: string;
    members: {
      userId: string;
      userName: string;
    }[];
  }[];
}

export interface IFeedbackCreate {
  sessionId?: string;
  student?: {
    studentId?: string;
    studentFirstName?: string;
    studentLastName?: string;
    studentEmail?: string;
  };
  supervisor?: {
    supervisorId?: string;
    supervisorFirstName?: string;
    supervisorLastName?: string;
    supervisorEmail?: string;
  };
  teacher?: {
    teacherId?: string;
    teacherName?: string;
    teacherEmail?: string;
  };
  classDay?: string;
  preferedTeacher?: string;
  feedbackmessage?: string;

  course?: {
    courseId?: string; // Ensure a valid course ID
    courseName?: string;
  };

  startDate: Date;
  endDate: Date;
  startTime?: string;
  endTime?: string;

  level?: number;

  teacherRatings?: {
    // ✅ Made optional
    listeningAbility?: number;
    readingAbility?: number;
    overallPerformance?: number;
    communicationConcentration?: number;
  };

  studentsRating?: {
    // ✅ Made optional
    classUnderstanding?: number;
    engagement?: number;
    homeworkCompletion?: number;
  };

  supervisorRating?: {
    // ✅ Made optional
    knowledgeofstudentsandcontent?: number;
    assessmentofstudents?: number;
    communicationandcollaboration?: number;
    professionalism?: number;
  };

  createdDate?: Date; // ✅ Made optional if handled in backend
  createdBy?: string; // ✅ Made optional if handled in backend
  lastUpdatedDate?: Date; // ✅ Made optional
  lastUpdatedBy?: string;
}

export interface IFeedback extends Document {
  tenantId: string;
  sessionId?: string;
  student?: {
    studentId?: string;
    studentFirstName?: string;
    studentLastName?: string;
    studentEmail?: string;
  };
  supervisor?: {
    supervisorId?: string;
    supervisorFirstName?: string;
    supervisorLastName?: string;
    supervisorEmail?: string;
  };
  supervisorRating?: {
    knowledgeofstudentsandcontent?: number;
    assessmentofstudents?: number;
    professionalism?: number;
    communicationandcollaboration?: number;
  };
  teacher?: {
    teacherId?: string;
    teacherName?: string;
    teacherEmail?: string;
  };
  classDay?: string[];
  preferedTeacher: string;
  feedbackmessage?: string;

  course: {
    courseId?: string;
    courseName: string;
  };

  startDate: Date;
  endDate: Date;
  startTime?: string[];
  endTime?: string[];

  // ✅ NEW: Student Level
  level: number;

  // ✅ NEW: Ratings for Teacher Assessment
  teacherRatings: {
    listeningAbility?: number;
    readingAbility?: number;
    overallPerformance?: number;
    communicationConcentration?: number;
  };

  // ✅ NEW: Student-Specific Ratings
  studentsRating: {
    classUnderstanding?: number;
    engagement?: number;
    homeworkCompletion?: number;
  };

  createdDate: Date;
  createdBy: string;
  lastUpdatedDate: Date;
  lastUpdatedBy?: string;
}

export interface ISupervisorFeedbackCreate {
  tenantId?: string;
  sessionId?: string;
  student?: {
    studentId?: string;
    studentFirstName?: string;
    studentLastName?: string;
    studentEmail?: string;
  };
  supervisor?: {
    supervisorId?: string;
    supervisorFirstName?: string;
    supervisorLastName?: string;
    supervisorEmail?: string;
  };
  teacher?: {
    teacherId?: string;
    teacherName?: string;
    teacherEmail?: string;
  };
  classDay?: string;
  preferedTeacher?: string;
  feedbackmessage?: string;

  course?: {
    courseId?: string; // Ensure a valid course ID
    courseName?: string;
  };

  startDate: Date;
  endDate: Date;
  startTime?: string;
  endTime?: string;

  level?: number;

  teacherRatings?: {
    // ✅ Made optional
    listeningAbility?: number;
    readingAbility?: number;
    overallPerformance?: number;
    communicationConcentration?: number; // ✅ Added new field
  };

  studentsRating?: {
    // ✅ Made optional
    classUnderstanding?: number;
    engagement?: number;
    homeworkCompletion?: number;
  };

  supervisorRating?: {
    // ✅ Made optional
    knowledgeofstudentsandcontent?: number;
    assessmentofstudents?: number;
    communicationandcollaboration?: number;
    professionalism?: number;
  };

  createdDate?: Date; // ✅ Made optional if handled in backend
  createdBy?: string; // ✅ Made optional if handled in backend
  lastUpdatedDate?: Date; // ✅ Made optional
  lastUpdatedBy?: string;
}

export interface ISuperviosrFeedback extends Document {
  tenantId: string;
  sessionId?: string;
  student?: {
    studentId?: string;
    studentFirstName?: string;
    studentLastName?: string;
    studentEmail?: string;
  };
  supervisorRating?: {
    knowledgeofstudentsandcontent?: number;
    assessmentofstudents?: number;
    communicationandcollaboration?: number;
    professionalism?: number;
  };
  teacher?: {
    teacherId?: string;
    teacherName?: string;
    teacherEmail?: string;
  };
  classDay?: string[];
  preferedTeacher: string;
  feedbackmessage?: string;

  course: {
    courseId?: string;
    courseName: string;
  };

  startDate: Date;
  endDate: Date;
  startTime?: string[];
  endTime?: string[];

  // ✅ NEW: Student Level
  level: number;

  // ✅ NEW: Ratings for Teacher Assessment
  teacherRatings: {
    listeningAbility?: number;
    readingAbility?: number;
    overallPerformance?: number;
    communicationConcentration?: number;
  };

  // ✅ NEW: Student-Specific Ratings
  studentsRating: {
    classUnderstanding?: number;
    engagement?: number;
    homeworkCompletion?: number;
  };

  createdDate: Date;
  createdBy: string;
  lastUpdatedDate: Date;
  lastUpdatedBy?: string;
}

export interface IRecruitment extends Document {
  applicationStatus: string;
  tenantId: string;
  candidateId: string;
  candidateFirstName: string;
  candidateLastName: string;
  supervisor: {
    supervisorId: string;
    supervisorName: string;
    supervisorEmail: string;
    supervisorRole: string;
  };
  gender?: string;
  dateOfBirth?: Date;
  address?: string;
  highestQualification?: string;
  specialization?: string;
  university?: string;
  completionYear?: number;
  experienceType?: RecruitmentExperience;
  teachingExperience?: number;
  previousInstitutionName?: string;
  previousDesignation?: string;
  technicalSkills?: string[];
  teachingSkills?: string[];
  languages?: string[];
  teachingMode?: RecruitmentTeaching[];
  employmentType?: RecruitmentEmployment;
  availableWorkingDays?: RecruitmentDays[];
  currentSalary?: number;
  joiningAvailability?: string;
  applicationDate: Date;
  candidateEmail: string;
  candidatePhoneNumber: number;
  candidateCountry?: string;
  candidateCity?: string;
  positionApplied?: string;
  position?: RecruitmentPositions;
  currency?: string;
  expectedSalary: number;
  salaryType?: string;
  InterviewRemarks?: string;
  preferedWorkingHours?: string;
  uploadResume?: Buffer;
  

  status: string;
  createdDate: Date;
  createdBy: string;
  createdByRole?: string[];
  updatedDate?: Date;
  updatedBy?: string;
  updatedByRole?: string[];
  shortlistedBy?: string;
  shortlistedByRole?: string[];
  shortlistedAt?: Date;
  rejectedBy?: string;
  rejectedByRole?: string[];
  rejectedAt?: Date;
  approvedBy?: string;
  approvedByRole?: string[];
  approvedAt?: Date;
  changeHistory: IRecruitmentFieldChange[];
}

export interface IRecruitmentFieldChange {
  field: string;
  oldValue?: unknown;
  newValue?: unknown;
  changedBy: string;
  changedByRole?: string[];
  changedAt: Date;
}

export interface IRecruitmentCreate {
  tenantId: string;
  candidateId: string;
  supervisor: {
    supervisorId?: string;
    supervisorName?: string;
    supervisorEmail?: string;
    supervisorRole?: string;
  };
  candidateFirstName: string;
  candidateLastName: string;
  gender?: string;
  dateOfBirth?: Date;
  address?: string;
  highestQualification?: string;
  specialization?: string;
  university?: string;
  completionYear?: number;
  experienceType?: RecruitmentExperience;
  teachingExperience?: number;
  previousInstitutionName?: string;
  previousDesignation?: string;
  technicalSkills?: string[];
  teachingSkills?: string[];
  languages?: string[];
  employmentType?: RecruitmentEmployment;
  teachingMode?: RecruitmentTeaching[];
  availableWorkingDays?: RecruitmentDays[];
  currentSalary?: number;
  joiningAvailability?: string;
  applicationDate: Date;
  candidateEmail: string;
  candidatePhoneNumber: number;
  candidateCountry?: string;
  candidateCity?: string;
  positionApplied?: string;
  position?: RecruitmentPositions;
  currency?: string;
  expectedSalary: number;
  salaryType?: string;
  InterviewRemarks?: string;
  preferedWorkingHours?: string;
  uploadResume?: any;
  applicationStatus?: string;
  level?: string;
  quranReading?: string;
  tajweed?: string;
  arabicWriting?: string;
  arabicSpeaking?: string;
  englishSpeaking?: string;
  preferedWorkingDays?: string;
  overallRating?: number;
  professionalExperience?: {
    jobRole?: string;
    organizationName?: string;
    jobLocation?: string;
    fromDate?: Date;
    toDate?: Date;
    jobDescription?: string;
  }[];
  skills?: string;
  status?: string;
  createdDate: Date;
  createdBy: string;
  createdByRole?: string[];
  updatedDate?: Date;
  updatedBy?: string;
  updatedByRole?: string[];
}

export interface IRecruitmentInterviewSchedule extends Document {
  recruitmentId: Types.ObjectId;
  tenantId: string;
  candidateFirstName: string;
  position?: RecruitmentPositions;
  teachingExperience?: number;
  interviewDate: Date;
  interviewTime: string;
  previousInterviewDate?: Date;
  previousInterviewTime?: string;
  rescheduleReason?: string;
  createdBy?: string;
  interviewMode: RecruitmentInterviewMode;
  interviewPlatform?: RecruitmentInterviewPlatform;
  interviewmeetinglink: string;
}

export interface ITeacher {
  teacherId?: string;
  teacherName?: string;
  teacherEmail?: string;
  attendee?: string;
}
export interface IStudentMeeting {
  studentId?: string;
  studentName?: string;
  studentEmail?: string;
  attendee?: string;
}
export interface IAdminMeet {
  adminId?: string;
  adminName?: string;
  adminEmail?: string;
  attendee?: string;
}
export interface IOrganizer {
  organizerId?: string;
  organizerName?: string;
  organizerEmail?: string;
  role?: "teacher" | "student" | "admin" | "supervisor" | "academiccoach";
  attendanceStatus?: "present" | "absent";
  minutesAttended?: number;
}
// ✅ New unified participant interface
export interface IParticipant {
  participantId?: string;
  participantName?: string;
  participantEmail?: string;
  role: "teacher" | "student" | "admin" | "supervisor" | "academiccoach";
  attendee?: string;
  attendanceStatus?: "present" | "absent";
  minutesAttended?: number;
}

export interface IMeetingCreate {
  tenantId: string;
  meetingName: string;
  meetingId: string;
  selectedDate: Date;
  startTime: string;
  endTime: string;
  organizer?: IOrganizer;
  participants?: IParticipant[];
  description: string;
  meetingminutes?: string;
  duration?: string;
  status: string;
  meetingStatus: string;
  createdDate: Date;
  createdBy: string;
  updatedDate?: Date;
  updatedBy?: string;
}

export interface IMeeting extends Document {
  tenantId: string;
  meetingName: string;
  meetingId: string;
  teacher: ITeacher[];
  organizer?: IOrganizer;
  selectedDate: Date;
  startTime: string;
  endTime: string;
  participants?: IParticipant[];
  description: string;
  status: string;
  meetingStatus: string;
  meetingminutes?: string;
  duration?: string;
  createdDate: Date;
  createdBy: string;
  updatedDate?: Date;
  updatedBy?: string;
}

// export interface INotification {
//   messages?: string;
//   isRead?: boolean;
//   senderId: string;
//   senderName: string;
//   senderEmail: string;
//   receiverId: string;
//   receiverName: string;
//   receiverEmail: string;
//   notificationType?: string;
//   notificationStatus?: string;
//   status: string;
//   createdDate: Date;
//   createdBy: string;
//   updatedDate?: Date;
//   updatedBy?: string;
// }

// export interface INotification extends Document {
//   tenantId: string;
//   messages?: string;
//   isRead?: boolean;
//   senderId: string;
//   senderName: string;
//   senderEmail: string;
//   receiverId: string;
//   receiverName: string;
//   receiverEmail: string;
//   notificationType?: string;
//   notificationStatus?: string;
//   status: string;
//   createdDate: Date;
//   createdBy: string;
//   updatedDate?: Date;
//   updatedBy?: string;
// }


export interface INotification extends Document {
  /** Legacy tenant field retained for pre-tenant-split notification records. */
  tenantId?: string;
  senderTenantId: string;
  receiverTenantId: string;
  title?: string;
  requestId?: string;
  messages: string;
  senderId: string;
  senderName?: string;
  senderEmail?: string;
  receiverId: string;
  receiverName?: string;
  receiverEmail?: string;
  notificationType: string;
  notificationStatus?: string;
  isRead: boolean;
  readAt?: Date;
  actionUrl?: string;
  metadata?: Record<string, unknown>;
  status?: string;
  createdDate?: Date;
  createdBy?: string;
  updatedDate?: Date;
  updatedBy?: string;
}


export interface IOtherEmployee extends Document {
  tenantId: string;
  employeeId?: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: number;
  nationality: string;
  country: string;
  city: string;
  dateOfBirth: string;
  gender: string;
  residentialAddress?: string;
  higherQualification: string;
  skills?: string;
  universityName?: string;
  previousJob?: string;
  experience?: string;
  bankName?: string;
  accountNumber?: number;
  bankCode?: string;
  passportNumber?: string;
  languagesKnown: string;
  emergencyContactNumber?: number;
  emergencyContact?: string;
  idType?: string;
  idProof?: string;
  educationalCertificate?: string;
  experienceCertificate?: string;
  governmentIdProof?: string;
  addressProof?: string;
  bankDetails?: string;
  maritalStatus?: string;
  bloodGroup?: string;
  employmentType?: string;
  salaryType?: string;
  relationshipWithEmployee?: string;
  address: string;
  designation: string;
  department: string;
  preferedWorkingHours: number;
  preferedShiftFrom: string;
  preferedShiftTo: string;
  comments: string;
  profileImage?: string;
  applicationDate: Date;
  currency?: string;
  expectedSalary: number;
  applicationStatus: string;
  preferedWorkingDays: string;
  resume?: string | Buffer;
  status: string;
  createdDate: Date;
  createdBy: string;
  updatedDate: Date;
  updatedBy: string;
}

export interface IOtherEmployeeCreate {
  tenantId: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: number;
  nationality: string;
  country: string;
  city: string;
  dateOfBirth: string;
  gender: string;
  higherQualification: string;
  skills?: string;
  experience?: number;
  accountNumber?: number;
  languagesKnown: string;
  emergencyContactNumber?: number;
  emergencyContact?: string;
  idType?: string;
  idProof?: string;
  educationalCertificate?: string;
  experienceCertificate?: string;
  governmentIdProof?: string;
  addressProof?: string;
  bankDetails?: string;
  maritalStatus?: string;
  bloodGroup?: string;
  employmentType?: string;
  salaryType?: string;
  address: string;
  designation: string;
  department: string;
  preferedWorkingHours: number;
  preferedShiftFrom: string;
  preferedShiftTo: string;
  comments: string;
  profileImage?: string;
  applicationDate: Date;
  expectedSalary: number;
  applicationStatus: string;
  preferedWorkingDays?: string;
  resume?: string;
  status: string;
}

export interface IAdminMeetingCreate {
  meetingName: string;
  tenantId: string;
  meetingId?: string;
  admin?: {
    adminId?: string;
    adminName?: string;
    adminEmail?: string;
    adminRole?: string;
  };
  selectedDate: Date;
  startTime: string;
  endTime: string;
  teacher: {
    teacherId: string;
    teacherName: string;
    teacherEmail: string;
  }[]; // <-- ✅ MUST be an array of teacher objects
  participants?: IParticipant[];
  description: string;
  status: string;
  meetingStatus?: string;
  createdDate?: Date;
  createdBy: string;
  updatedDate?: Date;
  updatedBy?: string;
}

export interface IAdminMeeting extends Document {
  tenantId: string;
  meetingName: string;
  meetingId: string;
  admin: {
    adminId?: string;
    adminName?: string;
    adminEmail?: string;
    adminRole?: string;
  };
  selectedDate: Date;
  startTime: any;
  endTime: any;
  teacher: string[];
  participants?: IParticipant[];
  description: string;
  status: string;
  meetingStatus: string;
  createdDate: Date;
  createdBy: string;
  updatedDate?: Date;
  updatedBy?: string;
}
export interface RealTimeMessageCreate {
  messages: string;
  isRead: boolean;
  senderId: string;
  senderName: string;
  senderEmail?: string;
  receiverId: string;
  receiverName: string;
  receiverEmail?: string;
  notificationStatus: notificationStatus;
  status?: string;
  createdDate?: Date;
  createdBy?: string;
  updatedDate?: Date;
  updatedBy?: string;
}

export interface RealTimeMessage extends Document {
  tenantId: string;
  messages: string;
  isRead: boolean;
  senderId: string;
  senderName: string;
  senderEmail?: string;
  receiverId: string;
  receiverName: string;
  receiverEmail?: string;
  notificationStatus: notificationStatus;
  status?: string;
  createdDate?: Date;
  createdBy?: string;
  updatedDate?: Date;
  updatedBy?: string;
}

export interface IEmpwages extends Document {
  tenantId: string;
  employeeId: string;
  employeeName: string;
  classType: {
    className: string;
    hoursMins: string;
    rate: string;
    currency: string;
  };
  status: string;
  createdDate: Date;
  createdBy: string;
  updatedDate: Date;
  updatedBy: string;
}

export interface IEmpwagesCreate {
  employeeId: string;
  employeeName: string;
  classType: {
    className: string;
    hoursMins: string;
    rate: string;
    currency: string;
  };
  status: string;
  createdDate: Date;
  createdBy: string;
  updatedDate: Date;
  updatedBy: string;
}

export interface IExpense extends Document {
  tenantId: string;
  paymentDate: string;
  expenseType: string;
  amount: string;
  category: string;
  paymentMethod: string;
  status: string;
  createdDate: Date;
  createdBy: string;
  updatedDate: Date;
  updatedBy: string;
}

export interface IExpenseCreate {
  employeeId: string;
  employeeName: string;
  classType: {
    className: string;
    hoursMins: string;
    rate: string;
    currency: string;
  };
  status: string;
  createdDate: Date;
  createdBy: string;
  updatedDate: Date;
  updatedBy: string;
}

export interface IKnowledgeBase extends Document {
  tenantId: string;
  courseName: string;
  subjectTitle: string;
  uploadedFormat: string;
  uploadedFile: String;
  status: string;
  createdDate: Date;
  createdBy: string;
  updatedDate: Date;
  updatedBy: string;
}

export interface IKnowledgeBaseCreate {
  courseName: string;
  subjectTitle: string;
  uploadedFormat: string;
  uploadedFile: any;
  status: string;
  createdDate: Date;
  createdBy: string;
  updatedDate: Date;
  updatedBy: string;
}

export interface IAccessModel {
  employeeId: string;
  employeeName: string;
  contact: string;
  designation: string[];
  dateOfJoining?: Date; // Format: 'DD/MM/YYYY'
  roleAccess?: {
    admin?: boolean;
    adminmodules?: {
      dashboard?: { read?: boolean; write?: boolean; delete?: boolean };
      evaluation?: { read?: boolean; write?: boolean; delete?: boolean };
      students?: { read?: boolean; write?: boolean; delete?: boolean };
      employees?: { read?: boolean; write?: boolean; delete?: boolean };
      courses?: { read?: boolean; write?: boolean; delete?: boolean };
      meetings?: { read?: boolean; write?: boolean; delete?: boolean };

      classes?: { read?: boolean; write?: boolean; delete?: boolean };
      finance?: { read?: boolean; write?: boolean; delete?: boolean };
      analytics?: { read?: boolean; write?: boolean; delete?: boolean };
      messages?: { read?: boolean; write?: boolean; delete?: boolean };
      settings?: { read?: boolean; write?: boolean; delete?: boolean };
    };
    academicCoach?: boolean;
    academicmodules?: {
      dashboard?: { read?: boolean; write?: boolean; delete?: boolean };
      trialmanagement?: { read?: boolean; write?: boolean; delete?: boolean };
      schedule?: { read?: boolean; write?: boolean; delete?: boolean };
      managestudents?: { read?: boolean; write?: boolean; delete?: boolean };
      manageteachers?: { read?: boolean; write?: boolean; delete?: boolean };
      messages?: { read?: boolean; write?: boolean; delete?: boolean };
      support?: { read?: boolean; write?: boolean; delete?: boolean };
    };
    supervisor?: boolean;
    supervisormodules?: {
      dashboard?: { read?: boolean; write?: boolean; delete?: boolean };
      recruitment?: { read?: boolean; write?: boolean; delete?: boolean };
      meetingandtraining?: {
        read?: boolean;
        write?: boolean;
        delete?: boolean;
      };
      teachers?: { read: boolean; write?: boolean; delete?: boolean };
      messages?: { read?: boolean; write?: boolean; delete?: boolean };
      support?: { read?: boolean; write?: boolean; delete?: boolean };
    };
    student?: boolean;
    studentmodules?: {
      dashboard?: { read?: boolean; write?: boolean; delete?: boolean };
      classes?: { read?: boolean; write?: boolean; delete?: boolean };
      assignments?: { read: boolean; write?: boolean; delete?: boolean };
      payments?: { read?: boolean; write?: boolean; delete?: boolean };
      knowledgebase?: { read?: boolean; write?: boolean; delete?: boolean };
      messages?: { read?: boolean; write?: boolean; delete?: boolean };
      support?: { read?: boolean; write?: boolean; delete?: boolean };
    };
    teacher?: boolean;
    teachermodules?: {
      dashboard?: { read?: boolean; write?: boolean; delete?: boolean };
      meeting?: { read?: boolean; write?: boolean; delete?: boolean };
      schedule?: { read?: boolean; write?: boolean; delete?: boolean };
      liveclass?: { read?: boolean; write?: boolean; delete?: boolean };
      assignment?: { read?: boolean; write?: boolean; delete?: boolean };
      messages?: { read?: boolean; write?: boolean; delete?: boolean };
      analytics?: { read?: boolean; write?: boolean; delete?: boolean };
      support?: { read?: boolean; write?: boolean; delete?: boolean };
    };
  };
}

export interface IAccessModel extends Document {
  tenantId: string;
  employeeId: string;
  employeeName: string;
  contact: string;
  designation: string[];
  dateOfJoining?: Date; // Format: 'DD/MM/YYYY'
  roleAccess?: {
    admin?: boolean;
    adminmodules?: {
      dashboard?: { read?: boolean; write?: boolean; delete?: boolean };
      evaluation?: { read?: boolean; write?: boolean; delete?: boolean };
      students?: { read?: boolean; write?: boolean; delete?: boolean };
      employees?: { read?: boolean; write?: boolean; delete?: boolean };
      courses?: { read?: boolean; write?: boolean; delete?: boolean };
      meetings?: { read?: boolean; write?: boolean; delete?: boolean };
      classes?: { read?: boolean; write?: boolean; delete?: boolean };
      finance?: { read?: boolean; write?: boolean; delete?: boolean };
      analytics?: { read?: boolean; write?: boolean; delete?: boolean };
      messages?: { read?: boolean; write?: boolean; delete?: boolean };
      settings?: { read?: boolean; write?: boolean; delete?: boolean };
    };
    academicCoach?: boolean;
    academicmodules?: {
      dashboard?: { read?: boolean; write?: boolean; delete?: boolean };
      trialmanagement?: { read?: boolean; write?: boolean; delete?: boolean };
      schedule?: { read?: boolean; write?: boolean; delete?: boolean };
      managestudents?: { read?: boolean; write?: boolean; delete?: boolean };
      manageteachers?: { read?: boolean; write?: boolean; delete?: boolean };
      messages?: { read?: boolean; write?: boolean; delete?: boolean };
      support?: { read?: boolean; write?: boolean; delete?: boolean };
    };
    supervisor?: boolean;
    supervisormodules?: {
      dashboard?: { read?: boolean; write?: boolean; delete?: boolean };
      recruitment?: { read?: boolean; write?: boolean; delete?: boolean };
      meetingandtraining?: {
        read?: boolean;
        write?: boolean;
        delete?: boolean;
      };
      teachers?: { read: boolean; write?: boolean; delete?: boolean };
      messages?: { read?: boolean; write?: boolean; delete?: boolean };
      support?: { read?: boolean; write?: boolean; delete?: boolean };
    };
    student?: boolean;
    studentmodules?: {
      dashboard?: { read?: boolean; write?: boolean; delete?: boolean };
      classes?: { read?: boolean; write?: boolean; delete?: boolean };
      assignments?: { read: boolean; write?: boolean; delete?: boolean };
      payments?: { read?: boolean; write?: boolean; delete?: boolean };
      knowledgebase?: { read?: boolean; write?: boolean; delete?: boolean };
      messages?: { read?: boolean; write?: boolean; delete?: boolean };

      support?: { read?: boolean; write?: boolean; delete?: boolean };
    };
    teacher?: boolean;
    teachermodules?: {
      dashboard?: { read?: boolean; write?: boolean; delete?: boolean };
      meeting?: { read?: boolean; write?: boolean; delete?: boolean };
      schedule?: { read?: boolean; write?: boolean; delete?: boolean };
      liveclass?: { read?: boolean; write?: boolean; delete?: boolean };
      assignment?: { read?: boolean; write?: boolean; delete?: boolean };
      messages?: { read?: boolean; write?: boolean; delete?: boolean };
      analytics?: { read?: boolean; write?: boolean; delete?: boolean };
      support?: { read?: boolean; write?: boolean; delete?: boolean };
    };
  };

  status: string;
  createdDate: Date;
  createdBy: string;
  updatedDate?: Date;
  updatedBy?: string;
}

export interface ISalarywages extends Document {
  tenantId: string;
  employeeId: string;
  employeeName: string;
  employeeMail: string;
  phone: number;
  designation: string;
  salaryAmount: number;
  deductionAmount: number;
  balanceAmount: number;
  paymentDate: Date;
  paymentStatus: string;
  commands?: string;
  description?: string;
  paymentMethod: string;
  status: string;
  createdDate: Date;
  createdBy: string;
  updatedDate: Date;
  updatedBy: string;
  isSalaryProcessed?: boolean;
  salarySource?: string;
  attendanceDate?: string;
}

export interface ISalarywagesCreate {
  employeeId: string;
  employeeName: string;
  employeeMail: string;
  phone: number;
  designation: string;
  salaryAmount: number;
  deductionAmount: number;
  balanceAmount: number;
  paymentDate: Date;
  paymentStatus: string;
  commands?: string;
  description?: string;
  paymentMethod: string;
  status: string;
  createdDate: Date;
  createdBy: string;
  updatedDate: Date;
  updatedBy: string;
  salarySource?: string;
  attendanceDate?: string;
}

export interface IPackage extends Document {
  tenantId: string;
  packageName: string;
  costPerHour: string;
  categories: {
    [category: string]: string[]; // Key: "Academics", Value: ["E-certificate", ...]
  };
  descriptionPoint: string;
  status: string;
  createdDate: Date;
  createdBy: string;
  updatedDate: Date;
  updatedBy: string;
}

export interface IPackageCreate {
  packageName: string;
  costPerHour: string;
  categories: {
    [category: string]: string[];
  };
  descriptionPoint: string;
  status: string;
  createdDate: Date;
  createdBy: string;
  updatedDate: Date;
  updatedBy: string;
}
export interface ILeaveAttachment {
  fileName: string;
  fileUrl: string;
  mimeType: string;
}

export interface ILeaveRequestCreate {
  requestId?: string;
  employeeId: string;
  name: string;
  role: string;
  fromDate: Date;
  toDate: Date;
  leaveType: string;
  leaveStatus: string;
  deductionDays?: number;
  approvedDays: number;
  approvedId?: string;
  approvedName?: string;
  approvedAt?: Date;
  rejectedId?: string;
  rejectedName?: string;
  rejectedAt?: Date;
  reason: string;
  updatedLeave?: string;
  sickLeaveCount: number;
  casualLeaveCount: number;
  paidLeaveCount: number;
  status?: string;
  createdDate?: Date;
  createdBy?: string;
  updatedDate?: Date;
  updatedBy?: string;
  attachments?: ILeaveAttachment[];
}

export interface ILeaveRequest extends Document {
  requestId?: string;
  tenantId: string;
  employeeId: string;
  name: string;
  role: string;
  fromDate: Date;
  toDate: Date;
  leaveType: string;
  leaveStatus: string;
  deductionDays?: number;
  approvedDays: number;
  approvedId?: string;
  approvedName?: string;
  approvedAt?: Date;
  rejectedId?: string;
  rejectedName?: string;
  rejectedAt?: Date;
  reason: string;
  updatedLeave?: string;
  sickLeaveCount: number;
  casualLeaveCount: number;
  paidLeaveCount: number;
  status?: string;
  createdDate?: Date;
  createdBy?: string;
  updatedDate?: Date;
  updatedBy?: string;
  attachments?: ILeaveAttachment[];
}

export interface IleaveSummary {
  requestId?: string;
  name: string;
  role: string;
  fromDate: Date;
  toDate: Date;
  leaveType: string;
  leaveStatus: string;
  leavesTaken: string;
  remainingLeaves: string;
  approvedId?: string;
  approvedName?: string;
  approvedAt?: Date;
  rejectedId?: string;
  rejectedName?: string;
  rejectedAt?: Date;
  reason: string;
  updatedLeave?: string;
  status?: string;
  createdDate?: Date;
  createdBy?: string;
  updatedDate?: Date;
  updatedBy?: string;
  approvedDays: number;
  deductionDays: number;
  attachments?: ILeaveAttachment[];
}

export interface IleaveSummary extends Document {
  requestId?: string;
  tenantId: string;
  employeeId: any;
  name: string;
  role: string;
  fromDate: Date;
  toDate: Date;
  leaveType: string;
  leaveStatus: string;
  leavesTaken: string;
  remainingLeaves: string;
  approvedId?: string;
  approvedName?: string;
  approvedAt?: Date;
  rejectedId?: string;
  rejectedName?: string;
  rejectedAt?: Date;
  reason: string;
  updatedLeave?: string;
  status?: string;
  createdDate?: Date;
  createdBy?: string;
  updatedDate?: Date;
  updatedBy?: string;
  approvedDays: number;
  deductionDays: number;
  attachments?: ILeaveAttachment[];
}

export interface TeacherTimeSlots {
  name: string;
  position?: string;
  from: string;
  to: string;
  isStatus: boolean;
}

export interface TeacherAvaliableSlots extends Document {
  tenantId: string;
  date: string;
  teacherId: string;
  position: string;
  name: string;
  from: string;
  to: string;
  isStatus: boolean;
  createdDate?: Date;
}

export interface IParticipants {
  studentId?: string;
  studentName?: string;
  studentEmail?: string;
}

export interface TeacherMeetingCreate {
  meetingId: string;
  meetingName: string;
  participants: IParticipants[]; // ✅ Keep object array
  teacher: {
    teacherId?: string;
    teacherName?: string;
    teacherEmail?: string;
  };
  selectedDate: Date;
  startTime: string;
  endTime: string;
  description: string;
  meetingStatus: string;
  status: string;
  createdDate: Date;
  createdBy: string;
  updatedDate: Date;
  updatedBy: string;
}

export interface TeacherMeeting extends Document {
  tenantId: string;
  meetingId: string;
  meetingName: string;
  participants: IParticipants[]; // ✅ Changed from string[] to object[]
  teacher: {
    teacherId?: string;
    teacherName?: string;
    teacherEmail?: string;
  };
  selectedDate: Date;
  startTime: string;
  endTime: string;
  description: string;
  meetingStatus: string;
  status: string;
  createdDate: Date;
  createdBy: string;
  updatedDate: Date;
  updatedBy: string;
}

export interface LogDocument extends Document {
  logId: string;
  tenantId: string | null;
  userId: string;
  role?: string;
  logType: "SUCCESS" | "REDIRECT" | "ERROR" | "INFO";
  action?: string;
  description?: string;
  readableDescription?: string;
  route?: string;
  errorMessage?: string;
  stack?: string;
  ip?: string;
  meta?: any;
  createdDate: Date;
}

export interface IRollCounter extends Document {
  tenantId: string;
  prefix: String;
  sequence: String;
}

// Define the ITenant interface
export interface ITenant extends Document {
  tenantId?: string;
  tenantCode: string;
  tenantName: string;
  tenantLogo: string;
  mobileNumber: string;
  isBackup?: boolean;
  organizationName: string;
  phoneNumber?: string;
  address?: string;
  country?: string;
  companyRegistrationCertificate: string;
  gstCertificate: string;
  addressProof: string;
  emailId: string;
  faxNo?: string;
  state: string;
  city: string;
  street: string;
  gstNo?: string;
  panNo?: string;
  postalCode?: string;
  tenantJobCode: string;
  website?: string;
  domainName?: string;
  status?: string;
  activeLicense?: object;
  plan?: string;
  timeZone: string;
  currency: string;
  adminName?: string;
  adminEmail?: string;
  designation?: string;
  comments?: string;
  settings?: any[];
  createdDate: Date;
  createdBy: string;
  lastUpdatedDate: Date;
  lastUpdatedBy: string;
}

export interface ITenantCreate {
  tenantName: string;
  tenantLogo?: string;
  mobileNumber: string;
  organizationName: string;
  phoneNumber?: string;
  state: string;
  isBackup?: boolean;
  city: string;
  street: string;
  country?: string;
  companyRegistrationCertificate?: string;
  gstCertificate?: string;
  addressProof?: string;
  plan?: string;
  activeLicense?: object;
  timeZone?: string;
  currency?: string;
  emailId: string;
  faxNo?: string;
  gstNo?: string;
  panNo?: string;
  postalCode?: string;
  tenantJobCode: string;
  website?: string;
  domainName?: string;
  status?: string;
  adminName?: string;
  adminEmail?: string;
  designation?: string;
  comments?: string;
  settings?: any[];
  createdDate?: Date;
  createdBy: string;
  lastUpdatedDate?: Date;
  lastUpdatedBy: string;
}

// Define the ITenantSettings interface
export interface ITenantSettings extends Document {
  tenantId: string;
  keyName: string;
  keyValue: any;
  aiModel?: string;
  apiKey?: string;
  module: string;
  isConnected: boolean;
  status: keyof typeof CustomEnumerator.Status;
  createdDate?: Date;
  createdBy: string;
  lastUpdatedDate?: Date;
  lastUpdatedBy?: string;
}
export interface ITenantSettingsPayload {
  tenantId: string;
  keyName: string;
  keyValue: any;
  module: string;
  isConnected: boolean;
  status: keyof typeof CustomEnumerator.Status;
  createdDate?: Date;
  createdBy: string;
  lastUpdatedDate?: Date;
  lastUpdatedBy?: string;
}
export interface IBillingPeriod {
  billingPeriodId: string;
  billingPeriod: string;
  duration: number;
  price: number;
  discount: number;
  gstRate: number;
  taxAmount: number;
  totalAmount: number;
}

export interface IAllowedRole {
  portalId: string;
  portalName: string;
}


// Portal a plan module / child module / feature belongs to - sent from the frontend.
export interface IPlanPortalRef {
  portalId?: string;
  portalName?: string;
}

export interface IPlanFeature extends IPlanPortalRef {
  featureId: string;
  featureName: string;
}

export interface IPlanChildModule extends IPlanPortalRef {
  childModuleId: string;
  childModuleName: string;
  // Selection order of this child module within its parent, as chosen in the frontend.
  order: number;
  features?: IPlanFeature[];
}

export interface IPlanModule extends IPlanPortalRef {
  moduleId: string;
  moduleName: string;

  // Selection order of this module within the plan, as chosen in the frontend.
  order: number;

  // Features directly under the parent module
  features?: IPlanFeature[];

  // Child modules under the parent module
  children?: IPlanChildModule[];
}

export interface Plans extends Document {
  planId: string;
  planName: string;

  studentLimit: number;
  userLimit: number;
  trialDays: number;

  gstAndTax: number;
  taxAmount: number;

  billingPeriods: IBillingPeriod[];

  planDescription: string;

  planStatus: "Growing" | "Low_Adoption" | "Most_Popular";

  allowedRoles: IAllowedRole[];

  // Module → Features / Children → Features
  modules: IPlanModule[];

  canCreateCustomRole: boolean;
  customDomain: boolean;

  totalPrice: number;
  domainName: string;
  backup: boolean;

  status: string;

  createdDate: Date;
  createdBy: string;

  updatedDate?: Date;
  lastUpdatedBy?: string;
}

export interface PlansCreate {
  tenantId: string;

  planId: string;
  planName: string;

  studentLimit: number;
  userLimit: number;
  trialDays: number;

  gstAndTax: number;
  taxAmount: number;

  maxUsers: number;

  planDescription: string;

  planStatus: "Growing" | "Low_Adoption" | "Most_Popular";

  allowedRoles: IAllowedRole[];

  // Module → Features / Children → Features
  modules: IPlanModule[];

  canCreateCustomRole: boolean;
  customDomain: boolean;

  domainName: string;
  backup: boolean;

  status: string;

  createdDate: Date;
  createdBy: string;

  updatedDate?: Date;
  lastUpdatedBy?: string;
}


export interface Subscription extends Document {
  tenantId: string;
  planId: string;
  planName: string;
  subscriptionId: string;
  subscriptionStatus:
    | "ACTIVE"
    | "INACTIVE"
    | "CANCELLED"
    | "EXPIRED"
    | "TRIALS";
  startDate: Date;
  isTrialUsed: boolean;
  endDate: Date;
  status: string;
  createdDate: Date;
  createdBy: string;
  updatedDate?: Date;
  updatedBy?: string;
}

export interface IReminderChannelResult {
  attempted: boolean;
  success: boolean;
  error?: string;
}

export interface IReminderHistory {
  historyId: string;
  reminderId: string;
  tenantId: string;
  subscriptionId: string;
  subject: string;
  overdueDays: number;
  amount: number;
  channels: {
    email: IReminderChannelResult;
    sms: IReminderChannelResult;
    whatsapp: IReminderChannelResult;
    inApp: IReminderChannelResult;
  };

  // SENT: at least one channel succeeded. FAILED: all attempted channels failed.
  status: "SENT" | "FAILED";

  sentDate: Date;
  createdBy: string;
}

export interface ISubscriptionInvoice extends Document {
  invoiceNumber: string;

  tenantId: string;

  planId: Types.ObjectId;

  subscriptionId: Types.ObjectId;

  invoiceDate: Date;

  dueDate: Date;

  nextReminderDate?: Date;

  billingPeriodId: string;

  currency: string;

  paymentTerms: number;

  discountAmount?: number;

  subtotal: number;

  taxAmount: number;

  totalAmount: number;

  status: SubscriptionInvoiceStatus;

  notes?: string;

  attachments?: string[];

  createdBy: string;

  updatedBy?: string;

  createdAt: Date;

  updatedAt: Date;

  deletedAt?: Date | null;
}

export interface SubscriptionInvoice {
  tenantId: string;

  invoiceNumber: string;

  planId: Types.ObjectId;

  subscriptionId: Types.ObjectId;

  invoiceDate: Date;

  dueDate: Date;

  nextReminderDate?: Date;

  billingPeriodId: string;

  currency: string;

  paymentTerms: number;

  discountAmount?: number;

  subtotal: number;

  taxAmount: number;

  totalAmount: number;

  status: SubscriptionInvoiceStatus;

  notes?: string;

  attachments?: string[];

  createdBy: string;
}

export interface IInvoiceItem {
  service: string;

  description?: string;

  unitPrice: number;

  taxRate: number;

  taxType?: string;

  taxAmount: number;

  amount: number;

  category?: string;
}

export interface ICustomServiceInvoice extends Document {
  tenantId: string;

  subscriptionId: Types.ObjectId;

  planId: Types.ObjectId;

  paymentLink?: string | null;

  invoiceNumber: string;

  invoiceDate: Date;

  dueDate: Date;

  currency: string;

  paymentTerms: number;

  items: IInvoiceItem[];

  subTotal: number;

  totalTax: number;

  totalAmount: number;

  customerNotes?: string;

  attachments?: string[];

  invoiceStatus: SubscriptionInvoiceStatus;

  paymentStatus: PaymentStatus;

  createdBy: string;

  updatedBy?: string;

  createdAt: Date;

  updatedAt: Date;

  deletedAt?: Date | null;
}

export interface IBilling extends Document {
  billingName: string;
  billingId: string;
  paymentDate: Date;
  amount: number;
  category: string;
  paymentMethod: string;
  addedBy: string;
  status: BillingStatus;
  createdBy?: string;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

export interface ITenantSubscription extends Document {
  tenantId: string;

  tenantName: string;

  planId: Types.ObjectId;

  planName: string;

  subscriptionCode: string;

  duration: number;

  status: SubscriptionStatus;

  paymentStatus: PaymentStatus;

  startDate?: Date;

  endDate?: Date;

  nextRenewalDate?: Date;

  autoRenew?: boolean;

  remarks?: string;

  createdBy: string;

  updatedBy?: string;

  createdAt: Date;

  updatedAt: Date;

  deletedAt?: Date | null;
}

export interface IBackupRequest extends Document {
  requestId: string;
  tenantId: string;
  tenantName: string;
  backupStartDate: Date;
  backupEndDate: Date;
  additionalNotes?: string;
  status: RequestStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface IPlanChangeRequest extends Document {
  requestId: string;
  tenantId: string;
  tenantName: string;
  currentPlan: string;
  newPlan: string;
  planStartDate: Date;
  changeReason: string;
  requestReason: string;
  status: RequestStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface TenantSubscription {
  tenantId: string;

  planId: Types.ObjectId;

  planName: string;

  subscriptionCode: string;

  duration: number;

  status: SubscriptionStatus;

  paymentStatus: PaymentStatus;

  startDate?: Date;

  endDate?: Date;

  nextRenewalDate?: Date;

  autoRenew?: boolean;

  remarks?: string;
}

export interface IPaymentTransaction extends Document {
  paymentNumber: string;

  tenantId: string;

  invoiceId: Types.ObjectId;

  invoiceModel?: "SubscriptionInvoice" | "CustomServiceInvoice";

  subscriptionId: Types.ObjectId;

  paymentType: PaymentType;

  gateway: PaymentGateway;

  paymentStatus: PaymentStatus;

  amount: number;

  currency: string;

  stripePaymentIntentId?: string;

  transactionReference?: string;

  paymentMethod?: string;

  paymentResponse?: any;

  failureReason?: string;

  paymentDate?: Date;

  netAmount?: number;

  refundableAmount?: number;

  processingFee?: number;

  remarks?: string;

  createdBy: string;

  updatedBy?: string;

  createdAt: Date;

  updatedAt: Date;

  deletedAt?: Date | null;
}

export interface ISubscriptionTrial extends Document {
  tenantId: string;

  trialStartDate: Date;

  trialEndDate: Date;

  status: SubscriptionTrialStatus;

  isConverted: boolean;

  convertedAt?: Date;

  createdBy: string;

  updatedBy?: string;

  deletedAt?: Date;

  createdAt: Date;

  updatedAt: Date;
}

export interface IRefundTransaction extends Document {
  refundNumber: string;

  refundStatus: RefundStatus;

  tenantId: string;

  tenantName?: string;

  requestId?: string;

  invoiceId: Types.ObjectId;

  paymentId: Types.ObjectId;

  subscriptionId: Types.ObjectId;

  gateway: PaymentGateway;

  paymentMethod?: string;

  refundMethod?: string;

  stripeRefundId?: string | null;

  amount: number;

  currency: string;

  settlementAmount?: number | null;

  settlementCurrency?: string | null;

  requestedDate: Date;

  paymentDate: Date;

  exchangeRate?: number | null;

  netAmount?: number;

  refundReason?: string;

  paidAmount?: number;

  refundAmount?: number;

  newPlan?: string;

  additionalDetails?: string;

  eligibilityStatus?: "ELIGIBLE" | "EXPIRED";

  daysRemaining?: number;

  status: RefundApprovalStatus;

  attachments?: string[];

  refundedAt?: Date | null;

  failureReason?: string | null;

  refundResponse?: any;

  description?:string;

  createdBy: string;

  updatedBy?: string | null;

  deletedAt?: Date | null;

  createdAt: Date;

  updatedAt: Date;
}




export interface IParentModule {
  portal: string;
  portalId :string;
  parentModuleId: string;
  parentModuleName: string;
  order?: number;
  // Default vs Custom - the Global collection accepts either (a tenant can request a
  // custom Global module too); it is unrelated to Global vs Tenant scoping.
  type?: PortalType;
  description?: string | null;
  status: ModuleStatus;
  isEnabled: boolean;
  createdBy: string;
  updatedBy?: string | null;
}

export interface IFeature {
  featureId: string;
  featureName: string;
  type?: PortalType;
  description?: string | null;
  status: ModuleStatus;
  isEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IChildModule {
  childModuleId: string;
  childModuleName: string;
  type?: PortalType;
  description?: string | null;
  status: ModuleStatus;
  isEnabled: boolean;
  features: IFeature[];
  createdAt: Date;
  updatedAt: Date;
}

export interface IPortalModule extends IParentModule, Document {
  children: IChildModule[];
  // Features created directly under the Parent Module (no Child Module in between).
  features: IFeature[];
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

export interface IPortal extends Document {

  portalName: string;
  
  portalType: PortalType;

  portalCode:string;

  roleType: RoleType;

  description?: string;

  status: PortalStatus;

  updatedBy?: string | null;

  deletedAt?: Date | null;

  createdAt: Date;

  updatedAt: Date;

  createdBy: string;
}

export interface Portal {

  portalName: string;
  
  portalType: PortalType;

  portalCode:string;

  roleType: RoleType;

  description?: string;

  status: PortalStatus;

}

export interface ITenantPortal extends Document {
  _id: Types.ObjectId;
  tenantId: string;
  subscriptionId: Types.ObjectId;

  portalId:Types.ObjectId;
  portalCode: string;
  portalName: string;
  portalType:PortalType;

  userLimit: number;
  roleType:RoleType;

  status: string;
  isEnabled: boolean;

  description?: string;

  createdBy: string;
  updatedBy?: string;
  deletedAt?: Date | null;
}


export interface ITenantPortalFeature {
  featureId: string;
  featureName: string;
  featureStatus: PortalStatus;
  isEnabled: boolean;
  featuretype: PortalType;
  description?: string;
  deletedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ITenantPortalChildModule {
  childModuleId: string;
  childModuleName: string;
  childModuleStatus: PortalStatus;
  childModuleType: PortalType;
  isEnabled: boolean;
description?: string;
  features: ITenantPortalFeature[];
  deletedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ITenantPortalModule {
  moduleId: string;
  moduleName: string;
description?: string;
  orderNo: number;
  moduleStatus: PortalStatus;
  moduleType: PortalType;
  isEnabled: boolean;
  features: ITenantPortalFeature[];
  children: ITenantPortalChildModule[];
  deletedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ITenantPortalConfig extends Document {
  _id: Types.ObjectId;
  tenantId: string;
  portalId: Types.ObjectId;
  tenantPortalId: Types.ObjectId;
  modules: ITenantPortalModule[];
  description?: string;
  createdBy: string;
  updatedBy?: string;
  deletedAt?: Date | null;
}

export type TenantAccessLabel = "Enabled" | "Disabled";

export interface ITenantDetailsChildModuleAccess {
  childModuleId: string;
  childModuleName: string;
  status: TenantAccessLabel;
}

export interface ITenantDetailsModuleAccess {
  portalId: string;
  portalName: string | null;
  moduleId: string;
  moduleName: string;
  status: TenantAccessLabel;
  childModules: ITenantDetailsChildModuleAccess[];
}

export interface ITenantDetailsFeatureAccess {
  portalId: string;
  portalName: string | null;
  moduleName: string;
  childModuleName: string | null;
  featureId: string;
  featureName: string;
  status: TenantAccessLabel;
}

export interface ITenantDetailsResponse {
  companyInformation: {
    companyName: string;
    academyName: string;
    email: string;
    phone: string | null;
    address: string | null;
  };
  subscription: {
    planName: string | null;
    status: string | null;
    currentPeriod: {
      startDate: Date | null;
      endDate: Date | null;
    };
    nextBillingDate: Date | null;
  } | null;
  modulesAccess: ITenantDetailsModuleAccess[];
  featuresAccess: ITenantDetailsFeatureAccess[];
}

export interface ILookup extends Document {
  tenantId?: string;
  userId: string;
  lookupKey: string;
  keyName: string;
  keyValue: string;
  dataType: "string" | "number" | "boolean";
  status: "Active" | "Inactive";
  ticketAssignment?: {
    scope: "global" | "tenant" | "related";
    relationship?: "studentClassScheduleTeacher";
  };
  createdBy: string;
  lastUpdatedBy: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ITrialMember {
  tenantId: string;
  userId?: string;
  userName: string;
  email: string;
  password: string;
  role: string[];
  profileImage?: string | null;
  status: Status;
  createdDate?: Date;
  createdBy: string;
  lastUpdatedDate?: Date;
  lastUpdatedBy: string;
}

export interface ITenantChatRoom extends Document {
  roomCode: string;

  type: ChatRoomType;
  
  tenantId?: string | null;      
  tenantIds?: string[]; 
  segmentKey?: string;

  name: string;
  description?: string;
  planName: string;
  
  sendAccess: ChatSendAccess,

  lastMessage?: {
    messageId: Types.ObjectId;
    message: string;
    senderId: string;
    senderName: string;
    createdAt: Date;
  };

  lastMessageAt?: Date;

  status: ChatRoomStatus;
  isEnabled: boolean;

  createdBy: string;
  updatedBy?: string;
  deletedAt?: Date | null;
}

export interface ITenantChatMessage extends Document {
  roomId: Types.ObjectId;

  senderId: string;
  senderName: string;
  senderRole: string;
  
  title?:string;
  message: string;

  messageType: ChatMessageType;

  attachments?: string[];

  replyTo?: {
    messageId: Types.ObjectId;
    message: string;
    senderId: string;
    senderName: string;
  };

  createdAt: Date;

  deletedForEveryone?: Boolean;

deletedForEveryoneAt?: Date | null,

deletedForEveryoneBy?: String | null,

  deletedAt?: Date | null;
}

export interface ITenantRoomMember extends Document {
  roomId: Types.ObjectId;

  userId: string;
  tenantId: string;

  name: string;
  role:string;

  lastSeenMessageId?: Types.ObjectId;
  lastSeenAt?: Date;
  
  lastClearedMessageId?: Types.ObjectId;
  lastClearedAt?: Date;

  isActive: boolean;

  createdBy: string;
  updatedBy?: string;
  deletedAt?: Date | null;
}

export interface IUserChatRoom extends Document {
  roomCode: string;

  type: ChatRoomType;
  
  tenantId?: string | null;      
  segmentKey?: string;

  name: string;
  description?: string;
  planName?: string | null;
  directChatKey?: string | null;
  sendAccess: ChatSendAccess,

  lastMessage?: {
    messageId: Types.ObjectId;
    message: string;
    senderId: string;
    senderName: string;
    createdAt: Date;
  };

  lastMessageAt?: Date;

  status: ChatRoomStatus;
  isEnabled: boolean;

  createdBy: string;
  updatedBy?: string;
  deletedAt?: Date | null;
}

export interface IUserChatMessage extends Document {
  roomId: Types.ObjectId;

  senderId: string;
  senderName: string;
  senderRole: string;
  
  title?:string;
  message: string;

  messageType: ChatMessageType;

  attachments?: string[];

  replyTo?: {
    messageId: Types.ObjectId;
    message: string;
    senderId: string;
    senderName: string;
  };

  createdAt: Date;

  deletedForEveryone?: Boolean;

deletedForEveryoneAt?: Date | null,

deletedForEveryoneBy?: String | null,

  deletedAt?: Date | null;
}

export interface IUserChatRoomMember extends Document {
  roomId: Types.ObjectId;

  userId: string;
  tenantId: string;

  name: string;
  role:string;
  groupRole:string;
  course?:string;

  lastSeenMessageId?: Types.ObjectId;
  lastSeenAt?: Date;
  
  lastClearedMessageId?: Types.ObjectId;
  lastClearedAt?: Date;

  isActive: boolean;

  createdBy: string;
  updatedBy?: string;
  deletedAt?: Date | null;
}




export interface IPortalRequest {
  requestId: string;
  tenantId: string;
  tenantName: string;
  requestType: PortalRequestType;
  portalName?: string;
  portalId?: string;
  featureName?: string;
  featureId?: string;
  requestReason: string;
  status: RequestStatus;
  reviewedBy?: string;
  reviewedAt?: Date;
  reviewComment?: string;
  createdAt?: Date;
  updatedAt?: Date;
}


export interface IRefundRequest {
  requestId: string;
  tenantId: string;
  tenantName: string;
  paymentId: string;
  paymentDate: Date;
  paidAmount: number;
  refundReason:
    | "CHANGE_PLAN"
    | "DUPLICATE_PAYMENT"
    | "SERVICE_ISSUE"
    | "OTHER";
  newPlan?: string;
  additionalDetails: string;
  refundAmount: number;
  refundMethod:string;
  eligibilityStatus: "ELIGIBLE" | "EXPIRED";
  daysRemaining: number;
  status: RequestStatus;
  createdAt?: Date;
  updatedAt?: Date;
}





export interface ITicketAttachment {
  fileName: string;
  fileUrl: string;
  mimeType: string;
}

export interface ITicket {
  ticketNumber: string;
  tenantId: string;
  createdBy: string;
  createdByRole: string;
  recipientRole: string;
  recipientIds: string[];
  subject: string;
  category: TICKET_CATEGORIES;
  priority: TICKET_PRIORITIES;
  relatedTo?: string;
  description: string;
  attachments: ITicketAttachment[];
  status: TICKET_STATUSES;
  acknowledgedBy?: string;
  acknowledgedAt?: Date;
  acknowledgementMessage?: string;
  resolutionNote?: string;
  resolvedBy?: string;
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  currentAssignedRole?: string;
  currentAssignedTo?: string[];
  history: {
    action: string;
    fromUserId: string;
    fromRole: string;
    toUserIds: string[];
    toRole: string;
    message?: string;
    createdAt: Date;
  }[];
}

export interface IPurchaseTenant {
  tenantId: string;
  tenantName: string;
  requestedBy: string;
}


export interface IPurchaseSubscription {
  tenantSubscriptionId: Types.ObjectId;
  currentPlanId: Types.ObjectId;
  currentPlanName: string;
  subscriptionStartDate: Date;
  subscriptionEndDate: Date;
  remainingDays: number;
  totalPeriodDays: number;
}


export interface IPurchaseUpdate {
  updateId: Types.ObjectId;
  updateName: string;
  category:string;
  monthlyAmount: number;
  discountValue: number;
}


export interface IPurchasePricing {
  discountAmount: number;
  subAmount: number;
  gstRate: number;
  gstAmount: number;
  totalAmount: number;
  currency: string;
}


export interface IPurchaseApproval {
  approvedBy: string | null;
  approvedAt: Date | null;
  rejectionReason: string | null;
}

export interface IPurchasePayment {
  paymentId: Types.ObjectId | null;
  paymentStatus: PurchasePaymentStatus;
}

export interface IPurchaseRequest extends Document {
  _id?: Types.ObjectId;

  purchaseNumber: string;

  status: PurchaseRequestStatus;
  activationMode: PurchaseActivationMode;
  requestedAt: Date;

  tenant: IPurchaseTenant;
  subscription: IPurchaseSubscription;
  update: IPurchaseUpdate;
  pricing: IPurchasePricing;
  approval: IPurchaseApproval;
  payment: IPurchasePayment;

  activatedAt: Date | null;

  createdAt?: Date;
  updatedAt?: Date;

  deletedAt: Date | null;
  deletedBy?: string | null;
}

export interface ITenantBackup extends Document {
  backupId: string;

  tenantId: string;
  tenantName: string;

  subscriptionId: Types.ObjectId;

  requestedBy: string;

  additionalNotes?: string;

  dateRange: {
    fromDate: Date;
    toDate: Date;
  };

  format: BackupFormat;

  status: BackupStatus;

  fileDetails: {
    fileId?: Types.ObjectId | null;
    fileName?: string | null;
    mimeType?: string | null;
    fileSize: number;
    totalRecords: number;
    collectionCounts: Map<string, number>;
    generatedAt?: Date | null;
    expiresAt?: Date | null;
  };

  errorMessage?: string | null;

  createdBy: string;
  updatedBy?: string | null;

  deletedAt?: Date | null;

  createdAt?: Date;
  updatedAt?: Date;
}
