import "server-only";

import crypto from "node:crypto";
import { getAdminStorageBucket } from "@/lib/firebase/admin";
import { ValidationError } from "@/lib/utils/errors";

export const MAX_LOGO_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_REPORT_PDF_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_EVIDENCE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export type AllowedLogoMime = "image/png" | "image/jpeg" | "image/webp";
export type AllowedEvidenceMime =
  | "application/pdf"
  | "image/png"
  | "image/jpeg";

const logoExtensionByMime: Record<AllowedLogoMime, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

/**
 * Inspects file magic bytes instead of trusting client filenames or Content-Type headers.
 */
export function detectImageMimeFromBytes(buffer: Buffer): AllowedLogoMime | null {
  if (buffer.length < 12) {
    return null;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "image/png";
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
}

export function isPdfMagicBytes(buffer: Buffer): boolean {
  if (buffer.length < 5) {
    return false;
  }
  return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
}

function assertSafePathSegment(segment: string, label: string): string {
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(segment)) {
    throw new ValidationError(`Invalid ${label} path identifier.`);
  }
  return segment;
}

export function buildClinicLogoStoragePath(
  clinicId: string,
  mime: AllowedLogoMime
): string {
  const safeClinicId = assertSafePathSegment(clinicId, "clinicId");
  const uuid = crypto.randomUUID();
  return `clinics/${safeClinicId}/branding/logo-${uuid}.${logoExtensionByMime[mime]}`;
}

export function buildDraftReportStoragePath(
  clinicId: string,
  orderId: string,
  reportId: string
): string {
  const safeClinicId = assertSafePathSegment(clinicId, "clinicId");
  const safeOrderId = assertSafePathSegment(orderId, "orderId");
  const safeReportId = assertSafePathSegment(reportId, "reportId");
  return `clinics/${safeClinicId}/reports/drafts/${safeOrderId}/${safeReportId}.pdf`;
}

export function buildVerifiedReportStoragePath(
  clinicId: string,
  orderId: string,
  reportId: string
): string {
  const safeClinicId = assertSafePathSegment(clinicId, "clinicId");
  const safeOrderId = assertSafePathSegment(orderId, "orderId");
  const safeReportId = assertSafePathSegment(reportId, "reportId");
  return `clinics/${safeClinicId}/reports/verified/${safeOrderId}/${safeReportId}.pdf`;
}

export function buildVerificationEvidenceStoragePath(
  clinicId: string,
  orderId: string,
  reportId: string,
  ext: "pdf" | "png" | "jpg"
): string {
  const safeClinicId = assertSafePathSegment(clinicId, "clinicId");
  const safeOrderId = assertSafePathSegment(orderId, "orderId");
  const safeReportId = assertSafePathSegment(reportId, "reportId");
  return `clinics/${safeClinicId}/reports/evidence/${safeOrderId}/${safeReportId}.${ext}`;
}

export function buildExportZipStoragePath(
  clinicId: string,
  exportId: string
): string {
  const safeClinicId = assertSafePathSegment(clinicId, "clinicId");
  const safeExportId = assertSafePathSegment(exportId, "exportId");
  return `clinics/${safeClinicId}/exports/${safeExportId}.zip`;
}

