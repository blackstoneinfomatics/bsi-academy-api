import mongoose, { Types } from "mongoose";
import { ILeaveRequest, ILeaveRequestCreate, IleaveSummary } from "../../types/models.types";
import LeaveRequestModel from "../models/leaverequest";
import User from "../models/users";
import LeaveSummaryModel from "../models/leavesummary"
import AppLogger from "../helpers/logging";
import leavesummary from "../models/leavesummary";
import OtherEmployee from "../models/otheremployee";
import ClassScheduleModel from "../models/classShedule";
import AddMeetingModel from "../models/addmeeting";
import AdminMeetingModel from "../models/adminmeeting";
import TeacherMeetingModel from "../models/teachermeeting";
import MeetingScheduleModel from "../models/calendar";
import type { ILeaveAttachment } from "../../types/models.types";
import { leave } from "../config/messages";
import { generateRollNo } from "./rollcounter";

export interface LeaveRequestActor {
  userId: string;
  userName: string;
  tenantId: string;
  role?: string;
}

const getLeaveEmployeeIds = async (
  tenantId: string,
  userId: string,
): Promise<string[]> => {
  const user = await User.findOne({
    tenantId,
    $or: [
      { userId },
      ...(Types.ObjectId.isValid(userId)
        ? [{ _id: new Types.ObjectId(userId) }]
        : []),
    ],
  })
    .select("_id userId email")
    .lean();
  const otherEmployee = user?.email
    ? await OtherEmployee.findOne({
        tenantId,
        email: user.email,
        status: { $in: ["Active", "ACTIVE"] },
      })
        .select("employeeId")
        .lean()
    : await OtherEmployee.findOne({
        tenantId,
        employeeId: userId,
        status: { $in: ["Active", "ACTIVE"] },
      })
        .select("employeeId email")
        .lean();
  const linkedUser =
    !user && otherEmployee?.email
      ? await User.findOne({ tenantId, email: otherEmployee.email })
          .select("_id userId")
          .lean()
      : null;

  return Array.from(
    new Set(
      [
        userId,
        user?.userId,
        user?._id ? String(user._id) : undefined,
        otherEmployee?.employeeId,
        linkedUser?.userId,
        linkedUser?._id ? String(linkedUser._id) : undefined,
      ].filter((value): value is string => typeof value === "string" && value.length > 0),
    ),
  );
};

const getLeaveUserNames = async (
  tenantId: string,
  userId: string,
): Promise<string[]> => {
  const user = await User.findOne({
    tenantId,
    $or: [
      { userId },
      ...(Types.ObjectId.isValid(userId)
        ? [{ _id: new Types.ObjectId(userId) }]
        : []),
    ],
  })
    .select("userName")
    .lean();

  return user?.userName ? [user.userName] : [];
};

export const createLeaveRequest = async (
  payload: Partial<ILeaveRequestCreate>,
  actor: LeaveRequestActor,
  attachments: ILeaveAttachment[] = []
): Promise<
  Partial<ILeaveRequest> & {
    totalCounts: {
      sickLeave: number;
      casualLeave: number;
      paidLeave: number;
    };
  } | { error: any }
