import mongoose, { Schema } from "mongoose";
import { IOtherEmployee } from "../../types/models.types";
import { z } from "zod";
import { commonMessages } from "../config/messages";

const parseNumber = (value: unknown) =>
    typeof value === "string"
        ? value.trim() === ""
            ? Number.NaN
            : Number(value)
        : value;

const requiredNumberSchema = z.preprocess(parseNumber, z.number());
const optionalNumberSchema = z.preprocess(
    (value) =>
        typeof value === "string" && value.trim() === ""
            ? undefined
            : parseNumber(value),
    z.number().optional(),
);

const otherEmployeeSchema = new Schema<IOtherEmployee>(
    {
    tenantId: { type: String, required: true },
    employeeId: { type: String, required: true },
    firstName:
    {
     type: String,
     required: true,
    },
    lastName:
    {
     type: String,
     required: true,
    },
    email:
    {
    type: String,
    required: true,
    },
    phoneNumber:
    {
    type: Number,
    required: true,
    },
    nationality:
    {
        type: String,
        required: false
    },
    country:
    {
    type: String,
    required: true,
    },
    city:
    {
    type: String,
    required: true,
    },
    dateOfBirth:
    {
        type: String,
        required: true,
    },
    gender: 
    {
     type: String,
     required: false
    },
    residentialAddress:
    {
    type: String,
     required: false
    },
    higherQualification:
    {
        type: String,
         required: false
    },
    skills: { type: String, required: false },
    universityName:
    {
        type: String,
         required: false
    },
    previousJob:
    {
        type: String,
         required: false
    },
    experience:
    {
        type: String,
         required: false 
    },
    bankName:
    {
        type: String,
        required: false 
    },
    accountNumber:
    {
        type: Number,
        required: false 
    },
    bankCode:
    {
        type: String,
        required: false   
    },
    passportNumber:
    {
        type: String,
        required: false  
    },
    languagesKnown:
    {
        type: String,
        required: false     
    },
    emergencyContactNumber:
    {
        type: Number,
        required: false    
    },
    emergencyContact: { type: String, required: false },
    idType: { type: String, required: false },
    idProof: { type: String, required: false },
    educationalCertificate: { type: String, required: false },
    experienceCertificate: { type: String, required: false },
    governmentIdProof: { type: String, required: false },
    addressProof: { type: String, required: false },
    bankDetails: { type: String, required: false },
    maritalStatus: { type: String, required: false },
    bloodGroup: { type: String, required: false },
    employmentType: { type: String, required: false },
    salaryType: { type: String, required: false },
    relationshipWithEmployee:
    {
        type: String,
        required: false,
    },
    address:
    {
        type: String,
        required: true,
    },
    designation:
    {
    type: String,
    required: true, 
    },
    department:
    {
    type: String,
    required: true, 
    },
    preferedWorkingHours:
    {
    type: Number,
    required: true,   
    },
    preferedShiftFrom:{
    type: String,
    required: true,  
    },
    preferedShiftTo:{
        type: String,
        required: true,  
    },
    comments:
    {
    type: String,
    required: true,   
    },
    profileImage:
    {
    type: String,
    required: false,
    },
    applicationDate:
    {
    type: Date,
    required: true,
    },
    currency:
    {
    type: String,
    required: false,
    },
    expectedSalary:
    {
    type: Number,
    required: true, 
    },
    applicationStatus:
    {
    type: String,
    required: false,
    },
    preferedWorkingDays:
    {
    type: String,
    required: false,
    },
    resume:
    {
    type: Schema.Types.Mixed,
    required: false,
    },
    status:
    {
    type: String,
    required: false,
    },
    createdDate:
    {
    type: Date,
    required: false,
    },
    createdBy:
    {
    type: String,
    required: false,
    },
    updatedDate:
    {
    type: Date,
    required: false,
    },
    updatedBy:
    {
    type: String,
    required: false,
    }
    },  
    {
    collection: "otheremployee",
    timestamps: false,
    }  

    );

const employeeIdCounterSchema = new Schema(
    {
        _id: { type: String, required: true },
        sequence: { type: Number, required: true, default: 0 },
    },
    { collection: "otheremployee_id_counters", versionKey: false },
);

const EmployeeIdCounter = mongoose.model(
    "OtherEmployeeIdCounter",
    employeeIdCounterSchema,
);

export const generateOtherEmployeeId = async (
    designation: string,
): Promise<string> => {
    const prefix = designation.replace(/[^a-z]/gi, "").slice(0, 3).toUpperCase();

    if (!prefix) {
        throw new Error("Cannot generate employee ID from an empty designation");
    }

    const counter = await EmployeeIdCounter.findOneAndUpdate(
        { _id: "EMPLOYEE" },
        { $inc: { sequence: 1 } },
        { new: true, upsert: true },
    ).exec();

    if (!counter) {
        throw new Error("Failed to generate employee ID");
    }

    return `${prefix}${String(counter.sequence).padStart(3, "0")}`;
};

    export const zodOtherEmployeeSchema = z.object({
        tenantId: z.string(),
        firstName: z.string().min(3),
        lastName: z.string().min(1),
        email: z.string().email(),
        phoneNumber: requiredNumberSchema,
        nationality: z.string(),
        country:z.string(),
        city: z.string(),
        dateOfBirth:z.string(),
        gender: z.string(),
        higherQualification: z.string(),
        skills: z.string().optional(),
        experience: optionalNumberSchema,
        accountNumber: optionalNumberSchema,
        languagesKnown: z.string(),
        emergencyContactNumber: optionalNumberSchema,
        emergencyContact: z.string().optional(),
        idType: z.string().optional(),
        idProof: z.string().optional(),
        educationalCertificate: z.string().optional(),
        experienceCertificate: z.string().optional(),
        governmentIdProof: z.string().optional(),
        addressProof: z.string().optional(),
        bankDetails: z.string().optional(),
        maritalStatus: z.string().optional(),
        bloodGroup: z.string().optional(),
        employmentType: z.string().optional(),
        salaryType: z.string().optional(),
        address: z.preprocess(
            (value) =>
                Array.isArray(value) &&
                value.every((part) => typeof part === "string")
                    ? value.join(", ")
                    : value,
            z.string(),
        ),
        designation: z.string(),
        department: z.string(),
        preferedWorkingHours: requiredNumberSchema,
        preferedShiftFrom: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Time must be in 24-hour format HH:MM"),
        preferedShiftTo: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Time must be in 24-hour format HH:MM"),
        comments: z.string(),
        profileImage: z.string().optional(),
        applicationDate:  z.string().refine((val) => !isNaN(Date.parse(val)), {
            message: commonMessages.INVALID_DATE_FORMAT,
          }).transform((val) => new Date(val)),
        expectedSalary: requiredNumberSchema,
        applicationStatus: z.string(),
        preferedWorkingDays: z.string().optional(),
        status: z.string(),
        createdBy: z.string().optional(),
        createdDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
            message: commonMessages.INVALID_DATE_FORMAT,
          }).transform((val) => new Date(val)).optional(),
          updatedDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
            message: commonMessages.INVALID_DATE_FORMAT,
          }).transform((val) => new Date(val)).optional(),

        updatedBy: z.string().optional()
    })
    export default mongoose.model<IOtherEmployee>("Otheremployee", otherEmployeeSchema);
    