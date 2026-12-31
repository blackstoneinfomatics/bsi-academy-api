import { Server, ServerRoute } from "@hapi/hapi";
import handler from "./handler";

const register = async (server: Server): Promise<void> => {
  const auth = { strategies: ["jwt"] };
  const routes: ServerRoute[] = [
    {
      method: "POST",
      path: "/trial-management/assign-teacher",
      options: { handler: handler.assignTeacher, auth, tags: ["api", "trial-management"] },
    },
    {
      method: "POST",
      path: "/trial-management/{trialId}/student-feedback",
      options: { handler: handler.submitStudentFeedback, tags: ["api", "trial-management"] },
    },
    {
      method: "POST",
      path: "/trial-management/student-feedback",
      options: { handler: handler.submitStudentFeedback, tags: ["api", "trial-management"] },
    },
    {
      method: "POST",
      path: "/trial-management/{trialId}/teacher-feedback",
      options: { handler: handler.submitTeacherFeedback, auth, tags: ["api", "trial-management"] },
    },
    {
      method: "POST",
      path: "/trial-management/teacher-feedback",
      options: { handler: handler.submitTeacherFeedback, auth, tags: ["api", "trial-management"] },
    },
    {
      method: "POST",
      path: "/trial-management/{trialId}/complete-meeting",
      options: { handler: handler.completeMeeting, auth, tags: ["api", "trial-management"] },
    },
    {
      method: "POST",
      path: "/trial-management/{trialId}/reschedule",
      options: { handler: handler.reschedule, auth, tags: ["api", "trial-management"] },
    },
    {
      method: "POST",
      path: "/trial-management/{trialId}/resend-invitations",
      options: { handler: handler.resendInvitations, auth, tags: ["api", "trial-management"] },
    },
    {
      method: "GET",
      path: "/trial-management/{trialId}",
      options: { handler: handler.getTrial, auth, tags: ["api", "trial-management"] },
    },
    {
      method: "GET",
      path: "/trial-management/{trialId}/student-feedback",
      options: { handler: handler.getStudentFeedback, auth, tags: ["api", "trial-management"] },
    },
    {
      method: "GET",
      path: "/trial-management/{trialId}/teacher-feedback",
      options: { handler: handler.getTeacherFeedback, auth, tags: ["api", "trial-management"] },
    },
    {
      method: "GET",
      path: "/trial-management/{trialId}/feedback-summary",
      options: { handler: handler.getFeedbackSummary, auth, tags: ["api", "trial-management"] },
    },
  ];
  server.route(routes);
};

export = {
  name: "api-trial-management",
  register,
};
