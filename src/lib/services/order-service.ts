import "server-only";

import crypto from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { toTestOrderDTOFromDoc } from "@/lib/services/patient-service";
import { ConflictError, NotFoundError } from "@/lib/utils/errors";
import {
  computeOverallResultStatus,
  computeOverallSampleStatus,
  computeOverallVerificationStatus,
  formatOrderNumber,
  type CreateTestOrderValues,
  type UpdateSampleStatusValues,
} from "@/lib/validation/order";
import type {
  AppointmentDoc,
  OrderTestItem,
  PatientDoc,
  TestOrderDTO,
  TestOrderDoc,
  VisitDoc,
} from "@/types/domain";

export async function createTestOrderForClinic(params: {
  clinicId: string;
  actorUserId: string;
  input: CreateTestOrderValues;
}): Promise<TestOrderDTO> {
  const { clinicId, actorUserId, input } = params;
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);

  const createdOrder = await db.runTransaction(async (tx) => {
    const patientRef = clinicRef.collection("patients").doc(input.patientId);
    const patientSnap = await tx.get(patientRef);
    if (!patientSnap.exists) {
      throw new NotFoundError("Selected patient was not found.");
    }
    const patient = patientSnap.data() as PatientDoc;

    let appointmentRef: FirebaseFirestore.DocumentReference | null = null;
    let appointment: AppointmentDoc | null = null;

    if (input.appointmentId) {
      appointmentRef = clinicRef
        .collection("appointments")
        .doc(input.appointmentId);
      const apptSnap = await tx.get(appointmentRef);
      if (!apptSnap.exists) {
        throw new NotFoundError("Linked appointment was not found.");
      }
      appointment = apptSnap.data() as AppointmentDoc;
      if (appointment.patientId !== patient.id) {
        throw new ConflictError(
          "Selected appointment belongs to a different patient."
        );
      }
      if (appointment.convertedOrderId) {
        throw new ConflictError(
          "This appointment has already been converted to a test order."
        );
      }
    }

    const counterRef = clinicRef.collection("counters").doc("orders");
    const counterSnap = await tx.get(counterRef);
    const nextSeq =
      (counterSnap.exists ? ((counterSnap.data()?.seq as number) ?? 0) : 0) + 1;

    const now = Timestamp.now();
    const orderRef = clinicRef.collection("testOrders").doc();
    const visitRef = clinicRef.collection("visits").doc();
    const orderNumber = formatOrderNumber(input.orderDate, nextSeq);

    const tests: OrderTestItem[] = input.tests.map((test) => ({
      testItemId: crypto.randomUUID(),
      catalogTestId: null,
      testName: test.testName.trim(),
      sampleBarcode: null,
      sampleStatus: test.initialSampleStatus ?? "collected",
      sampleUpdatedAt: now,
      resultStatus: "pending",
      resultUpdatedAt: null,
      verificationStatus: "not_started",
      parameters: [],
      testComment: null,
    }));

    const orderDoc: TestOrderDoc = {
      id: orderRef.id,
      orderNumber,
      patientId: patient.id,
      patientCodeSnapshot: patient.patientCode,
      patientNameSnapshot: patient.fullName,
      patientMobileSnapshot: patient.mobileNormalized,
      appointmentId: appointment?.id ?? null,
      visitId: visitRef.id,
      referringDoctor:
        input.referringDoctor.trim() || patient.referringDoctor || null,
      orderDate: input.orderDate,
      orderedAt: now,
      tests,
      overallSampleStatus: computeOverallSampleStatus(tests),
      overallResultStatus: computeOverallResultStatus(tests),
      overallVerificationStatus: computeOverallVerificationStatus(tests),
      latestDraftReportId: null,
      activeVerifiedReportId: null,
      deliveryStatus: "not_ready",
      notes: input.notes.trim() || null,
      resultRevision: 0,
      createdAt: now,
      updatedAt: now,
    };

    const visitDoc: VisitDoc = {
      id: visitRef.id,
      patientId: patient.id,
      appointmentId: appointment?.id ?? null,
      visitDate: input.orderDate,
      visitType: appointment?.visitType ?? "walk_in",
      orderIds: [orderRef.id],
      invoiceIds: [],
      createdAt: now,
      updatedAt: now,
    };

    tx.set(
      counterRef,
      { name: "orders", seq: nextSeq, updatedAt: now },
      { merge: true }
    );
    tx.set(visitRef, visitDoc);
    tx.set(orderRef, orderDoc);
    tx.update(patientRef, {
      lastVisitAt: now,
      updatedAt: now,
    });

    if (appointmentRef && appointment) {
      tx.update(appointmentRef, {
        status: "completed",
        convertedVisitId: visitRef.id,
        convertedOrderId: orderRef.id,
        updatedAt: now,
      });
    }

    const auditRef = clinicRef.collection("auditLogs").doc();
    tx.set(auditRef, {
      id: auditRef.id,
      actorUserId,
      entityType: "order",
      entityId: orderRef.id,
      action: appointment ? "order.created_from_appointment" : "order.created",
      metadata: {
        orderNumber,
        patientId: patient.id,
        testCount: tests.length,
        appointmentId: appointment?.id ?? null,
      },
      createdAt: now,
    });

    return orderDoc;
  });

  return toTestOrderDTOFromDoc(createdOrder);
}

