import { Request, ResponseObject, ResponseToolkit } from '@hapi/hapi'; 
import { zodleaverequestSchema } from '../../models/leaverequest';
import { z } from 'zod';
import { cancelApplicantLeaveRequest, createLeaveRequest, dashboardLeaveRequestCounts, getAllLeaveList, getAllLeaveSummaryList, getLeaveRequestRecordByEmployeeId, getLeaveSummaryImpactById, updateLeaveRequest } from '../../operations/leaveRequest';
import { ILeaveRequest } from '../../../types/models.types';
import mongoose from 'mongoose';
import { isNil } from 'lodash';
import { leaveRequestMessages } from '../../config/messages';
import { notFound } from '@hapi/boom';
import { Readable } from 'stream';
import { randomUUID } from 'crypto';
import { uploadFileToSharePoint } from '../../shared/sharepoint';
import { ILeaveAttachment } from '../../../types/models.types';

const leaveAttachmentSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  fileUrl: z.string().trim().min(1),
  mimeType: z.string().trim().min(1),
});

const allowedLeaveAttachmentTypes = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/jpeg',
  'image/png',
]);

const streamToBuffer = async (stream: Readable): Promise<Buffer> => {
  const chunks: Uint8Array[] = [];
  for await (const chunk of stream) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    chunks.push(new Uint8Array(buffer));
  }
  return Buffer.concat(chunks);
};

