import { badRequest } from "@hapi/boom";
import type { Request, ResponseToolkit } from "@hapi/hapi";
import { Readable } from "stream";
import { randomUUID } from "crypto";
import { z } from "zod";
import { uploadFileToSharePoint } from "../../shared/sharepoint";
import {
  acknowledgeTicket,
  createTicket,
  forwardTicket,
  getTicketDashboardCards,
  getTicketDetails,
  getTicketHistory,
  listTickets,
  reopenTicket,
  resolveTicket,
} from "../../operations/tickets";
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from "../../shared/enum";

const attachmentSchema = z
  .object({
    fileName: z.string().trim().min(1).max(255),
    fileUrl: z
      .string()
      .trim()
      .regex(
        /^\/files\/view\/[A-Za-z0-9_-][A-Za-z0-9._-]*$/,
        "Attachments must use the SharePoint file-view route",
      ),
    mimeType: z.string().trim().regex(/^[\w.+-]+\/[\w.+-]+$/).max(100),
  })
  .strict();

const base64AttachmentSchema = z
  .object({
    fileName: z.string().trim().min(1).max(255),
    mimeType: z.string().trim().regex(/^[\w.+-]+\/[\w.+-]+$/).max(100),
    contentBase64: z
      .string()
      .regex(
        /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/,
        "Attachment content must be standard base64",
      )
      .min(4),
  })
  .strict();

const createSchema = z
  .object({
    subject: z.string().trim().min(1).max(150),
    category: z.nativeEnum(TICKET_CATEGORIES),
    priority: z.nativeEnum(TICKET_PRIORITIES).optional(),
    relatedTo: z.string().trim().max(100).optional(),
    description: z.string().trim().min(1).max(5000),
    attachments: z.array(attachmentSchema).max(10).optional(),
  })
  .strict();

const listSchema = z
  .object({
    view: z.enum(["received", "raised", "all"]).default("received"),
    role: z.string().trim().min(1).max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    sortBy: z
      .enum(["createdAt", "updatedAt", "ticketNumber", "priority", "status"])
      .default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
    status: z.nativeEnum(TICKET_STATUSES).optional(),
    category: z.nativeEnum(TICKET_CATEGORIES).optional(),
    priority: z.nativeEnum(TICKET_PRIORITIES).optional(),
  })
  .strict();

const idSchema = z.object({ ticketId: z.string().trim().min(1).max(100) });
const forwardSchema = z
  .object({
    recipientRole: z.string().trim().min(1).max(100),
    recipientIds: z.array(z.string().trim().min(1).max(100)).min(1).max(50),
    message: z.string().trim().max(2000).optional(),
  })
  .strict();
const statusSchema = z
  .object({
    message: z.string().trim().max(2000).optional(),
    resolutionNote: z.string().trim().max(2000).optional(),
    acknowledgementMessage: z.string().trim().max(2000).optional(),
    sendEmail: z.boolean().optional(),
    sendNotification: z.boolean().optional(),
  })
  .strict();

const parse = <S extends z.ZodTypeAny>(
  schema: S,
  value: unknown,
): z.output<S> => {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw badRequest(result.error.issues[0]?.message || "Invalid request");
  }
  return result.data;
};

const credentials = (req: Request): unknown => req.auth.credentials;
const ticketId = (req: Request): string => parse(idSchema, req.params).ticketId;

const parseJsonField = (value: unknown): unknown => {
  if (typeof value !== "string") {
    return value;
  }

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

async function streamToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Uint8Array[] = [];

  for await (const chunk of stream) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    chunks.push(new Uint8Array(buffer));
  }

  return Buffer.concat(chunks);
}

