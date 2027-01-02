import "server-only";

import crypto from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { istDateTimeToDate } from "@/lib/utils/date";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@/lib/utils/errors";
import {
  computeInvoiceTotals,
  formatInvoiceNumber,
  formatReceiptNumber,
  type CreateInvoiceInput,
  type RecordPaymentInput,
} from "@/lib/validation/billing";
import type {
  InvoiceDTO,
  InvoiceDoc,
  InvoiceLineItem,
  PatientDoc,
  PaymentDTO,
  PaymentDoc,
  PaymentMethod,
  TestOrderDoc,
} from "@/types/domain";

export function toInvoiceDTO(doc: InvoiceDoc): InvoiceDTO {
  return {
    id: doc.id,
    invoiceNumber: doc.invoiceNumber,
    patientId: doc.patientId,
    patientCodeSnapshot: doc.patientCodeSnapshot,
    patientNameSnapshot: doc.patientNameSnapshot,
    patientMobileSnapshot: doc.patientMobileSnapshot,
    orderId: doc.orderId,
    orderNumberSnapshot: doc.orderNumberSnapshot,
    visitId: doc.visitId,
    invoiceDate: doc.invoiceDate,
    lineItems: doc.lineItems ?? [],
    subtotalPaise: doc.subtotalPaise,
    discountPaise: doc.discountPaise,
    netAmountPaise: doc.netAmountPaise,
    paidAmountPaise: doc.paidAmountPaise,
    balanceDuePaise: doc.balanceDuePaise,
    status: doc.status,
    notes: doc.notes,
    createdAtIso: doc.createdAt.toDate().toISOString(),
    updatedAtIso: doc.updatedAt.toDate().toISOString(),
  };
}

export function toPaymentDTO(doc: PaymentDoc): PaymentDTO {
  return {
    id: doc.id,
    receiptNumber: doc.receiptNumber,
    invoiceId: doc.invoiceId,
    invoiceNumberSnapshot: doc.invoiceNumberSnapshot,
    patientId: doc.patientId,
    patientNameSnapshot: doc.patientNameSnapshot,
    amountPaise: doc.amountPaise,
    method: doc.method,
    upiReference: doc.upiReference,
    paymentDate: doc.paymentDate,
    paidAtIso: doc.paidAt.toDate().toISOString(),
    notes: doc.notes,
    recordedByUserId: doc.recordedByUserId,
    createdAtIso: doc.createdAt.toDate().toISOString(),
  };
}

export async function listInvoicesForClinic(
  clinicId: string,
  options?: { status?: string; query?: string; patientId?: string; limit?: number }
): Promise<InvoiceDTO[]> {
  const db = getAdminDb();
  const col = db.collection("clinics").doc(clinicId).collection("invoices");

  let docs: InvoiceDoc[];
  if (options?.patientId) {
    const snap = await col.where("patientId", "==", options.patientId).get();
    docs = snap.docs
      .map((d) => d.data() as InvoiceDoc)
      .sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis());
  } else {
    const snap = await col.orderBy("createdAt", "desc").limit(250).get();
    docs = snap.docs.map((d) => d.data() as InvoiceDoc);
  }

  if (options?.status && options.status !== "all") {
    docs = docs.filter((i) => i.status === options.status);
  }

  const q = options?.query?.trim().toLowerCase();
  if (q) {
    docs = docs.filter(
      (i) =>
        i.invoiceNumber.toLowerCase().includes(q) ||
        i.patientNameSnapshot.toLowerCase().includes(q) ||
        i.patientCodeSnapshot.toLowerCase().includes(q) ||
        (i.orderNumberSnapshot?.toLowerCase().includes(q) ?? false) ||
        (i.patientMobileSnapshot?.includes(q) ?? false)
    );
  }

  const limit = Math.min(Math.max(options?.limit ?? 150, 1), 250);
  return docs.slice(0, limit).map(toInvoiceDTO);
}

export async function listPaymentsForClinic(
  clinicId: string,
  options?: { limit?: number }
): Promise<PaymentDTO[]> {
  const db = getAdminDb();
  const limit = Math.min(Math.max(options?.limit ?? 150, 1), 250);
  const snap = await db
    .collection("clinics")
    .doc(clinicId)
    .collection("payments")
    .orderBy("paidAt", "desc")
    .limit(limit)
    .get();

  return snap.docs.map((d) => toPaymentDTO(d.data() as PaymentDoc));
}

export async function listPaymentsForPatient(
  clinicId: string,
  patientId: string
): Promise<PaymentDTO[]> {
  const db = getAdminDb();
  const snap = await db
    .collection("clinics")
    .doc(clinicId)
    .collection("payments")
    .where("patientId", "==", patientId)
    .get();

  return snap.docs
    .map((d) => d.data() as PaymentDoc)
    .sort((a, b) => b.paidAt.toMillis() - a.paidAt.toMillis())
    .map(toPaymentDTO);
}

