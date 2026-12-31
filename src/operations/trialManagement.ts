import { badRequest, conflict, forbidden, notFound } from "@hapi/boom";
import { FilterQuery, Types } from "mongoose";
import { randomUUID } from "crypto";
import StudentModel from "../models/student";
import TrialAssignmentModel from "../models/trialAssignment";
import UserModel from "../models/users";
import CourseModel from "../models/course";
import MeetingSchedule from "../models/calendar";
import TeacherAvailableSlotModel from "../models/teacheravaliableslots";
import { sendEmailClient } from "../shared/email";
import StudentTrialFeedback, {
  IStudentTrialFeedback,
} from "../models/studentTrialFeedback";
import TeacherTrialFeedback, {
  ITeacherTrialFeedback,
} from "../models/teacherTrialFeedback";

type Trial = any;

const getTrial = async (tenantId: string, trialId: string): Promise<Trial> => {
  const normalizedTrialId = trialId.trim();
  const [student, assignment] = await Promise.all([
    StudentModel.findOne({
      tenantId,
      trialId: normalizedTrialId,
    }).exec(),
    TrialAssignmentModel.findOne({
      tenantId,
      trialId: normalizedTrialId,
    }).lean().exec(),
  ]);
  if (!student) {
    throw notFound(
      `Trial '${normalizedTrialId}' not found for tenant '${tenantId}'`
    );
  }

  const record = student.toObject();
  const studentRegisterId = String(student._id);
  return {
    ...record,
    studentRegisterId,
    assignedTeacher: assignment?.teacherName || "",
    assignedTeacherId: assignment?.teacherId || "",
    assignedTeacherEmail: assignment?.teacherEmail || "",
    assignedCourseId: assignment?.courseId || "",
    assignedCourseName: assignment?.courseName || "",
    assignmentNotes: assignment?.assignmentNotes || "",
    assignmentStatus: assignment?.assignmentStatus || "unassigned",
    trialWorkflowStatus: assignment?.trialWorkflowStatus || "scheduled",
    studentFeedbackStatus: assignment?.studentFeedbackStatus || "pending",
    teacherFeedbackStatus: assignment?.teacherFeedbackStatus || "pending",
    interestStatus: assignment?.interestStatus || null,
    student: {
      studentRegisterId,
      studentId: student.studentId,
      studentFirstName: student.firstName,
      studentLastName: student.lastName,
      studentEmail: student.email,
      studentPhone: student.phoneNumber,
      studentCity: student.city || "",
      studentCountry: student.country,
      studentCountryCode: student.countryCode,
      learningInterest: student.learningInterest,
      preferredFromTime:
        student.availableFromTime || student.preferredFromTime,
      preferredToTime:
        student.availableToTime || student.preferredToTime,
      preferredDate: student.trialClassSchedule || student.startDate,
      timeZone: student.timeZone || "Asia/Kolkata",
      courseId: student.courseId || "",
      courseName: student.courseName || student.learningInterest,
      trialMode: student.trialClassMode || student.trialMode || "Online",
    },
    teacher: {
      teacherId: assignment?.teacherId || "",
      teacherName: assignment?.teacherName || "",
      teacherEmail: assignment?.teacherEmail || "",
    },
  };
};

const getStudentRecord = async (trial: Trial) => {
  const studentRegisterId = trial.student.studentRegisterId;
  const studentId = trial.student.studentId;
  const conditions: FilterQuery<typeof StudentModel>[] = [];
  if (studentRegisterId) {
    conditions.push({ _id: studentRegisterId });
  }
  if (studentId) {
    conditions.push({ studentId });
  }
  if (!conditions.length) {
    throw notFound("Student record not found for trial");
  }
  const student = await StudentModel.findOne({
    tenantId: trial.tenantId,
    $or: conditions,
  }).exec();
  if (!student) {
    throw notFound("Student record not found for trial");
  }
  return student;
};

const getMeeting = async (tenantId: string, trialId: string) =>
  MeetingSchedule.findOne({ tenantId, trialId }).exec();

const resolveTrialSchedule = (student: Awaited<ReturnType<typeof getStudentRecord>>) => {
  const date = new Date(student.trialClassSchedule || student.startDate);
  const from = String(
    student.availableFromTime || student.preferredFromTime || ""
  ).trim();
  const to = String(
    student.availableToTime || student.preferredToTime || ""
  ).trim();
  const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

  if (Number.isNaN(date.getTime()) || !timePattern.test(from) || !timePattern.test(to) || to <= from) {
    throw badRequest("Trial date and valid preferred time range are required on the student booking");
  }

  return { date, from, to };
};

