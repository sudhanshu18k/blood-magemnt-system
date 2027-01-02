import "server-only";

import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { computeAgeFromDob } from "@/lib/utils/date";
import { AppError, NotFoundError } from "@/lib/utils/errors";
import { normalizeIndianMobile } from "@/lib/utils/phone";
import { formatPatientCode } from "@/lib/validation/order";
import type {
  PatientClinicalUpdateValues,
  PatientFormValues,
} from "@/lib/validation/patient";
import type {
  AppointmentDTO,
  AppointmentDoc,
  InvoiceDTO,
  InvoiceDoc,
  PatientDTO,
  PatientDoc,
  PaymentDTO,
  PaymentDoc,
  ReportDTO,
  ReportDoc,
  TestOrderDTO,
  TestOrderDoc,
} from "@/types/domain";
import { toInvoiceDTO, toPaymentDTO } from "@/lib/services/billing-service";
import { toReportDTO } from "@/lib/services/report-service";

export class DuplicatePatientMobileError extends AppError {
  constructor(existingPatient: PatientDTO) {
    super(
      `A patient with mobile ${existingPatient.mobileNormalized ?? ""} is already registered (${existingPatient.fullName}).`,
      {
        statusCode: 409,
        code: "DUPLICATE_PATIENT_MOBILE",
        details: { existingPatient },
      }
    );
  }
}

export function toPatientDTO(doc: PatientDoc): PatientDTO {
  return {
    id: doc.id,
    patientCode: doc.patientCode,
    fullName: doc.fullName,
    hasMobile: doc.hasMobile,
    mobileRaw: doc.mobileRaw,
    mobileNormalized: doc.mobileNormalized,
    dateOfBirth: doc.dateOfBirth,
    ageYears: doc.ageYears,
    gender: doc.gender,
    address: doc.address,
    referringDoctor: doc.referringDoctor,
    allergies: doc.allergies,
    currentMedications: doc.currentMedications,
    medicalNotes: doc.medicalNotes,
    totalOutstandingPaise: doc.totalOutstandingPaise ?? 0,
    lastVisitIso: doc.lastVisitAt ? doc.lastVisitAt.toDate().toISOString() : null,
    createdAtIso: doc.createdAt.toDate().toISOString(),
    updatedAtIso: doc.updatedAt.toDate().toISOString(),
  };
}

export async function listPatientsForClinic(
  clinicId: string,
  options?: { query?: string; mobile?: string; limit?: number }
): Promise<PatientDTO[]> {
  const db = getAdminDb();
  const patientsCol = db
    .collection("clinics")
    .doc(clinicId)
    .collection("patients");

  if (options?.mobile) {
    const normalized = normalizeIndianMobile(options.mobile);
    if (!normalized) {
      return [];
    }
    const snap = await patientsCol
      .where("mobileNormalized", "==", normalized)
      .limit(10)
      .get();
    return snap.docs.map((d) => toPatientDTO(d.data() as PatientDoc));
  }

  const limit = Math.min(Math.max(options?.limit ?? 100, 1), 250);
  const search = options?.query?.trim().toLowerCase() ?? "";

  const snap = await patientsCol
    .orderBy("updatedAt", "desc")
    .limit(search ? 250 : limit)
    .get();

  const all = snap.docs.map((d) => toPatientDTO(d.data() as PatientDoc));
  if (!search) {
    return all;
  }

  const digitsQuery = search.replace(/\D/g, "");
  return all
    .filter((p) => {
      if (p.fullName.toLowerCase().includes(search)) return true;
      if (p.patientCode.toLowerCase().includes(search)) return true;
      if (digitsQuery.length >= 3 && p.mobileNormalized?.includes(digitsQuery)) {
        return true;
      }
      return false;
    })
    .slice(0, limit);
}

export async function listAllPatientsForClinic(
  clinicId: string
): Promise<PatientDTO[]> {
  const db = getAdminDb();
  const snap = await db
    .collection("clinics")
    .doc(clinicId)
    .collection("patients")
    .orderBy("updatedAt", "desc")
    .get();
  return snap.docs.map((d) => toPatientDTO(d.data() as PatientDoc));
}

export async function countPatientsForClinic(
  clinicId: string
): Promise<number> {
  const db = getAdminDb();
  const countSnap = await db
    .collection("clinics")
    .doc(clinicId)
    .collection("patients")
    .count()
    .get();
  return countSnap.data().count;
}

