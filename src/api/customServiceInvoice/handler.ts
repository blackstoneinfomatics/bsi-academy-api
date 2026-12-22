import { Request, ResponseToolkit } from "@hapi/hapi";
import { z } from "zod";
import { CustomServiceInvoiceValidation } from "../../models/finance_invoice";


import { customServiceInvoiceMessages } from "../../config/messages";
import { createCustomServiceInvoice, getCustomServiceInvoiceById, getCustomServiceInvoiceRecord, getCustomServiceInvoiceRecordCards } from "../../operations/createinvoice";
import {
  separateAttachmentInputs,
  uploadAttachmentsToSharePoint,
} from "../../shared/sharepointAttachments";

const parseJsonField = (value: unknown) => {
  if (typeof value !== "string") {
    return value;
  }

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

const formNumber = (value: unknown) => {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  return typeof value === "number" ? value : Number(value);
};


const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ObjectId");

export const createCustomServiceInvoiceApiValidation = z.object({
  payload: CustomServiceInvoiceValidation,
});

export const getCustomServiceInvoiceByIdValidation = z.object({
  params: z.object({
    invoiceId: objectId,
  }),
});



export const sendCustomServiceInvoiceValidation = z.object({
  params: z.object({ invoiceId: objectId }),
  payload: z.object({
    paymentLink: z.string().url("Valid payment link is required").optional(),
  }).default({}),
});


export default {
  createCustomServiceInvoice: async (request: Request, h: ResponseToolkit) => {
    try {
      const rawPayload = (request.payload || {}) as Record<string, unknown>;
      const attachmentInputs = separateAttachmentInputs(rawPayload.attachments);

      if (attachmentInputs.invalid) {
        return h
          .response({
            success: false,
            message: "Attachments must be files or HTTPS URLs",
          })
          .code(400);
      }

      const parsed = createCustomServiceInvoiceApiValidation.safeParse({
        payload: {
          ...rawPayload,
          items: parseJsonField(rawPayload.items),
          paymentTerms: formNumber(rawPayload.paymentTerms),
          attachments: attachmentInputs.urls,
        },
      });

      if (!parsed.success) {
        return h
          .response({
            success: false,
            message: parsed.error.errors[0].message,
          })
          .code(400);
      }

      const uploadedAttachmentUrls = await uploadAttachmentsToSharePoint(
        attachmentInputs.files,
        "[customServiceInvoice.create]",
      );
      const result = await createCustomServiceInvoice({
        ...parsed.data.payload,
        attachments: [...attachmentInputs.urls, ...uploadedAttachmentUrls],
      });

      return h
        .response({
          success: true,
          message: customServiceInvoiceMessages.CREATE_SUCCESS,
          data: result,
        })
        .code(201);
    } catch (err: any) {
      return h
        .response({
          success: false,
          message: err.message || "Internal Server Error",
        })
        .code(err.statusCode || 500);
    }
  },

  getCustomServiceInvoiceById: async (
    request: Request,
    h: ResponseToolkit,
  ) => {
    try {
      const parsed = getCustomServiceInvoiceByIdValidation.safeParse({
        params: request.params,
      });

      if (!parsed.success) {
        return h
          .response({
            success: false,
            message: parsed.error.errors[0].message,
          })
          .code(400);
      }

      const result = await getCustomServiceInvoiceById(
        parsed.data.params.invoiceId,
      );

      return h
        .response({
          success: true,
          message: customServiceInvoiceMessages.FETCH_SUCCESS,
          data: result,
        })
        .code(200);
    } catch (err: any) {
      return h
        .response({
          success: false,
          message: err.message || "Internal Server Error",
        })
        .code(err.statusCode || 500);
    }
  },

 getCustomServiceInvoices: async (request: Request, h: ResponseToolkit) => {
    try {
      const result = await getCustomServiceInvoiceRecord();

      return h
        .response({
          success: true,
          message: customServiceInvoiceMessages.FETCH_SUCCESS,
          data: result,
        })
        .code(200);
    } catch (err: any) {
      return h
        .response({
          success: false,
          message: err.message || "Internal Server Error",
        })
        .code(err.statusCode || 500);
    }
  },

  getCustomServiceInvoicesCards: async (request: Request, h: ResponseToolkit) => {
    try {
      const result = await getCustomServiceInvoiceRecordCards();
      return h
        .response({
          success: true,
          message: customServiceInvoiceMessages.FETCH_SUCCESS,
          data: result,
        })
        .code(200);
    } catch (err: any) {
      return h
        .response({
          success: false,
          message: err.message || "Internal Server Error",
        })
        .code(err.statusCode || 500);
    }
  },
};