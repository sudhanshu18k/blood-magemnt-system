import { describe, expect, it } from "vitest";
import { isFirebaseProvisioningError } from "../errors";

describe("isFirebaseProvisioningError", () => {
  it("detects disabled Cloud Firestore API gRPC code 7 errors", () => {
    expect(
      isFirebaseProvisioningError({
        code: 7,
        message:
          "7 PERMISSION_DENIED: Cloud Firestore API has not been used in project bloodmagement before or it is disabled.",
      })
    ).toBe(true);
  });

  it("detects missing Firestore database or Storage bucket gRPC code 5 errors", () => {
    expect(
      isFirebaseProvisioningError({
        code: 5,
        message: "The database (default) does not exist for project bloodmagement",
      })
    ).toBe(true);
  });

  it("ignores unrelated application errors", () => {
    expect(isFirebaseProvisioningError(new Error("Random network timeout"))).toBe(
      false
    );
    expect(isFirebaseProvisioningError(null)).toBe(false);
  });
});