const uploadLeaveAttachments = async (
  rawAttachments: unknown,
): Promise<ILeaveAttachment[]> => {
  if (rawAttachments == null) return [];
  const attachmentItems = Array.isArray(rawAttachments)
    ? rawAttachments
    : [rawAttachments];
  if (attachmentItems.length > 10) {
    throw new Error('A leave request can have at most 10 attachments');
  }

  const uploadedAttachments: ILeaveAttachment[] = [];
  for (const [index, attachment] of attachmentItems.entries()) {
    if (attachment instanceof Readable) {
      const metadata = attachment as Readable & {
        hapi?: { filename?: string; headers?: { 'content-type'?: string } };
        filename?: string;
      };
      const fileName = (metadata.hapi?.filename || metadata.filename || '').trim();
      const mimeType =
        metadata.hapi?.headers?.['content-type'] || 'application/octet-stream';

      if (!fileName) throw new Error('Attachment file name is required');
      if (!allowedLeaveAttachmentTypes.has(mimeType)) {
        throw new Error('Unsupported attachment file type');
      }

      const fileBuffer = await streamToBuffer(attachment);
      if (!fileBuffer.length) throw new Error('Attachment file cannot be empty');
      const safeFileName = fileName.replace(/[\\/:*?"<>|]/g, '_');
      const uploadedFile = await uploadFileToSharePoint(
        fileBuffer,
        `leave-${randomUUID()}-${index + 1}-${safeFileName}`,
      );
      uploadedAttachments.push({
        fileName,
        fileUrl: `/files/view/${uploadedFile.fileId}`,
        mimeType,
      });
      continue;
    }

    const result = leaveAttachmentSchema.safeParse(attachment);
    if (!result.success) {
      throw new Error(result.error.issues[0]?.message || 'Invalid attachment');
    }
    uploadedAttachments.push(result.data);
  }

  return uploadedAttachments;
};

const createInputValidation = z.object({
  payload: zodleaverequestSchema
    .pick({
      name: true,
      fromDate: true,
      toDate: true,
      leaveType: true,
      reason: true,
      status: true,
    }),
});

const getLeaveCredentials = (req: Request): Record<string, unknown> => {
  const credentials = req.auth.credentials as Record<string, unknown>;
  return credentials.credentials && typeof credentials.credentials === "object"
    ? credentials.credentials as Record<string, unknown>
    : credentials;
};

const getAuthenticatedLeaveActor = (req: Request) => {
  const credentials = getLeaveCredentials(req);
  const userId =
    typeof credentials.userId === "string"
      ? credentials.userId
      : typeof credentials.sub === "string"
        ? credentials.sub
        : typeof credentials.id === "string"
          ? credentials.id
          : "";
  const userName =
    typeof credentials.userName === "string"
      ? credentials.userName
      : userId;
  const tenantId =
    typeof credentials.tenantId === "string"
      ? credentials.tenantId
      : "";
  const role = Array.isArray(credentials.role)
    ? credentials.role.find((value): value is string =>
        typeof value === "string" && value.trim().length > 0
      ) || ""
    : typeof credentials.role === "string"
      ? credentials.role
      : "";

  return { userId, userName, tenantId, role };
};

const getAuthenticatedLeaveRoles = (req: Request): string[] => {
  const role = getLeaveCredentials(req).role;
  return (Array.isArray(role) ? role : [role])
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.trim().toUpperCase())
    .filter(Boolean);
};

export default {
async createLeaveRequestHandler(req: Request, h: ResponseToolkit): Promise<ResponseObject> {
  try {
    const rawPayload = (req.payload || {}) as Record<string, unknown>;
    let rawAttachments = rawPayload.attachments;
    if (typeof rawAttachments === 'string') {
      try {
        rawAttachments = JSON.parse(rawAttachments);
      } catch {
        return h.response({ error: 'Invalid attachments format' }).code(400);
      }
    }
    const attachments = await uploadLeaveAttachments(rawAttachments);

    const result = createInputValidation.safeParse({ payload: rawPayload });

    if (!result.success) {
      return h.response({ error: result.error.flatten() }).code(400);
    }

    const { payload } = result.data;

    const actor = getAuthenticatedLeaveActor(req);
    if (!actor.userId || !actor.tenantId) {
      return h.response({ error: "Authenticated account is unavailable" }).code(401);
    }

    const leaveRequest = await createLeaveRequest(payload, actor, attachments);

    if ('error' in leaveRequest) {
      return h.response({ error: leaveRequest.error }).code(400);
    }

    return h.response({
      message: 'Leave request processed successfully',
      data: leaveRequest,
    }).code(201);
  } catch (error) {
    return h.response({
      error: error instanceof Error ? error.message : error,
    }).code(400);
  }
}

,

//summary API for Leave


async updateLeaveRequestHandler(req: Request, h: ResponseToolkit) {
  try {
    const { id } = req.params as { id: string }; // Now summaryId
    const payload = req.payload as Partial<ILeaveRequest>;

    const summaryIdentifier = typeof id === "string" ? id.trim() : "";
    if (
      !mongoose.Types.ObjectId.isValid(summaryIdentifier) &&
      !/^LV-\d+$/i.test(summaryIdentifier)
    ) {
      return h.response({ error: "Invalid leave summary ID or requestId format" }).code(400);
    }

    const credentials = req.auth.credentials as Record<string, unknown>;
    const roles = Array.isArray(credentials.role)
      ? credentials.role
      : typeof credentials.role === "string"
        ? [credentials.role]
        : [];
    const isAdmin = roles.some(
      (role) => typeof role === "string" && role.trim().toUpperCase() === "ADMIN",
    );
    if (!isAdmin) {
      return h.response({ error: "Only admins can approve or reject leave requests" }).code(403);
    }

    const actor = getAuthenticatedLeaveActor(req);
    if (!actor.userId || !actor.tenantId) {
      return h.response({ error: "Authenticated account is unavailable" }).code(401);
    }

    const result = await updateLeaveRequest(summaryIdentifier, payload, actor);

    if (result.error) {
      return h.response({ error: result.error }).code(400);
    }

    return h.response({
      message: "Leave summary and matching request updated successfully",
      data: result.updatedLeave,
      totalLeaveCounts: result.totalCounts,
    }).code(200);
  } catch (error) {
    return h.response({
      error: error instanceof Error ? error.message : error,
    }).code(500);
  }
}

,

async cancelApplicantLeaveRequestHandler(req: Request, h: ResponseToolkit) {
  const actor = getAuthenticatedLeaveActor(req);
  if (!actor.userId || !actor.tenantId) {
    return h.response({ error: "Authenticated account is unavailable" }).code(401);
  }

  const identifier = String(req.params.id || "").trim();
  if (!identifier) {
    return h.response({ error: "Leave request ID is required" }).code(400);
  }

  const result = await cancelApplicantLeaveRequest(identifier, actor);
  if (result.error) {
    return h.response({ error: result.error }).code(result.code || 500);
  }

  return h.response({
    message: "Leave request cancelled successfully",
    data: result.updatedLeave,
  }).code(200);
}



,



//leave Request List

    async getleaverequestList(req: Request, h: ResponseToolkit) {
      const result = await getAllLeaveList();
    
      return result;
    },


//leave Summary List

async getleaveSummaryList(req: Request, h: ResponseToolkit) {
  const actor = getAuthenticatedLeaveActor(req);
  if (!actor.userId || !actor.tenantId) {
    return h.response({ error: "Authenticated account is unavailable" }).code(401);
  }

  return getAllLeaveSummaryList(
    actor,
    getAuthenticatedLeaveRoles(req).includes("ADMIN"),
  );
},

//LeaveRequestByID
async getLeaveRecordById(req: Request, h: ResponseToolkit) {
  const employeeId = req.query.employeeId;
  const result = await getLeaveRequestRecordByEmployeeId(employeeId);

  if (!result || result.length === 0) {
    return h.response({ message: "No leave records found" }).code(404);
  }

  return result;
}
,

//LeaveSummaryById
async getLeaveSummaryRecordById(req: Request, h: ResponseToolkit) {
  const actor = getAuthenticatedLeaveActor(req);
  if (!actor.userId || !actor.tenantId) {
    return h.response({ error: "Authenticated account is unavailable" }).code(401);
  }

  const result = await getLeaveSummaryImpactById(
    String(req.params.id),
    actor,
    getAuthenticatedLeaveRoles(req).includes("ADMIN"),
  );
  if (isNil(result)) {
    return notFound(leaveRequestMessages.USER_NOT_FOUND);
  }

  return result;
},

//card counts
  async getLeaveRequestCount(req: Request, h: ResponseToolkit) {
    try {
      const actor = getAuthenticatedLeaveActor(req);
      if (!actor.userId || !actor.tenantId) {
        return h.response({ error: "Authenticated account is unavailable" }).code(401);
      }

      const isAdmin = getAuthenticatedLeaveRoles(req).includes("ADMIN");
      const leaveRequest = await dashboardLeaveRequestCounts({
        tenantId: actor.tenantId,
        ...(!isAdmin ? { employeeId: actor.userId } : {}),
      });
      return h.response(leaveRequest).code(200)
    } catch (error) {
      console.error("Error in leaveRequest:", error)
      return h.response({ error: "Failed to fetch leaveRequest counts." }).code(500)
    }
  },


}
  
  