> => {
  try {
    const payloadEmployeeId =
      typeof payload.employeeId === "string" && payload.employeeId.trim()
        ? payload.employeeId.trim()
        : actor.userId;

    const otherEmployee = await OtherEmployee.findOne({
      tenantId: actor.tenantId,
      employeeId: payloadEmployeeId,
      status: { $in: ["Active", "ACTIVE"] },
    }).lean();

    let employee:
      | {
          employeeId: string;
          name: string;
          role: string;
        }
      | undefined;

    if (otherEmployee) {
      employee = {
        employeeId: otherEmployee.employeeId || payloadEmployeeId,
        name: `${otherEmployee.firstName} ${otherEmployee.lastName}`.trim(),
        role: otherEmployee.designation,
      };
    } else {
      const employeeRecord = await User.findOne({
        tenantId: actor.tenantId,
        $or: [
          { userId: payloadEmployeeId },
          ...(Types.ObjectId.isValid(payloadEmployeeId)
            ? [{ _id: new Types.ObjectId(payloadEmployeeId) }]
            : []),
        ],
      }).lean();

      if (employeeRecord) {
        employee = {
          employeeId: employeeRecord.userId || payloadEmployeeId,
          name: employeeRecord.userName,
          role: Array.isArray(employeeRecord.role)
            ? employeeRecord.role[0] || ""
            : employeeRecord.role || "",
        };
      }
    }

    if (!employee && payloadEmployeeId === actor.userId) {
      employee = {
        employeeId: actor.userId,
        name: actor.userName,
        role: actor.role || "",
      };
    }

    if (!employee) return { error: "Employee not found with the given ID." };

    const approvedDays = 0;
    const deductionDays = 0;
    const requestId = await generateRollNo("LV");

    const basePayload = {
      ...payload,
      requestId,
      leaveStatus: leave.WAITINGLIST,
      tenantId: actor.tenantId,
      name: employee.name,
      employeeId: employee.employeeId,
      role: employee.role,
      createdBy: actor.userName,
      updatedBy: actor.userName,
      createdDate: new Date(),
      updatedDate: new Date(),
      attachments,
    };

    const existingLeaveRequest = await LeaveRequestModel.findOne({
      employeeId: basePayload.employeeId,
      leaveType: basePayload.leaveType,
    }).exec();

    let updatedLeaveRequest;

    if (!existingLeaveRequest) {
      const newRequest = new LeaveRequestModel({
        ...basePayload,
        approvedDays,
        deductionDays,
      });
      updatedLeaveRequest = await newRequest.save();
    } else {
      updatedLeaveRequest = await LeaveRequestModel.findByIdAndUpdate(
        existingLeaveRequest._id,
        {
          $set: {
            requestId,
            fromDate: payload.fromDate,
            toDate: payload.toDate,
            reason: payload.reason,
            leaveStatus: basePayload.leaveStatus,
            approvedDays,
            deductionDays,
            status: payload.status,
            attachments,
            updatedBy: actor.userName,
            updatedDate: new Date(),
          },
          $unset: {
            approvedId: "",
            approvedName: "",
          },
        },
        { new: true }
      ).exec();

      if (!updatedLeaveRequest) {
        return { error: "Failed to update existing leave request." };
      }
    }

    // Insert into LeaveSummary
    const newSummary = new LeaveSummaryModel({
      requestId,
      employeeId: basePayload.employeeId,
      name: basePayload.name,
      role: basePayload.role,
      leaveType: basePayload.leaveType,
      fromDate: basePayload.fromDate,
      toDate: basePayload.toDate,
      approvedDays,
      deductionDays,
      leaveStatus: leave.WAITINGLIST,
      reason: basePayload.reason,
      status: basePayload.status,
      tenantId: basePayload.tenantId,
      createdBy: actor.userName,
      createdDate: new Date(),
      updatedBy: actor.userName,
      updatedDate: new Date(),
      attachments,
    });

    await newSummary.save();

    // ✅ Count total number of summary records per leave type
    const leaveCounts = await LeaveSummaryModel.aggregate([
      {
        $match: {
          employeeId: basePayload.employeeId,
        },
      },
      {
        $group: {
          _id: "$leaveType",
          count: { $sum: 1 },
        },
      },
    ]);

    const counts = {
      sickLeave: 0,
      casualLeave: 0,
      paidLeave: 0,
    };

    for (const entry of leaveCounts) {
      if (entry._id === "SICK") counts.sickLeave = entry.count;
      if (entry._id === "CASUAL") counts.casualLeave = entry.count;
      if (entry._id === "PAID") counts.paidLeave = entry.count;
    }

    // ✅ Update all LeaveRequest records for that employee
    await LeaveRequestModel.updateMany(
      { employeeId: basePayload.employeeId },
      {
        sickLeaveCount: counts.sickLeave,
        casualLeaveCount: counts.casualLeave,
        paidLeaveCount: counts.paidLeave,
      }
    );

    const leaveRequestObject =
      updatedLeaveRequest && typeof (updatedLeaveRequest as any).toObject === "function"
        ? (updatedLeaveRequest as any).toObject()
        : (updatedLeaveRequest ?? {});

    const response: Partial<ILeaveRequest> & {
      employeeId: string;
      totalCounts: {
        sickLeave: number;
        casualLeave: number;
        paidLeave: number;
      };
    } = {
      ...leaveRequestObject,
      employeeId: employee.employeeId,
      totalCounts: counts,
    };

    return response;
  } catch (error) {
    return { error: error instanceof Error ? error.message : error };
  }
};



 
//Update leave summary
export const updateLeaveRequest = async (
  summaryId: string,
  updates: Partial<ILeaveRequest>,
  actor: LeaveRequestActor
): Promise<{
  updatedLeave?: ILeaveRequest;
  totalCounts?: {
    sickLeave: number;
    casualLeave: number;
    paidLeave: number;
  };
  error?: any;
}> => {
  try {
    const summaryIdentifier = summaryId.trim();
    let existingSummary = Types.ObjectId.isValid(summaryIdentifier)
      ? await LeaveSummaryModel.findOne({
          _id: new Types.ObjectId(summaryIdentifier),
        }).exec()
      : await LeaveSummaryModel.findOne({
          requestId: summaryIdentifier,
        }).exec();

    if (!existingSummary && Types.ObjectId.isValid(summaryIdentifier)) {
      const leaveRequestById = await LeaveRequestModel.findById(summaryIdentifier).exec();
      if (leaveRequestById?.requestId) {
        existingSummary = await LeaveSummaryModel.findOne({
          requestId: leaveRequestById.requestId,
        }).exec();
      }
    }

    if (!existingSummary) {
      return { error: `No leave summary found for identifier "${summaryIdentifier}"` };
    }

    const approvedDays = Number(updates.approvedDays) || 0;
    const deductionDays = Number(updates.deductionDays) || 0;
    const resultingLeaveStatus = updates.leaveStatus ?? existingSummary.leaveStatus;
    const decisionDate = new Date();
    const decisionFields =
      updates.leaveStatus !== existingSummary.leaveStatus &&
      resultingLeaveStatus === leave.APPROVED
        ? {
            approvedId: actor.userId,
            approvedName: actor.userName,
            approvedAt: decisionDate,
          }
        : updates.leaveStatus !== existingSummary.leaveStatus &&
            resultingLeaveStatus === leave.REJECTED
          ? {
              rejectedId: actor.userId,
              rejectedName: actor.userName,
              rejectedAt: decisionDate,
            }
          : {};

    const {
      tenantId: _tenantId,
      createdBy: _createdBy,
      createdDate: _createdDate,
      approvedId: _approvedId,
      approvedName: _approvedName,
      approvedAt: _approvedAt,
      rejectedId: _rejectedId,
      rejectedName: _rejectedName,
      rejectedAt: _rejectedAt,
      ...businessUpdates
    } = updates;

    // Step 2: Update the LeaveSummary document
    const updateFields = {
      ...businessUpdates,
      approvedDays,
      deductionDays,
      tenantId: actor.tenantId,
      updatedBy: actor.userName,
      updatedDate: new Date(),
      ...decisionFields,
    };
    await LeaveSummaryModel.findByIdAndUpdate(existingSummary._id, {
      $set: updateFields,
    });

    // Step 3: Find matching LeaveRequest by requestId
    const matchingLeaveRequest = await LeaveRequestModel.findOne({
      requestId: existingSummary.requestId,
      tenantId: existingSummary.tenantId,
    }).exec();

    if (!matchingLeaveRequest) return { error: "Matching leave request not found" };

    // Step 4: Update the LeaveRequest document
    const updatedLeave = await LeaveRequestModel.findByIdAndUpdate(
      matchingLeaveRequest._id,
      { $set: updateFields },
      { new: true }
    ).exec();

    if (!updatedLeave) {
      return { error: "Failed to update leave request" };
    }

    // Step 5: Recalculate leave counts from LeaveSummary collection
    const leaveCounts = await LeaveSummaryModel.aggregate([
      {
        $match: {
          employeeId: existingSummary.employeeId,
        },
      },
      {
        $group: {
          _id: "$leaveType",
          count: { $sum: 1 },
        },
      },
    ]);

    const counts = {
      sickLeave: 0,
      casualLeave: 0,
      paidLeave: 0,
    };

    for (const entry of leaveCounts) {
      if (entry._id === "SICK") counts.sickLeave = entry.count;
      if (entry._id === "CASUAL") counts.casualLeave = entry.count;
      if (entry._id === "PAID") counts.paidLeave = entry.count;
    }

    // Step 6: Update all LeaveRequest records with new counts
    await LeaveRequestModel.updateMany(
      { employeeId: existingSummary.employeeId },
      {
        sickLeaveCount: counts.sickLeave,
        casualLeaveCount: counts.casualLeave,
        paidLeaveCount: counts.paidLeave,
      }
    );

    return {
      updatedLeave,
      totalCounts: counts,
    };
  } catch (error) {
    return { error: error instanceof Error ? error.message : error };
  }
};

