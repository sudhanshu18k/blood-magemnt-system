import "server-only";

import { renderDraftVerificationPdf } from "@/lib/pdf/templates/draft-template";
import type { ClinicDoc, DraftOrderSnapshot, PatientDoc, TestOrderDoc } from "@/types/domain";

export function buildDraftOrderSnapshot(params: {
  clinic: ClinicDoc;
  patient: PatientDoc | null;
  order: TestOrderDoc;
}): DraftOrderSnapshot {
  const { clinic, patient, order } = params;
  return {
    clinicName: clinic.name,
    clinicAddress: clinic.address,
    clinicContact: clinic.contactNumber,
    orderNumber: order.orderNumber,
    orderDate: order.orderDate,
    patientName: order.patientNameSnapshot,
    patientCode: order.patientCodeSnapshot,
    patientAgeYears: patient?.ageYears ?? null,
    patientGender: patient?.gender ?? null,
    referringDoctor: order.referringDoctor,
    tests: order.tests.map((test) => ({
      testName: test.testName,
      testComment: test.testComment,
      parameters: test.parameters ?? [],
    })),
  };
}

export async function generateDraftPdfBuffer(params: {
  snapshot: DraftOrderSnapshot;
  reportVersion: number;
  generatedAtIso: string;
}): Promise<Buffer> {
  return renderDraftVerificationPdf(params.snapshot, {
    reportVersion: params.reportVersion,
    generatedAtIso: params.generatedAtIso,
  });
}
