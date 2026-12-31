import { Request, ResponseToolkit } from "@hapi/hapi";
import { badRequest, forbidden, unauthorized } from "@hapi/boom";
import { z } from "zod";
import {
  assignTrialTeacher,
  getTrialFeedback,
  getTrialManagementDetails,
  submitGuestStudentTrialFeedback,
  submitTeacherTrialFeedback,
  completeTrialMeeting,
  rescheduleTrial,
  resendTrialMeetingInvitations,
} from "../../operations/trialManagement";

const objectIdLike = z.string().trim().min(1);
const assignmentSchema = z.object({
  trialId: objectIdLike,
  courseId: objectIdLike.optional(),
  courseName: objectIdLike.optional(),
  scheduledStartDate: z.coerce.date().optional(),
  scheduledFrom: z.string().optional(),
  scheduledTo: z.string().optional(),
  teacher: z.object({
    teacherId: objectIdLike,
    teacherName: objectIdLike,
  }).strict(),
  assignmentNotes: z.string().max(2000).optional(),
}).strict();
const rescheduleSchema = z.object({
  scheduledStartDate: z.coerce.date(),
  scheduledFrom: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  scheduledTo: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
}).strict();
const studentFeedbackSchema = z.object({
  trialId: objectIdLike.optional(),
  interestStatus: z.enum(["interested", "not_interested", "need_more_time"]),
  overallRating: z.number().int().min(1).max(5),
  feedbackComments: z.string().trim().min(1).max(5000),
}).strict();
const teacherFeedbackSchema = z.object({
  trialId: objectIdLike.optional(),
  learningLevel: z.enum(["beginner", "intermediate", "advanced"]),
  understanding: z.enum(["excellent", "good", "average"]),
  participation: z.enum(["active", "moderate", "low"]),
  overallFeedback: z.string().trim().min(1).max(5000),
}).strict();

type AuthIdentity = {
  tenantId: string;
  userId: string;
  roles: string[];
};

const getIdentity = (credentials: unknown): AuthIdentity => {
  if (!credentials || typeof credentials !== "object") {
    throw unauthorized("Authenticated identity is missing");
  }
  const outer = credentials as Record<string, unknown>;
  const claims =
    outer.credentials && typeof outer.credentials === "object"
      ? (outer.credentials as Record<string, unknown>)
      : outer;
  const userId =
    (typeof claims.userId === "string" && claims.userId) ||
    (typeof claims.sub === "string" && claims.sub);
  const tenantId = claims.tenantId;
  const roles = Array.isArray(claims.role)
    ? claims.role.filter((role): role is string => typeof role === "string")
    : typeof claims.role === "string"
      ? [claims.role]
      : [];
  if (!userId || typeof tenantId !== "string" || !tenantId.trim()) {
    throw unauthorized("Authenticated tenant or user identity is missing");
  }
  return { tenantId: tenantId.trim(), userId: userId.trim(), roles };
};

const requireRole = (identity: AuthIdentity, allowed: string[]) => {
  if (!identity.roles.some((role) => allowed.includes(role.toUpperCase()))) {
    throw forbidden("You are not authorized to perform this action");
  }
};

const canViewTrial = (
  identity: AuthIdentity,
  details: Awaited<ReturnType<typeof getTrialManagementDetails>>
) => {
  const roles = identity.roles.map((role) => role.toUpperCase());
  if (roles.some((role) => ["ADMIN", "SUPERADMIN", "ACADEMICCOACH"].includes(role))) {
    return;
  }
  if (
    roles.includes("STUDENT") &&
    (details.student.studentId === identity.userId ||
      details.student.studentRecordId === identity.userId)
  ) {
    return;
  }
  if (
    roles.includes("TEACHER") &&
    details.teacher?.teacherId === identity.userId
  ) {
    return;
  }
  throw forbidden("You are not authorized to view this trial");
};

