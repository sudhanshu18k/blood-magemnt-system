import { Timestamp } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";
import { evaluateClinicMembership } from "../tenant-context";
import { isAuthorizedSuperAdminRecord } from "../admin-guard";
import {
  ClinicStatusError,
  ForbiddenError,
  OnboardingRequiredError,
} from "@/lib/utils/errors";
import type { ClinicDoc, ClinicMemberDoc, UserAccountDoc } from "@/types/domain";

const now = Timestamp.fromMillis(1700000000000);

function makeClinic(overrides: Partial<ClinicDoc> = {}): ClinicDoc {
  return {
    id: "clinic_a",
    name: "Clinic A",
    address: "Pune",
    contactNumber: "9876543210",
    logoStoragePath: null,
    logoMimeType: null,
    ownerClerkUserId: "user_1",
    status: "active",
    statusReason: null,
    statusUpdatedAt: now,
    statusUpdatedBy: "system",
    subscriptionStatus: "not_configured",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeAccount(overrides: Partial<UserAccountDoc> = {}): UserAccountDoc {
  return {
    clerkUserId: "user_1",
    email: "owner@example.com",
    fullName: "Dr Owner",
    activeClinicId: "clinic_a",
    clinicIds: ["clinic_a"],
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeMember(overrides: Partial<ClinicMemberDoc> = {}): ClinicMemberDoc {
  return {
    clerkUserId: "user_1",
    clinicId: "clinic_a",
    role: "owner",
    status: "active",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("evaluateClinicMembership (strict tenant isolation)", () => {
  it("grants access when user has active membership and active clinic", () => {
    const ctx = evaluateClinicMembership({
      userId: "user_1",
      userAccount: makeAccount(),
      member: makeMember(),
      clinic: makeClinic(),
    });
    expect(ctx.clinicId).toBe("clinic_a");
    expect(ctx.role).toBe("owner");
  });

  it("requires onboarding when user has no activeClinicId", () => {
    expect(() =>
      evaluateClinicMembership({
        userId: "user_1",
        userAccount: null,
        member: null,
        clinic: null,
      })
    ).toThrow(OnboardingRequiredError);

    expect(() =>
      evaluateClinicMembership({
        userId: "user_1",
        userAccount: makeAccount({ activeClinicId: null }),
        member: null,
        clinic: null,
      })
    ).toThrow(OnboardingRequiredError);
  });

  it("rejects mismatched clinic or member records across tenants", () => {
    expect(() =>
      evaluateClinicMembership({
        userId: "user_1",
        userAccount: makeAccount({ activeClinicId: "clinic_a" }),
        member: makeMember({ clinicId: "clinic_b" }),
        clinic: makeClinic({ id: "clinic_a" }),
      })
    ).toThrow(ForbiddenError);

    expect(() =>
      evaluateClinicMembership({
        userId: "user_1",
        userAccount: makeAccount({ activeClinicId: "clinic_a" }),
        member: makeMember({ clerkUserId: "user_other" }),
        clinic: makeClinic({ id: "clinic_a" }),
      })
    ).toThrow(ForbiddenError);
  });

  it("rejects revoked clinic membership", () => {
    expect(() =>
      evaluateClinicMembership({
        userId: "user_1",
        userAccount: makeAccount(),
        member: makeMember({ status: "revoked" }),
        clinic: makeClinic(),
      })
    ).toThrow(ForbiddenError);
  });

  it("blocks pending, suspended, and deactivated clinics unless explicitly allowed", () => {
    for (const status of ["pending", "suspended", "deactivated"] as const) {
      expect(() =>
        evaluateClinicMembership({
          userId: "user_1",
          userAccount: makeAccount(),
          member: makeMember(),
          clinic: makeClinic({ status }),
        })
      ).toThrow(ClinicStatusError);

      const allowed = evaluateClinicMembership({
        userId: "user_1",
        userAccount: makeAccount(),
        member: makeMember(),
        clinic: makeClinic({ status }),
        options: { allowInactiveClinic: true },
      });
      expect(allowed.clinic.status).toBe(status);
    }
  });
});

describe("isAuthorizedSuperAdminRecord", () => {
  it("authorizes active Firestore platform admin or allowlisted user", () => {
    expect(
      isAuthorizedSuperAdminRecord({
        userId: "user_admin",
        allowlist: new Set(["user_admin"]),
        adminRecord: null,
      })
    ).toBe("env_allowlist");

    expect(
      isAuthorizedSuperAdminRecord({
        userId: "user_admin",
        allowlist: new Set(),
        adminRecord: {
          clerkUserId: "user_admin",
          email: "admin@labsync.in",
          name: "Platform Admin",
          status: "active",
          createdAt: now,
          updatedAt: now,
        },
      })
    ).toBe("firestore");
  });

  it("rejects ordinary clinic owners and revoked admins", () => {
    expect(
      isAuthorizedSuperAdminRecord({
        userId: "user_owner",
        allowlist: new Set(["user_admin"]),
        adminRecord: {
          clerkUserId: "user_owner",
          email: "owner@clinic.in",
          name: "Revoked",
          status: "revoked",
          createdAt: now,
          updatedAt: now,
        },
      })
    ).toBeNull();
  });
});
