import { ResponseToolkit, Request } from "@hapi/hapi";
import { z } from "zod";
import addmeeting, { zodAddMeetingSchema } from "../../models/addmeeting";
import { createMeeting, getAllMeetingRecords, getMeetingRecordById, meetingByIdRecord, updateMeetingById, updateMeetingMinutesAndAttendees } from "../../operations/addmeeting";
import { isNil } from "lodash";
import { notFound } from "@hapi/boom";
import { addMeetingMessages, ClassSchedulesMessages } from "../../config/messages";
import { checkMeetingConflict, getMeetingById, mergeMeetingPayload } from "../../shared/utils/meetingUtils";
import { supervisorAddMeeting } from "../../kafka/producers/supervisorProducer";
import {
  ITeacher,
  IParticipant,
  IOrganizer,
} from "../../../types/models.types";
import { academicAvailableTeachers } from "../../kafka/producers/academicProducer";
import { sendNotification } from "../../operations/notification";


const createInputValidation = z.object({
  payload: zodAddMeetingSchema.pick({
    meetingName: true,
    tenantId: true,
    meetingId: true,
    selectedDate: true,
    startTime: true,
    endTime: true,
    organizer: true,
    description: true,
    status: true,
    teacher: true,
    meetingStatus: true,
    meetingminutes: true,
    createdDate: true,
    createdBy: true,
    duration:true,
    updatedDate: true,
    participants: true,
  }),
});

export const updateMeetingInputValidation = z.object({
  selectedDate: z
    .string()
    .refine((value) => !Number.isNaN(Date.parse(value)), "Invalid meeting date")
    .optional(),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/).optional(),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/).optional(),
  description: z.string().optional(),
});

const meetingMinutesUpdateInputValidation = z
  .object({
    meetingminutes: z.string().optional(),
    meetingStatus: z.string().optional(),
    duration: z.string().optional(),
    teacher: z
      .array(
        z.object({
          teacherId: z.string().optional(),
          teacherName: z.string().optional(),
          teacherEmail: z.string().optional(),
          attendee: z.string().optional(),
        })
      )
      .optional(),
    organizer: z
      .object({
        attendanceStatus: z.enum(["present", "absent"]),
        minutesAttended: z.number().finite().min(0),
      }),
    participants: z
      .array(
        z.object({
          participantId: z.string().min(1),
          attendanceStatus: z.enum(["present", "absent"]),
          minutesAttended: z.number().finite().min(0),
        })
      ),
    updatedBy: z.string().optional(),
  })
  .superRefine((payload, context) => {
    if (
      payload.organizer.attendanceStatus === "absent" &&
      payload.organizer.minutesAttended > 0
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["organizer", "minutesAttended"],
        message: "Minutes attended must be 0 when the organizer is absent",
      });
    }
    payload.participants.forEach((participant, index) => {
      if (
        participant.attendanceStatus === "absent" &&
        participant.minutesAttended > 0
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["participants", index, "minutesAttended"],
          message: "Minutes attended must be 0 when the participant is absent",
        });
      }
    });
  });


 


