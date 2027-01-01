import "server-only";

import crypto from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  buildDraftReportStoragePath,
  deletePrivateStorageObjectQuietly,
  downloadPrivateStorageObject,
  uploadPrivatePdfBuffer,
  validateAndUploadEvidenceFile,
  validateAndUploadFinalVerifiedPdf,
} from "@/lib/firebase/storage";
import {
  buildDraftOrderSnapshot,
  generateDraftPdfBuffer,
} from "@/lib/pdf/draft-generator";
import {
  AppError,
  ConflictError,
  ForbiddenError,
  isFirebaseProvisioningError,
  NotFoundError,
  ValidationError,
} from "@/lib/utils/errors";
import { computeOverallVerificationStatus } from "@/lib/validation/order";
import type { VerifyReportMetadataValues } from "@/lib/validation/report";
import type {
  ClinicDoc,
  PatientDoc,
  ReportDTO,
  ReportDoc,
  ReportShareLinkDTO,
  ReportShareTokenDoc,
  TestOrderDoc,
} from "@/types/domain";

const SHARE_TTL_HOURS = 72;

export function hashShareToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function buildWhatsAppShareUrl(
  mobileNormalized10: string | null | undefined,
  message: string
): string | null {
  if (!mobileNormalized10 || !/^[6-9]\d{9}$/.test(mobileNormalized10)) {
    return null;
  }
  return `https://wa.me/91${mobileNormalized10}?text=${encodeURIComponent(message)}`;
}

export function assertShareableVerifiedReport(
  report: Pick<ReportDoc, "kind" | "status" | "orderId">,
  order: Pick<TestOrderDoc, "id" | "overallVerificationStatus">
): void {
  if (report.kind !== "verified") {
    throw new ForbiddenError(
      "Draft reports are marked Pending Verification and cannot be shared with patients."
    );
  }
  if (report.status !== "verified") {
    throw new ConflictError(
      "Only active verified reports can be shared. Superseded reports are blocked."
    );
  }
  if (
    order.id !== report.orderId ||
    order.overallVerificationStatus !== "verified"
  ) {
    throw new ConflictError(
      "Order verification is not active. Renew professional verification before sharing."
    );
  }
}

export function toReportDTO(doc: ReportDoc): ReportDTO {
  return {
    id: doc.id,
    orderId: doc.orderId,
    orderNumberSnapshot: doc.orderNumberSnapshot,
    patientId: doc.patientId,
    patientNameSnapshot: doc.patientNameSnapshot,
    kind: doc.kind,
    status: doc.status,
    version: doc.version,
    resultRevisionSnapshot: doc.resultRevisionSnapshot,
    storageMode: doc.storageMode,
    fileName: doc.fileName,
    fileSizeBytes: doc.fileSizeBytes,
    verification: doc.verification
      ? {
          reviewerName: doc.verification.reviewerName,
          reviewerQualification: doc.verification.reviewerQualification,
          reviewerRegistrationNo: doc.verification.reviewerRegistrationNo,
          verifiedDate: doc.verification.verifiedDate,
          approvalNotes: doc.verification.approvalNotes,
          hasEvidenceAttachment: Boolean(doc.verification.evidenceStoragePath),
          recordedByUserId: doc.verification.recordedByUserId,
          recordedAtIso: doc.verification.recordedAt.toDate().toISOString(),
        }
      : null,
    supersededAtIso: doc.supersededAt
      ? doc.supersededAt.toDate().toISOString()
      : null,
    supersededReason: doc.supersededReason,
    createdAtIso: doc.createdAt.toDate().toISOString(),
    updatedAtIso: doc.updatedAt.toDate().toISOString(),
  };
}

export async function listReportsForOrder(
  clinicId: string,
  orderId: string
): Promise<ReportDTO[]> {
  const db = getAdminDb();
  const snap = await db
    .collection("clinics")
    .doc(clinicId)
    .collection("reports")
    .where("orderId", "==", orderId)
    .get();

  return snap.docs
    .map((d) => d.data() as ReportDoc)
    .sort((a, b) => b.version - a.version)
    .map(toReportDTO);
}

export async function listReportsForPatient(
  clinicId: string,
  patientId: string
): Promise<ReportDTO[]> {
  const db = getAdminDb();
  const snap = await db
    .collection("clinics")
    .doc(clinicId)
    .collection("reports")
    .where("patientId", "==", patientId)
    .get();

  return snap.docs
    .map((d) => d.data() as ReportDoc)
    .sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis())
    .map(toReportDTO);
}

