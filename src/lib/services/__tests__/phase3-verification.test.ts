import { Timestamp } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";
import { applyTestResultUpdate } from "../order-service";
import {
  assertShareableVerifiedReport,
  buildWhatsAppShareUrl,
  hashShareToken,
} from "../report-service";
import {
  saveTestResultsSchema,
  verifyReportMetadataSchema,
} from "@/lib/validation/report";
import { ConflictError, ForbiddenError } from "@/lib/utils/errors";
import type { TestOrderDoc } from "@/types/domain";

const t0 = Timestamp.fromMillis(1700000000000);
const t1 = Timestamp.fromMillis(1700000100000);

function makeOrder(overrides: Partial<TestOrderDoc> = {}): TestOrderDoc {
  return {
    id: "ord_1",
    orderNumber: "ORD-20270101-0001",
    patientId: "pat_1",
    patientCodeSnapshot: "PAT-00001",
    patientNameSnapshot: "Asha Patil",
    patientMobileSnapshot: "9876543210",
    appointmentId: null,
    visitId: "vis_1",
    referringDoctor: null,
    orderDate: "2027-01-01",
    orderedAt: t0,
    tests: [
      {
        testItemId: "item_cbc",
        catalogTestId: null,
        testName: "CBC",
        sampleBarcode: null,
        sampleStatus: "completed",
        sampleUpdatedAt: t0,
        resultStatus: "pending",
        resultUpdatedAt: null,
        verificationStatus: "not_started",
        parameters: [],
        testComment: null,
      },
      {
        testItemId: "item_hba1c",
        catalogTestId: null,
        testName: "HbA1c",
        sampleBarcode: null,
        sampleStatus: "completed",
        sampleUpdatedAt: t0,
        resultStatus: "entered",
        resultUpdatedAt: t0,
        verificationStatus: "verified",
        parameters: [
          {
            parameterId: "p_1",
            parameterName: "HbA1c",
            resultValue: "5.8",
            unit: "%",
            referenceRange: "4.0 - 5.6",
            comment: null,
          },
        ],
        testComment: null,
      },
    ],
    overallSampleStatus: "completed",
    overallResultStatus: "partial",
    overallVerificationStatus: "not_started",
    latestDraftReportId: null,
    activeVerifiedReportId: null,
    deliveryStatus: "not_ready",
    notes: null,
    resultRevision: 0,
    createdAt: t0,
    updatedAt: t0,
    ...overrides,
  };
}

describe("applyTestResultUpdate & re-verification guard", () => {
  it("enters initial results without flagging reverification when no draft/verified report exists", () => {
    const base = makeOrder({
      tests: [
        {
          ...makeOrder().tests[0]!,
          verificationStatus: "not_started",
        },
      ],
      overallVerificationStatus: "not_started",
    });

    const { updatedOrder, invalidatedPriorVerification } =
      applyTestResultUpdate({
        existing: base,
        input: {
          testItemId: "item_cbc",
          parameters: [
            {
              parameterName: "Hemoglobin",
              resultValue: "13.5",
              unit: "g/dL",
              referenceRange: "12.0 - 15.5",
              comment: "",
            },
          ],
          testComment: "",
        },
        now: t1,
        generateId: () => "param_1",
      });

    expect(invalidatedPriorVerification).toBe(false);
    expect(updatedOrder.overallResultStatus).toBe("entered");
    expect(updatedOrder.overallVerificationStatus).toBe("not_started");
    expect(updatedOrder.resultRevision).toBe(1);
  });

  it("forces reverification across order and clears active reports when editing after verification", () => {
    const verifiedOrder = makeOrder({
      overallResultStatus: "entered",
      overallVerificationStatus: "verified",
      latestDraftReportId: "rep_draft_1",
      activeVerifiedReportId: "rep_verified_1",
      deliveryStatus: "shared_whatsapp",
      resultRevision: 2,
      tests: makeOrder().tests.map((t) => ({
        ...t,
        resultStatus: "entered",
        verificationStatus: "verified",
      })),
    });

    const { updatedOrder, invalidatedPriorVerification } =
      applyTestResultUpdate({
        existing: verifiedOrder,
        input: {
          testItemId: "item_cbc",
          parameters: [
            {
              parameterName: "Hemoglobin",
              resultValue: "14.1",
              unit: "g/dL",
              referenceRange: "12.0 - 15.5",
              comment: "Corrected after repeat run",
            },
          ],
          testComment: "",
        },
        now: t1,
        generateId: () => "param_2",
      });

    expect(invalidatedPriorVerification).toBe(true);
    expect(updatedOrder.overallVerificationStatus).toBe(
      "reverification_required"
    );
    expect(updatedOrder.tests[0]!.verificationStatus).toBe(
      "reverification_required"
    );
    expect(updatedOrder.tests[1]!.verificationStatus).toBe(
      "reverification_required"
    );
    expect(updatedOrder.activeVerifiedReportId).toBeNull();
    expect(updatedOrder.latestDraftReportId).toBeNull();
    expect(updatedOrder.deliveryStatus).toBe("not_ready");
    expect(updatedOrder.resultRevision).toBe(3);
  });
});

describe("report sharing & verification security guards", () => {
  it("blocks sharing draft reports with patients", () => {
    expect(() =>
      assertShareableVerifiedReport(
        {
          kind: "draft",
          status: "draft_pending_verification",
          orderId: "ord_1",
        },
        { id: "ord_1", overallVerificationStatus: "pending_verification" }
      )
    ).toThrow(ForbiddenError);
  });

  it("blocks sharing superseded reports or unverified orders", () => {
    expect(() =>
      assertShareableVerifiedReport(
        { kind: "verified", status: "superseded", orderId: "ord_1" },
        { id: "ord_1", overallVerificationStatus: "reverification_required" }
      )
    ).toThrow(ConflictError);

    expect(() =>
      assertShareableVerifiedReport(
        { kind: "verified", status: "verified", orderId: "ord_1" },
        { id: "ord_1", overallVerificationStatus: "reverification_required" }
      )
    ).toThrow(ConflictError);
  });

  it("allows sharing active verified reports", () => {
    expect(() =>
      assertShareableVerifiedReport(
        { kind: "verified", status: "verified", orderId: "ord_1" },
        { id: "ord_1", overallVerificationStatus: "verified" }
      )
    ).not.toThrow();
  });

  it("hashes share tokens via SHA-256 and formats WhatsApp deep links cleanly", () => {
    const raw = "secret_token_value";
    const hashed = hashShareToken(raw);
    expect(hashed).toHaveLength(64);
    expect(hashed).not.toBe(raw);

    expect(buildWhatsAppShareUrl("9876543210", "Hello")).toBe(
      "https://wa.me/919876543210?text=Hello"
    );
    expect(buildWhatsAppShareUrl(null, "Hello")).toBeNull();
  });

  it("validates reviewer metadata and parameter schemas strictly", () => {
    expect(
      verifyReportMetadataSchema.safeParse({
        orderId: "ord_1",
        reviewerName: "",
        reviewerQualification: "",
        reviewerRegistrationNo: "",
        verifiedDate: "invalid",
        approvalNotes: "",
      }).success
    ).toBe(false);

    expect(
      saveTestResultsSchema.safeParse({
        testItemId: "item_1",
        parameters: [],
        testComment: "",
      }).success
    ).toBe(false);
  });
});
