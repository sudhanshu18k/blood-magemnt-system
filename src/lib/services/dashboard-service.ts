import "server-only";

import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  toAppointmentDTOFromDoc,
  toTestOrderDTOFromDoc,
} from "@/lib/services/patient-service";
import { getTodayIstDateString } from "@/lib/utils/date";
import type {
  AppointmentDTO,
  AppointmentDoc,
  DashboardKpisDTO,
  PatientDoc,
  TestOrderDTO,
  TestOrderDoc,
} from "@/types/domain";

export interface ClinicDashboardSnapshot {
  kpis: DashboardKpisDTO;
  todaysAppointments: AppointmentDTO[];
  activeOrders: TestOrderDTO[];
}

export async function getClinicDashboardSnapshot(
  clinicId: string
): Promise<ClinicDashboardSnapshot> {
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);
  const todayDateIst = getTodayIstDateString();
  const startOfIstToday = Timestamp.fromDate(
    new Date(`${todayDateIst}T00:00:00+05:30`)
  );

  const [
    todaysApptsSnap,
    recentOrdersSnap,
    todaysPatientsSnap,
    todaysPaymentsSnap,
    openInvoicesSnap,
  ] = await Promise.all([
    clinicRef
      .collection("appointments")
      .where("scheduledDate", "==", todayDateIst)
      .get(),
    clinicRef
      .collection("testOrders")
      .orderBy("orderedAt", "desc")
      .limit(200)
      .get(),
    clinicRef
      .collection("patients")
      .where("createdAt", ">=", startOfIstToday)
      .get(),
    clinicRef
      .collection("payments")
      .where("paymentDate", "==", todayDateIst)
      .get(),
    clinicRef
      .collection("invoices")
      .where("balanceDuePaise", ">", 0)
      .get(),
  ]);

  const todaysApptsDocs = todaysApptsSnap.docs
    .map((d) => d.data() as AppointmentDoc)
    .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));

  const recentOrdersDocs = recentOrdersSnap.docs.map(
    (d) => d.data() as TestOrderDoc
  );

  const todaysPatientIds = new Set<string>();
  for (const d of todaysPatientsSnap.docs) {
    todaysPatientIds.add((d.data() as PatientDoc).id);
  }
  for (const appt of todaysApptsDocs) {
    if (appt.status !== "cancelled" && appt.status !== "no_show") {
      todaysPatientIds.add(appt.patientId);
    }
  }
  for (const order of recentOrdersDocs) {
    if (order.orderDate === todayDateIst) {
      todaysPatientIds.add(order.patientId);
    }
  }

  let testsInProgressCount = 0;
  let reportsPendingVerificationCount = 0;
  let reportsReadyForDeliveryCount = 0;

  for (const order of recentOrdersDocs) {
    for (const testItem of order.tests ?? []) {
      const stillInLab =
        testItem.sampleStatus === "collected" ||
        testItem.sampleStatus === "processing" ||
        (testItem.sampleStatus === "completed" &&
          testItem.resultStatus !== "entered");
      if (stillInLab) {
        testsInProgressCount += 1;
      }
    }

    if (
      order.overallVerificationStatus === "pending_verification" ||
      order.overallVerificationStatus === "reverification_required"
    ) {
      reportsPendingVerificationCount += 1;
    }

    if (
      order.overallVerificationStatus === "verified" &&
      order.deliveryStatus === "ready"
    ) {
      reportsReadyForDeliveryCount += 1;
    }
  }

  let todaysRevenuePaise = 0;
  for (const d of todaysPaymentsSnap.docs) {
    const amt = d.data()?.amountPaise;
    if (typeof amt === "number" && Number.isInteger(amt) && amt > 0) {
      todaysRevenuePaise += amt;
    }
  }

  let outstandingPaymentsPaise = 0;
  for (const d of openInvoicesSnap.docs) {
    const data = d.data();
    if (data?.status === "void") continue;
    const due = data?.balanceDuePaise;
    if (typeof due === "number" && Number.isInteger(due) && due > 0) {
      outstandingPaymentsPaise += due;
    }
  }

  const activeOrders = recentOrdersDocs
    .filter(
      (o) =>
        o.overallSampleStatus !== "completed" ||
        o.overallVerificationStatus !== "verified"
    )
    .slice(0, 8)
    .map(toTestOrderDTOFromDoc);

  return {
    kpis: {
      todayDateIst,
      todaysPatientsCount: todaysPatientIds.size,
      todaysAppointmentsCount: todaysApptsDocs.filter(
        (a) => a.status !== "cancelled"
      ).length,
      testsInProgressCount,
      reportsPendingVerificationCount,
      reportsReadyForDeliveryCount,
      todaysRevenuePaise,
      outstandingPaymentsPaise,
    },
    todaysAppointments: todaysApptsDocs.slice(0, 8).map(toAppointmentDTOFromDoc),
    activeOrders,
  };
}