export async function listAllReportsForClinic(
  clinicId: string
): Promise<ReportDTO[]> {
  const db = getAdminDb();
  const snap = await db
    .collection("clinics")
    .doc(clinicId)
    .collection("reports")
    .orderBy("createdAt", "desc")
    .limit(200)
    .get();

  return snap.docs.map((d) => toReportDTO(d.data() as ReportDoc));
}

export async function generateDraftReportForOrder(params: {
  clinic: ClinicDoc;
  actorUserId: string;
  orderId: string;
}): Promise<ReportDTO> {
  const { clinic, actorUserId, orderId } = params;
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinic.id);
  const orderRef = clinicRef.collection("testOrders").doc(orderId);

  const [orderSnap, existingReportsSnap] = await Promise.all([
    orderRef.get(),
    clinicRef.collection("reports").where("orderId", "==", orderId).get(),
  ]);

  if (!orderSnap.exists) {
    throw new NotFoundError("Test order not found.");
  }
  const order = orderSnap.data() as TestOrderDoc;

  if (order.overallResultStatus === "pending") {
    throw new ValidationError(
      "Enter test results for at least one test before generating a Draft PDF."
    );
  }

  const patientSnap = await clinicRef
    .collection("patients")
    .doc(order.patientId)
    .get();
  const patient = patientSnap.exists
    ? (patientSnap.data() as PatientDoc)
    : null;

  const maxVersion = existingReportsSnap.docs.reduce((max, d) => {
    const v = (d.data() as ReportDoc).version ?? 0;
    return v > max ? v : max;
  }, 0);
  const nextVersion = maxVersion + 1;

  const reportRef = clinicRef.collection("reports").doc();
  const reportId = reportRef.id;
  const now = Timestamp.now();
  const snapshot = buildDraftOrderSnapshot({ clinic, patient, order });

  const pdfBuffer = await generateDraftPdfBuffer({
    snapshot,
    reportVersion: nextVersion,
    generatedAtIso: now.toDate().toISOString(),
  });

  const plannedStoragePath = buildDraftReportStoragePath(
    clinic.id,
    order.id,
    reportId
  );

  let storageMode: ReportDoc["storageMode"] = "firebase_storage";
  let storagePath: string | null = plannedStoragePath;

  try {
    await uploadPrivatePdfBuffer({
      clinicId: clinic.id,
      storagePath: plannedStoragePath,
      pdfBuffer,
    });
  } catch (err) {
    if (isFirebaseProvisioningError(err)) {
      // Allow testing Draft PDFs seamlessly before Firebase Storage bucket is provisioned.
      storageMode = "on_demand_draft";
      storagePath = null;
    } else {
      throw err;
    }
  }

  try {
    const createdReport = await db.runTransaction(async (tx) => {
      const txOrderSnap = await tx.get(orderRef);
      if (!txOrderSnap.exists) {
        throw new NotFoundError("Test order not found.");
      }
      const txOrder = txOrderSnap.data() as TestOrderDoc;
      if (txOrder.resultRevision !== order.resultRevision) {
        throw new ConflictError(
          "Order results were modified while generating the draft. Please retry."
        );
      }

      const txReportsSnap = await tx.get(
        clinicRef.collection("reports").where("orderId", "==", orderId)
      );
      for (const repDoc of txReportsSnap.docs) {
        const rep = repDoc.data() as ReportDoc;
        if (rep.kind === "draft" && rep.status !== "superseded") {
          tx.update(repDoc.ref, {
            status: "superseded",
            supersededAt: now,
            supersededReason: `Replaced by Draft v${nextVersion}`,
            updatedAt: now,
          });
        }
      }

      const updatedTests = txOrder.tests.map((t) => {
        if (t.resultStatus !== "pending") {
          return {
            ...t,
            verificationStatus: "pending_verification" as const,
          };
        }
        return t;
      });
      const overallVerificationStatus =
        computeOverallVerificationStatus(updatedTests);

      const fileName = `${txOrder.orderNumber}-DRAFT-v${nextVersion}.pdf`;
      const reportDoc: ReportDoc = {
        id: reportId,
        orderId: txOrder.id,
        orderNumberSnapshot: txOrder.orderNumber,
        patientId: txOrder.patientId,
        patientNameSnapshot: txOrder.patientNameSnapshot,
        kind: "draft",
        status: "draft_pending_verification",
        version: nextVersion,
        resultRevisionSnapshot: txOrder.resultRevision ?? 0,
        storageMode,
        storagePath,
        draftSnapshot: storageMode === "on_demand_draft" ? snapshot : null,
        fileName,
        fileSizeBytes: pdfBuffer.byteLength,
        mimeType: "application/pdf",
        verification: null,
        supersededAt: null,
        supersededReason: null,
        createdByUserId: actorUserId,
        createdAt: now,
        updatedAt: now,
      };

      tx.set(reportRef, reportDoc);
      tx.update(orderRef, {
        tests: updatedTests,
        overallVerificationStatus,
        latestDraftReportId: reportId,
        updatedAt: now,
      });

      const auditRef = clinicRef.collection("auditLogs").doc();
      tx.set(auditRef, {
        id: auditRef.id,
        actorUserId,
        entityType: "report",
        entityId: reportId,
        action: "report.draft_generated",
        metadata: {
          orderId: txOrder.id,
          orderNumber: txOrder.orderNumber,
          version: nextVersion,
          storageMode,
        },
        createdAt: now,
      });

      return reportDoc;
    });

    return toReportDTO(createdReport);
  } catch (err) {
    if (storagePath) {
      await deletePrivateStorageObjectQuietly(storagePath);
    }
    throw err;
  }
}

