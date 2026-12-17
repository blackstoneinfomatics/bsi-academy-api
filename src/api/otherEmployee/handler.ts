import { ResponseToolkit,Request } from "@hapi/hapi";
import { z } from "zod";
import { zodOtherEmployeeSchema } from "../../models/otheremployee";
import {
  clearOtherEmployeeDocumentReference,
  getOhterEmpCountriesCount,
  getOhterEmployeeById,
  saveOtherEmployee,
  UpdateOtherEmployee,
} from "../../operations/otheremployee";
import { isNil } from "lodash";
import { conflict, forbidden, notFound } from "@hapi/boom";
import { recruitmentMessages } from "../../config/messages";
import { Readable } from "stream";
import {
  deleteFileFromSharePoint,
  uploadFileToSharePoint,
} from "../../shared/sharepoint";


const createEmployeeInputValidation = z.object({
  payload: zodOtherEmployeeSchema.pick({
    tenantId: true,
    firstName: true,
    lastName: true,
    skills: true,
    email: true,
    phoneNumber: true,
    nationality: true,
    country: true,
    city: true,
    dateOfBirth: true,
    gender: true,
    higherQualification: true,
    experience: true,
    accountNumber: true,
    languagesKnown: true,
    emergencyContactNumber: true,
    emergencyContact: true,
    idType: true,
    idProof: true,
    maritalStatus: true,
    bloodGroup: true,
    employmentType: true,
    salaryType: true,
    address: true,
    profileImage: true,
    designation: true,
    department: true,
    preferedWorkingHours: true,
    preferedShiftFrom: true,
    preferedShiftTo: true,
    comments: true,
    applicationDate: true,
    expectedSalary: true,
    applicationStatus: true,
    preferedWorkingDays: true,
    status: true
  }).extend({
    resume: z.instanceof(Readable).optional(),
    educationalCertificate: z.instanceof(Readable).optional(),
    experienceCertificate: z.instanceof(Readable).optional(),
    governmentIdProof: z.instanceof(Readable).optional(),
    addressProof: z.instanceof(Readable).optional(),
    bankDetails: z.instanceof(Readable).optional(),
    uploadResume: z.instanceof(Readable).optional(),
    uploadEducationalCertificate: z.instanceof(Readable).optional(),
    uploadExperienceCertificate: z.instanceof(Readable).optional(),
    uploadGovernmentIdProof: z.instanceof(Readable).optional(),
    uploadAddressProof: z.instanceof(Readable).optional(),
    uploadBankDetails: z.instanceof(Readable).optional(),
  }),
});

const deleteEmployeeDocumentParams = z.object({
  id: z.string().min(1),
  documentField: z.enum([
    "resume",
    "educationalCertificate",
    "experienceCertificate",
    "governmentIdProof",
    "addressProof",
    "bankDetails",
  ]),
});




