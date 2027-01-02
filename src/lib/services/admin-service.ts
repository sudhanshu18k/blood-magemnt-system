import "server-only";

import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { ConflictError, NotFoundError } from "@/lib/utils/errors";
import type { UpdateClinicLifecycleInput, UpdateSupportRequestInput } from "@/lib/validation/admin";
import type {
  AdminClinicDetailDTO,
  AdminClinicSummaryDTO,
  ClinicDoc,
  ClinicStatus,
  PlatformAuditLogDTO,
  PlatformAuditLogDoc,
  PlatformOverviewDTO,
  SupportRequestDTO,
  SupportRequestDoc,
  UserAccountDoc,
} from "@/types/domain";

function toAdminClinicSummaryDTO(
  clinic: ClinicDoc,
  ownerAccount: UserAccountDoc | null
): AdminClinicSummaryDTO {
  return {
    id: clinic.id,
    name: clinic.name,
    address: clinic.address,
    contactNumber: clinic.contactNumber,
    ownerClerkUserId: clinic.ownerClerkUserId,
    ownerEmail: ownerAccount?.email ?? null,
    ownerName: ownerAccount?.fullName ?? null,
    status: clinic.status,
    statusReason: clinic.statusReason,
    subscriptionStatus: clinic.subscriptionStatus,
    hasLogo: Boolean(clinic.logoStoragePath),
    createdAtIso: clinic.createdAt.toDate().toISOString(),
    updatedAtIso: clinic.updatedAt.toDate().toISOString(),
    statusUpdatedAtIso: clinic.statusUpdatedAt.toDate().toISOString(),
  };
}

export function toSupportRequestDTO(doc: SupportRequestDoc): SupportRequestDTO {
  return {
    id: doc.id,
    clinicId: doc.clinicId,
    clinicNameSnapshot: doc.clinicNameSnapshot,
    submittedByUserId: doc.submittedByUserId,
    subject: doc.subject,
    category: doc.category,
    message: doc.message,
    status: doc.status,
    adminNotes: doc.adminNotes ?? null,
    resolvedByAdminId: doc.resolvedByAdminId ?? null,
    resolvedAtIso: doc.resolvedAt ? doc.resolvedAt.toDate().toISOString() : null,
    createdAtIso: doc.createdAt.toDate().toISOString(),
    updatedAtIso: doc.updatedAt.toDate().toISOString(),
  };
}

export function toPlatformAuditLogDTO(
  doc: PlatformAuditLogDoc
): PlatformAuditLogDTO {
  return {
    id: doc.id,
    actorUserId: doc.actorUserId,
    actorType: doc.actorType,
    clinicId: doc.clinicId,
    action: doc.action,
    details: doc.details ?? {},
    createdAtIso: doc.createdAt.toDate().toISOString(),
  };
}

async function fetchOwnerAccountsMap(
  clinics: ClinicDoc[]
): Promise<Map<string, UserAccountDoc>> {
  const db = getAdminDb();
  const uniqueOwnerIds = Array.from(
    new Set(clinics.map((c) => c.ownerClerkUserId).filter(Boolean))
  );
  const map = new Map<string, UserAccountDoc>();
  if (uniqueOwnerIds.length === 0) {
    return map;
  }

  const refs = uniqueOwnerIds.map((id) =>
    db.collection("userAccounts").doc(id)
  );
  const snaps = await db.getAll(...refs);
  for (const snap of snaps) {
    if (snap.exists) {
      const account = snap.data() as UserAccountDoc;
      map.set(account.clerkUserId, account);
    }
  }
  return map;
}

export async function getAdminPlatformOverview(): Promise<PlatformOverviewDTO> {
  const db = getAdminDb();

  const [clinicsSnap, openSupportCountSnap, activitySnap] = await Promise.all([
    db.collection("clinics").orderBy("createdAt", "desc").limit(250).get(),
    db.collection("supportRequests").where("status", "==", "open").count().get(),
    db.collection("platformAuditLogs").orderBy("createdAt", "desc").limit(20).get(),
  ]);

  const clinics = clinicsSnap.docs.map((d) => d.data() as ClinicDoc);
  const ownerMap = await fetchOwnerAccountsMap(clinics.slice(0, 12));

  let activeClinics = 0;
  let pendingClinics = 0;
  let suspendedClinics = 0;
  let deactivatedClinics = 0;

  for (const clinic of clinics) {
    if (clinic.status === "active") activeClinics += 1;
    else if (clinic.status === "pending") pendingClinics += 1;
    else if (clinic.status === "suspended") suspendedClinics += 1;
    else if (clinic.status === "deactivated") deactivatedClinics += 1;
  }

  return {
    counts: {
      totalClinics: clinics.length,
      activeClinics,
      pendingClinics,
      suspendedClinics,
      deactivatedClinics,
      openSupportRequests: openSupportCountSnap.data().count,
    },
    recentClinics: clinics
      .slice(0, 10)
      .map((c) => toAdminClinicSummaryDTO(c, ownerMap.get(c.ownerClerkUserId) ?? null)),
    recentActivity: activitySnap.docs.map((d) =>
      toPlatformAuditLogDTO(d.data() as PlatformAuditLogDoc)
    ),
  };
}

