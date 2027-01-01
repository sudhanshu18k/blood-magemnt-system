import { describe, expect, it } from "vitest";
import {
  clinicProfileInputSchema,
  supportRequestInputSchema,
} from "../clinic";

describe("clinicProfileInputSchema", () => {
  it("accepts clinic name alone with optional blank address and contact", () => {
    const res = clinicProfileInputSchema.safeParse({
      name: "Arogya Blood Diagnostics",
      address: "",
      contactNumber: "",
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.name).toBe("Arogya Blood Diagnostics");
      expect(res.data.address).toBe("");
      expect(res.data.contactNumber).toBe("");
    }
  });

  it("accepts complete valid Indian clinic details", () => {
    const res = clinicProfileInputSchema.safeParse({
      name: "Arogya Blood Diagnostics",
      address: "12 MG Road, Shivaji Nagar, Pune 411005",
      contactNumber: "+91 98765 43210",
    });

    expect(res.success).toBe(true);
  });

  it("rejects short clinic name or invalid non-empty contact number/address", () => {
    const res = clinicProfileInputSchema.safeParse({
      name: "A",
      address: "123",
      contactNumber: "abc",
    });

    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.issues.length).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("supportRequestInputSchema", () => {
  it("accepts valid support ticket payload", () => {
    const res = supportRequestInputSchema.safeParse({
      subject: "Need help updating clinic logo",
      category: "account",
      message: "Our logo upload returns an error on mobile browser.",
    });
    expect(res.success).toBe(true);
  });

  it("rejects unknown category or short message", () => {
    const res = supportRequestInputSchema.safeParse({
      subject: "Hi",
      category: "unknown",
      message: "help",
    });
    expect(res.success).toBe(false);
  });
});