export async function recordProfessionalVerificationAndUploadFinalPdf(params: {
  clinicId: string;
  actorUserId: string;
  input: VerifyReportMetadataValues;
  finalPdfFile: File;
  evidenceFile?: File | null;
}): Promise<ReportDTO> {
  const { clinicId, actorUserId, input, finalPdfFile, evidenceFile } = params;
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);
  const orderRef = clinicRef.collection("testOrders").doc(input.orderId);

  const [orderSnap, existingReportsSnap] = await Promise.all([
    orderRef.get(),
    clinicRef
      .collection("reports")
      .where("orderId", "==", input.orderId)
      .get(),
  ]);

  if (!orderSnap.exists) {
    throw new NotFoundError("Test order not found.");
  }
  const order = orderSnap.data() as TestOrderDoc;

  if (order.overallResultStatus === "pending") {
    throw new ValidationError(
      "Cannot verify an order without entered test results."
    );
  }

  const maxVersion = existingReportsSnap.docs.reduce((max, d) => {
    const v = (d.data() as ReportDoc).version ?? 0;
    return v > max ? v : max;
  }, 0);
  const nextVersion = maxVersion + 1;

  const reportRef = clinicRef.collection("reports").doc();
  const reportId = reportRef.id;

  let uploadedFinal: { storagePath: string; sizeBytes: number };
  let uploadedEvidence: { storagePath: string; mimeType: string } | null = null;

  try {
    uploadedFinal = await validateAndUploadFinalVerifiedPdf({
      clinicId,
      orderId: order.id,
      reportId,
      file: finalPdfFile,
    });

    if (evidenceFile && evidenceFile.size > 0) {
      uploadedEvidence = await validateAndUploadEvidenceFile({
        clinicId,
        orderId: order.id,
        reportId,
        file: evidenceFile,
      });
    }
  } catch (err) {
    if (isFirebaseProvisioningError(err)) {
      throw new AppError(
        "Firebase Storage is not enabled yet in your Firebase project. Enable Firebase Storage in the Firebase Console before uploading signed Final PDF reports.",
        {
          statusCode: 503,
          code: "STORAGE_NOT_ENABLED",
        }
      );
    }
    throw err;
  }

  try {
    const createdReport = await db.runTransaction(async (tx) => {
      const txOrderSnap = await tx.get(orderRef);
      if (!txOrderSnap.exists) {
        throw new NotFoundError("Test order not found.");
      }
      const txOrder = txOrderSnap.data() as TestOrderDoc;
      if (txOrder.resultRevision !== order.resultRevision) {
        throw new ConflictError(
          "Order results were edited while uploading verification. Please generate a fresh Draft PDF and re-verify."
        );
      }

      const [txReportsSnap, txShareTokensSnap] = await Promise.all([
        tx.get(
          clinicRef.collection("reports").where("orderId", "==", txOrder.id)
        ),
        tx.get(
          db.collection("reportShareTokens").where("orderId", "==", txOrder.id)
        ),
      ]);

      const now = Timestamp.now();

      for (const repDoc of txReportsSnap.docs) {
        const rep = repDoc.data() as ReportDoc;
        if (rep.status !== "superseded") {
          tx.update(repDoc.ref, {
            status: "superseded",
            supersededAt: now,
            supersededReason: `Superseded by Verified Report v${nextVersion}`,
            updatedAt: now,
          });
        }
      }

      for (const tokenDoc of txShareTokensSnap.docs) {
        const token = tokenDoc.data() as ReportShareTokenDoc;
        if (token.clinicId === clinicId && !token.revokedAt) {
          tx.update(tokenDoc.ref, {
            revokedAt: now,
            revokeReason: "Superseded by newer verified report.",
          });
        }
      }

      const updatedTests = txOrder.tests.map((t) => {
        if (t.resultStatus !== "pending") {
          return {
            ...t,
            verificationStatus: "verified" as const,
          };
        }
        return t;
      });
      const overallVerificationStatus =
        computeOverallVerificationStatus(updatedTests);

      const fileName = `${txOrder.orderNumber}-VERIFIED-v${nextVersion}.pdf`;
      const reportDoc: ReportDoc = {
        id: reportId,
        orderId: txOrder.id,
        orderNumberSnapshot: txOrder.orderNumber,
        patientId: txOrder.patientId,
        patientNameSnapshot: txOrder.patientNameSnapshot,
        kind: "verified",
        status: "verified",
        version: nextVersion,
        resultRevisionSnapshot: txOrder.resultRevision ?? 0,
        storageMode: "firebase_storage",
        storagePath: uploadedFinal.storagePath,
        draftSnapshot: null,
        fileName,
        fileSizeBytes: uploadedFinal.sizeBytes,
        mimeType: "application/pdf",
        verification: {
          reviewerName: input.reviewerName,
          reviewerQualification: input.reviewerQualification,
          reviewerRegistrationNo: input.reviewerRegistrationNo.trim() || null,
          verifiedDate: input.verifiedDate,
          approvalNotes: input.approvalNotes.trim() || null,
          evidenceStoragePath: uploadedEvidence?.storagePath ?? null,
          evidenceMimeType: uploadedEvidence?.mimeType ?? null,
          recordedByUserId: actorUserId,
          recordedAt: now,
        },
        supersededAt: null,
        supersededReason: null,
        createdByUserId: actorUserId,
        createdAt: now,
        updatedAt: now,
      };

      tx.set(reportRef, reportDoc);
      tx.update(orderRef, {
        tests: updatedTests,
        overallVerificationStatus,
        activeVerifiedReportId: reportId,
        deliveryStatus:
          overallVerificationStatus === "verified" ? "ready" : "not_ready",
        updatedAt: now,
      });

      const auditRef = clinicRef.collection("auditLogs").doc();
      tx.set(auditRef, {
        id: auditRef.id,
        actorUserId,
        entityType: "report",
        entityId: reportId,
        action: "report.verified",
        metadata: {
          orderId: txOrder.id,
          orderNumber: txOrder.orderNumber,
          version: nextVersion,
          reviewerName: input.reviewerName,
          reviewerQualification: input.reviewerQualification,
          verifiedDate: input.verifiedDate,
        },
        createdAt: now,
      });

      return reportDoc;
    });

    return toReportDTO(createdReport);
  } catch (err) {
    await deletePrivateStorageObjectQuietly(uploadedFinal.storagePath);
    if (uploadedEvidence) {
      await deletePrivateStorageObjectQuietly(uploadedEvidence.storagePath);
    }
    throw err;
  }
}