export async function getInvoiceBundle(
  clinicId: string,
  invoiceId: string
): Promise<{ invoice: InvoiceDTO; payments: PaymentDTO[] }> {
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);

  const [invSnap, paySnap] = await Promise.all([
    clinicRef.collection("invoices").doc(invoiceId).get(),
    clinicRef
      .collection("payments")
      .where("invoiceId", "==", invoiceId)
      .get(),
  ]);

  if (!invSnap.exists) {
    throw new NotFoundError("Invoice not found.");
  }

  const payments = paySnap.docs
    .map((d) => d.data() as PaymentDoc)
    .sort((a, b) => a.paidAt.toMillis() - b.paidAt.toMillis())
    .map(toPaymentDTO);

  return {
    invoice: toInvoiceDTO(invSnap.data() as InvoiceDoc),
    payments,
  };
}

export async function createInvoiceForClinic(params: {
  clinicId: string;
  actorUserId: string;
  input: CreateInvoiceInput;
  initialPayment?: {
    amountPaise: number;
    method: PaymentMethod;
    upiReference?: string;
    notes?: string;
  } | null;
}): Promise<{ invoice: InvoiceDTO; payment: PaymentDTO | null }> {
  const { clinicId, actorUserId, input, initialPayment } = params;
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);

  const result = await db.runTransaction(async (tx) => {
    const patientRef = clinicRef.collection("patients").doc(input.patientId);
    const patientSnap = await tx.get(patientRef);
    if (!patientSnap.exists) {
      throw new NotFoundError("Selected patient was not found.");
    }
    const patient = patientSnap.data() as PatientDoc;

    let order: TestOrderDoc | null = null;
    if (input.orderId) {
      const orderSnap = await tx.get(
        clinicRef.collection("testOrders").doc(input.orderId)
      );
      if (!orderSnap.exists) {
        throw new NotFoundError("Linked test order was not found.");
      }
      order = orderSnap.data() as TestOrderDoc;
      if (order.patientId !== patient.id) {
        throw new ConflictError(
          "Selected test order belongs to a different patient."
        );
      }
    }

    const existingInvoicesSnap = await tx.get(
      clinicRef.collection("invoices").where("patientId", "==", patient.id)
    );

    const invCounterRef = clinicRef.collection("counters").doc("invoices");
    const invCounterSnap = await tx.get(invCounterRef);
    const nextInvSeq =
      (invCounterSnap.exists
        ? ((invCounterSnap.data()?.seq as number) ?? 0)
        : 0) + 1;

    let nextRcptSeq: number | null = null;
    const rcptCounterRef = clinicRef.collection("counters").doc("receipts");
    if (initialPayment && initialPayment.amountPaise > 0) {
      const rcptSnap = await tx.get(rcptCounterRef);
      nextRcptSeq =
        (rcptSnap.exists ? ((rcptSnap.data()?.seq as number) ?? 0) : 0) + 1;
    }

    const lineItems: InvoiceLineItem[] = input.lineItems.map((l) => ({
      lineId: crypto.randomUUID(),
      description: l.description.trim(),
      amountPaise: l.amountPaise,
    }));

    const paidNow = initialPayment?.amountPaise ?? 0;
    const totals = computeInvoiceTotals({
      lineItems,
      discountPaise: input.discountPaise,
      paidAmountPaise: paidNow,
    });

    const now = Timestamp.now();
    const invoiceRef = clinicRef.collection("invoices").doc();
    const invoiceNumber = formatInvoiceNumber(input.invoiceDate, nextInvSeq);

    const invoiceDoc: InvoiceDoc = {
      id: invoiceRef.id,
      invoiceNumber,
      patientId: patient.id,
      patientCodeSnapshot: patient.patientCode,
      patientNameSnapshot: patient.fullName,
      patientMobileSnapshot: patient.mobileNormalized,
      orderId: order?.id ?? null,
      orderNumberSnapshot: order?.orderNumber ?? null,
      visitId: order?.visitId ?? null,
      invoiceDate: input.invoiceDate,
      lineItems,
      subtotalPaise: totals.subtotalPaise,
      discountPaise: totals.discountPaise,
      netAmountPaise: totals.netAmountPaise,
      paidAmountPaise: totals.paidAmountPaise,
      balanceDuePaise: totals.balanceDuePaise,
      status: totals.status,
      notes: input.notes.trim() || null,
      createdAt: now,
      updatedAt: now,
    };

    let paymentDoc: PaymentDoc | null = null;
    if (initialPayment && initialPayment.amountPaise > 0 && nextRcptSeq !== null) {
      const paymentRef = clinicRef.collection("payments").doc();
      const receiptNumber = formatReceiptNumber(input.invoiceDate, nextRcptSeq);
      paymentDoc = {
        id: paymentRef.id,
        receiptNumber,
        invoiceId: invoiceDoc.id,
        invoiceNumberSnapshot: invoiceNumber,
        patientId: patient.id,
        patientNameSnapshot: patient.fullName,
        amountPaise: initialPayment.amountPaise,
        method: initialPayment.method,
        upiReference: initialPayment.upiReference?.trim() || null,
        paymentDate: input.invoiceDate,
        paidAt: now,
        notes: initialPayment.notes?.trim() || null,
        recordedByUserId: actorUserId,
        createdAt: now,
      };
      tx.set(
        rcptCounterRef,
        { name: "receipts", seq: nextRcptSeq, updatedAt: now },
        { merge: true }
      );
      tx.set(paymentRef, paymentDoc);
    }

    let totalOutstandingPaise = invoiceDoc.balanceDuePaise;
    for (const d of existingInvoicesSnap.docs) {
      const inv = d.data() as InvoiceDoc;
      if (inv.status !== "void") {
        totalOutstandingPaise += inv.balanceDuePaise;
      }
    }

    tx.set(
      invCounterRef,
      { name: "invoices", seq: nextInvSeq, updatedAt: now },
      { merge: true }
    );
    tx.set(invoiceRef, invoiceDoc);
    tx.update(patientRef, {
      totalOutstandingPaise,
      updatedAt: now,
    });

    if (order?.visitId) {
      tx.update(clinicRef.collection("visits").doc(order.visitId), {
        invoiceIds: FieldValue.arrayUnion(invoiceDoc.id),
        updatedAt: now,
      });
    }

    const auditRef = clinicRef.collection("auditLogs").doc();
    tx.set(auditRef, {
      id: auditRef.id,
      actorUserId,
      entityType: "invoice",
      entityId: invoiceDoc.id,
      action: "invoice.created",
      metadata: {
        invoiceNumber,
        patientId: patient.id,
        netAmountPaise: invoiceDoc.netAmountPaise,
        paidAmountPaise: invoiceDoc.paidAmountPaise,
      },
      createdAt: now,
    });

    return { invoiceDoc, paymentDoc };
  });

  return {
    invoice: toInvoiceDTO(result.invoiceDoc),
    payment: result.paymentDoc ? toPaymentDTO(result.paymentDoc) : null,
  };
}