const ensureTeacherAvailableForTrial = async (
  tenantId: string,
  trialId: string,
  teacherId: string,
  schedule: { date: Date; from: string; to: string }
) => {
  const dateKey = schedule.date.toISOString().slice(0, 10);
  const [availableSlots, existingMeeting] = await Promise.all([
    TeacherAvailableSlotModel.find({
      tenantId,
      teacherId,
      date: dateKey,
      isStatus: true,
    }).sort({ from: 1 }).lean().exec(),
    MeetingSchedule.exists({
      tenantId,
      trialId: { $ne: trialId },
      "teacher.teacherId": teacherId,
      scheduledStartDate: {
        $gte: new Date(`${dateKey}T00:00:00.000Z`),
        $lt: new Date(
          new Date(`${dateKey}T00:00:00.000Z`).getTime() + 24 * 60 * 60 * 1000
        ),
      },
      scheduledFrom: { $lt: schedule.to },
      scheduledTo: { $gt: schedule.from },
      status: "Active",
      meetingStatus: {
        $nin: ["completed", "Completed", "cancelled", "Cancelled", "canceled", "Canceled"],
      },
    }),
  ]);

  let coveredUntil = schedule.from;
  for (const slot of availableSlots) {
    if (slot.from > coveredUntil) {
      break;
    }
    if (slot.from <= coveredUntil && slot.to > coveredUntil) {
      coveredUntil = slot.to;
    }
    if (coveredUntil >= schedule.to) {
      break;
    }
  }

  if (coveredUntil < schedule.to) {
    throw conflict("Selected teacher is not available for the trial's scheduled time");
  }
  if (existingMeeting) {
    throw conflict("Selected teacher already has a meeting during the trial time");
  }
};

const ensureMeetingCompleted = async (tenantId: string, trialId: string) => {
  const [meeting, assignment] = await Promise.all([
    MeetingSchedule.findOne({
      tenantId,
      trialId,
      meetingStatus: { $regex: /^completed$/i },
    }).exec(),
    TrialAssignmentModel.exists({ tenantId, trialId }),
  ]);
  if (!assignment) {
    throw conflict("Trial assignment record not found");
  }
  if (!meeting) {
    throw conflict("Feedback is available only after the meeting is completed");
  }
  return meeting;
};

const syncFeedbackStatus = async (tenantId: string, trialId: string) => {
  const [studentFeedback, teacherFeedback] = await Promise.all([
    StudentTrialFeedback.findOne({ tenantId, trialId }).lean().exec(),
    TeacherTrialFeedback.findOne({ tenantId, trialId }).lean().exec(),
  ]);
  const bothSubmitted = Boolean(studentFeedback && teacherFeedback);
  const trialWorkflowStatus: "completed" | "feedback_pending" = bothSubmitted
    ? "completed"
    : "feedback_pending";
  const update = {
    studentFeedbackStatus: studentFeedback ? "submitted" : "pending",
    teacherFeedbackStatus: teacherFeedback ? "submitted" : "pending",
    trialWorkflowStatus,
    ...(bothSubmitted
    ? { interestStatus: studentFeedback!.interestStatus }
      : {}),
  };
  const [assignmentResult, studentResult] = await Promise.all([
    TrialAssignmentModel.updateOne(
      { tenantId, trialId },
      { $set: update }
    ).exec(),
    StudentModel.updateOne(
      { tenantId, trialId },
      {
        $set: {
          studentStatus: trialWorkflowStatus,
          lastUpdatedDate: new Date(),
        },
      }
    ).exec(),
  ]);
  if (!assignmentResult.matchedCount) {
    throw conflict("Trial assignment record not found");
  }
  if (!studentResult.matchedCount) {
    throw conflict("Student booking not found while synchronizing trial status");
  }
  return update;
};

const escapeRoomName = (value: string) =>
  value.trim().replace(/[^a-zA-Z0-9_-]/g, "-").replace(/-+/g, "-");

