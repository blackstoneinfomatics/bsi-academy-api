/* eslint-disable @typescript-eslint/no-unused-vars */
import { ResponseToolkit, Request } from "@hapi/hapi";
import { z } from "zod";
import { zodGetAllRecordsQuerySchema } from "../../shared/zod_schema_validation";
import { zodTenantSettingsSchema } from "../../models/tenant_setting";
import {
  createTenant,
  createTenantSettings,
  getActiveTenantRecord,
  getActiveTenantRecordByCode,
  getAllTenantSettingsRecords,
  getTenantAnalyticsCards,
  getTenantDashboardActivity,
  getTenantDashboardGrowth,
  getTenantDashboardSummary,
  getTenantFullDetailsByCode,
  getTenantUsersService,
  updateTenantDetailsByTenantId,
  updateTenantPlanService,
  updateTenantSettings,
} from "../../operations/tenants";
import { zodTenantSchema } from "../../models/tenants";
import { throwError } from "../../helpers/throwError";
import { tenantDashboardMessages, tenantsMessages } from "../../config/messages";
import {
  getMyCurrentMonthSupervisorAttendanceSummary,
  getMySupervisorAttendanceHistory,
  getSupervisorAttendanceRecordById,
  getTodaySupervisorAttendance,
  recordSupervisorAttendance,
  SupervisorAttendanceAction,
} from "../../operations/supervisorAttendance";
import { Readable } from "stream";
import { uploadFileToSharePoint } from "../../shared/sharepoint";

async function streamToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Uint8Array[] = [];

  return new Promise((resolve, reject) => {
    stream.on("data", (chunk: Buffer | string) =>
      chunks.push(
        Uint8Array.from(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)),
      ),
    );
    stream.on("error", reject);
    stream.on("end", () => resolve(Buffer.concat(chunks)));
  });
}

async function uploadTenantFile(
  file: unknown,
  fieldName: string,
): Promise<string | undefined> {
  if (!file) {
    return undefined;
  }

  if (typeof file === "string") {
    return file;
  }

  const originalFileName =
    (file as { hapi?: { filename?: string }; filename?: string }).hapi?.filename ||
    (file as { filename?: string }).filename;

  if (!originalFileName) {
    throw new Error("Uploaded tenant file is missing its filename");
  }

  const fileBuffer = Buffer.isBuffer(file)
    ? file
    : await streamToBuffer(file as Readable);
  const fileName = `${fieldName}-${Date.now()}-${originalFileName}`;
  const uploadedFile = await uploadFileToSharePoint(fileBuffer, fileName);
  return uploadedFile.fileId;
}

// Input Validation for Create a tenant settings
const createInputValidation = z.object({
  payload: zodTenantSettingsSchema.pick({
    tenantId: true,
    keyName: true,
    keyValue: true,
    isConnected: true,
    module: true,
    status: true,
    createdBy: true,
    lastUpdatedBy: true,
  }),
});

// Input Validations for tenant settings list
const getTenantSettingsListInputValidation = z.object({
  query: zodGetAllRecordsQuerySchema.pick({
    // tenantId: true,
    // modules: true,
    // keyNames: true,
    sortBy: true,
  }),
});
const objectId = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Invalid ObjectId");

const tenantFullDetailsParamsValidation = z.object({
  params: z.object({
    tenantCode: z.string().trim().min(1, tenantsMessages.TENANT_CODE_REQUIRED),
  }),
});

 const tenantPlanParamsValidation = z.object({
  params: z.object({
    tenantId: z.string(),
  }),
});

 const tenantPlanBodyValidation = z.object({
  planId: objectId,
  planName: z.string().trim().min(1, "Plan name is required"),
  updatedBy: z.string().optional(),
});

const dashboardTenantId = z
  .string({ required_error: tenantDashboardMessages.TENANT_ID_REQUIRED })
  .trim()
  .min(1, tenantDashboardMessages.TENANT_ID_REQUIRED);

const dashboardSummaryQueryValidation = z.object({
  query: z.object({
    tenantId: dashboardTenantId,
  }),
});