export const cancelApplicantLeaveRequest = async (
  identifier: string,
  actor: LeaveRequestActor
): Promise<{
  updatedLeave?: ILeaveRequest;
  error?: string;
  code?: number;
}> => {
  try {
    const employeeIds = await getLeaveEmployeeIds(actor.tenantId, actor.userId);
    const ownerFilter = {
      tenantId: actor.tenantId,
      employeeId: { $in: employeeIds },
    };

    let summary: IleaveSummary | null = null;
    let leaveRequest: ILeaveRequest | null = null;
    if (Types.ObjectId.isValid(identifier)) {
      summary = await LeaveSummaryModel.findOne({
        _id: new Types.ObjectId(identifier),
        ...ownerFilter,
      }).exec();
      leaveRequest = await LeaveRequestModel.findOne({
        _id: new Types.ObjectId(identifier),
        ...ownerFilter,
      }).exec();
    }

    if (!summary && leaveRequest?.requestId) {
      summary = await LeaveSummaryModel.findOne({
        requestId: leaveRequest.requestId,
        ...ownerFilter,
      }).exec();
    }

    if (!leaveRequest && summary?.requestId) {
      leaveRequest = await LeaveRequestModel.findOne({
        requestId: summary.requestId,
        ...ownerFilter,
      }).exec();
    }

    if (!summary && !leaveRequest && !Types.ObjectId.isValid(identifier)) {
      leaveRequest = await LeaveRequestModel.findOne({
        requestId: identifier,
        ...ownerFilter,
      }).exec();
      if (leaveRequest?.requestId) {
        summary = await LeaveSummaryModel.findOne({
          requestId: leaveRequest.requestId,
          ...ownerFilter,
        }).exec();
      }
    }

    if (!leaveRequest || !summary) {
      return { error: "Leave request not found", code: 404 };
    }
    if (
      leaveRequest.leaveStatus === leave.CANCELLED ||
      summary.leaveStatus === leave.CANCELLED
    ) {
      return { error: "Leave request has already been cancelled", code: 409 };
    }

    const updatedLeave = await LeaveRequestModel.findOneAndUpdate(
      {
        _id: leaveRequest._id,
        ...ownerFilter,
        leaveStatus: leaveRequest.leaveStatus,
      },
      {
        $set: {
          leaveStatus: leave.CANCELLED,
          updatedBy: actor.userName,
          updatedDate: new Date(),
        },
      },
      { new: true },
    ).exec();

    if (!updatedLeave) {
      return { error: "Leave request changed before it could be cancelled", code: 409 };
    }

    const updatedSummary = await LeaveSummaryModel.findOneAndUpdate(
      {
        _id: summary._id,
        ...ownerFilter,
        leaveStatus: summary.leaveStatus,
      },
      {
        $set: {
          leaveStatus: leave.CANCELLED,
          updatedBy: actor.userName,
          updatedDate: new Date(),
        },
      },
      { new: true },
    ).exec();

    if (!updatedSummary) {
      return { error: "Unable to update the leave summary during cancellation", code: 500 };
    }

    return { updatedLeave };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Unable to cancel leave request",
      code: 500,
    };
  }
};

