const createOrGetTrialMeeting = async (
  tenantId: string,
  trial: Trial,
  student: Awaited<ReturnType<typeof getStudentRecord>>,
  course: { courseReferenceId: string; courseName: string },
  teacher: { userId: string; userName: string; email: string },
  schedule: { date: Date; from: string; to: string }
) => {
  const existing = await getMeeting(tenantId, trial.trialId);
  if (existing?.meetingLink) {
    const teacherChanged =
      existing.teacher?.teacherId &&
      existing.teacher.teacherId !== teacher.userId;
    const dateChanged =
      !existing.scheduledStartDate ||
      new Date(existing.scheduledStartDate).toISOString().slice(0, 10) !==
        schedule.date.toISOString().slice(0, 10);
    const timeChanged =
      existing.scheduledFrom !== schedule.from ||
      existing.scheduledTo !== schedule.to;
    const updatedMeeting = await MeetingSchedule.findOneAndUpdate(
      { tenantId, trialId: trial.trialId },
      {
        $set: {
          teacher: {
            teacherId: teacher.userId,
            name: teacher.userName,
            email: teacher.email,
          },
          course: {
            courseId: course.courseReferenceId,
            courseName: course.courseName,
          },
          meetingType: trial.student.trialMode || "Online",
          scheduledStartDate: schedule.date,
          scheduledEndDate: schedule.date,
          scheduledFrom: schedule.from,
          scheduledTo: schedule.to,
          ...(teacherChanged || dateChanged || timeChanged
            ? {
                studentEmailStatus: "pending",
                teacherEmailStatus: "pending",
              }
            : {}),
          lastUpdatedDate: new Date(),
        },
      },
      { new: true }
    ).exec();
    return updatedMeeting || existing;
  }

  const meetingRoomId =
    `trial-${escapeRoomName(tenantId)}-${escapeRoomName(trial.trialId)}-${randomUUID().slice(0, 8)}`;
  const jitsiDomain = (process.env.JITSI_DOMAIN || "meet.jit.si").replace(/^https?:\/\//, "").replace(/\/$/, "");
  const meetingLink = `https://${jitsiDomain}/${encodeURIComponent(meetingRoomId)}`;

  return MeetingSchedule.create({
    tenantId,
    academicCoach: {
      academicCoachId:
        trial.academicCoach?.academicCoachId || trial.academicCoachId || "",
      name: "",
      email: "",
    },
    teacher: {
      teacherId: teacher.userId,
      name: teacher.userName,
      email: teacher.email,
    },
    student: {
      studentId: student.studentId,
      name: `${student.firstName || ""} ${student.lastName || ""}`.trim(),
      email: student.email,
      city: student.city || "",
      country: student.country || "",
      phonenumber: String(student.phoneNumber || ""),
    },
    trialId: trial.trialId,
    subject: `Trial class - ${course.courseName}`,
    meetingLocation: "Jitsi",
    course: {
      courseId: course.courseReferenceId,
      courseName: course.courseName,
    },
    classType: "Trial class",
    meetingType: trial.student.trialMode || "Online",
    meetingLink,
    meetingRoomId,
    isScheduledMeeting: true,
    scheduledStartDate: schedule.date,
    scheduledEndDate: schedule.date,
    scheduledFrom: schedule.from,
    scheduledTo: schedule.to,
    timeZone: trial.student.timeZone || "Asia/Kolkata",
    description: "Trial class meeting",
    meetingStatus: "scheduled",
    studentEmailStatus: "pending",
    teacherEmailStatus: "pending",
    studentResponse: "PENDING",
    status: "Active",
    createdDate: new Date(),
    createdBy: "Admin",
    lastUpdatedDate: new Date(),
    lastUpdatedBy: "Admin",
  });
};

const sendTrialMeetingInvitations = async (
  tenantId: string,
  trialId: string,
  meeting: any,
  student: { firstName?: string; lastName?: string; email: string },
  teacher: { userName: string; email: string },
  courseName: string,
  isReschedule = false
) => {
  const studentName =
    `${student.firstName || ""} ${student.lastName || ""}`.trim() || "Student";
  const date = meeting.scheduledStartDate
    ? new Date(meeting.scheduledStartDate).toDateString()
    : "";
  const time =
    meeting.scheduledFrom && meeting.scheduledTo
      ? `${meeting.scheduledFrom} - ${meeting.scheduledTo}`
      : meeting.scheduledFrom || "";

  let studentStatus: "sent" | "failed" =
    meeting.studentEmailStatus === "sent" ? "sent" : "failed";
  if (meeting.studentEmailStatus !== "sent") {
    studentStatus = await sendEmailClient(
      [{ email: student.email }],
      isReschedule
        ? `Trial Class Rescheduled - ${courseName}`
        : `Trial Class Meeting Invitation - ${courseName}`,
      [
      `Hello ${studentName},`,
      "",
      isReschedule
        ? "Your trial class has been rescheduled."
        : "Your trial class has been scheduled successfully.",
      "",
      `Student Name: ${studentName}`,
      `Course: ${courseName}`,
      `Teacher: ${teacher.userName}`,
      `Date: ${date}`,
      `Time: ${time}`,
      "",
      "Join your trial class using the link below:",
      meeting.meetingLink,
      "",
      "Please join the meeting at the scheduled time.",
      "",
      "Regards,",
      "Academic Team",
      ].join("\n")
    ).then((): "sent" => "sent").catch((): "failed" => "failed");
  }

  let teacherStatus: "sent" | "failed" =
    meeting.teacherEmailStatus === "sent" ? "sent" : "failed";
  if (meeting.teacherEmailStatus !== "sent") {
    teacherStatus = await sendEmailClient(
      [{ email: teacher.email }],
      isReschedule
        ? `Trial Class Rescheduled - ${courseName}`
        : `New Trial Class Assignment - ${courseName}`,
      [
      `Hello ${teacher.userName},`,
      "",
      isReschedule
        ? "The trial class assigned to you has been rescheduled."
        : "You have been assigned to conduct a trial class.",
      "",
      `Student Name: ${studentName}`,
      `Course: ${courseName}`,
      `Date: ${date}`,
      `Time: ${time}`,
      "",
      "Join the meeting using the link below:",
      meeting.meetingLink,
      "",
      "Please attend the session at the scheduled time.",
      "",
      "Regards,",
      "Academic Team",
      ].join("\n")
    ).then((): "sent" => "sent").catch((): "failed" => "failed");
  }

  await MeetingSchedule.updateOne(
    { tenantId, trialId },
    {
      $set: {
        studentEmailStatus: studentStatus,
        teacherEmailStatus: teacherStatus,
        lastUpdatedDate: new Date(),
      },
    }
  ).exec();

  return {
    studentEmailStatus: studentStatus,
    teacherEmailStatus: teacherStatus,
  };
};

export const assignTrialTeacher = async (
  tenantId: string,
  trialId: string,
  teacherId: string,
  teacherName: string,
  assignmentNotes?: string,
  updatedBy?: string
) => {
  const trial = await getTrial(tenantId, trialId);
  const student = await getStudentRecord(trial);
  const schedule = resolveTrialSchedule(student);
  const requestedCourseName = String(
    student.courseName || student.learningInterest || ""
  ).trim();
  const requestedCourseId = String(student.courseId || "").trim();
  const courseConditions: FilterQuery<typeof CourseModel>[] = [];
  if (requestedCourseId) {
    courseConditions.push({ "course.courseId": requestedCourseId });
    if (Types.ObjectId.isValid(requestedCourseId)) {
      courseConditions.push({ _id: new Types.ObjectId(requestedCourseId) });
    }
  }
  if (requestedCourseName) {
    courseConditions.push({ courseName: requestedCourseName });
  }
  if (courseConditions.length === 0) {
    throw badRequest("Course details are missing from the student booking");
  }

  const [courseResult, teacher] = await Promise.all([
    CourseModel.findOne({
      $and: [
        {
          $or: [
            { tenantId },
            { tenantId: { $exists: false } },
            { tenantId: null },
            { tenantId: "" },
          ],
        },
        { $or: courseConditions },
        { status: "Active" },
      ],
    }).exec(),
    UserModel.findOne({
      tenantId,
      userId: teacherId,
      role: "TEACHER",
      status: "Active",
    }).exec(),
  ]);
  const catalogCourse: any =
    courseResult ||
    (requestedCourseName && requestedCourseId
      ? { courseName: requestedCourseName }
      : null);
  if (!catalogCourse) {
    throw notFound(`Course '${requestedCourseName}' was not found for this tenant`);
  }
  const resolvedCourseName =
    String(catalogCourse.courseName || requestedCourseName).trim();
  if (requestedCourseName &&
    resolvedCourseName.toLocaleLowerCase() !== requestedCourseName.toLocaleLowerCase()) {
    throw badRequest("Course does not match the trial's selected course");
  }
  const courseId =
    requestedCourseId ||
    String(catalogCourse.course?.courseId || catalogCourse._id || "");
  if (!courseId) {
    throw badRequest("Course ID is missing from the student booking and course catalog");
  }
  const course = {
    courseReferenceId: courseId,
    courseName: resolvedCourseName,
  };
  if (!teacher) {
    throw notFound("Active teacher not found for this tenant");
  }
  if (!teacher.userId) {
    throw badRequest("Active teacher is missing a teacher ID");
  }
  if (
    teacher.userName.trim().toLocaleLowerCase() !==
    teacherName.trim().toLocaleLowerCase()
  ) {
    throw badRequest("Teacher name does not match teacherId");
  }
  await ensureTeacherAvailableForTrial(tenantId, trialId, teacher.userId, schedule);

  const [existingStudentFeedback, existingTeacherFeedback] = await Promise.all([
    StudentTrialFeedback.exists({ tenantId, trialId }),
    TeacherTrialFeedback.exists({ tenantId, trialId }),
  ]);
  if (existingStudentFeedback || existingTeacherFeedback) {
    throw conflict("Teacher cannot be reassigned after feedback is submitted");
  }

  const updatedTrial = await TrialAssignmentModel.findOneAndUpdate(
    { tenantId, trialId },
    {
      $set: {
        studentRecordId: String(student._id),
        ...(student.studentId ? { studentId: student.studentId } : {}),
        student: {
          studentRecordId: String(student._id),
          ...(student.studentId ? { studentId: student.studentId } : {}),
          firstName: student.firstName,
          lastName: student.lastName,
          email: student.email,
          phoneNumber: student.phoneNumber,
        },
        trialMode: String(
          student.trialClassMode || student.trialMode || "Online"
        ),
        scheduledStartDate: schedule.date,
        scheduledFrom: schedule.from,
        scheduledTo: schedule.to,
        courseId,
        courseName: resolvedCourseName,
        teacherId: teacher.userId,
        teacherName: teacher.userName,
        teacherEmail: teacher.email,
        assignmentStatus: "assigned",
        assignmentNotes: assignmentNotes?.trim() || "",
        trialWorkflowStatus: "scheduled",
        studentFeedbackStatus: "pending",
        teacherFeedbackStatus: "pending",
      },
    },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  ).exec();
  if (!updatedTrial) {
    throw notFound("Trial not found");
  }
  const studentStatusUpdate = await StudentModel.updateOne(
    { _id: student._id, tenantId, trialId },
    {
      $set: {
        studentStatus: "scheduled",
        lastUpdatedDate: new Date(),
        ...(updatedBy ? { lastUpdatedBy: updatedBy } : {}),
      },
    }
  ).exec();
  if (!studentStatusUpdate.matchedCount) {
    throw conflict("Student booking was not found while updating trial status");
  }

  const meeting = await createOrGetTrialMeeting(
    tenantId,
    trial,
    student,
    course,
    {
      userId: teacher.userId || "",
      userName: teacher.userName || "Teacher",
      email: teacher.email || "",
    },
    schedule
  );
  const emailStatus = await sendTrialMeetingInvitations(
    tenantId,
    trialId,
    meeting,
    student,
    {
      userName: teacher.userName,
      email: teacher.email || "",
    },
    resolvedCourseName
  );

  return {
    success: true,
    message: "Teacher assigned successfully",
    trial: updatedTrial,
    student: {
      studentRecordId: String(student._id),
      ...(student.studentId ? { studentId: student.studentId } : {}),
      firstName: student.firstName,
      lastName: student.lastName,
      email: student.email,
      phoneNumber: student.phoneNumber,
    },
    course: { courseId, courseName: resolvedCourseName },
    teacher: {
      teacherId: teacher.userId,
      teacherName: teacher.userName,
      teacherEmail: teacher.email,
    },
    meetingLink: meeting?.meetingLink ?? null,
    meetingStatus: meeting?.meetingStatus ?? "scheduled",
    meetingRoomId: meeting?.meetingRoomId ?? null,
    meetingCreatedAt: meeting?.createdDate ?? null,
    trialMode:
      student.trialClassMode || student.trialMode || "Online",
    scheduledStartDate: meeting?.scheduledStartDate ?? schedule.date,
    scheduledFrom: meeting?.scheduledFrom ?? schedule.from,
    scheduledTo: meeting?.scheduledTo ?? schedule.to,
    studentEmailStatus: emailStatus.studentEmailStatus,
    teacherEmailStatus: emailStatus.teacherEmailStatus,
  };
};

export const rescheduleTrial = async (
  tenantId: string,
  trialId: string,
  updatedBy: string,
  input: { scheduledStartDate: Date; scheduledFrom: string; scheduledTo: string }
) => {
  const trial = await getTrial(tenantId, trialId);
  const [student, assignment, meeting, studentFeedback, teacherFeedback] =
    await Promise.all([
      getStudentRecord(trial),
      TrialAssignmentModel.findOne({ tenantId, trialId }).lean().exec(),
      getMeeting(tenantId, trialId),
      StudentTrialFeedback.exists({ tenantId, trialId }),
      TeacherTrialFeedback.exists({ tenantId, trialId }),
    ]);

  if (!assignment || !meeting?.meetingLink) {
    throw conflict("The trial must be assigned and scheduled before it can be rescheduled");
  }
  if (/completed|cancelled|canceled/i.test(meeting.meetingStatus || "")) {
    throw conflict("A completed or cancelled trial cannot be rescheduled");
  }
  if (studentFeedback || teacherFeedback) {
    throw conflict("A trial cannot be rescheduled after feedback has been submitted");
  }

  const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
  const schedule = {
    date: new Date(input.scheduledStartDate),
    from: input.scheduledFrom.trim(),
    to: input.scheduledTo.trim(),
  };
  if (
    Number.isNaN(schedule.date.getTime()) ||
    !timePattern.test(schedule.from) ||
    !timePattern.test(schedule.to) ||
    schedule.to <= schedule.from
  ) {
    throw badRequest("A valid scheduled date and time range are required");
  }
  if (
    meeting.scheduledStartDate &&
    new Date(meeting.scheduledStartDate).toISOString().slice(0, 10) ===
      schedule.date.toISOString().slice(0, 10) &&
    meeting.scheduledFrom === schedule.from &&
    meeting.scheduledTo === schedule.to
  ) {
    throw badRequest("The new schedule must differ from the current schedule");
  }

  await ensureTeacherAvailableForTrial(
    tenantId,
    trialId,
    assignment.teacherId,
    schedule
  );

  const updatedAt = new Date();
  const [studentUpdate, updatedAssignment, updatedMeeting] = await Promise.all([
    StudentModel.updateOne(
      { _id: student._id, tenantId, trialId },
      {
        $set: {
          trialClassSchedule: schedule.date,
          availableFromTime: schedule.from,
          availableToTime: schedule.to,
          studentStatus: "rescheduled",
          lastUpdatedBy: updatedBy,
          lastUpdatedDate: updatedAt,
        },
      }
    ).exec(),
    TrialAssignmentModel.findOneAndUpdate(
      { tenantId, trialId },
      {
        $set: {
          scheduledStartDate: schedule.date,
          scheduledFrom: schedule.from,
          scheduledTo: schedule.to,
          trialWorkflowStatus: "rescheduled",
        },
      },
      { new: true, runValidators: true }
    ).exec(),
    MeetingSchedule.findOneAndUpdate(
      { tenantId, trialId },
      {
        $set: {
          scheduledStartDate: schedule.date,
          scheduledEndDate: schedule.date,
          scheduledFrom: schedule.from,
          scheduledTo: schedule.to,
          meetingStatus: "scheduled",
          studentResponse: "PENDING",
          studentEmailStatus: "pending",
          teacherEmailStatus: "pending",
          lastUpdatedBy: updatedBy,
          lastUpdatedDate: updatedAt,
        },
      },
      { new: true, runValidators: true }
    ).exec(),
  ]);

  if (!studentUpdate.matchedCount || !updatedAssignment || !updatedMeeting) {
    throw conflict("The trial schedule could not be updated across all records");
  }

  const emailStatus = await sendTrialMeetingInvitations(
    tenantId,
    trialId,
    updatedMeeting,
    student,
    { userName: assignment.teacherName, email: assignment.teacherEmail },
    assignment.courseName,
    true
  );

  return {
    success: true,
    message: "Trial rescheduled successfully",
    trial: updatedAssignment,
    meetingLink: updatedMeeting.meetingLink,
    meetingStatus: updatedMeeting.meetingStatus,
    scheduledStartDate: updatedMeeting.scheduledStartDate,
    scheduledFrom: updatedMeeting.scheduledFrom,
    scheduledTo: updatedMeeting.scheduledTo,
    studentEmailStatus: emailStatus.studentEmailStatus,
    teacherEmailStatus: emailStatus.teacherEmailStatus,
  };
};

export const submitStudentTrialFeedback = async (
  tenantId: string,
  trialId: string,
  authenticatedStudentId: string,
  input: Pick<
    IStudentTrialFeedback,
    "interestStatus" | "overallRating" | "feedbackComments"
  >
) => {
  const trial = await getTrial(tenantId, trialId);
  const student = await getStudentRecord(trial);
  if (
    authenticatedStudentId !== student.studentId &&
    authenticatedStudentId !== (student as any)._id.toString()
  ) {
    throw forbidden("Only the student associated with this trial can submit feedback");
  }
  await ensureMeetingCompleted(tenantId, trialId);

  try {
    const feedback = await StudentTrialFeedback.create({
      tenantId,
      trialId,
      studentRecordId: String(student._id),
      ...(student.studentId ? { studentId: student.studentId } : {}),
      ...input,
    });
    const status = await syncFeedbackStatus(tenantId, trialId);
    return { feedback, status };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      throw conflict("Student feedback has already been submitted");
    }
    throw error;
  }
};

