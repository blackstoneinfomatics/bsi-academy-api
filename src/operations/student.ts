import { IStudentCreate, IStudents } from "../../types/models.types";
import StudentModel from "../models/student";
import TrialAssignmentModel from "../models/trialAssignment";
import { appStatus, commonMessages, studentMessages } from "../config/messages";
import { badRequest } from "@hapi/boom";
import { isNil } from "lodash";
import EmailTemplate from "../models/emailTemplate";
import { sendEmailClient } from "../shared/email";
import axios from "axios";
import { config } from "../config/env";
import MeetingSchedule from "../models/calendar";
import Course from "../models/course";
import { GetAllRecordsParams } from "../shared/enum";
import AppLogger from "../helpers/logging";
import { Types } from "mongoose";
import { sendNotification } from "./notification";
import UserModel from "../models/users";
import { generateRollNo, generateTrialId } from "./rollcounter";
import users from "../models/users";

const addTrialManagementDetails = async (students: IStudents[]) => {
  const studentsWithTrials = students.filter(
    (student) => student.trialId && student.tenantId
  );
  if (studentsWithTrials.length === 0) {
    return students.map((student) => ({
      ...student.toObject(),
      trialManagement: null,
    }));
  }

  const trialFilter = {
    $or: studentsWithTrials.map((student) => ({
      tenantId: student.tenantId,
      trialId: student.trialId,
    })),
  };
  const [assignments, meetings] = await Promise.all([
    TrialAssignmentModel.find(trialFilter).lean().exec(),
    MeetingSchedule.find(trialFilter).lean().exec(),
  ]);
  const assignmentsByTrial = new Map(
    assignments.map((assignment) => [
      `${assignment.tenantId}:${assignment.trialId}`,
      assignment,
    ])
  );
  const meetingsByTrial = new Map(
    meetings.map((meeting) => [
      `${meeting.tenantId}:${meeting.trialId}`,
      meeting,
    ])
  );

  return students.map((student) => {
    const key = `${student.tenantId}:${student.trialId || ""}`;
    const assignment = assignmentsByTrial.get(key);
    const meeting = meetingsByTrial.get(key);
    return {
      ...student.toObject(),
      trialManagement: {
        trialId: student.trialId || null,
        trialWorkflowStatus:
          assignment?.trialWorkflowStatus || student.studentStatus || "pending",
        assignmentStatus: assignment?.assignmentStatus || "unassigned",
        trialMode:
          assignment?.trialMode ||
          student.trialClassMode ||
          student.trialMode ||
          "Online",
        interestStatus: assignment?.interestStatus || null,
        studentFeedbackStatus:
          assignment?.studentFeedbackStatus || "pending",
        teacherFeedbackStatus:
          assignment?.teacherFeedbackStatus || "pending",
        course: {
          courseId: assignment?.courseId || student.courseId || null,
          courseName:
            assignment?.courseName ||
            student.courseName ||
            student.learningInterest ||
            null,
        },
        teacher: assignment
          ? {
              teacherId: assignment.teacherId,
              teacherName: assignment.teacherName,
            }
          : null,
        assignmentNotes: assignment?.assignmentNotes || "",
        meeting: meeting || assignment
          ? {
              meetingStatus: meeting?.meetingStatus || null,
              scheduledStartDate:
                meeting?.scheduledStartDate ||
                assignment?.scheduledStartDate ||
                null,
              scheduledFrom:
                meeting?.scheduledFrom || assignment?.scheduledFrom || null,
              scheduledTo:
                meeting?.scheduledTo || assignment?.scheduledTo || null,
            }
          : null,
      },
    };
  });
};



export interface StudentFilter {
  id?: string;
  status?: string;
  country?: string;
  course?: string;
  teacher?: string;
  offset?: string | null;  // added offset
  limit?: string | null;   // added limit
}



/**
 * Creates a new user.
 *
 * @param {IStudentCreate} payload - The data of the user to be created.
 * @returns {Promise<IStudents | { error: unknown }>} - A promise that resolves to the created user document or an error.
 */

