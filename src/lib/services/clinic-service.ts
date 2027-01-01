import "server-only";

import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { shouldAutoActivateClinics } from "@/lib/env";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  deletePrivateStorageObjectQuietly,
  downloadPrivateStorageObject,
  validateAndUploadClinicLogo,
} from "@/lib/firebase/storage";
import { ConflictError, NotFoundError } from "@/lib/utils/errors";
import type {
  ClinicDoc,
  ClinicSettingsDTO,
  ClinicStatus,
} from "@/types/domain";
import type {
  ClinicProfileInput,
  SupportRequestInput,
} from "@/lib/validation/clinic";

export function toClinicSettingsDTO(clinic: ClinicDoc): ClinicSettingsDTO {
  const logoUpdatedMs = clinic.logoUpdatedAt?.toMillis?.() ?? null;
  return {
    id: clinic.id,
    name: clinic.name,
    address: clinic.address,
    contactNumber: clinic.contactNumber,
    status: clinic.status,
    statusReason: clinic.statusReason,
    subscriptionStatus: clinic.subscriptionStatus,
    hasLogo: Boolean(clinic.logoStoragePath),
    logoVersion: logoUpdatedMs ? String(logoUpdatedMs) : null,
    createdAtIso: clinic.createdAt.toDate().toISOString(),
    updatedAtIso: clinic.updatedAt.toDate().toISOString(),
  };
}

export function buildDefaultClinicName(fullName: string | null | undefined): string {
  const cleaned = fullName?.trim() ?? "";
  if (
    !cleaned ||
    cleaned.toLowerCase() === "clinic owner" ||
    cleaned.includes("@")
  ) {
    return "My Diagnostic Clinic";
  }
  const candidate = `${cleaned}'s Clinic`;
  return candidate.length <= 120 ? candidate : candidate.slice(0, 120);
}

/**
 * Idempotently provisions an isolated clinic workspace for a newly authenticated Clerk user.
 * Safe under concurrent requests via Firestore transaction.
 */
export async function ensureClinicForAuthenticatedUser(params: {
  userId: string;
  email: string;
  fullName: string;
}): Promise<string> {
  const { userId, email, fullName } = params;
  const db = getAdminDb();

  const existingSnap = await db.collection("userAccounts").doc(userId).get();
  if (existingSnap.exists) {
    const existing = existingSnap.data() as { activeClinicId?: string | null };
    if (existing.activeClinicId) {
      return existing.activeClinicId;
    }
  }

  const initialStatus: ClinicStatus = shouldAutoActivateClinics()
    ? "active"
    : "pending";
  const defaultName = buildDefaultClinicName(fullName);

  return db.runTransaction(async (tx) => {
    const userAccountRef = db.collection("userAccounts").doc(userId);
    const userAccountSnap = await tx.get(userAccountRef);

    if (userAccountSnap.exists) {
      const existingData = userAccountSnap.data() as {
        activeClinicId?: string | null;
      };
      if (existingData.activeClinicId) {
        return existingData.activeClinicId;
      }
    }

    const clinicRef = db.collection("clinics").doc();
    const clinicId = clinicRef.id;
    const now = Timestamp.now();

    const clinicDoc: ClinicDoc = {
      id: clinicId,
      name: defaultName,
      address: "",
      contactNumber: "",
      logoStoragePath: null,
      logoMimeType: null,
      logoUpdatedAt: null,
      ownerClerkUserId: userId,
      status: initialStatus,
      statusReason:
        initialStatus === "pending"
          ? "Awaiting platform administrator activation"
          : null,
      statusUpdatedAt: now,
      statusUpdatedBy: initialStatus === "active" ? "system" : null,
      subscriptionStatus: "not_configured",
      createdAt: now,
      updatedAt: now,
    };

    tx.set(clinicRef, clinicDoc);

    tx.set(clinicRef.collection("members").doc(userId), {
      clerkUserId: userId,
      clinicId,
      role: "owner",
      status: "active",
      createdAt: now,
      updatedAt: now,
    });

    tx.set(
      userAccountRef,
      {
        clerkUserId: userId,
        email,
        fullName,
        activeClinicId: clinicId,
        clinicIds: FieldValue.arrayUnion(clinicId),
        createdAt: userAccountSnap.exists
          ? (userAccountSnap.data()?.createdAt ?? now)
          : now,
        updatedAt: now,
      },
      { merge: true }
    );

    for (const counterName of ["patients", "orders", "invoices", "receipts"]) {
      tx.set(clinicRef.collection("counters").doc(counterName), {
        name: counterName,
        seq: 0,
        updatedAt: now,
      });
    }

    const platformAuditRef = db.collection("platformAuditLogs").doc();
    tx.set(platformAuditRef, {
      id: platformAuditRef.id,
      actorUserId: userId,
      actorType: "clinic_owner",
      clinicId,
      action: "clinic.registered",
      details: {
        clinicName: defaultName,
        initialStatus,
        autoProvisioned: true,
      },
      createdAt: now,
    });

    return clinicId;
  });
}