export async function recordPaymentForInvoice(params: {
  clinicId: string;
  actorUserId: string;
  input: RecordPaymentInput;
}): Promise<{ invoice: InvoiceDTO; payment: PaymentDTO }> {
  const { clinicId, actorUserId, input } = params;
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);
  const invoiceRef = clinicRef.collection("invoices").doc(input.invoiceId);

  const result = await db.runTransaction(async (tx) => {
    const invSnap = await tx.get(invoiceRef);
    if (!invSnap.exists) {
      throw new NotFoundError("Invoice not found.");
    }
    const existing = invSnap.data() as InvoiceDoc;

    if (existing.status === "void") {
      throw new ConflictError("Cannot record payment against a voided invoice.");
    }
    if (existing.balanceDuePaise <= 0) {
      throw new ConflictError("This invoice is already paid in full.");
    }
    if (input.amountPaise > existing.balanceDuePaise) {
      throw new ValidationError(
        "Payment amount cannot exceed the remaining invoice balance."
      );
    }

    const patientRef = clinicRef.collection("patients").doc(existing.patientId);
    const rcptCounterRef = clinicRef.collection("counters").doc("receipts");

    const [patientSnap, allPatientInvoicesSnap, rcptCounterSnap] =
      await Promise.all([
        tx.get(patientRef),
        tx.get(
          clinicRef
            .collection("invoices")
            .where("patientId", "==", existing.patientId)
        ),
        tx.get(rcptCounterRef),
      ]);

    const nextRcptSeq =
      (rcptCounterSnap.exists
        ? ((rcptCounterSnap.data()?.seq as number) ?? 0)
        : 0) + 1;

    const newPaidAmount = existing.paidAmountPaise + input.amountPaise;
    const totals = computeInvoiceTotals({
      lineItems: existing.lineItems,
      discountPaise: existing.discountPaise,
      paidAmountPaise: newPaidAmount,
    });

    const now = Timestamp.now();
    const paidAt = Timestamp.fromDate(
      istDateTimeToDate(input.paymentDate, "12:00")
    );
    const paymentRef = clinicRef.collection("payments").doc();
    const receiptNumber = formatReceiptNumber(input.paymentDate, nextRcptSeq);

    const paymentDoc: PaymentDoc = {
      id: paymentRef.id,
      receiptNumber,
      invoiceId: existing.id,
      invoiceNumberSnapshot: existing.invoiceNumber,
      patientId: existing.patientId,
      patientNameSnapshot: existing.patientNameSnapshot,
      amountPaise: input.amountPaise,
      method: input.method,
      upiReference: input.upiReference.trim() || null,
      paymentDate: input.paymentDate,
      paidAt: input.paymentDate === existing.invoiceDate ? now : paidAt,
      notes: input.notes.trim() || null,
      recordedByUserId: actorUserId,
      createdAt: now,
    };

    tx.set(
      rcptCounterRef,
      { name: "receipts", seq: nextRcptSeq, updatedAt: now },
      { merge: true }
    );
    tx.set(paymentRef, paymentDoc);
    tx.update(invoiceRef, {
      paidAmountPaise: totals.paidAmountPaise,
      balanceDuePaise: totals.balanceDuePaise,
      status: totals.status,
      updatedAt: now,
    });

    let totalOutstandingPaise = totals.balanceDuePaise;
    for (const d of allPatientInvoicesSnap.docs) {
      const inv = d.data() as InvoiceDoc;
      if (inv.id !== existing.id && inv.status !== "void") {
        totalOutstandingPaise += inv.balanceDuePaise;
      }
    }

    if (patientSnap.exists) {
      tx.update(patientRef, {
        totalOutstandingPaise,
        updatedAt: now,
      });
    }

    const auditRef = clinicRef.collection("auditLogs").doc();
    tx.set(auditRef, {
      id: auditRef.id,
      actorUserId,
      entityType: "payment",
      entityId: paymentDoc.id,
      action: "payment.recorded",
      metadata: {
        receiptNumber,
        invoiceId: existing.id,
        invoiceNumber: existing.invoiceNumber,
        amountPaise: input.amountPaise,
        method: input.method,
        newStatus: totals.status,
      },
      createdAt: now,
    });

    const updatedInvoice: InvoiceDoc = {
      ...existing,
      paidAmountPaise: totals.paidAmountPaise,
      balanceDuePaise: totals.balanceDuePaise,
      status: totals.status,
      updatedAt: now,
    };

    return { updatedInvoice, paymentDoc };
  });

  return {
    invoice: toInvoiceDTO(result.updatedInvoice),
    payment: toPaymentDTO(result.paymentDoc),
  };
}

