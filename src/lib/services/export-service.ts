import "server-only";

import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { downloadPrivateStorageObject } from "@/lib/firebase/storage";
import { generateDraftPdfBuffer } from "@/lib/pdf/draft-generator";
import { toInvoiceDTO, toPaymentDTO } from "@/lib/services/billing-service";
import { toClinicSettingsDTO } from "@/lib/services/clinic-service";
import {
  toInventoryItemDTO,
  toStockAdjustmentDTO,
} from "@/lib/services/inventory-service";
import {
  toAppointmentDTOFromDoc,
  toPatientDTO,
  toTestOrderDTOFromDoc,
} from "@/lib/services/patient-service";
import { toReportDTO } from "@/lib/services/report-service";
import { toSafeCsv } from "@/lib/utils/csv";
import { getTodayIstDateString } from "@/lib/utils/date";
import { createZipArchive, type ZipArchiveEntryInput } from "@/lib/utils/zip";
import type {
  AppointmentDoc,
  ClinicDoc,
  ClinicExportCountsDTO,
  ClinicExportJobDTO,
  InventoryItemDoc,
  InvoiceDoc,
  PatientDoc,
  PaymentDoc,
  ReportDoc,
  StockAdjustmentDoc,
  TestOrderDoc,
} from "@/types/domain";

interface ExportJobDoc {
  id: string;
  requestedByUserId: string;
  status: "ready";
  fileName: string;
  zipSizeBytes: number;
  counts: ClinicExportCountsDTO;
  skippedStorageFilesCount: number;
  createdAt: Timestamp;
}

function toExportJobDTO(doc: ExportJobDoc): ClinicExportJobDTO {
  return {
    id: doc.id,
    requestedByUserId: doc.requestedByUserId,
    status: doc.status,
    fileName: doc.fileName,
    zipSizeBytes: doc.zipSizeBytes,
    counts: doc.counts,
    skippedStorageFilesCount: doc.skippedStorageFilesCount ?? 0,
    createdAtIso: doc.createdAt.toDate().toISOString(),
  };
}

function slugifyClinicName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return slug || "clinic";
}

export async function getClinicExportOverview(clinicId: string): Promise<{
  counts: ClinicExportCountsDTO;
  recentExports: ClinicExportJobDTO[];
}> {
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);

  const [
    patientsCountSnap,
    appointmentsCountSnap,
    ordersSnap,
    reportsSnap,
    invoicesCountSnap,
    paymentsCountSnap,
    inventoryCountSnap,
    exportJobsSnap,
  ] = await Promise.all([
    clinicRef.collection("patients").count().get(),
    clinicRef.collection("appointments").count().get(),
    clinicRef.collection("testOrders").get(),
    clinicRef.collection("reports").get(),
    clinicRef.collection("invoices").count().get(),
    clinicRef.collection("payments").count().get(),
    clinicRef.collection("inventoryItems").count().get(),
    clinicRef
      .collection("exportJobs")
      .orderBy("createdAt", "desc")
      .limit(10)
      .get(),
  ]);

  let testResultsCount = 0;
  for (const d of ordersSnap.docs) {
    const order = d.data() as TestOrderDoc;
    for (const t of order.tests ?? []) {
      testResultsCount += t.parameters?.length ?? 0;
    }
  }

  let draftReportsCount = 0;
  let verifiedReportsCount = 0;
  for (const d of reportsSnap.docs) {
    const rep = d.data() as ReportDoc;
    if (rep.kind === "draft") {
      draftReportsCount += 1;
    } else if (rep.kind === "verified") {
      verifiedReportsCount += 1;
    }
  }

  return {
    counts: {
      patients: patientsCountSnap.data().count,
      appointments: appointmentsCountSnap.data().count,
      testOrders: ordersSnap.size,
      testResults: testResultsCount,
      draftReports: draftReportsCount,
      verifiedReports: verifiedReportsCount,
      invoices: invoicesCountSnap.data().count,
      payments: paymentsCountSnap.data().count,
      inventoryItems: inventoryCountSnap.data().count,
    },
    recentExports: exportJobsSnap.docs.map((d) =>
      toExportJobDTO(d.data() as ExportJobDoc)
    ),
  };
}

