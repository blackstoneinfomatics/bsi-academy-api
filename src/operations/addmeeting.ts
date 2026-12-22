import {
  IMeeting,
  IMeetingCreate,
  IOrganizer,
  IParticipant,
  ITeacher,
} from "../../types/models.types";

import Meeting from "../models/addmeeting";
import { GetAllRecordsParams } from "../shared/enum";
import { Types } from "mongoose";
import adminmeeting from "../models/adminmeeting";

const addmeeting = Meeting;

export interface IMeetingUpdate {
  meetingName: string;
  selectedDate: Date;
  status?: string;
  meetingStatus?: string;
  startTime: string;
  endTime: string;
  updatedDate?: Date;
  updatedBy?: string;
  description: string;
}

export interface IMeetingMinutesUpdate {
  meetingStatus: string;
  duration?: string;
  meetingminutes: string;
  teacher: ITeacher[]; // Fix this from `string` to `ITeacher[]`
}

/**
 * Creates a new meeting.
 *
 * @param {IMeetingCreate} payload - The data for the new meeting.
 */
 

/**
 * Retrieves all meeting records with optional filters.
 */

export const getAllMeetingRecords = async (
  params: GetAllRecordsParams
): Promise<{
  totalCount: number;
  meetings: any[];
  groupedAutoMeetings: {
    meetingId: string;
    meetingName: string;
    participants: any[];
  }[];
}> => {
  try {
    const { offset, limit, supervisorId, tenantId } = params;

    console.log("✅ supervisorId received:", supervisorId);

    // Fetch auto-scheduled meetings
    const adminMeetings = await adminmeeting
      .find({
        tenantId,
        $or: [
          { "teacher.teacherId": supervisorId },
          { "participants.participantId": supervisorId },
        ],
      })
      .lean();
    console.log("✅ adminMeetings found:", adminMeetings.length);

    // Fetch manually added meetings
    const addMeetings = await Meeting.find({
      tenantId,
      $or: [
        { "organizer.organizerId": supervisorId },
        { "participants.participantId": supervisorId },
      ],
    }).lean();

    console.log("✅ addMeetings found:", addMeetings.length);

    // Combine and group every meeting by meetingId so the table shows one
    // meeting row with all of its attendees.
    const combinedMeetings: any[] = [...adminMeetings, ...addMeetings].sort(
      (a, b) =>
        new Date(b.createdDate).getTime() - new Date(a.createdDate).getTime()
    );

    const groupedMap = new Map<string, any>();
    for (const meeting of combinedMeetings) {
      if (!meeting.meetingId) continue;

      if (!groupedMap.has(meeting.meetingId)) {
        groupedMap.set(meeting.meetingId, {
          ...meeting,
          participants: [],
          attendees: [],
          records: [],
        });
      }

      const groupedMeeting = groupedMap.get(meeting.meetingId);
      groupedMeeting.records.push(meeting);

      if (Array.isArray(meeting.participants)) {
        for (const participant of meeting.participants) {
          if (
            participant?.participantId &&
            !groupedMeeting.participants.some(
              (item: any) => item.participantId === participant.participantId
            )
          ) {
            groupedMeeting.participants.push(participant);
            groupedMeeting.attendees.push(participant);
          }
        }
      }

      if (Array.isArray(meeting.teacher)) {
        for (const teacher of meeting.teacher) {
          if (
            teacher?.teacherId &&
            !groupedMeeting.participants.some(
              (item: any) => item.participantId === teacher.teacherId
            )
          ) {
            const participant = {
              participantId: teacher.teacherId,
              participantName: teacher.teacherName,
              participantEmail: teacher.teacherEmail,
              role: "teacher",
              attendee: teacher.attendee,
            };
            groupedMeeting.participants.push(participant);
            groupedMeeting.attendees.push(participant);
          }
        }
      } else if (meeting.teacher?.teacherId) {
        const teacher = meeting.teacher;
        if (
          !groupedMeeting.participants.some(
            (item: any) => item.participantId === teacher.teacherId
          )
        ) {
          const participant = {
            participantId: teacher.teacherId,
            participantName: teacher.teacherName,
            participantEmail: teacher.teacherEmail,
            role: "teacher",
          };
          groupedMeeting.participants.push(participant);
          groupedMeeting.attendees.push(participant);
        }
      }
    }

    const groupedMeetings = Array.from(groupedMap.values());
    const start = offset ? parseInt(offset) : 0;
    const end = limit ? start + parseInt(limit) : groupedMeetings.length;
    const paginated = groupedMeetings.slice(start, end);

    console.log("✅ total combined grouped meetings:", groupedMeetings.length);
    console.log("✅ paginated meetings returned:", paginated.length);

    // Group ONLY auto-scheduled meetings by meetingId
    // ✅ Group ONLY auto-scheduled meetings from the addMeeting (Meeting) collection
    const groupedAutoMap = new Map<
      string,
      { meetingId: string; meetingName: string; participants: any[] }
    >();

     const autoMeetings = await Meeting.find({
      tenantId,
      status: "Active",
    }).lean();

    for (const meeting of autoMeetings) {
      // ✅ Only group if meetingId starts with "auto-"
      if (!meeting.meetingName?.startsWith("Auto-")) continue;
    
      const id = meeting.meetingId;
      const name = meeting.meetingName;

      if (!groupedAutoMap.has(id)) {
        groupedAutoMap.set(id, {
          meetingId: id,
          meetingName: name,
          participants: [],
        });
      }
console.log("✅ Processing meeting for grouping:", groupedAutoMap);
      // Add participant (use appropriate field from your schema)
      // Assuming meeting has a participant/teacher/student field — adjust accordingly
      if (Array.isArray(meeting.teacher) && meeting.teacher.length > 0) {
        groupedAutoMap.get(id)!.participants.push(...meeting.teacher);
      } else if (meeting.teacher) {
        groupedAutoMap.get(id)!.participants.push(meeting.teacher); // fallback if `participants` field not present
      }
    }

    const groupedAutoMeetings = Array.from(groupedAutoMap.values());

    return {
      totalCount: groupedMeetings.length,
      meetings: paginated,
      groupedAutoMeetings,
    };
  } catch (error) {
    console.error("❌ Error fetching meetings:", error);
    throw new Error("Error fetching meetings: " + error);
  }
};