export async function getReportPdfBytesForClinic(params: {
  clinicId: string;
  reportId: string;
}): Promise<{ bytes: Buffer; fileName: string }> {
  const db = getAdminDb();
  const snap = await db
    .collection("clinics")
    .doc(params.clinicId)
    .collection("reports")
    .doc(params.reportId)
    .get();

  if (!snap.exists) {
    throw new NotFoundError("Report file not found.");
  }

  const report = snap.data() as ReportDoc;

  if (report.storageMode === "firebase_storage" && report.storagePath) {
    const bytes = await downloadPrivateStorageObject(report.storagePath);
    return { bytes, fileName: report.fileName };
  }

  if (report.kind === "draft" && report.draftSnapshot) {
    const bytes = await generateDraftPdfBuffer({
      snapshot: report.draftSnapshot,
      reportVersion: report.version,
      generatedAtIso: report.createdAt.toDate().toISOString(),
    });
    return { bytes, fileName: report.fileName };
  }

  throw new NotFoundError("Report PDF binary is unavailable.");
}

export async function createVerifiedReportShareLink(params: {
  clinic: ClinicDoc;
  actorUserId: string;
  reportId: string;
  appOrigin: string;
}): Promise<ReportShareLinkDTO> {
  const { clinic, actorUserId, reportId, appOrigin } = params;
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinic.id);
  const reportRef = clinicRef.collection("reports").doc(reportId);

  const reportSnap = await reportRef.get();
  if (!reportSnap.exists) {
    throw new NotFoundError("Report not found.");
  }
  const report = reportSnap.data() as ReportDoc;

  const orderRef = clinicRef.collection("testOrders").doc(report.orderId);
  const orderSnap = await orderRef.get();
  if (!orderSnap.exists) {
    throw new NotFoundError("Linked test order not found.");
  }
  const order = orderSnap.data() as TestOrderDoc;

  assertShareableVerifiedReport(report, order);

  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashShareToken(rawToken);
  const now = Timestamp.now();
  const expiresAt = Timestamp.fromMillis(
    now.toMillis() + SHARE_TTL_HOURS * 60 * 60 * 1000
  );

  await db.runTransaction(async (tx) => {
    const tokenDoc: ReportShareTokenDoc = {
      tokenHash,
      clinicId: clinic.id,
      patientId: order.patientId,
      orderId: order.id,
      reportId: report.id,
      reportVersion: report.version,
      createdByUserId: actorUserId,
      expiresAt,
      revokedAt: null,
      revokeReason: null,
      lastAccessedAt: null,
      accessCount: 0,
      createdAt: now,
    };

    tx.set(db.collection("reportShareTokens").doc(tokenHash), tokenDoc);

    if (order.deliveryStatus === "ready") {
      tx.update(orderRef, {
        deliveryStatus: "shared_whatsapp",
        updatedAt: now,
      });
    }

    const auditRef = clinicRef.collection("auditLogs").doc();
    tx.set(auditRef, {
      id: auditRef.id,
      actorUserId,
      entityType: "report",
      entityId: report.id,
      action: "report.share_link_created",
      metadata: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        expiresAtIso: expiresAt.toDate().toISOString(),
      },
      createdAt: now,
    });
  });

  const cleanOrigin = appOrigin.replace(/\/$/, "");
  const shareUrl = `${cleanOrigin}/r/${rawToken}`;
  const prefilledMessage = [
    `Hello ${order.patientNameSnapshot},`,
    `Your verified blood test report (${order.orderNumber}) from ${clinic.name} is ready.`,
    `Download securely (link valid for ${SHARE_TTL_HOURS} hours): ${shareUrl}`,
  ].join("\n\n");

  const whatsappUrl = buildWhatsAppShareUrl(
    order.patientMobileSnapshot,
    prefilledMessage
  );

  return {
    tokenHash,
    reportId: report.id,
    shareUrl,
    whatsappUrl,
    prefilledMessage,
    hasMobile: Boolean(whatsappUrl),
    expiresAtIso: expiresAt.toDate().toISOString(),
    createdAtIso: now.toDate().toISOString(),
  };
}