export async function generateClinicExportZip(params: {
  clinic: ClinicDoc;
  actorUserId: string;
}): Promise<{
  zipBuffer: Buffer;
  fileName: string;
  job: ClinicExportJobDTO;
  skippedStorageFiles: string[];
}> {
  const { clinic, actorUserId } = params;
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinic.id);

  // Strict path-anchored tenant queries under clinics/{clinicId} ONLY
  const [
    patientsSnap,
    appointmentsSnap,
    ordersSnap,
    reportsSnap,
    invoicesSnap,
    paymentsSnap,
    inventorySnap,
    adjustmentsSnap,
  ] = await Promise.all([
    clinicRef.collection("patients").get(),
    clinicRef.collection("appointments").get(),
    clinicRef.collection("testOrders").get(),
    clinicRef.collection("reports").get(),
    clinicRef.collection("invoices").get(),
    clinicRef.collection("payments").get(),
    clinicRef.collection("inventoryItems").get(),
    clinicRef.collection("stockAdjustments").get(),
  ]);

  const settings = toClinicSettingsDTO(clinic);
  const patients = patientsSnap.docs
    .map((d) => toPatientDTO(d.data() as PatientDoc))
    .sort((a, b) => a.patientCode.localeCompare(b.patientCode));
  const appointments = appointmentsSnap.docs
    .map((d) => toAppointmentDTOFromDoc(d.data() as AppointmentDoc))
    .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
  const orders = ordersSnap.docs
    .map((d) => toTestOrderDTOFromDoc(d.data() as TestOrderDoc))
    .sort((a, b) => a.orderNumber.localeCompare(b.orderNumber));
  const reportDocs = reportsSnap.docs
    .map((d) => d.data() as ReportDoc)
    .sort((a, b) => a.createdAt.toMillis() - b.createdAt.toMillis());
  const reports = reportDocs.map(toReportDTO);
  const invoices = invoicesSnap.docs
    .map((d) => toInvoiceDTO(d.data() as InvoiceDoc))
    .sort((a, b) => a.invoiceNumber.localeCompare(b.invoiceNumber));
  const payments = paymentsSnap.docs
    .map((d) => toPaymentDTO(d.data() as PaymentDoc))
    .sort((a, b) => a.receiptNumber.localeCompare(b.receiptNumber));
  const inventoryItems = inventorySnap.docs
    .map((d) => toInventoryItemDTO(d.data() as InventoryItemDoc))
    .sort((a, b) => a.name.localeCompare(b.name));
  const stockAdjustments = adjustmentsSnap.docs
    .map((d) => toStockAdjustmentDTO(d.data() as StockAdjustmentDoc))
    .sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));

  // Flatten test results from order items for structured JSON & CSV portability
  const testResults: {
    orderId: string;
    orderNumber: string;
    orderDate: string;
    patientId: string;
    patientCode: string;
    patientName: string;
    testItemId: string;
    testName: string;
    sampleStatus: string;
    resultStatus: string;
    verificationStatus: string;
    parameterId: string;
    parameterName: string;
    resultValue: string;
    unit: string;
    referenceRange: string;
    comment: string;
    testComment: string;
  }[] = [];

  for (const order of orders) {
    for (const test of order.tests) {
      if (test.parameters.length === 0) {
        testResults.push({
          orderId: order.id,
          orderNumber: order.orderNumber,
          orderDate: order.orderDate,
          patientId: order.patientId,
          patientCode: order.patientCodeSnapshot,
          patientName: order.patientNameSnapshot,
          testItemId: test.testItemId,
          testName: test.testName,
          sampleStatus: test.sampleStatus,
          resultStatus: test.resultStatus,
          verificationStatus: test.verificationStatus,
          parameterId: "",
          parameterName: "",
          resultValue: "",
          unit: "",
          referenceRange: "",
          comment: "",
          testComment: test.testComment ?? "",
        });
      } else {
        for (const param of test.parameters) {
          testResults.push({
            orderId: order.id,
            orderNumber: order.orderNumber,
            orderDate: order.orderDate,
            patientId: order.patientId,
            patientCode: order.patientCodeSnapshot,
            patientName: order.patientNameSnapshot,
            testItemId: test.testItemId,
            testName: test.testName,
            sampleStatus: test.sampleStatus,
            resultStatus: test.resultStatus,
            verificationStatus: test.verificationStatus,
            parameterId: param.parameterId,
            parameterName: param.parameterName,
            resultValue: param.resultValue,
            unit: param.unit,
            referenceRange: param.referenceRange,
            comment: param.comment ?? "",
            testComment: test.testComment ?? "",
          });
        }
      }
    }
  }

  const entries: ZipArchiveEntryInput[] = [];
  const skippedStorageFiles: string[] = [];

  // 1. Structured JSON Exports
  entries.push(
    {
      path: "json/clinic-settings.json",
      content: JSON.stringify(settings, null, 2),
      compression: "deflate",
    },
    {
      path: "json/patients.json",
      content: JSON.stringify(patients, null, 2),
      compression: "deflate",
    },
    {
      path: "json/appointments.json",
      content: JSON.stringify(appointments, null, 2),
      compression: "deflate",
    },
    {
      path: "json/test-orders.json",
      content: JSON.stringify(orders, null, 2),
      compression: "deflate",
    },
    {
      path: "json/test-results.json",
      content: JSON.stringify(testResults, null, 2),
      compression: "deflate",
    },
    {
      path: "json/reports-metadata.json",
      content: JSON.stringify(reports, null, 2),
      compression: "deflate",
    },
    {
      path: "json/invoices.json",
      content: JSON.stringify(invoices, null, 2),
      compression: "deflate",
    },
    {
      path: "json/payments.json",
      content: JSON.stringify(payments, null, 2),
      compression: "deflate",
    },
    {
      path: "json/inventory.json",
      content: JSON.stringify(inventoryItems, null, 2),
      compression: "deflate",
    },
    {
      path: "json/stock-adjustments.json",
      content: JSON.stringify(stockAdjustments, null, 2),
      compression: "deflate",
    }
  );

  // 2. Formula-Injection-Safe CSV Exports
  entries.push(
    {
      path: "csv/patients.csv",
      content: toSafeCsv(
        [
          "id",
          "patientCode",
          "fullName",
          "hasMobile",
          "mobileNormalized",
          "dateOfBirth",
          "ageYears",
          "gender",
          "address",
          "referringDoctor",
          "allergies",
          "currentMedications",
          "medicalNotes",
          "totalOutstandingPaise",
          "lastVisitIso",
          "createdAtIso",
        ],
        patients
      ),
      compression: "deflate",
    },
    {
      path: "csv/appointments.csv",
      content: toSafeCsv(
        [
          "id",
          "patientId",
          "patientCodeSnapshot",
          "patientNameSnapshot",
          "patientMobileSnapshot",
          "visitType",
          "scheduledDate",
          "scheduledTime",
          "status",
          "convertedOrderId",
          "notes",
          "createdAtIso",
        ],
        appointments
      ),
      compression: "deflate",
    },
    {
      path: "csv/test-orders.csv",
      content: toSafeCsv(
        [
          "id",
          "orderNumber",
          "patientId",
          "patientCodeSnapshot",
          "patientNameSnapshot",
          "referringDoctor",
          "orderDate",
          "testNames",
          "overallSampleStatus",
          "overallResultStatus",
          "overallVerificationStatus",
          "deliveryStatus",
          "resultRevision",
          "notes",
          "createdAtIso",
        ],
        orders.map((o) => ({
          ...o,
          testNames: o.tests.map((t) => t.testName).join("; "),
        }))
      ),
      compression: "deflate",
    },
    {
      path: "csv/test-results.csv",
      content: toSafeCsv(
        [
          "orderNumber",
          "orderDate",
          "patientCode",
          "patientName",
          "testName",
          "sampleStatus",
          "resultStatus",
          "verificationStatus",
          "parameterName",
          "resultValue",
          "unit",
          "referenceRange",
          "comment",
          "testComment",
        ],
        testResults
      ),
      compression: "deflate",
    },
    {
      path: "csv/reports-metadata.csv",
      content: toSafeCsv(
        [
          "id",
          "orderNumberSnapshot",
          "patientNameSnapshot",
          "kind",
          "status",
          "version",
          "fileName",
          "reviewerName",
          "reviewerQualification",
          "verifiedDate",
          "supersededReason",
          "createdAtIso",
        ],
        reports.map((r) => ({
          id: r.id,
          orderNumberSnapshot: r.orderNumberSnapshot,
          patientNameSnapshot: r.patientNameSnapshot,
          kind: r.kind,
          status: r.status,
          version: r.version,
          fileName: r.fileName,
          reviewerName: r.verification?.reviewerName ?? "",
          reviewerQualification: r.verification?.reviewerQualification ?? "",
          verifiedDate: r.verification?.verifiedDate ?? "",
          supersededReason: r.supersededReason ?? "",
          createdAtIso: r.createdAtIso,
        }))
      ),
      compression: "deflate",
    },
    {
      path: "csv/invoices.csv",
      content: toSafeCsv(
        [
          "id",
          "invoiceNumber",
          "invoiceDate",
          "patientCodeSnapshot",
          "patientNameSnapshot",
          "orderNumberSnapshot",
          "subtotalPaise",
          "discountPaise",
          "netAmountPaise",
          "paidAmountPaise",
          "balanceDuePaise",
          "status",
          "notes",
          "createdAtIso",
        ],
        invoices
      ),
      compression: "deflate",
    },
    {
      path: "csv/payments.csv",
      content: toSafeCsv(
        [
          "id",
          "receiptNumber",
          "invoiceNumberSnapshot",
          "patientNameSnapshot",
          "amountPaise",
          "method",
          "upiReference",
          "paymentDate",
          "notes",
          "recordedByUserId",
          "createdAtIso",
        ],
        payments
      ),
      compression: "deflate",
    },
    {
      path: "csv/inventory.csv",
      content: toSafeCsv(
        [
          "id",
          "name",
          "category",
          "unit",
          "availableQuantity",
          "minimumStockQuantity",
          "isLowStock",
          "notes",
          "updatedAtIso",
        ],
        inventoryItems
      ),
      compression: "deflate",
    },
    {
      path: "csv/stock-adjustments.csv",
      content: toSafeCsv(
        [
          "id",
          "itemNameSnapshot",
          "delta",
          "previousQuantity",
          "newQuantity",
          "reason",
          "adjustedByUserId",
          "createdAtIso",
        ],
        stockAdjustments
      ),
      compression: "deflate",
    }
  );

  // 3. Original PDFs (Draft PDFs & Verified Final PDFs + Approval Evidence)
  let draftReportsCount = 0;
  let verifiedReportsCount = 0;

  for (const rep of reportDocs) {
    if (rep.kind === "draft") {
      draftReportsCount += 1;
      const targetPath = `pdfs/drafts/${rep.orderNumberSnapshot}-v${rep.version}-${rep.id}.pdf`;
      try {
        if (rep.storageMode === "firebase_storage" && rep.storagePath) {
          const pdfBytes = await downloadPrivateStorageObject(rep.storagePath);
          entries.push({ path: targetPath, content: pdfBytes, compression: "store" });
        } else if (rep.draftSnapshot) {
          const pdfBytes = await generateDraftPdfBuffer({
            snapshot: rep.draftSnapshot,
            reportVersion: rep.version,
            generatedAtIso: rep.createdAt.toDate().toISOString(),
          });
          entries.push({ path: targetPath, content: pdfBytes, compression: "store" });
        }
      } catch {
        skippedStorageFiles.push(targetPath);
      }
    } else if (rep.kind === "verified") {
      verifiedReportsCount += 1;
      const targetPath = `pdfs/verified/${rep.orderNumberSnapshot}-v${rep.version}-${rep.id}.pdf`;
      if (rep.storagePath) {
        try {
          const pdfBytes = await downloadPrivateStorageObject(rep.storagePath);
          entries.push({ path: targetPath, content: pdfBytes, compression: "store" });
        } catch {
          skippedStorageFiles.push(targetPath);
        }
      }

      if (rep.verification?.evidenceStoragePath) {
        const ext =
          rep.verification.evidenceMimeType === "image/png"
            ? "png"
            : rep.verification.evidenceMimeType === "image/jpeg"
              ? "jpg"
              : "pdf";
        const evidencePath = `pdfs/evidence/${rep.orderNumberSnapshot}-v${rep.version}-${rep.id}.${ext}`;
        try {
          const evBytes = await downloadPrivateStorageObject(
            rep.verification.evidenceStoragePath
          );
          entries.push({
            path: evidencePath,
            content: evBytes,
            compression: "store",
          });
        } catch {
          skippedStorageFiles.push(evidencePath);
        }
      }
    }
  }

  // 4. Clinic Logo (if present in private storage)
  if (clinic.logoStoragePath && clinic.logoMimeType) {
    const ext =
      clinic.logoMimeType === "image/png"
        ? "png"
        : clinic.logoMimeType === "image/webp"
          ? "webp"
          : "jpg";
    const logoZipPath = `branding/clinic-logo.${ext}`;
    try {
      const logoBytes = await downloadPrivateStorageObject(clinic.logoStoragePath);
      entries.push({
        path: logoZipPath,
        content: logoBytes,
        compression: "store",
      });
    } catch {
      skippedStorageFiles.push(logoZipPath);
    }
  }

  const counts: ClinicExportCountsDTO = {
    patients: patients.length,
    appointments: appointments.length,
    testOrders: orders.length,
    testResults: testResults.reduce(
      (sum, row) => sum + (row.parameterName ? 1 : 0),
      0
    ),
    draftReports: draftReportsCount,
    verifiedReports: verifiedReportsCount,
    invoices: invoices.length,
    payments: payments.length,
    inventoryItems: inventoryItems.length,
  };

  const dateIst = getTodayIstDateString();
  const fileName = `labsync-export-${slugifyClinicName(clinic.name)}-${dateIst}.zip`;

  entries.unshift({
    path: "README-manifest.json",
    content: JSON.stringify(
      {
        platform: "LabSync",
        clinicId: clinic.id,
        clinicName: clinic.name,
        exportedByUserId: actorUserId,
        exportedAtIso: new Date().toISOString(),
        exportedDateIst: dateIst,
        fileName,
        counts,
        skippedStorageFiles,
      },
      null,
      2
    ),
    compression: "deflate",
  });

  const zipBuffer = createZipArchive(entries);

  // Record export job & immutable audit logs
  const now = Timestamp.now();
  const jobRef = clinicRef.collection("exportJobs").doc();
  const jobDoc: ExportJobDoc = {
    id: jobRef.id,
    requestedByUserId: actorUserId,
    status: "ready",
    fileName,
    zipSizeBytes: zipBuffer.byteLength,
    counts,
    skippedStorageFilesCount: skippedStorageFiles.length,
    createdAt: now,
  };

  await db.runTransaction(async (tx) => {
    tx.set(jobRef, jobDoc);

    const clinicAuditRef = clinicRef.collection("auditLogs").doc();
    tx.set(clinicAuditRef, {
      id: clinicAuditRef.id,
      actorUserId,
      entityType: "export",
      entityId: jobRef.id,
      action: "export.completed",
      metadata: {
        fileName,
        zipSizeBytes: zipBuffer.byteLength,
        patientsCount: counts.patients,
        ordersCount: counts.testOrders,
      },
      createdAt: now,
    });

    const platformAuditRef = db.collection("platformAuditLogs").doc();
    tx.set(platformAuditRef, {
      id: platformAuditRef.id,
      actorUserId,
      actorType: "clinic_owner",
      clinicId: clinic.id,
      action: "export.requested",
      details: {
        exportJobId: jobRef.id,
        zipSizeBytes: zipBuffer.byteLength,
      },
      createdAt: now,
    });
  });

  return {
    zipBuffer,
    fileName,
    job: toExportJobDTO(jobDoc),
    skippedStorageFiles,
  };
}