//leave Request List


export const getAllLeaveList = async (): Promise<{ totalCount: number; leaveRequest: ILeaveRequest[] }> => {
  const [leaveRequest, totalCount] = await Promise.all([
    LeaveRequestModel.find().exec(),
    LeaveRequestModel.countDocuments().exec(),
  ]);

  AppLogger.info("Fetched all leave requests", { totalCount });

  return { totalCount, leaveRequest };
};


//leave Summary List


export const getAllLeaveSummaryList = async (
  actor: LeaveRequestActor,
  isAdmin: boolean,
): Promise<{ totalCount: number; leavesummary: IleaveSummary[] }> => {
  const employeeIds = await getLeaveEmployeeIds(actor.tenantId, actor.userId);
  const userNames = await getLeaveUserNames(actor.tenantId, actor.userId);
  const query = {
    tenantId: actor.tenantId,
    ...(!isAdmin
      ? {
          $or: [
            { employeeId: { $in: employeeIds } },
            { createdBy: actor.userName },
            { name: { $in: [actor.userName, ...userNames] } },
          ],
        }
      : {}),
  };
  const [leavesummary, totalCount] = await Promise.all([
    LeaveSummaryModel.find(query).exec(),
    LeaveSummaryModel.countDocuments(query).exec(),
  ]);

  AppLogger.info("Fetched all leave Summary", { totalCount });

  return { totalCount, leavesummary }; 
};