export async function createPatientForClinic(params: {
  clinicId: string;
  actorUserId: string;
  input: PatientFormValues;
}): Promise<PatientDTO> {
  const { clinicId, actorUserId, input } = params;
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);
  const patientsCol = clinicRef.collection("patients");

  const mobileNormalized = input.hasMobile
    ? normalizeIndianMobile(input.mobile)
    : null;

  const parsedAge = input.ageYears.trim()
    ? Number.parseInt(input.ageYears.trim(), 10)
    : computeAgeFromDob(input.dateOfBirth || null);

  const createdDoc = await db.runTransaction(async (tx) => {
    if (mobileNormalized && !input.allowDuplicateMobile) {
      const existingSnap = await tx.get(
        patientsCol.where("mobileNormalized", "==", mobileNormalized).limit(1)
      );
      if (!existingSnap.empty) {
        const existing = existingSnap.docs[0]!.data() as PatientDoc;
        throw new DuplicatePatientMobileError(toPatientDTO(existing));
      }
    }

    const counterRef = clinicRef.collection("counters").doc("patients");
    const counterSnap = await tx.get(counterRef);
    const nextSeq =
      (counterSnap.exists ? ((counterSnap.data()?.seq as number) ?? 0) : 0) + 1;

    const now = Timestamp.now();
    const patientRef = patientsCol.doc();
    const patientCode = formatPatientCode(nextSeq);

    const doc: PatientDoc = {
      id: patientRef.id,
      patientCode,
      fullName: input.fullName,
      fullNameLower: input.fullName.toLowerCase(),
      hasMobile: input.hasMobile,
      mobileRaw: input.hasMobile ? input.mobile : null,
      mobileNormalized,
      dateOfBirth: input.dateOfBirth || null,
      ageYears: parsedAge ?? null,
      gender: input.gender || null,
      address: input.address || null,
      referringDoctor: input.referringDoctor || null,
      allergies: input.allergies?.trim() || null,
      currentMedications: null,
      medicalNotes: input.medicalNotes?.trim() || null,
      totalOutstandingPaise: 0,
      lastVisitAt: null,
      createdAt: now,
      updatedAt: now,
    };

    tx.set(
      counterRef,
      { name: "patients", seq: nextSeq, updatedAt: now },
      { merge: true }
    );
    tx.set(patientRef, doc);

    const auditRef = clinicRef.collection("auditLogs").doc();
    tx.set(auditRef, {
      id: auditRef.id,
      actorUserId,
      entityType: "patient",
      entityId: patientRef.id,
      action: "patient.created",
      metadata: {
        patientCode,
        hasMobile: input.hasMobile,
      },
      createdAt: now,
    });

    return doc;
  });

  return toPatientDTO(createdDoc);
}

export async function getPatientByIdForClinic(
  clinicId: string,
  patientId: string
): Promise<PatientDTO> {
  const db = getAdminDb();
  const snap = await db
    .collection("clinics")
    .doc(clinicId)
    .collection("patients")
    .doc(patientId)
    .get();

  if (!snap.exists) {
    throw new NotFoundError("Patient record not found.");
  }

  return toPatientDTO(snap.data() as PatientDoc);
}

export async function updatePatientProfileForClinic(params: {
  clinicId: string;
  actorUserId: string;
  patientId: string;
  input: PatientClinicalUpdateValues;
}): Promise<PatientDTO> {
  const { clinicId, actorUserId, patientId, input } = params;
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);
  const patientRef = clinicRef.collection("patients").doc(patientId);

  const mobileNormalized = input.hasMobile
    ? normalizeIndianMobile(input.mobile)
    : null;

  const parsedAge = input.ageYears.trim()
    ? Number.parseInt(input.ageYears.trim(), 10)
    : computeAgeFromDob(input.dateOfBirth || null);

  const updated = await db.runTransaction(async (tx) => {
    const snap = await tx.get(patientRef);
    if (!snap.exists) {
      throw new NotFoundError("Patient record not found.");
    }

    const existing = snap.data() as PatientDoc;
    const now = Timestamp.now();

    const updates: Partial<PatientDoc> = {
      fullName: input.fullName,
      fullNameLower: input.fullName.toLowerCase(),
      hasMobile: input.hasMobile,
      mobileRaw: input.hasMobile ? input.mobile : null,
      mobileNormalized,
      dateOfBirth: input.dateOfBirth || null,
      ageYears: parsedAge ?? null,
      gender: input.gender || null,
      address: input.address || null,
      referringDoctor: input.referringDoctor || null,
      allergies: input.allergies || null,
      currentMedications: input.currentMedications || null,
      medicalNotes: input.medicalNotes || null,
      updatedAt: now,
    };

    tx.update(patientRef, updates);

    const auditRef = clinicRef.collection("auditLogs").doc();
    tx.set(auditRef, {
      id: auditRef.id,
      actorUserId,
      entityType: "patient",
      entityId: patientId,
      action: "patient.updated",
      metadata: {
        patientCode: existing.patientCode,
      },
      createdAt: now,
    });

    return { ...existing, ...updates };
  });

  return toPatientDTO(updated);
}

