import { describe, expect, it } from "vitest";
import {
  renderDraftVerificationPdf,
  toWinAnsiSafeText,
} from "../templates/draft-template";
import type { DraftOrderSnapshot } from "@/types/domain";

describe("Draft PDF generator", () => {
  it("normalizes medical Unicode symbols safely for WinAnsi", () => {
    expect(toWinAnsiSafeText("4,500 cells/µL · 37°C — ₹500")).toBe(
      "4,500 cells/uL 37 deg C - INR 500"
    );
  });

  it("generates a valid multi-page %PDF- document even with Unicode units", async () => {
    const snapshot: DraftOrderSnapshot = {
      clinicName: "Arogya Blood Lab",
      clinicAddress: "MG Road, Pune",
      clinicContact: "9876543210",
      orderNumber: "ORD-20270101-0001",
      orderDate: "2027-01-01",
      patientName: "Meena Joshi",
      patientCode: "PAT-00001",
      patientAgeYears: 34,
      patientGender: "female",
      referringDoctor: "Dr. Rao",
      tests: [
        {
          testName: "Complete Blood Count (CBC)",
          testComment: "Sample non-hemolyzed",
          parameters: Array.from({ length: 45 }, (_, idx) => ({
            parameterId: `p_${idx}`,
            parameterName: `Parameter ${idx + 1}`,
            resultValue: `${10 + idx}`,
            unit: "cells/µL",
            referenceRange: "4.0 - 11.0",
            comment: idx === 0 ? "Verified measurement unit µL" : null,
          })),
        },
      ],
    };

    const pdfBytes = await renderDraftVerificationPdf(snapshot, {
      reportVersion: 1,
      generatedAtIso: "2027-01-01T12:00:00.000Z",
    });

    expect(pdfBytes.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(pdfBytes.byteLength).toBeGreaterThan(1500);
  });
});