export const createStudent = async (
  payload: IStudentCreate
): Promise<IStudents | { error: unknown }> => {

  console.info("[CreateStudent] Step 1: Validating evaluation date");

  const newUser = new StudentModel({
    ...payload,
    trialId: payload.trialId,
  });

  if (newUser.startDate?.toDateString() === new Date().toDateString()) {
    return {
      error: badRequest(
        "Evaluation class is not allowed on the current date. Select another date."
      ),
    };
  }

  console.info("[CreateStudent] Step 2: Finding active academic coach", {
    academicCoachId: payload.academicCoach.academicCoachId,
  });

  const academicCoach = await UserModel.findOne({
    userId: payload.academicCoach.academicCoachId,
    status: appStatus.ACTIVE,
  });

  if (!academicCoach?.userId) {
    throw badRequest(
      "Active academic coach not found for the provided userId"
    );
  }

  console.info("[CreateStudent] Step 3: Finding active tenant admin", {
    tenantId: payload.tenantId,
  });

  const admin = await users.findOne({
    tenantId: payload.tenantId,
    role: "ADMIN",
    status: appStatus.ACTIVE,
  });

  if (!admin) {
    throw badRequest("Active tenant admin not found");
  }

  console.info("[CreateStudent] Step 4: Assigning academic coach");

  newUser.academicCoach = {
    academicCoachId: academicCoach.userId,
    name: academicCoach.userName,
    role: academicCoach.role[0] || "",
    email: academicCoach.email,
  };

  console.info("[CreateStudent] Step 5: Saving student");

  const savedUser = await newUser.save();

  console.info("[CreateStudent] Student saved successfully", {
    trialId: savedUser.trialId,
  });

  console.info("[CreateStudent] Step 6: Loading welcome email template");

  const emailTemplate = await EmailTemplate.findOne({
    templateKey: "welcome_email",
  }).exec();

  if (!emailTemplate) {
    throw new Error("Welcome email template not found");
  }

  const emailTo = [
    { email: savedUser.email },
    { email: academicCoach.email },
  ];

  const subject = "Welcome To Blackstone Infomatics";

  const htmlPart = emailTemplate.templateContent.replace(
    /<username>/g,
    `${payload.firstName} ${payload.lastName}`
  );

  console.info("[CreateStudent] Step 7: Sending welcome email");

  const emailResult = await sendEmailClient(
    emailTo,
    subject,
    htmlPart
  );

  if (!emailResult) {
    throw new Error("Welcome email could not be sent");
  }

  console.info("[CreateStudent] Welcome email sent successfully");

  console.info("[CreateStudent] Step 8: Sending student notification");

  await sendNotification({
    messages: `${savedUser.firstName} has joined our academic team!`,
    senderId: String(savedUser._id),
    senderName: savedUser.firstName,
    senderEmail: savedUser.email,
    isRead: false,
    receiverId: [academicCoach.userId, admin.userId],
    receiverName: [academicCoach.userName, admin.userName],
    receiverEmail: [academicCoach.email, admin.email],
    notificationType: "STUDENT_NOTIFICATION",
    notificationStatus: "Unseen",
    status: "active",
    createdBy: "system",
    updatedBy: "system",
  });

  console.info("[CreateStudent] Student notification sent successfully");

  return savedUser;
};