const dashboardGrowthQueryValidation = z.object({
  query: z.object({
    tenantId: dashboardTenantId,
    view: z.enum(["monthly", "yearly"], {
      errorMap: () => ({ message: tenantDashboardMessages.INVALID_VIEW }),
    }),
  }),
});

const dashboardActivityQueryValidation = z.object({
  query: z.object({
    tenantId: dashboardTenantId,
    page: z.coerce
      .number({ invalid_type_error: tenantDashboardMessages.INVALID_PAGE })
      .int(tenantDashboardMessages.INVALID_PAGE)
      .positive(tenantDashboardMessages.INVALID_PAGE)
      .default(1),
    limit: z.coerce
      .number({ invalid_type_error: tenantDashboardMessages.INVALID_LIMIT })
      .int(tenantDashboardMessages.INVALID_LIMIT)
      .positive(tenantDashboardMessages.INVALID_LIMIT)
      .max(100)
      .default(10),
  }),
});

export const getTenantUsersValidation = z.object({
  params: z.object({
    tenantId: z.string().trim().min(1, "Tenant ID is required"),
  }),
  query: z.object({
    role: z.string().trim().min(1, "Role is required"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z.string().trim().optional(),
    sortBy: z.enum(["createdDate", "name"]).default("createdDate"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  }),
});

const tenantAttendanceInputValidation = z.object({
  action: z.enum(["CHECK_IN", "CHECK_OUT"]),
}).strict();

const getTenantUserIdentity = (credentials: unknown) => {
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

  const roles = Array.isArray(claims.role)
    ? claims.role.filter(
        (role): role is string =>
          typeof role === "string" && role.trim().length > 0
      ).map((role) => role.trim())
    : typeof claims.role === "string" && claims.role.trim().length > 0
      ? [claims.role.trim()]
      : [];

  return {
    subject: subject.trim(),
    roles,
    tenantId:
      typeof claims.tenantId === "string" && claims.tenantId.trim()
        ? claims.tenantId.trim()
        : undefined,
  };
};

// Shared response/error shape for the tenant dashboard endpoints.
const respondTenantDashboard = async <T>(
  h: ResponseToolkit,
  successMessage: string,
  run: () => Promise<T>,
) => {
  try {
    const data = await run();

    return h
      .response({ success: true, message: successMessage, data })
      .code(200);
  } catch (error: any) {
    console.error("Tenant dashboard error:", error);

    return h
      .response({
        success: false,
        message: error.message || tenantsMessages.INTERNAL_SERVER_ERROR,
        errorCode: error.statusCode || 500,
      })
      .code(error.statusCode || 500);
  }
};

// Input Validation for Update a tenant settings
const updateInputValidation = z.object({
  payload: zodTenantSettingsSchema
    .pick({
      tenantId: true,
      keyName: true,
      keyValue: true,
      isConnected: true,
      module: true,
      status: true,
      createdBy: true,
      lastUpdatedBy: true,
      lastUpdatedDate: true,
    })
    .partial(), // Makes all picked fields optional
});

const updateTenantDetailsInput = z.object({
  payload: zodTenantSchema
    .omit({
      tenantCode: true,
      createdDate: true,
      createdBy: true,
    })
    .partial()
    .extend({
      isBackup: z.preprocess(
        (value) =>
          value === "true" || value === "on"
            ? true
            : value === "false"
              ? false
              : value,
        z.boolean().optional(),
      ),
    }),
});

const createTenantInputValidation = z.object({
  payload: zodTenantSchema.pick({
    tenantName: true,
    tenantLogo: true,
    mobileNumber: true,
    organizationName: true,
    phoneNumber: true,
    state: true,
    city: true,
    street: true,
    country: true,
    companyRegistrationCertificate: true,
    addressProof: true,
    gstCertificate: true,
    plan: true,
    timeZone: true,
    currency: true,
    emailId: true,
    faxNo: true,
    gstNo: true,
    panNo: true,
    postalCode: true,
    tenantJobCode: true,
    website: true,
    domainName: true,
    isBackup: true,
    status: true,
    adminName: true,
    adminEmail: true,
    designation: true,
    comments: true,
    createdBy: true,
    lastUpdatedBy: true
  }).extend({
    isBackup: z.preprocess(
      (value) =>
        value === "true" || value === "on"
          ? true
          : value === "false" || value === undefined
            ? false
            : value,
      z.boolean(),
    ),
  })
});


export default {

  async getTodaySupervisorAttendance(req: Request, h: ResponseToolkit) {
    const identity = getTenantUserIdentity(req.auth.credentials);
    if (!identity?.tenantId) {
      return h.response({
        success: false,
        message: "Authenticated tenant identity is missing",
      }).code(401);
    }

    try {
      const attendance = await getTodaySupervisorAttendance(identity.tenantId);
      return h.response({
        success: true,
        message: "Today's tenant attendance fetched successfully",
        data: attendance,
      }).code(200);
    } catch (error: unknown) {
      if (
        error instanceof Error &&
        "isBoom" in error &&
        error.isBoom === true &&
        "output" in error &&
        typeof error.output === "object" &&
        error.output !== null &&
        "statusCode" in error.output &&
        typeof error.output.statusCode === "number"
      ) {
        return h.response({
          success: false,
          message: error.message,
        }).code(error.output.statusCode);
      }
      console.error("Get tenant attendance error:", error);
      return h.response({
        success: false,
        message: "Unable to fetch tenant attendance",
      }).code(500);
    }
  },

  async getMySupervisorAttendanceHistory(req: Request, h: ResponseToolkit) {
    const identity = getTenantUserIdentity(req.auth.credentials);
    if (!identity?.tenantId || identity.roles.length === 0) {
      return h.response({
        success: false,
        message: "Authenticated tenant identity or role is missing",
      }).code(401);
    }

    try {
      const attendance = await getMySupervisorAttendanceHistory(
        identity.subject,
        identity.tenantId,
        identity.roles
      );
      return h.response({
        success: true,
        message: "Supervisor attendance history fetched successfully",
        data: attendance,
      }).code(200);
    } catch (error: unknown) {
      if (
        error instanceof Error &&
        "isBoom" in error &&
        error.isBoom === true &&
        "output" in error &&
        typeof error.output === "object" &&
        error.output !== null &&
        "statusCode" in error.output &&
        typeof error.output.statusCode === "number"
      ) {
        return h.response({
          success: false,
          message: error.message,
        }).code(error.output.statusCode);
      }
      console.error("Get supervisor attendance history error:", error);
      return h.response({
        success: false,
        message: "Unable to fetch supervisor attendance history",
      }).code(500);
    }
  },

  async getMyCurrentMonthSupervisorAttendanceSummary(
    req: Request,
    h: ResponseToolkit
  ) {
    const identity = getTenantUserIdentity(req.auth.credentials);
    if (!identity?.tenantId || identity.roles.length === 0) {
      return h.response({
        success: false,
        message: "Authenticated tenant identity or role is missing",
      }).code(401);
    }

    try {
      const summary = await getMyCurrentMonthSupervisorAttendanceSummary(
        identity.subject,
        identity.tenantId,
        identity.roles
      );
      return h.response({
        success: true,
        message: "Current month attendance summary fetched successfully",
        data: summary,
      }).code(200);
    } catch (error: unknown) {
      if (
        error instanceof Error &&
        "isBoom" in error &&
        error.isBoom === true &&
        "output" in error &&
        typeof error.output === "object" &&
        error.output !== null &&
        "statusCode" in error.output &&
        typeof error.output.statusCode === "number"
      ) {
        return h.response({
          success: false,
          message: error.message,
        }).code(error.output.statusCode);
      }
      console.error("Get current month attendance summary error:", error);
      return h.response({
        success: false,
        message: "Unable to fetch current month attendance summary",
      }).code(500);
    }
  },

  async getSupervisorAttendanceRecordById(req: Request, h: ResponseToolkit) {
    const identity = getTenantUserIdentity(req.auth.credentials);
    if (!identity?.tenantId) {
      return h.response({
        success: false,
        message: "Authenticated tenant identity is missing",
      }).code(401);
    }

    try {
      const attendance = await getSupervisorAttendanceRecordById(
        String(req.params.id),
        identity.tenantId
      );
      return h.response({
        success: true,
        message: "Supervisor attendance fetched successfully",
        data: attendance,
      }).code(200);
    } catch (error: unknown) {
      if (
        error instanceof Error &&
        "isBoom" in error &&
        error.isBoom === true &&
        "output" in error &&
        typeof error.output === "object" &&
        error.output !== null &&
        "statusCode" in error.output &&
        typeof error.output.statusCode === "number"
      ) {
        return h.response({
          success: false,
          message: error.message,
        }).code(error.output.statusCode);
      }
      console.error("Get supervisor attendance by ID error:", error);
      return h.response({
        success: false,
        message: "Unable to fetch supervisor attendance",
      }).code(500);
    }
  },

  async recordSupervisorAttendance(req: Request, h: ResponseToolkit) {
    const parsedPayload = tenantAttendanceInputValidation.safeParse(req.payload);
    if (!parsedPayload.success) {
      return h.response({
        success: false,
        message: "Invalid attendance action",
        errors: parsedPayload.error.issues,
      }).code(400);
    }

    const identity = getTenantUserIdentity(req.auth.credentials);
    if (!identity) {
      return h.response({
        success: false,
        message: "Authenticated tenant user identity is missing",
      }).code(401);
    }

    try {
      const attendance = await recordSupervisorAttendance(
        identity.subject,
        identity.tenantId,
        parsedPayload.data.action as SupervisorAttendanceAction
      );
      return h.response({
        success: true,
        message: parsedPayload.data.action === "CHECK_IN"
          ? "Checked in successfully"
          : "Checked out successfully",
        data: attendance,
      }).code(parsedPayload.data.action === "CHECK_IN" ? 201 : 200);
    } catch (error: any) {
      if (error?.isBoom) {
        return h.response({
          success: false,
          message: error.message,
        }).code(error.output.statusCode);
      }
      console.error("Tenant user attendance error:", error);
      return h.response({
        success: false,
        message: "Unable to record attendance",
      }).code(500);
    }
  },

  //create new tenant

  async createTenant(req: Request, h: ResponseToolkit) {
    const raw: any = req.payload || {};
    const validationPayload = {
      payload: {
        ...raw,
        tenantLogo: raw.tenantLogo?.hapi?.filename || raw.tenantLogo?.filename || "",
        companyRegistrationCertificate:
          raw.companyRegistrationCertificate?.hapi?.filename ||
          raw.companyRegistrationCertificate?.filename ||
          "",
        gstCertificate:
          raw.gstCertificate?.hapi?.filename ||
          raw.gstCertificate?.filename ||
          "",
        addressProof:
          raw.addressProof?.hapi?.filename || raw.addressProof?.filename || "",
      },
    };
    const { payload } = createTenantInputValidation.parse(validationPayload);
    const [tenantLogo, companyRegistrationCertificate, gstCertificate, addressProof] =
      await Promise.all([
        uploadTenantFile(raw.tenantLogo, "tenant-logo"),
        uploadTenantFile(
          raw.companyRegistrationCertificate,
          "company-registration-certificate",
        ),
        uploadTenantFile(raw.gstCertificate, "gst-certificate"),
        uploadTenantFile(raw.addressProof, "address-proof"),
      ]);
    const {
    tenantName,
    organizationName,
    phoneNumber,
    mobileNumber,
    emailId,
    gstNo,
    panNo,
    website,
    domainName,
    tenantJobCode,
    faxNo,
    state,
    city,
    street ,
    postalCode,
    country,
    isBackup,
    plan,
    timeZone,
    currency,
    status,
    adminName,
    adminEmail,
    designation,
    comments,
    createdBy,
    lastUpdatedBy
    } = payload;


    return createTenant({
      tenantName,
      tenantLogo,
      mobileNumber,
      organizationName,
      phoneNumber,
      state,
      city,
      street,
      country,
      isBackup,
      companyRegistrationCertificate,
      gstCertificate,
      addressProof,
      plan,
      timeZone,
      currency,
      emailId,
      faxNo,
      gstNo,
      panNo,
      postalCode,
      tenantJobCode,
      website,
      domainName,
      status,
      adminName,
      adminEmail,
      designation,
      comments,
      createdBy,
      lastUpdatedBy
    });
  },




  // Create a new tenant settings
  async createTenantSettings(req: Request, h: ResponseToolkit) {
    const { payload } = createInputValidation.parse({
      payload: req.payload,
    });

    const {
      keyName,
      keyValue,
      isConnected,
      module,
      status,
      createdBy,
      lastUpdatedBy,
    } = payload;

    return createTenantSettings({
      tenantId: payload.tenantId,
      keyName,
      keyValue,
      isConnected,
      module,
      status,
      createdBy,
      lastUpdatedBy,
    });
  },

  // Retrieve all the tenant settings list
  async getAllTenantsSettings(req: Request, h: ResponseToolkit) {
    const { query } = getTenantSettingsListInputValidation.parse({
      query: {
        ...req.query,
        keyNames: req.query.keyNames ? JSON.parse(req.query.keyNames) : [],
        modules: req.query.modules ? JSON.parse(req.query.modules) : []
      },
    });

    // Fetch the tenant settings records using the validated and parsed parameters
    return getAllTenantSettingsRecords(query);
  },

  // Update a tenant settings record
  async updateTenantSettings(req: Request, h: ResponseToolkit) {
    const { payload } = updateInputValidation.parse({
      payload: req.payload,
    });

    let formData = {
      ...payload,
      tenantId: payload.tenantId,
      lastUpdatedDate: new Date(),
    };

    return updateTenantSettings(String(req.params.tenantSettingsId), formData);
  },
  async getTenantDetailsByCode(req: Request, h: ResponseToolkit) {
    return getActiveTenantRecordByCode(String(req.params.tenantCode));
  },


  // Company info + subscription + modules/features access for the Tenant Details screen
  async getTenantFullDetails(req: Request, h: ResponseToolkit) {
    try {
      const validation = tenantFullDetailsParamsValidation.safeParse({
        params: req.params,
      });

      if (!validation.success) {
        throwError(validation.error.errors[0].message, 400);
        return;
      }

      const result = await getTenantFullDetailsByCode(
        validation.data.params.tenantCode,
      );

      return h
        .response({
          success: true,
          message: tenantsMessages.TENANT_FULL_DETAILS_SUCCESS,
          data: result,
        })
        .code(200);
    } catch (error: any) {
      console.error("Error in getTenantFullDetails:", error);

      return h
        .response({
          success: false,
          message: error.message || tenantsMessages.INTERNAL_SERVER_ERROR,
          errorCode: error.statusCode || 500,
        })
        .code(error.statusCode || 500);
    }
  },

   async getTenantDetails(req: Request, h: ResponseToolkit) {
    return getActiveTenantRecord();
  },
  
  async updateTenantDetailsById(req: Request, h: ResponseToolkit) {
    try {
      const raw: any = req.payload || {};

      const validationPayload = {
        payload: {
          ...raw,
          ...(raw.tenantLogo !== undefined && {
            tenantLogo: raw.tenantLogo?.hapi?.filename || raw.tenantLogo,
          }),
          ...(raw.companyRegistrationCertificate !== undefined && {
            companyRegistrationCertificate:
              raw.companyRegistrationCertificate?.hapi?.filename ||
              raw.companyRegistrationCertificate,
          }),
          ...(raw.gstCertificate !== undefined && {
            gstCertificate:
              raw.gstCertificate?.hapi?.filename || raw.gstCertificate,
          }),
          ...(raw.addressProof !== undefined && {
            addressProof:
              raw.addressProof?.hapi?.filename || raw.addressProof,
          }),
        },
      };

      const { payload } = updateTenantDetailsInput.parse(validationPayload);

      const result = await updateTenantDetailsByTenantId(
        String(req.params.tenantId),
        {
          ...payload,
          lastUpdatedDate: new Date(),
        },
      );

      if ((result as any)?.isBoom) {
        return result;
      }

      return h
        .response({
          success: true,
          message: tenantsMessages.TENANT_UPDATE_SUCCESS,
          data: result,
        })
        .code(200);
    } catch (error: any) {
      return h
        .response({
          success: false,
          message: error.message || tenantsMessages.INTERNAL_SERVER_ERROR,
        })
        .code(error.statusCode || 400);
    }
  },

 async getTenantAnalyticsCards(
  req: Request,
  h: ResponseToolkit
) {
  try {
    const result = await getTenantAnalyticsCards();

    return h
      .response({
        success: true,
        message: "Tenant analytics cards fetched successfully.",
        data: result,
      })
      .code(200);

  } catch (error: any) {
    console.error(
      "Get Tenant Analytics Cards Error:",
      error
    );

    return h
      .response({
        success: false,
        message:
          error?.message ||
          "Failed to fetch tenant analytics cards.",
      })
      .code(500);
  }
},

  // Tenant dashboard - cards (users, active users, revenue, open tickets) + performance
  async getTenantDashboardSummary(req: Request, h: ResponseToolkit) {
    return respondTenantDashboard(h, tenantDashboardMessages.SUMMARY_SUCCESS, async () => {
      const validation = dashboardSummaryQueryValidation.safeParse({ query: req.query });

      if (!validation.success) {
        return throwError(validation.error.errors[0].message, 400);
      }

      return getTenantDashboardSummary(validation.data.query.tenantId);
    });
  },

  // Tenant dashboard - tenant growth + module usage (monthly / yearly)
  async getTenantDashboardGrowth(req: Request, h: ResponseToolkit) {
    return respondTenantDashboard(h, tenantDashboardMessages.GROWTH_SUCCESS, async () => {
      const validation = dashboardGrowthQueryValidation.safeParse({ query: req.query });

      if (!validation.success) {
        return throwError(validation.error.errors[0].message, 400);
      }

      const { tenantId, view } = validation.data.query;
      return getTenantDashboardGrowth(tenantId, view);
    });
  },

  // Tenant dashboard - paginated activity table (AuditLog)
  async getTenantDashboardActivity(req: Request, h: ResponseToolkit) {
    return respondTenantDashboard(h, tenantDashboardMessages.ACTIVITY_SUCCESS, async () => {
      const validation = dashboardActivityQueryValidation.safeParse({ query: req.query });

      if (!validation.success) {
        return throwError(validation.error.errors[0].message, 400);
      }

      const { tenantId, page, limit } = validation.data.query;
      return getTenantDashboardActivity(tenantId, page, limit);
    });
  },

async updateTenantPlan(request: Request, h: ResponseToolkit) {
  try {
    const { params } = tenantPlanParamsValidation.parse({
      params: request.params,
    });

    const body = tenantPlanBodyValidation.safeParse(request.payload);

    if (!body.success) {
      throwError(body.error.errors[0].message, 400);
    }

    const result = await updateTenantPlanService(params.tenantId, {
      planId: body?.data?.planId,
      planName: body?.data?.planName,
      updatedBy: body?.data?.updatedBy,
    });

    return h
      .response({
        success: true,
        message: "Tenant plan updated successfully.",
        data: result
      })
      .code(200);

  } catch (error: any) {
    console.error("Error in updateTenantPlan:", error);

    return h
      .response({
        success: false,
        message: error.message || "Internal Server Error",
        errorCode: error.statusCode || 500,
      })
      .code(error.statusCode || 500);
  }
},

getTenantUsers: async (request: Request, h: ResponseToolkit) => {
  try {
    const parsed = getTenantUsersValidation.safeParse({
      params: request.params,
      query: request.query,
    });

    if (!parsed.success) {
      throwError(parsed.error.errors[0].message, 400);
    }

    const tenantId = parsed.data?.params.tenantId as string;
    const { role, page, limit, search, sortBy, sortOrder } =
      parsed.data!.query;

    const result = await getTenantUsersService({
      tenantId,
      role,
      page,
      limit,
      search,
      // sortBy,
      // sortOrder,
    });

    return h
      .response({
        success: true,
        message: "Tenant users fetched successfully",
        data: result?.data,
      })
      .code(200);
  } catch (err: any) {
    return h
      .response({
        success: false,
        message: err.message || "Internal Server Error",
        errorCode: err.statusCode || 500,
      })
      .code(err.statusCode || 500);
  }
},

};