export default {
  async createMeeting(req: Request, h: ResponseToolkit) {
    try {
      const { payload } = createInputValidation.parse({ payload: req.payload });
  
      // ✅ Parse organizer safely (can be stringified or object)
      let organizer: IOrganizer | undefined;
  
      const organizerInput = (req.payload as any)?.organizer ?? payload.organizer;
      if (typeof organizerInput === "string") {
        try {
          const o = JSON.parse(organizerInput);
          const rawRole = o.role ?? o.organizerRole;
          const normRole = typeof rawRole === "string" ? rawRole.toLowerCase().replace(/\s+/g, "") : undefined;
          organizer = {
            organizerId: o.organizerId,
            organizerName: o.organizerName,
            organizerEmail: o.organizerEmail,
            role: (normRole as any),
          };
        } catch (err) {
          console.error("Failed to parse organizer string:", err);
        }
      } else if (typeof organizerInput === "object" && organizerInput !== null) {
        const rawRole = (organizerInput as any).role ?? (organizerInput as any).organizerRole;
        const normRole = typeof rawRole === "string" ? rawRole.toLowerCase().replace(/\s+/g, "") : undefined;
        organizer = {
          organizerId: (organizerInput as any).organizerId,
          organizerName: (organizerInput as any).organizerName,
          organizerEmail: (organizerInput as any).organizerEmail,
          role: (normRole as any),
        };
      }
  
      // ✅ Parse participants safely
      const participants = Array.isArray(payload.participants)
        ? payload.participants.map((p: any) => ({
            participantId: p.participantId,
            participantName: p.participantName,
            participantEmail: p.participantEmail,
            role: p.role,
            attendee: p.attendee || p.role,
          }))
        : [];
  
      // 🧠 Shared meetingId for all records
      const meetingId = payload.meetingId || `MEET-${String(Math.floor(1 + Math.random() * 99)).padStart(2, '0')}`;
  
      // ✅ Create per-participant records in service
      const meetingResult = await createMeeting({
        meetingName: payload.meetingName,
        tenantId: payload.tenantId,
        meetingId,
        selectedDate: payload.selectedDate,
        startTime: payload.startTime,
        endTime: payload.endTime,
        description: payload.description,
        meetingStatus: payload.meetingStatus,
        createdDate: payload.createdDate,
        createdBy: payload.createdBy,
        status: payload.status ?? "Active",
        meetingminutes: payload.meetingminutes,
        duration: payload.duration,
        participants,
        organizer, // ✅ pass organizer here
        updatedDate: payload.updatedDate,
      });
  
      if ((meetingResult as any)?.error) {
        return h.response({ error: (meetingResult as any).error }).code(400);
      }

      const receiverIds = [
        ...new Set(
          participants
            .map((participant) => participant.participantId)
            .filter((participantId): participantId is string =>
              typeof participantId === "string" && participantId.trim().length > 0
            )
        ),
      ].filter((participantId) => participantId !== organizer?.organizerId);

      if (receiverIds.length > 0) {
        const savedMeetings = Array.isArray(meetingResult)
          ? meetingResult
          : [meetingResult];
        const firstMeeting = savedMeetings[0] as any;
        const meetingDate = firstMeeting?.selectedDate
          ? new Date(firstMeeting.selectedDate)
          : new Date(payload.selectedDate);
        const meetingDateText = Number.isNaN(meetingDate.getTime())
          ? String(payload.selectedDate)
          : meetingDate.toLocaleDateString("en-GB");
        const notificationMeetingId =
          firstMeeting?.meetingId || meetingId;

        try {
          const notificationResult = await sendNotification(
            {
              title: `New meeting: ${payload.meetingName}`,
              messages:
                `${organizer?.organizerName || payload.createdBy} scheduled ` +
                `"${payload.meetingName}" on ${meetingDateText} ` +
                `from ${payload.startTime} to ${payload.endTime}.`,
              receiverId: receiverIds,
              notificationType: "MEETING_CREATED",
              senderId: organizer?.organizerId || payload.createdBy,
              senderTenantId: payload.tenantId,
              senderName: organizer?.organizerName || payload.createdBy,
              senderEmail:
                organizer?.organizerEmail || "system@local",
              requestId: notificationMeetingId,
              actionUrl: `/meeting/${notificationMeetingId}`,
              metadata: {
                meetingId: notificationMeetingId,
                meetingName: payload.meetingName,
                selectedDate: meetingDate.toISOString(),
                startTime: payload.startTime,
                endTime: payload.endTime,
              },
            },
            { kind: "system" }
          );

          if (!notificationResult.success) {
            console.error(
              "Meeting created, but participant notifications failed:",
              notificationResult
            );
          }
        } catch (notificationError) {
          console.error(
            "Meeting created, but participant notifications could not be delivered:",
            notificationError
          );
        }
      }
  
      return h
        .response({
          message: "✅ Meeting created successfully",
          data: meetingResult,
        })
        .code(201);
  
    } catch (error) {
      console.error("❌ Error creating meeting:", error);
      return h.response({ error: (error as Error).message }).code(400);
    }
  }
  
  
  
,
async getAllMeetings(req: Request, h: ResponseToolkit) {
  const query = req.query as Record<string, unknown>;
  const requestedSupervisorId =
    typeof query.supervisorId === "string" ? query.supervisorId.trim() : "";
  const outerCredentials = req.auth.credentials as Record<string, unknown>;
  const credentials =
    outerCredentials.credentials &&
    typeof outerCredentials.credentials === "object"
      ? (outerCredentials.credentials as Record<string, unknown>)
      : outerCredentials;
  const tenantId =
    typeof credentials.tenantId === "string"
      ? credentials.tenantId.trim()
      : "";
  const authenticatedUserId =
    typeof credentials.userId === "string"
      ? credentials.userId.trim()
      : typeof credentials.sub === "string"
        ? credentials.sub.trim()
        : "";

  if (!tenantId || (!requestedSupervisorId && !authenticatedUserId)) {
    return h
      .response({ message: "Authenticated meeting identity is missing" })
      .code(401);
  }

  const queryForService = {
    tenantId,
    supervisorId: requestedSupervisorId || authenticatedUserId,
    offset: query.offset ? String(query.offset) : null,
    limit: query.limit ? String(query.limit) : null,
    sortBy: typeof query.sortBy === "string" ? query.sortBy : "createdDate",
  };

  return getAllMeetingRecords(queryForService);
}





,

  //get by ID



      async  getMeetingById(req: Request, h: ResponseToolkit) {
        const { meetingId } = req.query;
      
        if (!meetingId) {
          return h.response({ error: 'meetingId is required in query params' }).code(400);
        }
      
        const result = await getMeetingRecordById(meetingId as string);
      
        if (!result.length) {
          return h.response({ message: 'No meetings found' }).code(404);
        }
      
        return h.response({ total: result.length, meetings: result }).code(200);
      },

//Update Meeting 
async updateMeetingRecordById(req: Request, h: ResponseToolkit) {
  console.log("🔵 API HIT: updateMeetingRecordById");

  try {
    const payload = req.payload as any;
    console.log("➡️ Raw Payload:", payload);

    if (!payload || Object.keys(payload).length === 0) {
      return h.response({ message: "Request payload is empty" }).code(400);
    }

    // 🟡 Step 1: Validate payload (ONLY allowed fields)
    console.log("🟡 Step 1: Validating payload");
    const validation = updateMeetingInputValidation.safeParse(payload);
    if (!validation.success) {
      return h
        .response({
          message: "Invalid meeting update payload",
          errors: validation.error.issues,
        })
        .code(400);
    }
    const validatedPayload = validation.data;
    console.log("✅ Validated Payload:", validatedPayload);

    // 🟡 Step 2: Fetch meeting from DB
    console.log("🟡 Step 2: Fetching meeting from DB");
    const meeting = await getMeetingById(req.params.meetingId);

    if (!meeting) {
      return h.response({ message: "Meeting not found" }).code(404);
    }

    console.log("📦 Existing Meeting:", meeting);

    // 🟡 Step 3: Check if time/date changed
    console.log("🟡 Step 3: Checking time/date change");

    const newDate = validatedPayload.selectedDate
      ? new Date(validatedPayload.selectedDate)
      : meeting.selectedDate;

    const newStart = validatedPayload.startTime ?? meeting.startTime;
    const newEnd = validatedPayload.endTime ?? meeting.endTime;

    if (newEnd <= newStart) {
      return h
        .response({ message: "End time must be after start time" })
        .code(400);
    }

    const isTimeChanged =
      newDate.getTime() !== meeting.selectedDate.getTime() ||
      newStart !== meeting.startTime ||
      newEnd !== meeting.endTime;

    console.log("⏰ Is Time Changed?", isTimeChanged);

    // 🟡 Step 4: Conflict check (ONLY if time changed)
    if (isTimeChanged) {
      console.log("🟠 Time changed → checking conflicts");

      const teacherIds = [
        ...new Set([
          ...(meeting.participants ?? [])
            .filter((participant) => participant.role === "teacher")
            .map((participant) => participant.participantId),
          ...(meeting.teacher ?? []).map((teacher) => teacher.teacherId),
        ].filter((teacherId): teacherId is string => Boolean(teacherId))),
      ];

      if (teacherIds.length === 0) {
        return h
          .response({ message: "Teacher not found for this meeting" })
          .code(400);
      }

      const conflicts = await Promise.all(
        teacherIds.map((teacherId) =>
          checkMeetingConflict(
            teacherId,
            meeting.organizer?.organizerId,
            undefined,
            newDate.toISOString(),
            newStart,
            newEnd,
            String(meeting._id),
            meeting.tenantId,
            meeting.meetingId
          )
        )
      );
      const hasConflict = conflicts.some(Boolean);

      console.log("🔥 Conflict result:", hasConflict);

      if (hasConflict) {
        return h
          .response({ message: "Time slot already occupied" })
          .code(400);
      }
    }

    // 🟡 Step 5: Build update object (ONLY allowed fields)
    console.log("🟡 Step 5: Building update object");

    const updateData = {
      ...(validatedPayload.selectedDate && {
        selectedDate: newDate,
      }),
      ...(validatedPayload.startTime && {
        startTime: validatedPayload.startTime,
      }),
      ...(validatedPayload.endTime && {
        endTime: validatedPayload.endTime,
      }),
      ...(validatedPayload.description && {
        description: validatedPayload.description,
      }),
      meetingStatus: "Rescheduled",
      updatedDate: new Date(),
    };

    console.log("🧩 Update Data:", updateData);

    // 🟡 Step 6: Update DB
    console.log("🟡 Step 6: Updating DB");

    const result = await updateMeetingById(
      req.params.meetingId,
      updateData
    );

    if (!result) {
      return h.response({ message: "Meeting not found" }).code(404);
    }

    if (isTimeChanged) {
      const receiverIds = [
        ...new Set(
          [
            ...(meeting.participants ?? []).map(
              (participant) => participant.participantId
            ),
            ...(meeting.teacher ?? []).map((teacher) => teacher.teacherId),
          ]
            .filter(
              (participantId): participantId is string =>
                typeof participantId === "string" &&
                participantId.trim().length > 0
            )
        ),
      ].filter(
        (participantId) => participantId !== meeting.organizer?.organizerId
      );

      if (receiverIds.length > 0) {
        const previousDate = new Date(meeting.selectedDate);
        const formatDate = (date: Date) =>
          Number.isNaN(date.getTime())
            ? "unknown date"
            : date.toLocaleDateString("en-GB");
        const previousSchedule = {
          selectedDate: formatDate(previousDate),
          startTime: meeting.startTime,
          endTime: meeting.endTime,
        };
        const newSchedule = {
          selectedDate: formatDate(newDate),
          startTime: newStart,
          endTime: newEnd,
        };

        try {
          const notificationResult = await sendNotification(
            {
              title: `Meeting rescheduled: ${meeting.meetingName}`,
              messages:
                `"${meeting.meetingName}" was rescheduled from ` +
                `${previousSchedule.selectedDate}, ${previousSchedule.startTime}–${previousSchedule.endTime} ` +
                `to ${newSchedule.selectedDate}, ${newSchedule.startTime}–${newSchedule.endTime}.`,
              receiverId: receiverIds,
              notificationType: "MEETING_RESCHEDULED",
              senderId: meeting.organizer?.organizerId || "system",
              senderTenantId: meeting.tenantId,
              senderName: meeting.organizer?.organizerName || "System",
              senderEmail:
                meeting.organizer?.organizerEmail || "system@local",
              requestId: meeting.meetingId,
              actionUrl: `/meeting/${meeting.meetingId}`,
              metadata: {
                meetingId: meeting.meetingId,
                meetingName: meeting.meetingName,
                previousSchedule,
                newSchedule,
              },
            },
            { kind: "system" }
          );

          if (!notificationResult.success) {
            console.error(
              "Meeting rescheduled, but participant notifications failed:",
              notificationResult
            );
          }
        } catch (notificationError) {
          console.error(
            "Meeting rescheduled, but participant notifications could not be delivered:",
            notificationError
          );
        }
      }
    }

    console.log("✅ Meeting updated successfully");

    return h.response({
      message: "Meeting rescheduled successfully",
      data: result,
    }).code(200);

  } catch (error) {
    console.error("❌ Error updating meeting:", error);
    return h.response({ message: "Internal Server Error" }).code(500);
  }
}
,



//Update meeting minutes
async updateMeetingMinutesRecordById(req: Request, h: ResponseToolkit) {
  try {
    const meetingId = req.params.meetingbyId;
    const validation = meetingMinutesUpdateInputValidation.safeParse(
      req.payload
    );
    if (!validation.success) {
      return h
        .response({
          message: "Invalid meeting minutes update payload",
          errors: validation.error.issues,
        })
        .code(400);
    }
    const payload = validation.data;

    const meeting = await getMeetingById(meetingId);
    if (!meeting) {
      return h.response({ message: "Meeting not found" }).code(404);
    }

    const meetingData = meeting.toObject();
    const existingParticipants = meetingData.participants ?? [];
    const attendanceById = new Map(
      payload.participants.map((participant) => [
        participant.participantId,
        participant,
      ])
    );
    const existingIds = existingParticipants.map(
      (participant) => participant.participantId
    );

    if (
      !meetingData.organizer ||
      existingIds.some((id) => !id || !attendanceById.has(id)) ||
      attendanceById.size !== existingIds.length ||
      attendanceById.size !== payload.participants.length
    ) {
      return h
        .response({
          message:
            "Attendance must include the meeting organizer and every participant exactly once",
        })
        .code(400);
    }

    const organizer = { ...meetingData.organizer, ...payload.organizer };
    const participants: IParticipant[] = existingParticipants.map(
      (participant) => ({
        ...participant,
        ...attendanceById.get(participant.participantId ?? ""),
      })
    );

    const result = await updateMeetingMinutesAndAttendees(
      meetingId,
      payload.meetingminutes,
      payload.meetingStatus,
      payload.duration,
      payload.teacher,
      payload.updatedBy,
      organizer,
      participants
    );


    if (!result) {
      return h.response({ message: "Meeting not found" }).code(404);
    }

    return h.response(result).code(200);

  } catch (error) {
    console.error(error);
    return h.response({ message: "Server Error" }).code(500);
  }
}
,

async getMeetingByIdRecord (req: Request, h: ResponseToolkit) {

    try {
        // Fetch the student by ID
        const result = await meetingByIdRecord(String(req.params.id));
  
        // Handle not found case
        if (isNil(result)) {
          return h
            .response({ message: ClassSchedulesMessages.NOT_FOUND })
            .code(404);
        }
  
       
        return h.response(result).code(200);
      } catch (error) {
        // Handle errors (unexpected or other)
        return h
          .response({ error })
          .code(500);
      }

}
  


}