export async function listActiveShareTokensForReport(
  clinicId: string,
  reportId: string
): Promise<
  {
    tokenHash: string;
    expiresAtIso: string;
    createdAtIso: string;
    accessCount: number;
  }[]
> {
  const db = getAdminDb();
  const snap = await db
    .collection("reportShareTokens")
    .where("reportId", "==", reportId)
    .get();

  const nowMs = Date.now();
  return snap.docs
    .map((d) => d.data() as ReportShareTokenDoc)
    .filter(
      (t) =>
        t.clinicId === clinicId &&
        !t.revokedAt &&
        t.expiresAt.toMillis() > nowMs
    )
    .sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis())
    .map((t) => ({
      tokenHash: t.tokenHash,
      expiresAtIso: t.expiresAt.toDate().toISOString(),
      createdAtIso: t.createdAt.toDate().toISOString(),
      accessCount: t.accessCount ?? 0,
    }));
}

export async function revokeReportShareToken(params: {
  clinicId: string;
  actorUserId: string;
  tokenHash: string;
}): Promise<void> {
  const { clinicId, actorUserId, tokenHash } = params;
  const db = getAdminDb();
  const tokenRef = db.collection("reportShareTokens").doc(tokenHash);
  const clinicRef = db.collection("clinics").doc(clinicId);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(tokenRef);
    if (!snap.exists) {
      throw new NotFoundError("Share link not found.");
    }
    const token = snap.data() as ReportShareTokenDoc;
    if (token.clinicId !== clinicId) {
      throw new NotFoundError("Share link not found.");
    }

    if (!token.revokedAt) {
      const now = Timestamp.now();
      tx.update(tokenRef, {
        revokedAt: now,
        revokeReason: "Manually revoked by clinic owner.",
      });

      const auditRef = clinicRef.collection("auditLogs").doc();
      tx.set(auditRef, {
        id: auditRef.id,
        actorUserId,
        entityType: "report",
        entityId: token.reportId,
        action: "report.share_link_revoked",
        metadata: { tokenHash },
        createdAt: now,
      });
    }
  });
}