export async function validateAndUploadClinicLogo(
  clinicId: string,
  file: File
): Promise<{ storagePath: string; mimeType: AllowedLogoMime; sizeBytes: number }> {
  if (file.size === 0) {
    throw new ValidationError("Logo file cannot be empty.");
  }
  if (file.size > MAX_LOGO_SIZE_BYTES) {
    throw new ValidationError("Clinic logo must be 2 MB or smaller.");
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const detectedMime = detectImageMimeFromBytes(buffer);
  if (!detectedMime) {
    throw new ValidationError(
      "Unsupported logo format. Please upload a valid PNG, JPEG, or WebP image."
    );
  }

  const storagePath = buildClinicLogoStoragePath(clinicId, detectedMime);
  const bucket = getAdminStorageBucket();

  await bucket.file(storagePath).save(buffer, {
    resumable: false,
    contentType: detectedMime,
    metadata: {
      cacheControl: "private, max-age=300",
      metadata: {
        clinicId,
      },
    },
  });

  return {
    storagePath,
    mimeType: detectedMime,
    sizeBytes: buffer.byteLength,
  };
}

export async function uploadPrivatePdfBuffer(params: {
  clinicId: string;
  storagePath: string;
  pdfBuffer: Buffer;
}): Promise<void> {
  const bucket = getAdminStorageBucket();
  await bucket.file(params.storagePath).save(params.pdfBuffer, {
    resumable: false,
    contentType: "application/pdf",
    metadata: {
      cacheControl: "private, no-store, max-age=0",
      metadata: {
        clinicId: params.clinicId,
      },
    },
  });
}

export async function validateAndUploadFinalVerifiedPdf(params: {
  clinicId: string;
  orderId: string;
  reportId: string;
  file: File;
}): Promise<{ storagePath: string; sizeBytes: number }> {
  const { clinicId, orderId, reportId, file } = params;
  if (file.size === 0) {
    throw new ValidationError("Signed final PDF file cannot be empty.");
  }
  if (file.size > MAX_REPORT_PDF_SIZE_BYTES) {
    throw new ValidationError("Signed final PDF must be 15 MB or smaller.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!isPdfMagicBytes(buffer)) {
    throw new ValidationError(
      "Invalid file format. Please upload a valid PDF document (%PDF-)."
    );
  }

  const storagePath = buildVerifiedReportStoragePath(
    clinicId,
    orderId,
    reportId
  );
  await uploadPrivatePdfBuffer({ clinicId, storagePath, pdfBuffer: buffer });

  return {
    storagePath,
    sizeBytes: buffer.byteLength,
  };
}

export async function validateAndUploadEvidenceFile(params: {
  clinicId: string;
  orderId: string;
  reportId: string;
  file: File;
}): Promise<{ storagePath: string; mimeType: AllowedEvidenceMime }> {
  const { clinicId, orderId, reportId, file } = params;
  if (file.size === 0) {
    throw new ValidationError("Approval evidence file cannot be empty.");
  }
  if (file.size > MAX_EVIDENCE_SIZE_BYTES) {
    throw new ValidationError("Approval evidence file must be 10 MB or smaller.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  let mimeType: AllowedEvidenceMime | null = null;
  let ext: "pdf" | "png" | "jpg" = "pdf";

  if (isPdfMagicBytes(buffer)) {
    mimeType = "application/pdf";
    ext = "pdf";
  } else {
    const imgMime = detectImageMimeFromBytes(buffer);
    if (imgMime === "image/png" || imgMime === "image/jpeg") {
      mimeType = imgMime;
      ext = imgMime === "image/png" ? "png" : "jpg";
    }
  }

  if (!mimeType) {
    throw new ValidationError(
      "Unsupported evidence format. Upload a PDF, PNG, or JPEG file."
    );
  }

  const storagePath = buildVerificationEvidenceStoragePath(
    clinicId,
    orderId,
    reportId,
    ext
  );
  const bucket = getAdminStorageBucket();
  await bucket.file(storagePath).save(buffer, {
    resumable: false,
    contentType: mimeType,
    metadata: {
      cacheControl: "private, no-store, max-age=0",
      metadata: { clinicId },
    },
  });

  return { storagePath, mimeType };
}

export async function downloadPrivateStorageObject(
  storagePath: string
): Promise<Buffer> {
  const bucket = getAdminStorageBucket();
  const [bytes] = await bucket.file(storagePath).download();
  return bytes;
}

export async function deletePrivateStorageObjectQuietly(
  storagePath: string | null | undefined
): Promise<void> {
  if (!storagePath) {
    return;
  }
  try {
    const bucket = getAdminStorageBucket();
    await bucket.file(storagePath).delete({ ignoreNotFound: true });
  } catch (err) {
    console.warn("[LabSync Storage] Failed deleting superseded object:", {
      storagePath,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