export const submitGuestStudentTrialFeedback = async (
  trialId: string,
  input: Pick<
    IStudentTrialFeedback,
    "interestStatus" | "overallRating" | "feedbackComments"
  >
) => {
  const matchingBookings = await StudentModel.find({ trialId: trialId.trim() })
    .select("tenantId")
    .limit(2)
    .lean()
    .exec();

  if (matchingBookings.length === 0) {
    throw notFound("Trial not found");
  }
  if (matchingBookings.length > 1) {
    throw conflict("Trial ID matches multiple tenants; guest feedback cannot be resolved");
  }

  const booking = matchingBookings[0];
  return submitStudentTrialFeedback(
    booking.tenantId,
    trialId.trim(),
    String(booking._id),
    input
  );
};

export const completeTrialMeeting = async (tenantId: string, trialId: string) => {
  const trial = await getTrial(tenantId, trialId);
  const [meeting, assignment, student] = await Promise.all([
    getMeeting(tenantId, trialId),
    TrialAssignmentModel.exists({ tenantId, trialId }),
    getStudentRecord(trial),
  ]);
  if (!assignment) {
    throw notFound("Trial assignment not found");
  }
  if (!meeting) {
    throw notFound("Trial meeting not found");
  }

  const endedAt = new Date();
  await MeetingSchedule.updateOne(
    { tenantId, trialId },
    {
      $set: {
        meetingStatus: "completed",
        meetingEndedAt: endedAt,
        lastUpdatedDate: endedAt,
      },
    }
  ).exec();
  const [assignmentUpdate, studentUpdate] = await Promise.all([
    TrialAssignmentModel.updateOne(
      { tenantId, trialId },
      {
        $set: {
          trialWorkflowStatus: "feedback_pending",
        },
      }
    ).exec(),
    StudentModel.updateOne(
      { _id: student._id, tenantId, trialId },
      {
        $set: {
          studentStatus: "feedback_pending",
          lastUpdatedDate: endedAt,
        },
      }
    ).exec(),
  ]);
  if (!assignmentUpdate.matchedCount || !studentUpdate.matchedCount) {
    throw conflict("Trial status could not be synchronized with the student booking");
  }

  return {
    trialId,
    meetingStatus: "completed",
    meetingEndedAt: endedAt,
    status: "feedback_pending",
    studentStatus: "feedback_pending",
  };
};