export interface PublicVerifiedReportView {
  clinicName: string;
  clinicContact: string;
  clinicAddress: string;
  orderNumber: string;
  orderDate: string;
  patientName: string;
  reviewerName: string;
  reviewerQualification: string;
  verifiedDate: string;
  expiresAtIso: string;
  fileName: string;
}

export async function resolvePublicReportShareToken(rawToken: string): Promise<{
  tokenRef: FirebaseFirestore.DocumentReference;
  report: ReportDoc;
  view: PublicVerifiedReportView;
}> {
  if (!rawToken || rawToken.length < 16) {
    throw new NotFoundError("Report link is invalid.");
  }

  const db = getAdminDb();
  const tokenHash = hashShareToken(rawToken);
  const tokenRef = db.collection("reportShareTokens").doc(tokenHash);
  const tokenSnap = await tokenRef.get();

  if (!tokenSnap.exists) {
    throw new NotFoundError("Report link was not found or has expired.");
  }

  const token = tokenSnap.data() as ReportShareTokenDoc;
  if (token.revokedAt) {
    throw new AppError("This report link has been revoked by the clinic.", {
      statusCode: 410,
      code: "SHARE_LINK_REVOKED",
    });
  }
  if (Date.now() > token.expiresAt.toMillis()) {
    throw new AppError("This secure report link has expired.", {
      statusCode: 410,
      code: "SHARE_LINK_EXPIRED",
    });
  }

  const clinicRef = db.collection("clinics").doc(token.clinicId);
  const [clinicSnap, reportSnap, orderSnap] = await Promise.all([
    clinicRef.get(),
    clinicRef.collection("reports").doc(token.reportId).get(),
    clinicRef.collection("testOrders").doc(token.orderId).get(),
  ]);

  if (!clinicSnap.exists || !reportSnap.exists || !orderSnap.exists) {
    throw new NotFoundError("Report is no longer available.");
  }

  const clinic = clinicSnap.data() as ClinicDoc;
  const report = reportSnap.data() as ReportDoc;
  const order = orderSnap.data() as TestOrderDoc;

  if (clinic.status !== "active") {
    throw new AppError("This clinic portal is currently unavailable.", {
      statusCode: 403,
      code: "CLINIC_UNAVAILABLE",
    });
  }

  assertShareableVerifiedReport(report, order);

  return {
    tokenRef,
    report,
    view: {
      clinicName: clinic.name,
      clinicContact: clinic.contactNumber,
      clinicAddress: clinic.address,
      orderNumber: order.orderNumber,
      orderDate: order.orderDate,
      patientName: order.patientNameSnapshot,
      reviewerName: report.verification?.reviewerName ?? "Authorized Signatory",
      reviewerQualification: report.verification?.reviewerQualification ?? "",
      verifiedDate: report.verification?.verifiedDate ?? order.orderDate,
      expiresAtIso: token.expiresAt.toDate().toISOString(),
      fileName: report.fileName,
    },
  };
}

export async function getPublicSharedReportPdfBytes(rawToken: string): Promise<{
  bytes: Buffer;
  fileName: string;
}> {
  const resolved = await resolvePublicReportShareToken(rawToken);
  if (!resolved.report.storagePath) {
    throw new NotFoundError("Verified report PDF file not found.");
  }

  const bytes = await downloadPrivateStorageObject(resolved.report.storagePath);

  await resolved.tokenRef
    .update({
      accessCount: FieldValue.increment(1),
      lastAccessedAt: Timestamp.now(),
    })
    .catch(() => {});

  return {
    bytes,
    fileName: resolved.report.fileName,
  };
}