//LeaveRequestById

export const getLeaveRequestRecordByEmployeeId = async (
  employeeId: string
): Promise<any> => {
  const [leaveRecords, statusCounts, typeCounts] = await Promise.all([
    leavesummary.find({ employeeId }).lean(),
    leavesummary.aggregate([
      { $match: { employeeId } },
      {
        $group: {
          _id: "$leaveStatus",
          count: { $sum: 1 },
        },
      },
    ]),
    leavesummary.aggregate([
      { $match: { employeeId } },
      {
        $group: {
          _id: "$leaveType",
          count: { $sum: 1 },
        },
      },
    ])
  ]);

  // Status counts
  const countMap = {
    totalApplied: 0,
    totalApproved: 0,
    totalDeclined: 0,
  };

  statusCounts.forEach((item) => {
    if (item._id === "WAITINGLIST") {
      countMap.totalApplied = item.count;
    } else if (item._id === "APPROVED") {
      countMap.totalApproved = item.count;
    } else if (item._id === "DECLINED" || item._id === "REJECTED") {
      countMap.totalDeclined += item.count;
    }
  });

  // Leave type counts
  let sickLeave = 0;
  let casualLeave = 0;
  let paidLeave = 0;

  typeCounts.forEach((item) => {
    if (item._id === "SICK") sickLeave = item.count;
    if (item._id === "CASUAL") casualLeave = item.count;
    if (item._id === "PAID") paidLeave = item.count;
  });

  return {
    records: leaveRecords,
    ...countMap,
    sickLeave,
    casualLeave,
    paidLeave,
    deductionDays: countMap.totalApproved,
  };
};





//LeaveSummary

export const getLeaveSummaryRecordById = async (
  id: string
): Promise<IleaveSummary | null> => {
  return LeaveSummaryModel.findOne({
    _id: new Types.ObjectId(id),
  }).lean();
};

