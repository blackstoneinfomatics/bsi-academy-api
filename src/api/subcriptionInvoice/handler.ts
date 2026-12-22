import { Request, ResponseToolkit } from "@hapi/hapi";
import { z, ZodError } from "zod";
import { SubscriptionInvoiceBaseValidation } from "../../models/subscriptionInvoice";
import { SubscriptionInvoiceStatus } from "../../shared/enum";
import {
  createSubscriptionInvoice,
  getSubscriptionInvoiceDashboardCount,
  getSubscriptionInvoiceByTenantId,
  getSubscriptionInvoiceById,
  getSubscriptionInvoices,
} from "../../operations/subcriptionInvoice";
import { subscriptionInvoiceMessages } from "../../config/messages";
import { throwError } from "../../helpers/throwError";
import {
  separateAttachmentInputs,
  uploadAttachmentsToSharePoint,
} from "../../shared/sharepointAttachments";

const formNumber = (value: unknown) => {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  return typeof value === "number" ? value : Number(value);
};

export const createSubscriptionInvoiceValidation = z.object({
  payload: SubscriptionInvoiceBaseValidation.pick({
    planId: true,
    tenantId: true,
    billingPeriodId: true,
    invoiceDate: true,
    dueDate: true,
    currency: true,
    paymentTerms: true,
    discountAmount: true,
    invoiceNumber: true,
    subscriptionId: true,
    subtotal: true,
    taxAmount: true,
    totalAmount: true,
    nextReminderDate: true,
    notes: true,
    attachments: true,
    createdBy: true,
  }).refine((data) => data.dueDate >= data.invoiceDate, {
    path: ["dueDate"],
    message: "Due date must be greater than or equal to invoice date.",
  }),
});

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ObjectId");

export const getSubscriptionInvoiceByIdValidation = z.object({
  params: z.object({
    invoiceId: objectId,
  }),
});

export const getSubscriptionInvoicesValidation = z.object({
  query: z.object({
    page: z.coerce.number().min(1).default(1),
    limit: z.coerce.number().min(1).max(100).default(10),

    search: z.string().optional(),

    status: z
      .enum([
        SubscriptionInvoiceStatus.PENDING,
        SubscriptionInvoiceStatus.PAID,
        SubscriptionInvoiceStatus.OVERDUE,
        SubscriptionInvoiceStatus.CANCELLED,
        SubscriptionInvoiceStatus.FAILED,
        SubscriptionInvoiceStatus.REFUNDED,
        SubscriptionInvoiceStatus.PARTIALLY_PAID,
      ])
      .optional(),

    tenantName: z.string().optional(),

    planName: z.string().optional(),

    invoiceFromDate: z.coerce.date().optional(),

    invoiceToDate: z.coerce.date().optional(),

    dueFromDate: z.coerce.date().optional(),

    dueToDate: z.coerce.date().optional(),

    sortBy: z
      .enum([
        "invoiceDate",
        "dueDate",
        "invoiceNumber",
        "totalAmount",
        "createdAt",
      ])
      .default("createdAt"),

    sortOrder: z
      .enum(["asc", "desc"])
      .default("desc"),
  }),
});

export default {
  createSubscriptionInvoice: async (request: Request, h: ResponseToolkit) => {
    try {
      const rawPayload = (request.payload || {}) as Record<string, unknown>;
      const attachmentInputs = separateAttachmentInputs(rawPayload.attachments);

      if (attachmentInputs.invalid) {
        return h.response({
          success: false,
          message: "Attachments must be files or HTTPS URLs",
        }).code(400);
      }

      const parsed = createSubscriptionInvoiceValidation.safeParse({
        payload: {
          ...rawPayload,
          paymentTerms: formNumber(rawPayload.paymentTerms),
          discountAmount: formNumber(rawPayload.discountAmount),
          subtotal: formNumber(rawPayload.subtotal),
          taxAmount: formNumber(rawPayload.taxAmount),
          totalAmount: formNumber(rawPayload.totalAmount),
          nextReminderDate:
            rawPayload.nextReminderDate === ""
              ? undefined
              : rawPayload.nextReminderDate,
          attachments: attachmentInputs.urls,
        },
      });

      if (!parsed.success) {
        throwError(parsed.error.errors[0].message, 400);
      }

      const uploadedAttachmentUrls = await uploadAttachmentsToSharePoint(
        attachmentInputs.files,
        "[subscriptionInvoice.create]",
      );
      const result = await createSubscriptionInvoice(
        {
          ...parsed.data?.payload,
          attachments: [
            ...attachmentInputs.urls,
            ...uploadedAttachmentUrls,
          ],
        } as any,
        parsed.data?.payload.tenantId as string,
      );

      return h
        .response({
          message: subscriptionInvoiceMessages.CREATE_SUCCESS,
          data: result,
        })
        .code(200);
    } catch (err: any) {

      return h
        .response({
          success: false,
          message: err.message || "Internal Server Error",
          errorCode: err.statusCode || 500,
        })
        .code(err.statusCode || 500) 
    }
  },

  getSubscriptionInvoiceDashboardCount: async (
    request: Request,
    h: ResponseToolkit,
  ) => {
    try {
      const result = await getSubscriptionInvoiceDashboardCount();

      return h
        .response({
          success: true,
          message:
            subscriptionInvoiceMessages.FETCH_DASHBOARD_COUNT_SUCCESS,
          data: result,
        })
        .code(200);
    } catch (err: any) {
      return h
        .response({
          success: false,
          message: err.message || "Internal Server Error",
          errorCode: err.statusCode || 500,
        })
        .code(err.statusCode || 500) 
    }
  },

  getSubscriptionInvoices: async (request: Request, h: ResponseToolkit) => {
  try {
    const { query } = getSubscriptionInvoicesValidation.parse({
      query: request.query,
    });

    const result = await getSubscriptionInvoices(query);

    return h.response({
      success: true,
      message: subscriptionInvoiceMessages.FETCH_ALL_SUCCESS,
      data: result,
    }).code(200);

  } catch (err: any) {
    return h.response({
          success: false,
          message: err.message || "Internal Server Error",
          errorCode: err.statusCode || 500,
        })
        .code(err.statusCode || 500) 
  }
},

  getSubscriptionInvoiceById: async (request: Request, h: ResponseToolkit) => {
    try {
      const { params } = getSubscriptionInvoiceByIdValidation.parse({
        params: request.params,
      });

      const result = await getSubscriptionInvoiceById(params.invoiceId);

      return h
        .response({
          success: true,
          message: subscriptionInvoiceMessages.FETCH_SUCCESS,
          data: result,
        })
        .code(200);
    } catch (err: any) {
      return h
        .response({
          success: false,
          message: err.message || "Internal Server Error",
          errorCode: err.statusCode || 500,
        })
        .code(err.statusCode || 500) 
    }
  },

  async getSubscriptionInvoiceByTenantId(
  req: Request,
  h: ResponseToolkit
) {
  try {
    const result = await getSubscriptionInvoiceByTenantId(
      String(req.params.tenantId)
    );

    return h
      .response({
        success: true,
        message: subscriptionInvoiceMessages.INVOICE_FETCHED_SUCCESS,
        data: result,
      })
      .code(200);
  } catch (error: any) {
    console.error(
      "Get Subscription Invoice By Tenant ID Error:",
      error
    );

    return h
      .response({
        success: false,
        message:
          error?.message ||
          subscriptionInvoiceMessages.SERVER_NOT_FOUND,
      })
      .code(500);
  }
}
  
};
