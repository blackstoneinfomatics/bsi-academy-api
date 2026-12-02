import { Request, ResponseToolkit } from "@hapi/hapi";
import { z } from "zod";
import {
  getTeacherAttendanceDetailsById,
  getTodayTeacherAttendance,
  recordTeacherAttendance,
  TeacherAttendanceAction,
} from "../../operations/teacherAttendance";

const attendanceActionSchema = z.object({
  action: z.enum(["CHECK_IN", "CHECK_OUT"]),
}).strict();
const attendancePeriodSchema = z.object({
  teacherId: z.string().min(1),
  period: z.enum(["daily", "weekly", "monthly"]).optional(),
}).strict();
const attendanceDetailsQuerySchema = z.object({
  period: z.enum(["daily", "weekly", "monthly"]).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
}).strict();

const getTeacherIdentity = (credentials: unknown) => {
  if (!credentials || typeof credentials !== "object") {
    return null;
  }

  const outer = credentials as Record<string, unknown>;
  const claims =
    outer.credentials && typeof outer.credentials === "object"
      ? (outer.credentials as Record<string, unknown>)
      : outer;
  const subject = [claims.sub, claims.userId, claims.id].find(
    (value): value is string =>
      typeof value === "string" && value.trim().length > 0
  );
  if (!subject) {
    return null;
  }

  return {
    subject: subject.trim(),
    tenantId:
      typeof claims.tenantId === "string" && claims.tenantId.trim()
        ? claims.tenantId.trim()
        : undefined,
  };
};

const isBoomLike = (
  error: unknown
): error is {
  isBoom: true;
  message: string;
  output: { statusCode: number };
} => {
  if (
    typeof error !== "object" ||
    error === null ||
    !("isBoom" in error) ||
    error.isBoom !== true ||
    !("message" in error) ||
    typeof error.message !== "string" ||
    !("output" in error) ||
    typeof error.output !== "object" ||
    error.output === null ||
    !("statusCode" in error.output)
  ) {
    return false;
  }

  return typeof error.output.statusCode === "number";
};

const respondWithError = (h: ResponseToolkit, error: unknown) => {
  if (isBoomLike(error)) {
    return h
      .response({ success: false, message: error.message })
      .code(error.output.statusCode);
  }

  console.error("Teacher attendance error:", error);
  return h
    .response({ success: false, message: "Unable to process teacher attendance" })
    .code(500);
};

const handler = {
  async getToday(req: Request, h: ResponseToolkit) {
    const identity = getTeacherIdentity(req.auth.credentials);
    if (!identity) {
      return h
        .response({ success: false, message: "Authenticated user identity is missing" })
        .code(401);
    }

    const parsedQuery = attendancePeriodSchema.safeParse(req.query);
    if (!parsedQuery.success) {
      return h.response({
        success: false,
        message: "Invalid attendance period",
        errors: parsedQuery.error.issues,
      }).code(400);
    }

    try {
      const attendance = await getTodayTeacherAttendance(
        identity.subject,
        identity.tenantId,
        parsedQuery.data.teacherId,
        parsedQuery.data.period ?? "daily"
      );
      return h.response({
        success: true,
        message: "Teacher attendance fetched successfully",
        data: attendance,
      }).code(200);
    } catch (error) {
      return respondWithError(h, error);
    }
  },

  async getDetails(req: Request, h: ResponseToolkit) {
    const identity = getTeacherIdentity(req.auth.credentials);
    if (!identity) {
      return h
        .response({ success: false, message: "Authenticated user identity is missing" })
        .code(401);
    }

    const parsedQuery = attendanceDetailsQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      return h.response({
        success: false,
        message: "Invalid attendance detail filter",
        errors: parsedQuery.error.issues,
      }).code(400);
    }

    try {
      const attendance = await getTeacherAttendanceDetailsById(
        identity.subject,
        identity.tenantId,
        String(req.params.teacherId),
        parsedQuery.data.period ?? "daily",
        parsedQuery.data.date
      );
      return h.response({
        success: true,
        message: "Teacher attendance details fetched successfully",
        data: attendance,
      }).code(200);
    } catch (error) {
      return respondWithError(h, error);
    }
  },

  async recordAction(req: Request, h: ResponseToolkit) {
    const parsedPayload = attendanceActionSchema.safeParse(req.payload);
    if (!parsedPayload.success) {
      return h.response({
        success: false,
        message: "Invalid attendance action",
        errors: parsedPayload.error.issues,
      }).code(400);
    }

    return record(req, h, parsedPayload.data.action);
  },
};

const record = async (
  req: Request,
  h: ResponseToolkit,
  action: TeacherAttendanceAction
) => {
  const identity = getTeacherIdentity(req.auth.credentials);
  if (!identity) {
    return h
      .response({ success: false, message: "Authenticated teacher identity is missing" })
      .code(401);
  }

  try {
    const result = await recordTeacherAttendance(
      identity.subject,
      identity.tenantId,
      action
    );
    return h.response({
      success: true,
      message: action === "CHECK_IN"
        ? "Teacher checked in successfully"
        : "Teacher checked out successfully",
      data: result,
    }).code(action === "CHECK_IN" ? 201 : 200);
  } catch (error) {
    return respondWithError(h, error);
  }
};

export default handler;