export default {
  async assignTeacher(req: Request, h: ResponseToolkit) {
    const identity = getIdentity(req.auth.credentials);
    requireRole(identity, ["ADMIN", "SUPERADMIN", "ACADEMICCOACH"]);
    const input = assignmentSchema.parse(req.payload);
    const result = await assignTrialTeacher(
      identity.tenantId,
      input.trialId,
      input.teacher.teacherId,
      input.teacher.teacherName,
      input.assignmentNotes,
      identity.userId
    );
    return h.response({ success: true, data: result }).code(200);
  },

  async submitStudentFeedback(req: Request, h: ResponseToolkit) {
    const input = studentFeedbackSchema.parse(req.payload);
    const trialId = input.trialId || String(req.params.trialId || "");
    if (!trialId) {
      throw badRequest("trialId is required");
    }
    const { trialId: _trialId, ...feedback } = input;
    const result = await submitGuestStudentTrialFeedback(trialId, feedback);
    return h.response({ success: true, data: result }).code(201);
  },

  async submitTeacherFeedback(req: Request, h: ResponseToolkit) {
    const identity = getIdentity(req.auth.credentials);
    requireRole(identity, ["TEACHER"]);
    const input = teacherFeedbackSchema.parse(req.payload);
    const trialId = input.trialId || String(req.params.trialId || "");
    if (!trialId) {
      throw unauthorized("trialId is required");
    }
    const { trialId: _trialId, ...feedback } = input;
    const result = await submitTeacherTrialFeedback(
      identity.tenantId,
      trialId,
      identity.userId,
      feedback
    );
    return h.response({ success: true, data: result }).code(201);
  },

  async completeMeeting(req: Request, h: ResponseToolkit) {
    const identity = getIdentity(req.auth.credentials);
    requireRole(identity, ["ADMIN", "SUPERADMIN", "ACADEMICCOACH", "TEACHER"]);
    const result = await completeTrialMeeting(
      identity.tenantId,
      String(req.params.trialId)
    );
    return h.response({ success: true, data: result }).code(200);
  },

  async reschedule(req: Request, h: ResponseToolkit) {
    const identity = getIdentity(req.auth.credentials);
    requireRole(identity, ["ADMIN", "SUPERADMIN", "ACADEMICCOACH"]);
    const input = rescheduleSchema.parse(req.payload);
    const result = await rescheduleTrial(
      identity.tenantId,
      String(req.params.trialId),
      identity.userId,
      input
    );
    return h.response({ success: true, data: result }).code(200);
  },

  async resendInvitations(req: Request, h: ResponseToolkit) {
    const identity = getIdentity(req.auth.credentials);
    requireRole(identity, ["ADMIN", "SUPERADMIN", "ACADEMICCOACH"]);
    const result = await resendTrialMeetingInvitations(
      identity.tenantId,
      String(req.params.trialId)
    );
    return h.response({
      success: true,
      data: result,
    }).code(200);
  },

  async getTrial(req: Request, h: ResponseToolkit) {
    const identity = getIdentity(req.auth.credentials);
    const details = await getTrialManagementDetails(
      identity.tenantId,
      String(req.params.trialId)
    );
    canViewTrial(identity, details);
    return h.response({ success: true, data: details }).code(200);
  },

  async getStudentFeedback(req: Request, h: ResponseToolkit) {
    const identity = getIdentity(req.auth.credentials);
    const trialId = String(req.params.trialId);
    const details = await getTrialManagementDetails(identity.tenantId, trialId);
    canViewTrial(identity, details);
    const feedback = await getTrialFeedback(identity.tenantId, trialId, "student");
    return h.response({ success: true, data: feedback }).code(200);
  },

  async getTeacherFeedback(req: Request, h: ResponseToolkit) {
    const identity = getIdentity(req.auth.credentials);
    const trialId = String(req.params.trialId);
    const details = await getTrialManagementDetails(identity.tenantId, trialId);
    canViewTrial(identity, details);
    const feedback = await getTrialFeedback(identity.tenantId, trialId, "teacher");
    return h.response({ success: true, data: feedback }).code(200);
  },

  async getFeedbackSummary(req: Request, h: ResponseToolkit) {
    const identity = getIdentity(req.auth.credentials);
    const details = await getTrialManagementDetails(
      identity.tenantId,
      String(req.params.trialId)
    );
    canViewTrial(identity, details);
    return h.response({
      success: true,
      data: {
        trialId: details.trialId,
        status: details.status,
        interestStatus: details.interestStatus,
        studentFeedback: details.studentFeedback,
        teacherFeedback: details.teacherFeedback,
      },
    }).code(200);
  },
};