export const createMeeting = async ( payload: IMeetingCreate): Promise<IMeeting | IMeeting[] | { error: any }> => {
  try {
    // Extract and sanitize supervisor fields from payload

    // Convert selectedDate to a Date object
    const meetingDate = new Date(payload.selectedDate);
    const { startTime, endTime } = payload;

    // Check for overlapping meeting
    const conflictingMeeting = await Meeting.findOne({
      selectedDate: meetingDate,
      $or: [{ startTime: { $lt: endTime }, endTime: { $gt: startTime } }],
    });

    if (conflictingMeeting) {
      return {
        error:
          "A meeting is already scheduled at this time. Please choose a different time slot.",
      };
    }

    // Generate/normalize meetingId (keep provided id if present)
  const meetingId =   generateAFTCode("AFM");


    // Check for past date
    if (meetingDate < new Date()) {
      return {
        error:
          "Meeting date cannot be in the past. Please select a future date.",
      };
    }

    // Store all participants on a single meeting document.
    const participants = Array.isArray(payload.participants)
      ? payload.participants
      : [];
    if (participants.length > 0) {
      const newMeeting = new Meeting({
        tenantId: payload.tenantId,
        meetingName: payload.meetingName,
        meetingId,
        organizer: payload.organizer,
        selectedDate: meetingDate,
        startTime: payload.startTime,
        endTime: payload.endTime,
        participants,
        description: payload.description,
        meetingStatus: payload.meetingStatus,
        status: payload.status,
        createdBy: payload.createdBy,
        createdDate: payload.createdDate,
        updatedDate: payload.updatedDate,
        meetingminutes: payload.meetingminutes,
        duration: payload.duration,
      });

      const saved = await newMeeting.save();
      return saved;
    }

    // Otherwise, create a single meeting document
    const newMeeting = new Meeting({
      ...payload,
      organizer: payload.organizer,
      meetingId,
    });

    const savedMeeting = await newMeeting.save();
    return savedMeeting;
  } catch (error) {
    console.error("Error creating meeting:", error);
    return { error };
  }
};

