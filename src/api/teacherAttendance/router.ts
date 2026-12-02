import { Server, ServerRoute } from "@hapi/hapi";
import Joi from "joi";
import handler from "./handler";

const register = async (server: Server): Promise<void> => {
  const routes: ServerRoute[] = [
    {
      method: "GET",
      path: "/teacher-attendance/today",
      options: {
        handler: handler.getToday,
        description:
          "Get a teacher's attendance by period, including status and employment details",
        tags: ["api", "teacher", "attendance"],
        validate: {
          query: Joi.object({
            teacherId: Joi.string().required(),
            period: Joi.string()
              .valid("daily", "weekly", "monthly")
              .default("daily"),
          }),
        },
        auth: { strategies: ["jwt"] },
      },
    },
    {
      method: "POST",
      path: "/teacher-attendance",
      options: {
        handler: handler.recordAction,
        description:
          "Record teacher check-in or check-out; check-in status is based on preferred working hours",
        tags: ["api", "teacher", "attendance"],
        auth: { strategies: ["jwt"] },
      },
    },
    {
      method: "GET",
      path: "/teacher-attendance/{teacherId}/details",
      options: {
        handler: handler.getDetails,
        description:
          "Get a teacher's daily, weekly, or monthly attendance details",
        tags: ["api", "teacher", "attendance"],
        validate: {
          params: Joi.object({
            teacherId: Joi.string().required(),
          }),
          query: Joi.object({
            period: Joi.string()
              .valid("daily", "weekly", "monthly")
              .default("daily"),
            date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/),
          }),
        },
        auth: { strategies: ["jwt"] },
      },
    },
  ];

  server.route(routes);
};

export = {
  name: "api-teacher-attendance",
  register,
};