export default {
   async createOtherEmployee (req: Request, h: ResponseToolkit){
        const validationResult = createEmployeeInputValidation.safeParse({
          payload: req.payload,
        });
        if (!validationResult.success) {
          return h.response({
            error: "Invalid employee payload",
            details: validationResult.error.issues.map((issue) => ({
              field: issue.path.join("."),
              message: issue.message,
            })),
          }).code(400);
        }
        const { payload } = validationResult.data;
        const { tenantId: authTenantId } = z.object({
          tenantId: z.string(),
        }).parse(req.auth.credentials);

        if (payload.tenantId !== authTenantId) {
          return forbidden("Tenant ID does not match the authenticated tenant");
        }

        const [
          resume,
          educationalCertificate,
          experienceCertificate,
          governmentIdProof,
          addressProof,
          bankDetails,
        ] = await Promise.all([
          uploadEmployeeDocument(
            payload.uploadResume || payload.resume,
            "resume",
          ),
          uploadEmployeeDocument(
            payload.uploadEducationalCertificate ||
              payload.educationalCertificate,
            "educational-certificate",
          ),
          uploadEmployeeDocument(
            payload.uploadExperienceCertificate || payload.experienceCertificate,
            "experience-certificate",
          ),
          uploadEmployeeDocument(
            payload.uploadGovernmentIdProof || payload.governmentIdProof,
            "government-id-proof",
          ),
          uploadEmployeeDocument(
            payload.uploadAddressProof || payload.addressProof,
            "address-proof",
          ),
          uploadEmployeeDocument(
            payload.uploadBankDetails || payload.bankDetails,
            "bank-details",
          ),
        ]);

            return await saveOtherEmployee({  
            tenantId: payload.tenantId,
            firstName : payload.firstName,
            lastName: payload.lastName,
            skills: payload.skills,
            email: payload.email,
            phoneNumber: payload.phoneNumber,
            nationality: payload.nationality,
            country: payload.country,
            city: payload.city,
            dateOfBirth: payload.dateOfBirth,
            gender: payload.gender,
            higherQualification: payload.higherQualification,
            experience: payload.experience,
            accountNumber:payload.accountNumber,
            languagesKnown: payload.languagesKnown,
            emergencyContactNumber: payload.emergencyContactNumber,
            emergencyContact: payload.emergencyContact,
            idType: payload.idType,
            idProof: payload.idProof,
            maritalStatus: payload.maritalStatus,
            bloodGroup: payload.bloodGroup,
            employmentType: payload.employmentType,
            salaryType: payload.salaryType,
            address: payload.address,
            designation: payload.designation,
            department: payload.department,
            preferedWorkingHours: payload.preferedWorkingHours,
            preferedShiftFrom: payload.preferedShiftFrom,
            preferedShiftTo: payload.preferedShiftTo,
            comments: payload.comments,
            profileImage: payload.profileImage,
            applicationDate: payload.applicationDate,
            expectedSalary: payload.expectedSalary,
            applicationStatus: payload.applicationStatus,
            preferedWorkingDays: payload.preferedWorkingDays,
            resume,
            educationalCertificate,
            experienceCertificate,
            governmentIdProof,
            addressProof,
            bankDetails,
            status: payload.status
          }) 
     },


     async getOhterEmpCountries(req: Request, h: ResponseToolkit){
      return await getOhterEmpCountriesCount();
    },

       async getOhterEmpById(req: Request, h: ResponseToolkit){
          const result = await getOhterEmployeeById(String(req.params.id));
    
          if (isNil(result)) {
               return notFound(recruitmentMessages.USER_NOT_FOUND);
               }
    
      return result;
        },
 

async updateOtherEmployee(req: Request, h: ResponseToolkit) {
  const _id = req.params._id;

  const validationResult = createEmployeeInputValidation.safeParse({
    payload: req.payload,
  });
  if (!validationResult.success) {
    return h.response({
      error: "Invalid employee payload",
      details: validationResult.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    }).code(400);
  }
  const { payload } = validationResult.data;

 const updateData = {
  firstName: payload.firstName,
  lastName: payload.lastName,
  skills: payload.skills,
  designation: payload.designation,
  email: payload.email,
  phoneNumber: payload.phoneNumber,
  dateOfBirth: payload.dateOfBirth,
  country: payload.country,
  city: payload.city,
  higherQualification: payload.higherQualification,
  languagesKnown: payload.languagesKnown,
  emergencyContact: payload.emergencyContact,
  idType: payload.idType,
  idProof: payload.idProof,
  maritalStatus: payload.maritalStatus,
  bloodGroup: payload.bloodGroup,
  employmentType: payload.employmentType,
  salaryType: payload.salaryType,
  experience: payload.experience !== undefined ? String(payload.experience) : undefined,
  accountNumber: payload.accountNumber,
};

  Object.keys(updateData).forEach((key) => {
    const typedKey = key as keyof typeof updateData;
    if (updateData[typedKey] === undefined) {
      delete updateData[typedKey];
    }
  });

  const updatedEmployee = await UpdateOtherEmployee(_id, updateData);

  if (!updatedEmployee) return { error: "Employee not found" };

  return updatedEmployee;
},

async deleteOtherEmployeeDocument(req: Request, h: ResponseToolkit) {
  const validationResult = deleteEmployeeDocumentParams.safeParse(req.params);
  if (!validationResult.success) {
    return h.response({
      error: "Invalid employee document field",
      allowedFields: deleteEmployeeDocumentParams.shape.documentField.options,
    }).code(400);
  }

  const { id, documentField } = validationResult.data;
  const { tenantId: authTenantId } = z.object({
    tenantId: z.string(),
  }).parse(req.auth.credentials);

  const employee = await getOhterEmployeeById(id);
  if (isNil(employee)) {
    return notFound(recruitmentMessages.USER_NOT_FOUND);
  }
  if (employee.tenantId !== authTenantId) {
    return forbidden("Tenant ID does not match the authenticated tenant");
  }

  const fileReference = employee[documentField];
  if (fileReference === undefined || fileReference === null) {
    return h.response({
      success: true,
      message: "Employee document reference was already removed",
      documentField,
    }).code(200);
  }

  if (typeof fileReference === "string" && fileReference.length > 0) {
    await deleteFileFromSharePoint(fileReference);
  }

  const referenceCleared = await clearOtherEmployeeDocumentReference(
    id,
    authTenantId,
    documentField,
    fileReference,
  );
  if (!referenceCleared) {
    return conflict("Employee document changed before deletion; retry the request");
  }

  return h.response({
    success: true,
    message: "Employee document deleted successfully",
    documentField,
  }).code(200);
},


}
async function uploadEmployeeDocument(
  file: Readable | undefined,
  documentType: string,
): Promise<string | undefined> {
  if (!file) {
    return undefined;
  }

  const metadata = file as Readable & {
    hapi?: { filename?: string };
    filename?: string;
  };
  const originalFileName = metadata.hapi?.filename || metadata.filename;
  if (!originalFileName) {
    throw new Error(`Uploaded ${documentType} file is missing its filename`);
  }

  const safeFileName = originalFileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const fileName = `other-employee-${documentType}-${Date.now()}-${safeFileName}`;
  const fileBuffer = await streamToBuffer(file);
  const uploadedFile = await uploadFileToSharePoint(fileBuffer, fileName);

  if (!uploadedFile.fileId) {
    throw new Error(`SharePoint did not return an ID for ${documentType}`);
  }

  return uploadedFile.fileId;
}

async function streamToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Uint8Array[] = [];

  return new Promise((resolve, reject) => {
    stream.on("data", (chunk: Buffer | string) => {
      const bufferChunk = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      chunks.push(Uint8Array.from(bufferChunk));
    });
    stream.on("error", reject);
    stream.on("end", () => resolve(Buffer.concat(chunks)));
  });
}