//Get by ID

export const getMeetingRecordById = async (
  meetingId: string
): Promise<{ source: "supervisor" | "admin"; data: any }[]> => {
  const trimmedId = meetingId.trim();

  const [supervisorMatches, adminMatches] = await Promise.all([
    addmeeting.find({ meetingId: trimmedId }).lean(),
    adminmeeting.find({ meetingId: trimmedId }).lean(),
  ]);

  return [
    ...supervisorMatches.map((data) => ({
      source: "supervisor" as const,
      data,
    })),
    ...adminMatches.map((data) => ({ source: "admin" as const, data })),
  ];
};

//Update

export const updateMeetingById = async (
  id: string,
  payload: Partial<IMeeting>
) => {
  const isDocumentId =
    Types.ObjectId.isValid(id) &&
    String(new Types.ObjectId(id)) === id.toLowerCase();
  if (isDocumentId) {
    const meeting = await addmeeting
      .findByIdAndUpdate(id, { $set: payload }, { new: true })
      .lean();
    if (meeting) {
      return meeting;
    }
  }

  const updateResult = await addmeeting.updateMany(
    { meetingId: id },
    { $set: payload }
  );
  if (updateResult.matchedCount === 0) {
    return null;
  }

  return addmeeting.findOne({ meetingId: id }).lean();
};


//Update meeting minutes

// Backend Controller
export const updateMeetingMinutesAndAttendees = async (
  meetingId: string,
  meetingminutes?: string,
  meetingStatus?: string,
  duration?: string,
  teacher?: ITeacher[],
  updatedBy?: string,
  organizer?: IOrganizer,
  participants?: IParticipant[]
): Promise<Partial<IMeeting> | null> => {
  console.log("🔍 Backend received:", { meetingId, teacher, duration, meetingminutes });
  
  try {
    const updateData: Partial<IMeeting> = {
      updatedDate: new Date(),
    };
    if (meetingminutes !== undefined) updateData.meetingminutes = meetingminutes;
    if (meetingStatus !== undefined) updateData.meetingStatus = meetingStatus;
    if (duration !== undefined) updateData.duration = duration;
    if (teacher !== undefined) updateData.teacher = teacher;
    if (updatedBy !== undefined) updateData.updatedBy = updatedBy;
    if (organizer !== undefined) updateData.organizer = organizer;
    if (participants !== undefined) updateData.participants = participants;

    const updated = await addmeeting
      .findOneAndUpdate(
        { meetingId },
        { $set: updateData },
        {
          new: true,
          projection: {
            meetingminutes: 1,
            teacher: 1,
            organizer: 1,
            participants: 1,
            duration: 1,
            meetingStatus: 1,
            _id: 0,
          },
        }
      )
      .lean();

    console.log("✅ Updated document:", updated);
    return updated as Partial<IMeeting> | null;
  } catch (error) {
    console.error("❌ Update error:", error);
    throw error;
  }
};

export const meetingByIdRecord = async (
  _id: string
): Promise<IMeeting | null> => {
  return addmeeting
    .findOne({
      _id: new Types.ObjectId(_id),
    })
    .lean();
};

function generateAFTCode(preName: string) {
  const num = Math.floor(10000 + Math.random() * 90000);
  return `${preName}${num}`;
}