export const getLeaveSummaryImpactById = async (
  id: string,
  actor: LeaveRequestActor,
  isAdmin: boolean
) => {
  if (!Types.ObjectId.isValid(id)) return null;

  const actorEmployeeIds = await getLeaveEmployeeIds(actor.tenantId, actor.userId);
  const actorUserNames = await getLeaveUserNames(actor.tenantId, actor.userId);
  const summaryFilter = {
    tenantId: actor.tenantId,
    ...(!isAdmin
      ? {
          $or: [
            { employeeId: { $in: actorEmployeeIds } },
            { createdBy: actor.userName },
            { name: { $in: [actor.userName, ...actorUserNames] } },
          ],
        }
      : {}),
  };
  let summary = Types.ObjectId.isValid(id)
    ? await LeaveSummaryModel.findOne({
        _id: new Types.ObjectId(id),
        ...summaryFilter,
      }).lean()
    : await LeaveSummaryModel.findOne({
        requestId: id,
        ...summaryFilter,
      }).lean();

  if (!summary && Types.ObjectId.isValid(id)) {
    const leaveRequest = await LeaveRequestModel.findOne({
      _id: new Types.ObjectId(id),
      ...summaryFilter,
    })
      .select("requestId")
      .lean();
    if (leaveRequest?.requestId) {
      summary = await LeaveSummaryModel.findOne({
        requestId: leaveRequest.requestId,
        ...summaryFilter,
      }).lean();
    }
  }

  if (!summary) return null;

  const applicantIds = await getLeaveEmployeeIds(
    actor.tenantId,
    String(summary.employeeId),
  );
  if (!isAdmin && summary.createdBy === actor.userName) {
    applicantIds.push(...actorEmployeeIds);
  }

  const rangeStart = new Date(summary.fromDate);
  const rangeEnd = new Date(summary.toDate);
  rangeStart.setUTCHours(0, 0, 0, 0);
  rangeEnd.setUTCHours(23, 59, 59, 999);

  const meetingDateFilter = {
    selectedDate: { $gte: rangeStart, $lte: rangeEnd },
  };
  const activeMeetingFilter = {
    status: { $nin: ["Inactive", "Deleted"] },
  };
  const meetingIdentityFilter = [
    { "organizer.organizerId": { $in: applicantIds } },
    { "participants.participantId": { $in: applicantIds } },
    { "teacher.teacherId": { $in: applicantIds } },
    { "admin.adminId": { $in: applicantIds } },
  ];

  const [
    classes,
    supervisorMeetings,
    adminMeetings,
    teacherMeetings,
    scheduledMeetings,
  ] = await Promise.all([
    ClassScheduleModel.find({
      tenantId: actor.tenantId,
      "teacher.teacherId": { $in: applicantIds },
      startDate: { $lte: rangeEnd },
      endDate: { $gte: rangeStart },
      status: "Active",
    })
      .select(
        "classId student.studentFirstName student.studentLastName teacher.teacherId teacher.teacherName course startDate endDate classDay startTime endTime scheduleStatus sessionStatus classStatus"
      )
      .lean(),
    AddMeetingModel.find({
      tenantId: actor.tenantId,
      ...meetingDateFilter,
      ...activeMeetingFilter,
      $or: meetingIdentityFilter,
    })
      .select("meetingId meetingName selectedDate startTime endTime meetingStatus status")
      .lean(),
    AdminMeetingModel.find({
      tenantId: actor.tenantId,
      ...meetingDateFilter,
      ...activeMeetingFilter,
      $or: meetingIdentityFilter,
    })
      .select("meetingId meetingName selectedDate startTime endTime meetingStatus status")
      .lean(),
    TeacherMeetingModel.find({
      $and: [
        {
          $or: [
            { tenantId: actor.tenantId },
            { tenantId: { $exists: false } },
          ],
        },
        meetingDateFilter,
        activeMeetingFilter,
        { "teacher.teacherId": { $in: applicantIds } },
      ],
    })
      .select("meetingId meetingName selectedDate startTime endTime meetingStatus status")
      .lean(),
    MeetingScheduleModel.find({
      tenantId: actor.tenantId,
      status: "Active",
      scheduledStartDate: { $lte: rangeEnd },
      scheduledEndDate: { $gte: rangeStart },
      $or: [
        { "teacher.teacherId": { $in: applicantIds } },
        { "academicCoach.academicCoachId": { $in: applicantIds } },
      ],
    })
      .select(
        "subject scheduledStartDate scheduledEndDate scheduledFrom scheduledTo meetingStatus status"
      )
      .lean(),
  ]);

  type AffectedMeeting = {
    source: string;
    meetingId: string;
    meetingName: string;
    date: Date;
    startTime?: string;
    endTime?: string;
    status?: string;
  };
  const meetingsByKey = new Map<string, AffectedMeeting>();
  const addMeeting = (
    source: string,
    meeting: {
      _id: unknown;
      meetingId?: string;
      meetingName?: string;
      subject?: string;
      selectedDate?: Date;
      scheduledStartDate?: Date;
      startTime?: string;
      endTime?: string;
      scheduledFrom?: string;
      scheduledTo?: string;
      meetingStatus?: string;
    }
  ) => {
    const date = meeting.selectedDate || meeting.scheduledStartDate;
    if (!date) return;
    const meetingId = meeting.meetingId || String(meeting._id);
    const key = `${source}:${meetingId}`;
    if (meetingsByKey.has(key)) return;
    meetingsByKey.set(key, {
      source,
      meetingId,
      meetingName: meeting.meetingName || meeting.subject || "Meeting",
      date,
      startTime: meeting.startTime || meeting.scheduledFrom,
      endTime: meeting.endTime || meeting.scheduledTo,
      status: meeting.meetingStatus,
    });
  };

  supervisorMeetings.forEach((meeting) => addMeeting("addMeeting", meeting));
  adminMeetings.forEach((meeting) => addMeeting("admin", meeting));
  teacherMeetings.forEach((meeting) => addMeeting("teacher", meeting));
  scheduledMeetings.forEach((meeting) => addMeeting("scheduled", meeting));

  const affectedMeetings = Array.from(meetingsByKey.values()).sort(
    (first, second) => first.date.getTime() - second.date.getTime(),
  );
  const affectedClassSchedules = classes.sort(
    (first, second) => first.startDate.getTime() - second.startDate.getTime(),
  );
  const leaveDaysCount = Math.max(
    0,
    Math.floor(
      (Date.UTC(
        rangeEnd.getUTCFullYear(),
        rangeEnd.getUTCMonth(),
        rangeEnd.getUTCDate(),
      ) -
        Date.UTC(
          rangeStart.getUTCFullYear(),
          rangeStart.getUTCMonth(),
          rangeStart.getUTCDate(),
        )) /
        86_400_000,
    ) + 1,
  );

  return {
    ...summary,
    impact: {
      leaveDaysCount,
      meetings: {
        count: affectedMeetings.length,
        items: affectedMeetings,
      },
      classSchedules: {
        count: affectedClassSchedules.length,
        items: affectedClassSchedules,
      },
    },
  };
};

//card counts for leave requests

export const dashboardLeaveRequestCounts = async (filters: {
  tenantId: string;
  employeeId?: string;
}): Promise<{
  totalApplication: number;
  pending: number;
  approved: number;
  rejected: number;
}> => {
  const employeeIds = filters.employeeId
    ? await getLeaveEmployeeIds(filters.tenantId, filters.employeeId)
    : undefined;
  const query = {
    tenantId: filters.tenantId,
    ...(employeeIds ? { employeeId: { $in: employeeIds } } : {}),
  };
  const [pending, approved, rejected, totalApplication] = await Promise.all([
    leavesummary.countDocuments({ ...query, leaveStatus: "WAITINGLIST" }).exec(),
    leavesummary.countDocuments({ ...query, leaveStatus: "APPROVED" }).exec(),
    leavesummary.countDocuments({ ...query, leaveStatus: "REJECTED" }).exec(),
    leavesummary.countDocuments(query).exec(),
  ]);

  return {
    totalApplication,
    pending,
    approved,
    rejected,
  };
};