export async function listTestOrdersForClinic(
  clinicId: string,
  options?: {
    query?: string;
    sampleStatus?: string;
    verificationStatus?: string;
    limit?: number;
  }
): Promise<TestOrderDTO[]> {
  const db = getAdminDb();
  const limit = Math.min(Math.max(options?.limit ?? 100, 1), 250);

  const snap = await db
    .collection("clinics")
    .doc(clinicId)
    .collection("testOrders")
    .orderBy("orderedAt", "desc")
    .limit(250)
    .get();

  let orders = snap.docs.map((d) =>
    toTestOrderDTOFromDoc(d.data() as TestOrderDoc)
  );

  if (options?.sampleStatus && options.sampleStatus !== "all") {
    orders = orders.filter(
      (o) => o.overallSampleStatus === options.sampleStatus
    );
  }

  if (options?.verificationStatus && options.verificationStatus !== "all") {
    orders = orders.filter(
      (o) => o.overallVerificationStatus === options.verificationStatus
    );
  }

  const q = options?.query?.trim().toLowerCase();
  if (q) {
    orders = orders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.patientNameSnapshot.toLowerCase().includes(q) ||
        o.patientCodeSnapshot.toLowerCase().includes(q) ||
        (o.patientMobileSnapshot?.includes(q) ?? false) ||
        o.tests.some((t) => t.testName.toLowerCase().includes(q))
    );
  }

  return orders.slice(0, limit);
}

export async function getTestOrderByIdForClinic(
  clinicId: string,
  orderId: string
): Promise<TestOrderDTO> {
  const db = getAdminDb();
  const snap = await db
    .collection("clinics")
    .doc(clinicId)
    .collection("testOrders")
    .doc(orderId)
    .get();

  if (!snap.exists) {
    throw new NotFoundError("Test order not found.");
  }

  return toTestOrderDTOFromDoc(snap.data() as TestOrderDoc);
}

export async function updateOrderSampleStatusForClinic(params: {
  clinicId: string;
  actorUserId: string;
  orderId: string;
  input: UpdateSampleStatusValues;
}): Promise<TestOrderDTO> {
  const { clinicId, actorUserId, orderId, input } = params;
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);
  const orderRef = clinicRef.collection("testOrders").doc(orderId);

  const updatedOrder = await db.runTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists) {
      throw new NotFoundError("Test order not found.");
    }

    const existing = snap.data() as TestOrderDoc;
    const now = Timestamp.now();
    let matched = false;

    const updatedTests = existing.tests.map((test) => {
      if (input.applyToAll || test.testItemId === input.testItemId) {
        matched = true;
        return {
          ...test,
          sampleStatus: input.sampleStatus,
          sampleUpdatedAt: now,
        };
      }
      return test;
    });

    if (!matched) {
      throw new NotFoundError("Test item was not found in this order.");
    }

    const overallSampleStatus = computeOverallSampleStatus(updatedTests);

    tx.update(orderRef, {
      tests: updatedTests,
      overallSampleStatus,
      updatedAt: now,
    });

    const auditRef = clinicRef.collection("auditLogs").doc();
    tx.set(auditRef, {
      id: auditRef.id,
      actorUserId,
      entityType: "order",
      entityId: orderId,
      action: "order.sample_status_updated",
      metadata: {
        orderNumber: existing.orderNumber,
        testItemId: input.applyToAll ? "ALL" : (input.testItemId ?? null),
        sampleStatus: input.sampleStatus,
        overallSampleStatus,
      },
      createdAt: now,
    });

    return {
      ...existing,
      tests: updatedTests,
      overallSampleStatus,
      updatedAt: now,
    };
  });

  return toTestOrderDTOFromDoc(updatedOrder);
}

/**
 * Returns lightweight previously used test names in the clinic for autocomplete convenience
 * without implementing an advanced test catalog module.
 */
export async function getRecentClinicTestNames(
  clinicId: string
): Promise<string[]> {
  const db = getAdminDb();
  const snap = await db
    .collection("clinics")
    .doc(clinicId)
    .collection("testOrders")
    .orderBy("orderedAt", "desc")
    .limit(60)
    .get();

  const seen = new Set<string>();
  for (const doc of snap.docs) {
    const order = doc.data() as TestOrderDoc;
    for (const item of order.tests ?? []) {
      const clean = item.testName.trim();
      if (clean) {
        seen.add(clean);
      }
    }
  }
  return Array.from(seen).slice(0, 30);
}