export const resendTrialMeetingInvitations = async (
  tenantId: string,
  trialId: string
) => {
  const trial = await getTrial(tenantId, trialId);
  const [student, meeting] = await Promise.all([
    getStudentRecord(trial),
    getMeeting(tenantId, trialId),
  ]);
  const assignedTeacherId =
    trial.assignedTeacherId || trial.teacher?.teacherId;
  if (!assignedTeacherId) {
    throw conflict("A teacher is not assigned to this trial");
  }
  const teacher = await UserModel.findOne({
    tenantId,
    userId: assignedTeacherId,
    role: "TEACHER",
  }).exec();
  if (!teacher) {
    throw notFound("Assigned teacher not found");
  }
  if (!meeting?.meetingLink) {
    throw notFound("Trial meeting not found");
  }

  return sendTrialMeetingInvitations(
    tenantId,
    trialId,
    meeting,
    student,
    {
      userName: teacher.userName,
      email: teacher.email,
    },
    trial.assignedCourseName || trial.student.learningInterest
  );
};

export const submitTeacherTrialFeedback = async (
  tenantId: string,
  trialId: string,
  authenticatedTeacherId: string,
  input: Pick<
    ITeacherTrialFeedback,
    "learningLevel" | "understanding" | "participation" | "overallFeedback"
  >
) => {
  const trial = await getTrial(tenantId, trialId);
  const assignedTeacherId = trial.assignedTeacherId || trial.teacher?.teacherId;
  if (!assignedTeacherId || authenticatedTeacherId !== assignedTeacherId) {
    throw forbidden("Only the assigned teacher can submit feedback");
  }
  await ensureMeetingCompleted(tenantId, trialId);
  const student = await getStudentRecord(trial);

  try {
    const feedback = await TeacherTrialFeedback.create({
      tenantId,
      trialId,
      teacherId: assignedTeacherId,
      studentRecordId: String(student._id),
      ...(student.studentId ? { studentId: student.studentId } : {}),
      ...input,
    });
    const status = await syncFeedbackStatus(tenantId, trialId);
    return { feedback, status };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      throw conflict("Teacher feedback has already been submitted");
    }
    throw error;
  }
};