export async function listClinicsForAdmin(options?: {
  status?: string;
  search?: string;
}): Promise<AdminClinicSummaryDTO[]> {
  const db = getAdminDb();
  const snap = await db
    .collection("clinics")
    .orderBy("createdAt", "desc")
    .limit(250)
    .get();

  let clinics = snap.docs.map((d) => d.data() as ClinicDoc);
  if (options?.status && options.status !== "all") {
    clinics = clinics.filter((c) => c.status === options.status);
  }

  const ownerMap = await fetchOwnerAccountsMap(clinics);
  let summaries = clinics.map((c) =>
    toAdminClinicSummaryDTO(c, ownerMap.get(c.ownerClerkUserId) ?? null)
  );

  const q = options?.search?.trim().toLowerCase();
  if (q) {
    summaries = summaries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        (c.contactNumber?.toLowerCase().includes(q) ?? false) ||
        (c.ownerEmail?.toLowerCase().includes(q) ?? false) ||
        (c.ownerName?.toLowerCase().includes(q) ?? false)
    );
  }

  return summaries;
}

export async function getClinicDetailsForAdmin(
  clinicId: string
): Promise<AdminClinicDetailDTO> {
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);
  const clinicSnap = await clinicRef.get();

  if (!clinicSnap.exists) {
    throw new NotFoundError("Clinic not found.");
  }

  const clinic = clinicSnap.data() as ClinicDoc;

  const [
    ownerSnap,
    patientsCountSnap,
    appointmentsCountSnap,
    ordersCountSnap,
    invoicesCountSnap,
    supportSnap,
    activitySnap,
  ] = await Promise.all([
    db.collection("userAccounts").doc(clinic.ownerClerkUserId).get(),
    clinicRef.collection("patients").count().get(),
    clinicRef.collection("appointments").count().get(),
    clinicRef.collection("testOrders").count().get(),
    clinicRef.collection("invoices").count().get(),
    db.collection("supportRequests").where("clinicId", "==", clinicId).get(),
    db.collection("platformAuditLogs").where("clinicId", "==", clinicId).get(),
  ]);

  const owner = ownerSnap.exists ? (ownerSnap.data() as UserAccountDoc) : null;
  const supportRequests = supportSnap.docs
    .map((d) => toSupportRequestDTO(d.data() as SupportRequestDoc))
    .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));

  const recentActivity = activitySnap.docs
    .map((d) => toPlatformAuditLogDTO(d.data() as PlatformAuditLogDoc))
    .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso))
    .slice(0, 30);

  return {
    ...toAdminClinicSummaryDTO(clinic, owner),
    counts: {
      patients: patientsCountSnap.data().count,
      appointments: appointmentsCountSnap.data().count,
      testOrders: ordersCountSnap.data().count,
      invoices: invoicesCountSnap.data().count,
    },
    supportRequests,
    recentActivity,
  };
}