export async function onboardClinicForOwner(params: {
  userId: string;
  email: string;
  fullName: string;
  input: ClinicProfileInput;
  logoFile?: File | null;
}): Promise<ClinicSettingsDTO> {
  const { userId, email, fullName, input, logoFile } = params;
  const db = getAdminDb();

  // Pre-allocate clinic ID so optional logo uploads directly under clinics/{clinicId}/branding/
  const clinicRef = db.collection("clinics").doc();
  const clinicId = clinicRef.id;

  let uploadedLogo: {
    storagePath: string;
    mimeType: string;
  } | null = null;

  if (logoFile && logoFile.size > 0) {
    const result = await validateAndUploadClinicLogo(clinicId, logoFile);
    uploadedLogo = {
      storagePath: result.storagePath,
      mimeType: result.mimeType,
    };
  }

  const initialStatus: ClinicStatus = shouldAutoActivateClinics()
    ? "active"
    : "pending";

  try {
    const createdClinic = await db.runTransaction(async (tx) => {
      const userAccountRef = db.collection("userAccounts").doc(userId);
      const userAccountSnap = await tx.get(userAccountRef);

      if (userAccountSnap.exists) {
        const existingData = userAccountSnap.data() as {
          activeClinicId?: string | null;
        };
        if (existingData.activeClinicId) {
          throw new ConflictError(
            "Your account is already linked to a clinic."
          );
        }
      }

      const now = Timestamp.now();
      const clinicDoc: ClinicDoc = {
        id: clinicId,
        name: input.name,
        address: input.address,
        contactNumber: input.contactNumber,
        logoStoragePath: uploadedLogo?.storagePath ?? null,
        logoMimeType: uploadedLogo?.mimeType ?? null,
        logoUpdatedAt: uploadedLogo ? now : null,
        ownerClerkUserId: userId,
        status: initialStatus,
        statusReason:
          initialStatus === "pending"
            ? "Awaiting platform administrator activation"
            : null,
        statusUpdatedAt: now,
        statusUpdatedBy: initialStatus === "active" ? "system" : null,
        subscriptionStatus: "not_configured",
        createdAt: now,
        updatedAt: now,
      };

      tx.set(clinicRef, clinicDoc);

      tx.set(clinicRef.collection("members").doc(userId), {
        clerkUserId: userId,
        clinicId,
        role: "owner",
        status: "active",
        createdAt: now,
        updatedAt: now,
      });

      tx.set(
        userAccountRef,
        {
          clerkUserId: userId,
          email,
          fullName,
          activeClinicId: clinicId,
          clinicIds: FieldValue.arrayUnion(clinicId),
          createdAt: userAccountSnap.exists
            ? (userAccountSnap.data()?.createdAt ?? now)
            : now,
          updatedAt: now,
        },
        { merge: true }
      );

      for (const counterName of ["patients", "orders", "invoices", "receipts"]) {
        tx.set(clinicRef.collection("counters").doc(counterName), {
          name: counterName,
          seq: 0,
          updatedAt: now,
        });
      }

      const platformAuditRef = db.collection("platformAuditLogs").doc();
      tx.set(platformAuditRef, {
        id: platformAuditRef.id,
        actorUserId: userId,
        actorType: "clinic_owner",
        clinicId,
        action: "clinic.registered",
        details: {
          clinicName: input.name,
          initialStatus,
        },
        createdAt: now,
      });

      return clinicDoc;
    });

    return toClinicSettingsDTO(createdClinic);
  } catch (err) {
    if (uploadedLogo) {
      await deletePrivateStorageObjectQuietly(uploadedLogo.storagePath);
    }
    throw err;
  }
}

