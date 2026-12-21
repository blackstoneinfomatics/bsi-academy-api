import mongoose, { Types } from "mongoose";
import { ILeaveRequest, ILeaveRequestCreate, IleaveSummary } from "../../types/models.types";
import LeaveRequestModel from "../models/leaverequest";
import User from "../models/users";
import LeaveSummaryModel from "../models/leavesummary"
import AppLogger from "../helpers/logging";
import leavesummary from "../models/leavesummary";
import OtherEmployee from "../models/otheremployee";
import type { ILeaveAttachment } from "../../types/models.types";
import { leave } from "../config/messages";
import { generateRollNo } from "./rollcounter";

export interface LeaveRequestActor {
  userId: string;
  userName: string;
  tenantId: string;
  role?: string;
}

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
    const approvalFields =
      resultingLeaveStatus === leave.APPROVED
        ? { approvedId: actor.userId, approvedName: actor.userName }
        : {};
    const clearApprovalFields = resultingLeaveStatus !== leave.APPROVED;

    const {
      tenantId: _tenantId,
      createdBy: _createdBy,
      createdDate: _createdDate,
      approvedId: _approvedId,
      approvedName: _approvedName,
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
      ...approvalFields,
    };
    const summaryUpdate = clearApprovalFields
      ? { $set: updateFields, $unset: { approvedId: "", approvedName: "" } }
      : { $set: updateFields };
    await LeaveSummaryModel.findByIdAndUpdate(existingSummary._id, summaryUpdate);

    // Step 3: Find matching LeaveRequest by employeeId + leaveType
    const matchingLeaveRequest = await LeaveRequestModel.findOne({
      employeeId: existingSummary.employeeId,
      leaveType: existingSummary.leaveType,
    }).exec();

    if (!matchingLeaveRequest) return { error: "Matching leave request not found" };

    // Step 4: Update the LeaveRequest document
    const updatedLeave = await LeaveRequestModel.findByIdAndUpdate(
      matchingLeaveRequest._id,
      clearApprovalFields
        ? {
            $set: {
              ...updateFields,
              ...approvalFields,
            },
            $unset: { approvedId: "", approvedName: "" },
          }
        : { $set: updateFields },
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


export const getAllLeaveSummaryList = async (): Promise<{ totalCount: number; leavesummary: IleaveSummary[] }> => {
  const [leavesummary, totalCount] = await Promise.all([
    LeaveSummaryModel.find().exec(),
    LeaveSummaryModel.countDocuments().exec(),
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
  const employee =
    filters.employeeId && Types.ObjectId.isValid(filters.employeeId)
      ? await User.findOne({
          tenantId: filters.tenantId,
          _id: new Types.ObjectId(filters.employeeId),
        })
          .select("userId")
          .lean()
      : null;
  const employeeIds = filters.employeeId
    ? [filters.employeeId, employee?.userId].filter(
        (id): id is string => typeof id === "string" && id.length > 0,
      )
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



