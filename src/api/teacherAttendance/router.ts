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
          "Get the authenticated teacher's attendance by period (daily, weekly, or monthly)",
        tags: ["api", "teacher", "attendance"],
        validate: {
          query: Joi.object({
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
        description: "Record teacher check-in or check-out attendance",
        tags: ["api", "teacher", "attendance"],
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