async function uploadTicketAttachment(
  fileName: string,
  mimeType: string,
  fileBuffer: Buffer,
  index: number,
): Promise<z.output<typeof attachmentSchema>> {
  const safeFileName = fileName.replace(/[\\/:*?"<>|]/g, "_");
  const validatedMimeType = attachmentSchema.shape.mimeType.safeParse(mimeType);
  if (!validatedMimeType.success) {
    throw badRequest("Attachment file type is invalid");
  }

  const uploadedFile = await uploadFileToSharePoint(
    fileBuffer,
    `ticket-${randomUUID()}-${index + 1}-${safeFileName}`,
  );
  if (!uploadedFile.fileId) {
    throw new Error("SharePoint upload did not return a file ID");
  }

  return {
    fileName,
    fileUrl: `/files/view/${uploadedFile.fileId}`,
    mimeType: validatedMimeType.data,
  };
}

async function uploadTicketAttachments(
  files: Readable[],
): Promise<z.output<typeof attachmentSchema>[]> {
  const uploadedAttachments: z.output<typeof attachmentSchema>[] = [];

  for (const [index, file] of files.entries()) {
    const metadata = file as Readable & {
      hapi?: {
        filename?: string;
        headers?: { "content-type"?: string };
      };
      filename?: string;
    };
    const fileName = (metadata.hapi?.filename || metadata.filename || "").trim();
    const mimeType =
      metadata.hapi?.headers?.["content-type"] || "application/octet-stream";

    if (!fileName || fileName.length > 255) {
      throw badRequest(
        "Attachment file names must be between 1 and 255 characters",
      );
    }

    uploadedAttachments.push(
      await uploadTicketAttachment(
        fileName,
        mimeType,
        await streamToBuffer(file),
        index,
      ),
    );
  }

  return uploadedAttachments;
}

async function uploadBase64TicketAttachments(
  attachments: z.output<typeof base64AttachmentSchema>[],
): Promise<z.output<typeof attachmentSchema>[]> {
  const uploadedAttachments: z.output<typeof attachmentSchema>[] = [];

  for (const [index, attachment] of attachments.entries()) {
    const fileBuffer = Buffer.from(attachment.contentBase64, "base64");
    if (
      fileBuffer.length === 0 ||
      fileBuffer.toString("base64") !== attachment.contentBase64
    ) {
      throw badRequest("Attachment content must be valid, non-empty base64");
    }

    uploadedAttachments.push(
      await uploadTicketAttachment(
        attachment.fileName,
        attachment.mimeType,
        fileBuffer,
        index,
      ),
    );
  }

  return uploadedAttachments;
}

export default {
  async create(req: Request, h: ResponseToolkit) {
    const rawPayload = (req.payload || {}) as Record<string, unknown>;
    const rawAttachments = parseJsonField(rawPayload.attachments);
    const attachmentItems =
      rawAttachments == null
        ? []
        : Array.isArray(rawAttachments)
          ? rawAttachments
          : [rawAttachments];
    const files = attachmentItems.filter(
      (attachment): attachment is Readable => attachment instanceof Readable,
    );
    const base64Items = attachmentItems.filter(
      (attachment) =>
        typeof attachment === "object" &&
        attachment !== null &&
        "contentBase64" in attachment,
    );
    const existingAttachments = attachmentItems.filter(
      (attachment) =>
        !(attachment instanceof Readable) && !base64Items.includes(attachment),
    );
    const base64Result = z
      .array(base64AttachmentSchema)
      .max(10)
      .safeParse(base64Items);
    if (!base64Result.success) {
      throw badRequest(
        base64Result.error.issues[0]?.message || "Invalid base64 attachment",
      );
    }

    const input = parse(createSchema, {
      ...rawPayload,
      attachments: existingAttachments,
    });

    if (
      (input.attachments?.length || 0) +
        files.length +
        base64Result.data.length >
      10
    ) {
      throw badRequest("A ticket can have at most 10 attachments");
    }

    const uploadedAttachments = [
      ...(await uploadTicketAttachments(files)),
      ...(await uploadBase64TicketAttachments(base64Result.data)),
    ];
    const result = await createTicket(credentials(req), {
      ...input,
      attachments: [...(input.attachments || []), ...uploadedAttachments],
    });
    return h
      .response({
        success: true,
        message: "Ticket created successfully",
        data: result.ticket,
      })
      .code(201);
  },

  async list(req: Request, h: ResponseToolkit) {
    const input = parse(listSchema, req.query);
    const result = await listTickets(credentials(req), input);
    return h
      .response({
        success: true,
        message: "Tickets retrieved successfully",
        data: result,
      })
      .code(200);
  },

  async details(req: Request, h: ResponseToolkit) {
    const result = await getTicketDetails(credentials(req), ticketId(req));
    return h
      .response({
        success: true,
        message: "Ticket retrieved successfully",
        data: result,
      })
      .code(200);
  },

  async history(req: Request, h: ResponseToolkit) {
    const result = await getTicketHistory(credentials(req), ticketId(req));
    return h
      .response({
        success: true,
        message: "Ticket history retrieved successfully",
        data: result,
      })
      .code(200);
  },


async dashboardCards(req: Request, h: ResponseToolkit) {
  const result = await getTicketDashboardCards(credentials(req));

  return h
    .response({
      success: true,
      message: "Ticket dashboard cards retrieved successfully",
      data: result,
    })
    .code(200);
},

  async forward(req: Request, h: ResponseToolkit) {
    const input = parse(forwardSchema, req.payload);
    const result = await forwardTicket(credentials(req), ticketId(req), input);
    return h
      .response({
        success: true,
        message: "Ticket forwarded successfully",
        data: result.ticket,
        notificationsSent: result.notificationsSent,
      })
      .code(200);
  },

  async acknowledge(req: Request, h: ResponseToolkit) {
    const input = parse(statusSchema, req.payload || {});
    const result = await acknowledgeTicket(
      credentials(req),
      ticketId(req),
      {
        message: input.acknowledgementMessage || input.message,
        sendEmail: input.sendEmail,
        sendNotification: input.sendNotification,
      },
    );
    return h
      .response({
        success: true,
        message: "Ticket acknowledged successfully",
        data: result.ticket,
        notificationsSent: result.notificationsSent,
        emailSent: result.emailSent,
      })
      .code(200);
  },

  async resolve(req: Request, h: ResponseToolkit) {
    const input = parse(statusSchema, req.payload || {});
    const result = await resolveTicket(
      credentials(req),
      ticketId(req),
      {
        message: input.resolutionNote || input.message,
        sendEmail: input.sendEmail,
        sendNotification: input.sendNotification,
      },
    );
    return h
      .response({
        success: true,
        message: "Ticket resolved successfully",
        data: result.ticket,
        notificationsSent: result.notificationsSent,
        emailSent: result.emailSent,
      })
      .code(200);
  },

  async reopen(req: Request, h: ResponseToolkit) {
    const input = parse(statusSchema, req.payload || {});
    const result = await reopenTicket(credentials(req), ticketId(req), input.message);
    return h
      .response({
        success: true,
        message: "Ticket reopened successfully",
        data: result.ticket,
        notificationsSent: result.notificationsSent,
      })
      .code(200);
  },
};