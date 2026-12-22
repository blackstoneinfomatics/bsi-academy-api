import { Readable } from "stream";
import { uploadFileToSharePoint } from "./sharepoint";

export interface AttachmentInputs {
  urls: string[];
  files: Readable[];
  invalid: boolean;
}

export function separateAttachmentInputs(value: unknown): AttachmentInputs {
  const inputs = value == null ? [] : Array.isArray(value) ? value : [value];
  const urls: string[] = [];
  const files: Readable[] = [];
  let invalid = false;

  for (const input of inputs) {
    if (typeof input === "string") {
      urls.push(input);
      if (!input.startsWith("https://")) {
        invalid = true;
      }
    } else if (input instanceof Readable) {
      files.push(input);
    } else {
      invalid = true;
    }
  }

  return { urls, files, invalid };
}

async function streamToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Uint8Array[] = [];

  return new Promise((resolve, reject) => {
    stream.on("data", (chunk: Buffer | string) =>
      chunks.push(
        Uint8Array.from(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)),
      ),
    );
    stream.on("error", reject);
    stream.on("end", () => resolve(Buffer.concat(chunks)));
  });
}

export async function uploadAttachmentsToSharePoint(
  files: Readable[],
  logContext: string,
): Promise<string[]> {
  console.info(`${logContext} SharePoint attachment upload started`, {
    fileCount: files.length,
  });

  const uploadedUrls: string[] = [];

  for (const [index, file] of files.entries()) {
    const metadata = file as Readable & {
      hapi?: { filename?: string };
      filename?: string;
    };
    const originalName =
      metadata.hapi?.filename || metadata.filename || `attachment-${index + 1}`;
    const fileName = `invoice-${Date.now()}-${index + 1}-${originalName}`;

    try {
      const fileBuffer = await streamToBuffer(file);
      const uploadedFile = await uploadFileToSharePoint(fileBuffer, fileName);

      if (!uploadedFile.webUrl) {
        throw new Error("SharePoint upload did not return a file URL");
      }

      console.info(`${logContext} Attachment saved to SharePoint`, {
        attachmentNumber: index + 1,
        fileId: uploadedFile.fileId,
      });
      uploadedUrls.push(uploadedFile.webUrl);
    } catch (error) {
      console.error(`${logContext} SharePoint attachment upload failed`, {
        attachmentNumber: index + 1,
        error: error instanceof Error ? error.message : "Unknown upload error",
      });
      throw error;
    }
  }

  return uploadedUrls;
}