export async function updateClinicProfileSettings(params: {
  clinicId: string;
  actorUserId: string;
  input: ClinicProfileInput;
}): Promise<ClinicSettingsDTO> {
  const { clinicId, actorUserId, input } = params;
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);

  const updatedDoc = await db.runTransaction(async (tx) => {
    const snap = await tx.get(clinicRef);
    if (!snap.exists) {
      throw new NotFoundError("Clinic not found.");
    }

    const existing = snap.data() as ClinicDoc;
    const now = Timestamp.now();

    tx.update(clinicRef, {
      name: input.name,
      address: input.address,
      contactNumber: input.contactNumber,
      updatedAt: now,
    });

    const auditRef = clinicRef.collection("auditLogs").doc();
    tx.set(auditRef, {
      id: auditRef.id,
      actorUserId,
      entityType: "settings",
      entityId: clinicId,
      action: "settings.profile_updated",
      metadata: {
        name: input.name,
      },
      createdAt: now,
    });

    return {
      ...existing,
      name: input.name,
      address: input.address,
      contactNumber: input.contactNumber,
      updatedAt: now,
    };
  });

  return toClinicSettingsDTO(updatedDoc);
}

export async function replaceClinicLogo(params: {
  clinicId: string;
  actorUserId: string;
  file: File;
}): Promise<ClinicSettingsDTO> {
  const { clinicId, actorUserId, file } = params;
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);

  const uploaded = await validateAndUploadClinicLogo(clinicId, file);
  let previousLogoPath: string | null = null;

  try {
    const updatedDoc = await db.runTransaction(async (tx) => {
      const snap = await tx.get(clinicRef);
      if (!snap.exists) {
        throw new NotFoundError("Clinic not found.");
      }

      const existing = snap.data() as ClinicDoc;
      previousLogoPath = existing.logoStoragePath ?? null;
      const now = Timestamp.now();

      tx.update(clinicRef, {
        logoStoragePath: uploaded.storagePath,
        logoMimeType: uploaded.mimeType,
        logoUpdatedAt: now,
        updatedAt: now,
      });

      const auditRef = clinicRef.collection("auditLogs").doc();
      tx.set(auditRef, {
        id: auditRef.id,
        actorUserId,
        entityType: "settings",
        entityId: clinicId,
        action: "settings.logo_updated",
        metadata: {
          mimeType: uploaded.mimeType,
          sizeBytes: uploaded.sizeBytes,
        },
        createdAt: now,
      });

      return {
        ...existing,
        logoStoragePath: uploaded.storagePath,
        logoMimeType: uploaded.mimeType,
        logoUpdatedAt: now,
        updatedAt: now,
      };
    });

    if (previousLogoPath && previousLogoPath !== uploaded.storagePath) {
      await deletePrivateStorageObjectQuietly(previousLogoPath);
    }

    return toClinicSettingsDTO(updatedDoc);
  } catch (err) {
    await deletePrivateStorageObjectQuietly(uploaded.storagePath);
    throw err;
  }
}

export async function getClinicLogoBytes(clinic: ClinicDoc): Promise<{
  bytes: Buffer;
  mimeType: string;
}> {
  if (!clinic.logoStoragePath || !clinic.logoMimeType) {
    throw new NotFoundError("No clinic logo has been uploaded.");
  }

  const bytes = await downloadPrivateStorageObject(clinic.logoStoragePath);
  return {
    bytes,
    mimeType: clinic.logoMimeType,
  };
}

export async function createClinicSupportRequest(params: {
  clinic: ClinicDoc;
  actorUserId: string;
  input: SupportRequestInput;
}) {
  const { clinic, actorUserId, input } = params;
  const db = getAdminDb();

  const requestRef = db.collection("supportRequests").doc();
  const now = Timestamp.now();

  await db.runTransaction(async (tx) => {
    tx.set(requestRef, {
      id: requestRef.id,
      clinicId: clinic.id,
      clinicNameSnapshot: clinic.name,
      submittedByUserId: actorUserId,
      subject: input.subject,
      category: input.category,
      message: input.message,
      status: "open",
      adminNotes: null,
      resolvedByAdminId: null,
      resolvedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    const platformAuditRef = db.collection("platformAuditLogs").doc();
    tx.set(platformAuditRef, {
      id: platformAuditRef.id,
      actorUserId,
      actorType: "clinic_owner",
      clinicId: clinic.id,
      action: "support.created",
      details: {
        supportRequestId: requestRef.id,
        category: input.category,
      },
      createdAt: now,
    });
  });

  return {
    id: requestRef.id,
    status: "open" as const,
  };
}
