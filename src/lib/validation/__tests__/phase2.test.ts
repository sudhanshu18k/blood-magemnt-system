import { describe, expect, it } from "vitest";
import { patientFormSchema } from "../patient";
import { createAppointmentSchema } from "../appointment";
import {
  computeOverallResultStatus,
  computeOverallSampleStatus,
  computeOverallVerificationStatus,
  createTestOrderSchema,
  formatOrderNumber,
  formatPatientCode,
  updateSampleStatusSchema,
} from "../order";

describe("patientFormSchema", () => {
  it("allows quick registration with name and 10-digit Indian mobile", () => {
    const res = patientFormSchema.safeParse({
      fullName: "Sunita Sharma",
      hasMobile: true,
      mobile: "+91 98765 43210",
      dateOfBirth: "",
      ageYears: "",
      gender: "",
      address: "",
      referringDoctor: "",
    });
    expect(res.success).toBe(true);
  });

  it("allows patients without mobile numbers when hasMobile is false", () => {
    const res = patientFormSchema.safeParse({
      fullName: "Mohan Rao",
      hasMobile: false,
      mobile: "",
      dateOfBirth: "",
      ageYears: "68",
      gender: "male",
      address: "",
      referringDoctor: "",
    });
    expect(res.success).toBe(true);
  });

  it("rejects invalid mobile when hasMobile is true", () => {
    const res = patientFormSchema.safeParse({
      fullName: "Mohan Rao",
      hasMobile: true,
      mobile: "12345",
      dateOfBirth: "",
      ageYears: "",
      gender: "",
      address: "",
      referringDoctor: "",
    });
    expect(res.success).toBe(false);
  });

  it("accepts optional allergies and medicalNotes during patient creation", () => {
    const res = patientFormSchema.safeParse({
      fullName: "Ramesh Kulkarni",
      hasMobile: true,
      mobile: "9876543210",
      dateOfBirth: "1985-05-12",
      ageYears: "",
      gender: "male",
      address: "Pune, Maharashtra",
      referringDoctor: "Dr. Deshmukh",
      allergies: "Penicillin",
      medicalNotes: "Hypertension since 2020",
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.allergies).toBe("Penicillin");
      expect(res.data.medicalNotes).toBe("Hypertension since 2020");
    }
  });
});

describe("appointment & order validation", () => {
  it("validates scheduled and walk-in appointment payloads", () => {
    const res = createAppointmentSchema.safeParse({
      patientId: "pat_1",
      visitType: "walk_in",
      scheduledDate: "2027-01-01",
      scheduledTime: "10:15",
      notes: "Fasting",
    });
    expect(res.success).toBe(true);
  });

  it("validates multi-test orders and rejects empty test arrays", () => {
    const valid = createTestOrderSchema.safeParse({
      patientId: "pat_1",
      referringDoctor: "Dr. Mehta",
      orderDate: "2027-01-01",
      notes: "",
      tests: [
        { testName: "CBC", initialSampleStatus: "collected" },
        { testName: "HbA1c", initialSampleStatus: "processing" },
      ],
    });
    expect(valid.success).toBe(true);

    const invalid = createTestOrderSchema.safeParse({
      patientId: "pat_1",
      referringDoctor: "",
      orderDate: "2027-01-01",
      notes: "",
      tests: [],
    });
    expect(invalid.success).toBe(false);
  });

  it("requires testItemId or applyToAll when updating sample status", () => {
    expect(
      updateSampleStatusSchema.safeParse({
        sampleStatus: "processing",
      }).success
    ).toBe(false);

    expect(
      updateSampleStatusSchema.safeParse({
        testItemId: "item_1",
        sampleStatus: "completed",
      }).success
    ).toBe(true);
  });
});

describe("order status roll-up computations & code formatters", () => {
  it("computes overall sample status across mixed multi-test states", () => {
    expect(
      computeOverallSampleStatus([
        { sampleStatus: "collected" },
        { sampleStatus: "collected" },
      ])
    ).toBe("collected");

    expect(
      computeOverallSampleStatus([
        { sampleStatus: "collected" },
        { sampleStatus: "completed" },
      ])
    ).toBe("processing");

    expect(
      computeOverallSampleStatus([
        { sampleStatus: "completed" },
        { sampleStatus: "completed" },
      ])
    ).toBe("completed");
  });

  it("computes overall result and verification statuses accurately", () => {
    expect(
      computeOverallResultStatus([
        { resultStatus: "entered" },
        { resultStatus: "pending" },
      ])
    ).toBe("partial");

    expect(
      computeOverallVerificationStatus([
        { verificationStatus: "verified" },
        { verificationStatus: "reverification_required" },
      ])
    ).toBe("reverification_required");

    expect(
      computeOverallVerificationStatus([
        { verificationStatus: "verified" },
        { verificationStatus: "verified" },
      ])
    ).toBe("verified");
  });

  it("formats readable sequential patient and order codes", () => {
    expect(formatPatientCode(42)).toBe("PAT-00042");
    expect(formatOrderNumber("2027-01-01", 7)).toBe("ORD-20270101-0007");
  });
});