export async function voidUnpaidInvoiceForClinic(params: {
  clinicId: string;
  actorUserId: string;
  invoiceId: string;
}): Promise<InvoiceDTO> {
  const { clinicId, actorUserId, invoiceId } = params;
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);
  const invoiceRef = clinicRef.collection("invoices").doc(invoiceId);

  const updated = await db.runTransaction(async (tx) => {
    const snap = await tx.get(invoiceRef);
    if (!snap.exists) {
      throw new NotFoundError("Invoice not found.");
    }
    const existing = snap.data() as InvoiceDoc;

    if (existing.status === "void") {
      return existing;
    }
    if (existing.paidAmountPaise > 0) {
      throw new ConflictError(
        "Invoices with recorded payments cannot be voided to preserve financial history."
      );
    }

    const patientRef = clinicRef.collection("patients").doc(existing.patientId);
    const [patientSnap, allPatientInvoicesSnap] = await Promise.all([
      tx.get(patientRef),
      tx.get(
        clinicRef
          .collection("invoices")
          .where("patientId", "==", existing.patientId)
      ),
    ]);

    const now = Timestamp.now();
    tx.update(invoiceRef, {
      status: "void",
      balanceDuePaise: 0,
      updatedAt: now,
    });

    let totalOutstandingPaise = 0;
    for (const d of allPatientInvoicesSnap.docs) {
      const inv = d.data() as InvoiceDoc;
      if (inv.id !== existing.id && inv.status !== "void") {
        totalOutstandingPaise += inv.balanceDuePaise;
      }
    }

    if (patientSnap.exists) {
      tx.update(patientRef, {
        totalOutstandingPaise,
        updatedAt: now,
      });
    }

    const auditRef = clinicRef.collection("auditLogs").doc();
    tx.set(auditRef, {
      id: auditRef.id,
      actorUserId,
      entityType: "invoice",
      entityId: existing.id,
      action: "invoice.voided",
      metadata: {
        invoiceNumber: existing.invoiceNumber,
      },
      createdAt: now,
    });

    return {
      ...existing,
      status: "void" as const,
      balanceDuePaise: 0,
      updatedAt: now,
    };
  });

  return toInvoiceDTO(updated);
}
