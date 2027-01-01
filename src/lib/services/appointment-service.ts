import "server-only";

import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { toAppointmentDTOFromDoc } from "@/lib/services/patient-service";
import { istDateTimeToDate } from "@/lib/utils/date";
import { ConflictError, NotFoundError } from "@/lib/utils/errors";
import type {
  CreateAppointmentValues,
  UpdateAppointmentValues,
} from "@/lib/validation/appointment";
import type {
  AppointmentDTO,
  AppointmentDoc,
  PatientDoc,
} from "@/types/domain";

export async function listAppointmentsForClinic(
  clinicId: string,
  options?: {
    date?: string;
    startDate?: string;
    endDate?: string;
    status?: string;
    visitType?: string;
    limit?: number;
  }
): Promise<AppointmentDTO[]> {
  const db = getAdminDb();
  const apptsCol = db
    .collection("clinics")
    .doc(clinicId)
    .collection("appointments");

  let docs: AppointmentDoc[];

  if (options?.date) {
    const snap = await apptsCol
      .where("scheduledDate", "==", options.date)
      .get();
    docs = snap.docs.map((d) => d.data() as AppointmentDoc);
    docs.sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
  } else {
    const snap = await apptsCol
      .orderBy("scheduledAt", "desc")
      .limit(300)
      .get();
    docs = snap.docs.map((d) => d.data() as AppointmentDoc);
  }

  if (options?.startDate) {
    docs = docs.filter((a) => a.scheduledDate >= options.startDate!);
  }
  if (options?.endDate) {
    docs = docs.filter((a) => a.scheduledDate <= options.endDate!);
  }
  if (options?.status && options.status !== "all") {
    docs = docs.filter((a) => a.status === options.status);
  }
  if (options?.visitType && options.visitType !== "all") {
    docs = docs.filter((a) => a.visitType === options.visitType);
  }

  const limit = Math.min(Math.max(options?.limit ?? 200, 1), 300);
  return docs.slice(0, limit).map(toAppointmentDTOFromDoc);
}

export async function getAppointmentByIdForClinic(
  clinicId: string,
  appointmentId: string
): Promise<AppointmentDTO> {
  const db = getAdminDb();
  const snap = await db
    .collection("clinics")
    .doc(clinicId)
    .collection("appointments")
    .doc(appointmentId)
    .get();

  if (!snap.exists) {
    throw new NotFoundError("Appointment not found.");
  }

  return toAppointmentDTOFromDoc(snap.data() as AppointmentDoc);
}

export async function createAppointmentForClinic(params: {
  clinicId: string;
  actorUserId: string;
  input: CreateAppointmentValues;
}): Promise<AppointmentDTO> {
  const { clinicId, actorUserId, input } = params;
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);
  const scheduledDateObj = istDateTimeToDate(
    input.scheduledDate,
    input.scheduledTime
  );

  const created = await db.runTransaction(async (tx) => {
    const patientRef = clinicRef.collection("patients").doc(input.patientId);
    const patientSnap = await tx.get(patientRef);
    if (!patientSnap.exists) {
      throw new NotFoundError("Selected patient was not found.");
    }

    const patient = patientSnap.data() as PatientDoc;
    const apptRef = clinicRef.collection("appointments").doc();
    const now = Timestamp.now();

    const doc: AppointmentDoc = {
      id: apptRef.id,
      patientId: patient.id,
      patientCodeSnapshot: patient.patientCode,
      patientNameSnapshot: patient.fullName,
      patientMobileSnapshot: patient.mobileNormalized,
      visitType: input.visitType,
      scheduledDate: input.scheduledDate,
      scheduledTime: input.scheduledTime,
      scheduledAt: Timestamp.fromDate(scheduledDateObj),
      status: "scheduled",
      notes: input.notes.trim() || null,
      convertedVisitId: null,
      convertedOrderId: null,
      createdAt: now,
      updatedAt: now,
    };

    tx.set(apptRef, doc);

    if (input.visitType === "walk_in") {
      tx.update(patientRef, {
        lastVisitAt: now,
        updatedAt: now,
      });
    }

    const auditRef = clinicRef.collection("auditLogs").doc();
    tx.set(auditRef, {
      id: auditRef.id,
      actorUserId,
      entityType: "appointment",
      entityId: apptRef.id,
      action: "appointment.created",
      metadata: {
        patientId: patient.id,
        visitType: input.visitType,
        scheduledDate: input.scheduledDate,
      },
      createdAt: now,
    });

    return doc;
  });

  return toAppointmentDTOFromDoc(created);
}

export async function updateAppointmentForClinic(params: {
  clinicId: string;
  actorUserId: string;
  appointmentId: string;
  input: UpdateAppointmentValues;
}): Promise<AppointmentDTO> {
  const { clinicId, actorUserId, appointmentId, input } = params;
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);
  const apptRef = clinicRef.collection("appointments").doc(appointmentId);

  const updated = await db.runTransaction(async (tx) => {
    const snap = await tx.get(apptRef);
    if (!snap.exists) {
      throw new NotFoundError("Appointment not found.");
    }

    const existing = snap.data() as AppointmentDoc;

    if (
      existing.convertedOrderId &&
      input.status &&
      input.status !== "completed"
    ) {
      throw new ConflictError(
        "Appointments already converted to a test order cannot change away from Completed."
      );
    }

    const nextDate = input.scheduledDate ?? existing.scheduledDate;
    const nextTime = input.scheduledTime ?? existing.scheduledTime;
    const nextScheduledAt =
      input.scheduledDate || input.scheduledTime
        ? Timestamp.fromDate(istDateTimeToDate(nextDate, nextTime))
        : existing.scheduledAt;

    const now = Timestamp.now();
    const updates: Partial<AppointmentDoc> = {
      status: input.status ?? existing.status,
      scheduledDate: nextDate,
      scheduledTime: nextTime,
      scheduledAt: nextScheduledAt,
      notes: input.notes !== undefined ? input.notes.trim() || null : existing.notes,
      updatedAt: now,
    };

    tx.update(apptRef, updates);

    const auditRef = clinicRef.collection("auditLogs").doc();
    tx.set(auditRef, {
      id: auditRef.id,
      actorUserId,
      entityType: "appointment",
      entityId: appointmentId,
      action: "appointment.updated",
      metadata: {
        status: updates.status ?? existing.status,
      },
      createdAt: now,
    });

    return { ...existing, ...updates };
  });

  return toAppointmentDTOFromDoc(updated);
}