export function toAppointmentDTOFromDoc(doc: AppointmentDoc): AppointmentDTO {
  return {
    id: doc.id,
    patientId: doc.patientId,
    patientCodeSnapshot: doc.patientCodeSnapshot,
    patientNameSnapshot: doc.patientNameSnapshot,
    patientMobileSnapshot: doc.patientMobileSnapshot,
    visitType: doc.visitType,
    scheduledDate: doc.scheduledDate,
    scheduledTime: doc.scheduledTime,
    scheduledAtIso: doc.scheduledAt.toDate().toISOString(),
    status: doc.status,
    notes: doc.notes,
    convertedVisitId: doc.convertedVisitId,
    convertedOrderId: doc.convertedOrderId,
    createdAtIso: doc.createdAt.toDate().toISOString(),
    updatedAtIso: doc.updatedAt.toDate().toISOString(),
  };
}

export function toTestOrderDTOFromDoc(doc: TestOrderDoc): TestOrderDTO {
  return {
    id: doc.id,
    orderNumber: doc.orderNumber,
    patientId: doc.patientId,
    patientCodeSnapshot: doc.patientCodeSnapshot,
    patientNameSnapshot: doc.patientNameSnapshot,
    patientMobileSnapshot: doc.patientMobileSnapshot,
    appointmentId: doc.appointmentId,
    visitId: doc.visitId,
    referringDoctor: doc.referringDoctor,
    orderDate: doc.orderDate,
    orderedAtIso: doc.orderedAt.toDate().toISOString(),
    tests: (doc.tests ?? []).map((t) => ({
      testItemId: t.testItemId,
      catalogTestId: t.catalogTestId,
      testName: t.testName,
      sampleStatus: t.sampleStatus,
      sampleUpdatedAtIso: t.sampleUpdatedAt.toDate().toISOString(),
      resultStatus: t.resultStatus,
      resultUpdatedAtIso: t.resultUpdatedAt
        ? t.resultUpdatedAt.toDate().toISOString()
        : null,
      verificationStatus: t.verificationStatus,
      parameters: t.parameters ?? [],
      testComment: t.testComment,
    })),
    overallSampleStatus: doc.overallSampleStatus,
    overallResultStatus: doc.overallResultStatus,
    overallVerificationStatus: doc.overallVerificationStatus,
    latestDraftReportId: doc.latestDraftReportId,
    activeVerifiedReportId: doc.activeVerifiedReportId,
    deliveryStatus: doc.deliveryStatus,
    notes: doc.notes,
    resultRevision: doc.resultRevision ?? 0,
    createdAtIso: doc.createdAt.toDate().toISOString(),
    updatedAtIso: doc.updatedAt.toDate().toISOString(),
  };
}

export async function getPatientProfileBundle(
  clinicId: string,
  patientId: string
): Promise<{
  patient: PatientDTO;
  appointments: AppointmentDTO[];
  orders: TestOrderDTO[];
  reports: ReportDTO[];
  invoices: InvoiceDTO[];
  payments: PaymentDTO[];
}> {
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);

  const [
    patientSnap,
    apptsSnap,
    ordersSnap,
    reportsSnap,
    invoicesSnap,
    paymentsSnap,
  ] = await Promise.all([
    clinicRef.collection("patients").doc(patientId).get(),
    clinicRef
      .collection("appointments")
      .where("patientId", "==", patientId)
      .get(),
    clinicRef
      .collection("testOrders")
      .where("patientId", "==", patientId)
      .get(),
    clinicRef
      .collection("reports")
      .where("patientId", "==", patientId)
      .get(),
    clinicRef
      .collection("invoices")
      .where("patientId", "==", patientId)
      .get(),
    clinicRef
      .collection("payments")
      .where("patientId", "==", patientId)
      .get(),
  ]);

  if (!patientSnap.exists) {
    throw new NotFoundError("Patient record not found.");
  }

  const appointments = apptsSnap.docs
    .map((d) => d.data() as AppointmentDoc)
    .sort((a, b) => b.scheduledAt.toMillis() - a.scheduledAt.toMillis())
    .map(toAppointmentDTOFromDoc);

  const orders = ordersSnap.docs
    .map((d) => d.data() as TestOrderDoc)
    .sort((a, b) => b.orderedAt.toMillis() - a.orderedAt.toMillis())
    .map(toTestOrderDTOFromDoc);

  const reports = reportsSnap.docs
    .map((d) => d.data() as ReportDoc)
    .sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis())
    .map(toReportDTO);

  const invoices = invoicesSnap.docs
    .map((d) => d.data() as InvoiceDoc)
    .sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis())
    .map(toInvoiceDTO);

  const payments = paymentsSnap.docs
    .map((d) => d.data() as PaymentDoc)
    .sort((a, b) => b.paidAt.toMillis() - a.paidAt.toMillis())
    .map(toPaymentDTO);

  return {
    patient: toPatientDTO(patientSnap.data() as PatientDoc),
    appointments,
    orders,
    reports,
    invoices,
    payments,
  };
}