export async function updateClinicLifecycleByAdmin(params: {
  clinicId: string;
  adminUserId: string;
  input: UpdateClinicLifecycleInput;
}): Promise<AdminClinicSummaryDTO> {
  const { clinicId, adminUserId, input } = params;
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);

  const updatedDoc = await db.runTransaction(async (tx) => {
    const snap = await tx.get(clinicRef);
    if (!snap.exists) {
      throw new NotFoundError("Clinic not found.");
    }
    const existing = snap.data() as ClinicDoc;
    const now = Timestamp.now();

    let nextStatus: ClinicStatus = existing.status;
    let auditAction: PlatformAuditLogDoc["action"] | null = null;
    let nextReason = existing.statusReason;

    if (input.action === "activate") {
      nextStatus = "active";
      auditAction = "clinic.activated";
      nextReason = input.reason ? input.reason : null;
    } else if (input.action === "suspend") {
      nextStatus = "suspended";
      auditAction = "clinic.suspended";
      nextReason = input.reason || "Suspended by platform administrator";
    } else if (input.action === "deactivate") {
      nextStatus = "deactivated";
      auditAction = "clinic.deactivated";
      nextReason = input.reason || "Deactivated by platform administrator";
    }

    const nextSubscriptionStatus =
      input.subscriptionStatus ?? existing.subscriptionStatus;

    tx.update(clinicRef, {
      status: nextStatus,
      statusReason: nextReason,
      subscriptionStatus: nextSubscriptionStatus,
      statusUpdatedAt: now,
      statusUpdatedBy: adminUserId,
      updatedAt: now,
    });

    if (auditAction) {
      const logRef = db.collection("platformAuditLogs").doc();
      tx.set(logRef, {
        id: logRef.id,
        actorUserId: adminUserId,
        actorType: "super_admin",
        clinicId,
        action: auditAction,
        details: {
          previousStatus: existing.status,
          newStatus: nextStatus,
          reason: nextReason,
          subscriptionStatus: nextSubscriptionStatus,
        },
        createdAt: now,
      });
    }

    return {
      ...existing,
      status: nextStatus,
      statusReason: nextReason,
      subscriptionStatus: nextSubscriptionStatus,
      statusUpdatedAt: now,
      statusUpdatedBy: adminUserId,
      updatedAt: now,
    };
  });

  const ownerMap = await fetchOwnerAccountsMap([updatedDoc]);
  return toAdminClinicSummaryDTO(
    updatedDoc,
    ownerMap.get(updatedDoc.ownerClerkUserId) ?? null
  );
}

export async function listPlatformActivityForAdmin(
  limit = 80
): Promise<PlatformAuditLogDTO[]> {
  const db = getAdminDb();
  const safeLimit = Math.min(Math.max(limit, 1), 200);
  const snap = await db
    .collection("platformAuditLogs")
    .orderBy("createdAt", "desc")
    .limit(safeLimit)
    .get();

  return snap.docs.map((d) =>
    toPlatformAuditLogDTO(d.data() as PlatformAuditLogDoc)
  );
}

export async function listSupportRequestsForAdmin(
  status?: string
): Promise<SupportRequestDTO[]> {
  const db = getAdminDb();
  const snap = await db
    .collection("supportRequests")
    .orderBy("createdAt", "desc")
    .limit(250)
    .get();

  let list = snap.docs.map((d) =>
    toSupportRequestDTO(d.data() as SupportRequestDoc)
  );

  if (status && status !== "all") {
    list = list.filter((req) => req.status === status);
  }

  return list;
}

export async function updateSupportRequestByAdmin(params: {
  requestId: string;
  adminUserId: string;
  input: UpdateSupportRequestInput;
}): Promise<SupportRequestDTO> {
  const { requestId, adminUserId, input } = params;
  const db = getAdminDb();
  const reqRef = db.collection("supportRequests").doc(requestId);

  const updated = await db.runTransaction(async (tx) => {
    const snap = await tx.get(reqRef);
    if (!snap.exists) {
      throw new NotFoundError("Support request not found.");
    }
    const existing = snap.data() as SupportRequestDoc;
    if (!existing.id) {
      throw new ConflictError("Invalid support request document.");
    }
    const now = Timestamp.now();
    const resolvedAt =
      input.status === "resolved" ? existing.resolvedAt ?? now : null;
    const resolvedByAdminId =
      input.status === "resolved" ? adminUserId : null;

    tx.update(reqRef, {
      status: input.status,
      adminNotes: input.adminNotes || null,
      resolvedAt,
      resolvedByAdminId,
      updatedAt: now,
    });

    const auditRef = db.collection("platformAuditLogs").doc();
    tx.set(auditRef, {
      id: auditRef.id,
      actorUserId: adminUserId,
      actorType: "super_admin",
      clinicId: existing.clinicId,
      action: "support.updated",
      details: {
        supportRequestId: requestId,
        previousStatus: existing.status,
        newStatus: input.status,
      },
      createdAt: now,
    });

    return {
      ...existing,
      status: input.status,
      adminNotes: input.adminNotes || null,
      resolvedAt,
      resolvedByAdminId,
      updatedAt: now,
    };
  });

  return toSupportRequestDTO(updated);
}
