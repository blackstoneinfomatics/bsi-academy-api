import { Server, ServerRoute } from "@hapi/hapi";
import handler from './handler';
import { tenantDashboardMessages, tenantsMessages } from '../../config/messages'

const register = async (server: Server): Promise<void> => {
  // Register all routes for this unit
  const routes: ServerRoute[] = [

   {
  method: 'GET',
  path: '/tenant/supervisor-attendance/role/monthly-summary',
  options: {
    handler: handler.getMyCurrentMonthSupervisorAttendanceSummary,
    description: 'Get current month attendance summary for the authenticated tenant user',
    tags: ['api', 'tenant', 'attendance'],
    auth: {
      strategies: ['jwt'],
    },
  },
},

   {
  method: 'GET',
  path: '/tenant/supervisor-attendance/{id}',
  options: {
    handler: handler.getSupervisorAttendanceRecordById,
    description: 'Get supervisor attendance record by ID',
    tags: ['api', 'tenant', 'attendance'],
    auth: {
      strategies: ['jwt'],
    },
  },
},

   {
  method: 'GET',
  path: '/tenant/supervisor-attendance/role',
  options: {
    handler: handler.getMySupervisorAttendanceHistory,
    description: 'Get attendance history for the authenticated tenant user',
    tags: ['api', 'tenant', 'attendance'],
    auth: {
      strategies: ['jwt'],
    },
  },
},

   {
  method: 'GET',
  path: '/tenant/supervisor-attendance',
  options: {
    handler: handler.getTodaySupervisorAttendance,
    description: "Get today's tenant user attendance",
    tags: ['api', 'tenant', 'attendance'],
    auth: {
      strategies: ['jwt'],
    },
  },
},

   {
  method: 'POST',
  path: '/tenant/supervisor-attendance',
  options: {
    handler: handler.recordSupervisorAttendance,
    description: 'Record attendance with a 10-minute check-in grace period and hours-based pay classification',
    tags: ['api', 'tenant', 'attendance'],
    auth: {
      strategies: ['jwt'],
    },
  },
},

   {
  method: 'POST',
  path: '/tenant',
  options: {
    handler: handler.createTenant,
    description: tenantsMessages.CREATE,
    tags: ['api', 'tenants'],

    payload: {
      parse: true,
      output: 'stream',
      multipart: { output: 'stream' },
      allow: 'multipart/form-data',
      maxBytes: 15 * 1024 * 1024,
    },

    // auth: {
    //   strategies: ['jwt'],
    // },
  },
},

{
   method:"PUT",
   path:"/tenant/subscription-plan/{tenantId}",
   options:{
      handler:handler.updateTenantPlan,
      description:tenantsMessages.UPDATE_PLAN,
       tags: ["api", "tenant"],
    // auth: {
    //   strategies: ["jwt"],
    // },
   }
},
    {
  method: "GET",
  path: "/tenants/analytics/cards",
  options: {
    handler: handler.getTenantAnalyticsCards,
    description: "Get tenant analytics card counts",
    tags: ["api", "tenant"],
    // auth: {
    //   strategies: ["jwt"],
    // },
  },
},

    {
      method: 'GET',
      path: '/tenant/analytics/dashboard/summary',
      options: {
        handler: handler.getTenantDashboardSummary,
        description: tenantDashboardMessages.SUMMARY,
        tags: ['api', 'tenant'],
        // auth: {
        //   strategies: ['jwt']
        // },
      },
    },
    {
      method: 'GET',
      path: '/tenant/analytics/dashboard/growth',
      options: {
        handler: handler.getTenantDashboardGrowth,
        description: tenantDashboardMessages.GROWTH,
        tags: ['api', 'tenant'],
        // auth: {
        //   strategies: ['jwt']
        // },
      },
    },
    {
      method: 'GET',
      path: '/tenant/analytics/dashboard/activity',
      options: {
        handler: handler.getTenantDashboardActivity,
        description: tenantDashboardMessages.ACTIVITY,
        tags: ['api', 'tenant'],
        // auth: {
        //   strategies: ['jwt']
        // },
      },
    },

    {
      method: 'GET',
      path: '/tenant-settings',
      options: {
        handler: handler.getAllTenantsSettings,
        description: tenantsMessages.LIST,
        tags: ['api', 'tenants'],
        auth: {
          strategies: ['jwt']
        },
      },
    },
    {
      method: 'POST',
      path: '/tenant-settings',
      options: {
        handler: handler.createTenantSettings,
        description: tenantsMessages.CREATE,
        tags: ['api', 'tenants'],
        auth: {
          strategies: ['jwt']
        },
      },
    },
    {
      method: 'PUT',
      path: '/tenant-settings/{tenantSettingsId}',
      options: {
        handler: handler.updateTenantSettings,
        description: tenantsMessages.UPDATE,
        tags: ['api', 'tenants'],
        auth: {
          strategies: ['jwt']
        },
      },
    },
    {
      method: 'GET',
      path: '/tenant/{tenantCode}/details',
      options: {
        handler: handler.getTenantFullDetails,
        description: tenantsMessages.TENANT_FULL_DETAILS,
        tags: ['api', 'tenants'],
        // auth: {
        //   strategies: ['jwt']
        // },
      },
    },
    {
      method: 'GET',
      path: '/tenant/{tenantCode}',
      options: {
        handler: handler.getTenantDetailsByCode,
        description: tenantsMessages.BYID,
        tags: ['api', 'tenants'],
        // auth: {
        //   strategies: ['jwt']
        // },
      },
    },

{
      method: 'GET',
      path: '/tenant',
      options: {
        handler: handler.getTenantDetails,
        description: tenantsMessages.BYID,
        tags: ['api', 'tenants'],
        // auth: {
        //   strategies: ['jwt']
        // },
      },
    },

    {
      method: 'PUT',
      path: '/tenant/{tenantId}',
      options: {
        handler: handler.updateTenantDetailsById,
        description: tenantsMessages.UPDATE,
        tags: ['api', 'tenants'],
        auth: {
          strategies: ['jwt']
        },
        payload: {
          parse: true,
          multipart: true,
          output: 'stream',
          allow: ['application/json', 'multipart/form-data'],
          maxBytes: 15 * 1024 * 1024,
        },
      },
    },
    {
      method: 'GET',
      path: '/tenant/{tenantId}/users',
      options: {
        handler: handler.getTenantUsers,
        description: tenantsMessages.TENANT_USERS,
        tags: ['api', 'tenants'],
        // auth: {
        //   strategies: ['jwt']
        // },
      },
    },
  ];
  server.route(routes);
};
export = {
  name: 'api-tenants',
  register,
};