export const getTrialManagementDetails = async (
  tenantId: string,
  trialId: string
) => {
  const trial = await getTrial(tenantId, trialId);
  const [student, teacher, meeting, studentFeedback, teacherFeedback] =
    await Promise.all([
      getStudentRecord(trial),
      trial.assignedTeacherId
        ? UserModel.findOne({
            tenantId,
            userId: trial.assignedTeacherId,
            role: "TEACHER",
          }).lean().exec()
        : Promise.resolve(null),
      getMeeting(tenantId, trialId),
      StudentTrialFeedback.findOne({ tenantId, trialId }).lean().exec(),
      TeacherTrialFeedback.findOne({ tenantId, trialId }).lean().exec(),
    ]);

  return {
    trialId,
    tenantId,
    status: trial.trialWorkflowStatus ?? "scheduled",
    assignmentStatus: trial.assignmentStatus,
    trialMode: trial.student.trialMode || "Online",
    interestStatus: trial.interestStatus ?? null,
    studentFeedbackStatus: trial.studentFeedbackStatus ?? "pending",
    teacherFeedbackStatus: trial.teacherFeedbackStatus ?? "pending",
    student: {
      studentRecordId: String(student._id),
      studentId: student.studentId,
      firstName: student.firstName,
      lastName: student.lastName,
      email: student.email,
      phoneNumber: student.phoneNumber,
    },
    course: {
      courseId: trial.assignedCourseId || null,
      courseName: trial.assignedCourseName || trial.student.learningInterest,
    },
    teacher: teacher
      ? {
          teacherId: teacher.userId,
          teacherName: teacher.userName,
          teacherEmail: teacher.email,
        }
      : null,
    assignmentNotes: trial.assignmentNotes ?? "",
    meeting: meeting
      ? {
          meetingLink: meeting.meetingLink,
          meetingRoomId: meeting.meetingRoomId ?? null,
          meetingStatus: meeting.meetingStatus,
          meetingStartedAt: meeting.meetingStartedAt ?? null,
          meetingEndedAt: meeting.meetingEndedAt ?? null,
          studentEmailStatus: meeting.studentEmailStatus ?? "pending",
          teacherEmailStatus: meeting.teacherEmailStatus ?? "pending",
          scheduledStartDate: meeting.scheduledStartDate,
          scheduledFrom: meeting.scheduledFrom,
          scheduledTo: meeting.scheduledTo,
        }
      : null,
    studentFeedback,
    teacherFeedback,
  };
};

export const getTrialFeedback = async (
  tenantId: string,
  trialId: string,
  kind: "student" | "teacher"
) => {
  await getTrial(tenantId, trialId);
  return kind === "student"
    ? StudentTrialFeedback.findOne({ tenantId, trialId }).lean().exec()
    : TeacherTrialFeedback.findOne({ tenantId, trialId }).lean().exec();
};