export const getAllStudentsRecords = async (
  params: GetAllRecordsParams
) => {
  const {academicCoachId, searchText,  sortBy,
    sortOrder,offset, limit, filterValues } = params;

  // Construct query object based on filters
  const query: any = {};

  if (academicCoachId) {
    query["academicCoach.academicCoachId"] = academicCoachId;
  }


  // Add searchText to the query if provided
  if (searchText) {
    query.$or = [
      { name: { $regex: searchText, $options: "i" } }, // Search by name
      { email: { $regex: searchText, $options: "i" } }, // Search by email (if applicable)
    ];
  }

  // Add filters to the query
  if (filterValues) {
    console.log("Filter Values:", filterValues); // Log filter values
    if (filterValues.course) {
      query.course = { $in: filterValues.course }; // Filter by course
    }
    if (filterValues.country) {
      query.country = { $in: filterValues.country }; // Filter by country
    }
    if (filterValues.teacher) {
      query.teacher = { $in: filterValues.teacher }; // Filter by teacher IDs
    }
    if (filterValues.status) {
      query.status = { $in: filterValues.status }; // Filter by status
    }
  }
  
  console.log("Constructed Query:", JSON.stringify(query, null, 2)); // Log the constructed query

  const sortOptions: any = { [sortBy]: sortOrder === "asc" ? 1 : -1 };

  const studentQuery = StudentModel.find(query).sort(sortOptions);

  
  if (!isNil(offset) && !isNil(limit)) {
    const skip = Math.max(
      0,
      ((Number(offset) ?? Number(commonMessages.OFFSET)) - 1) *
      (Number(limit) ?? Number(commonMessages.LIMIT))
    );
    studentQuery
      .skip(skip)
      .limit(Number(limit) ?? Number(commonMessages.LIMIT));
  }

  // Use Promise.all to perform both query and count operations concurrently
  const [students, totalCount] = await Promise.all([
    // Fetch students with pagination
    studentQuery.exec(),
    // Count total records for the query
    StudentModel.countDocuments(query).exec(),
  ]);
  const studentsWithTrialManagement = await addTrialManagementDetails(students);

  // Log successful retrieval
  AppLogger.info(studentMessages.GET_ALL_LIST_SUCCESS, {
    totalCount: totalCount,
  });

  // Return total count and fetched students
  return { totalCount, students: studentsWithTrialManagement };
};




export const getStudentRecordById = async (id: string) => {
  const student = await StudentModel.findOne({
    _id: new Types.ObjectId(id),
  }).exec();
  if (!student) {
    return null;
  }
  const [studentWithTrialManagement] = await addTrialManagementDetails([student]);
  return studentWithTrialManagement;
};

export const getStudentRecordByData = async (
  filters: StudentFilter
): Promise<IStudents | null> => {
  const query: any = {};

 // Add filters to the query
if (!isNil(filters.teacher)) {
  query.teacher = filters.teacher; // Filter by teacher
}

if (!isNil(filters.course)) {
  query.course = filters.course; // Filter by course
}
if (!isNil(filters.country)) {
  query.country = filters.country; // Filter by country
}

// Handle _id filter if needed
if (!isNil(filters.id)) {
  query._id = new Types.ObjectId(String(filters.id));
}
  return StudentModel.findOne(query).lean();
};


export const getAllStudentVisitor = async (
  filters: StudentFilter
): Promise<
  {
    name: string;
    Friend: number;
    SocialMedia: number;
    Email: number;
    Google: number;
    Other: number;
  }[]
> => {
  const match: any = {};

  if (!isNil(filters.teacher)) match.teacher = filters.teacher;
  if (!isNil(filters.course)) match.course = filters.course;
  if (!isNil(filters.country)) match.country = filters.country;
  if (!isNil(filters.id)) match._id = new Types.ObjectId(String(filters.id));

  const result = await StudentModel.aggregate([
    { $match: match },
    {
      $group: {
        _id: {
          date: {
            $dateToString: { format: "%Y-%m-%d", date: "$createdAt" }, // group by date
          },
          referralSource: "$referralSource",
        },
        count: { $sum: 1 },
      },
    },
    {
      $sort: { "_id.date": 1 } // sort chronologically
    }
  ]);

  const groupedMap: Record<
    string,
    {
      name: string;
      Friend: number;
      SocialMedia: number;
      Email: number;
      Google: number;
      Other: number;
    }
  > = {};

  result.forEach((item) => {
    const date = item._id.date;
    const rawKey = item._id.referralSource?.replace(/\s+/g, '') ?? 'Other';
    const key = rawKey.toLowerCase();

    if (!groupedMap[date]) {
      groupedMap[date] = {
        name: date,
        Friend: 0,
        SocialMedia: 0,
        Email: 0,
        Google: 0,
        Other: 0,
      };
    }

    switch (key) {
      case 'friend':
        groupedMap[date].Friend += item.count;
        break;
      case 'socialmedia':
        groupedMap[date].SocialMedia += item.count;
        break;
      case 'email':
      case 'e-mail':
        groupedMap[date].Email += item.count;
        break;
      case 'google':
        groupedMap[date].Google += item.count;
        break;
      default:
        groupedMap[date].Other += item.count;
        break;
    }
  });

  // Convert map to sorted array
  return Object.values(groupedMap).sort((a, b) => a.name.localeCompare(b.name));
};

