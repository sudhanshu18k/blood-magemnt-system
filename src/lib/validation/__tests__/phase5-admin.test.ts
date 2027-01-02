import { Timestamp } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";
import {
  extractVerifiedEmails,
  isAuthorizedSuperAdminByVerifiedEmail,
  isAuthorizedSuperAdminRecord,
} from "@/lib/auth/admin-guard";
import { evaluateClinicMembership } from "@/lib/auth/tenant-context";
import { ClinicStatusError } from "@/lib/utils/errors";
import {
  updateClinicLifecycleSchema,
  updateSupportRequestSchema,
} from "../admin";
import type {
  ClinicDoc,
  ClinicMemberDoc,
  PlatformAdminDoc,
  UserAccountDoc,
} from "@/types/domain";

const now = Timestamp.fromMillis(1700000000000);

describe("Phase 5 Super Admin validation & isolation", () => {
  it("validates clinic lifecycle & subscription updates cleanly", () => {
    expect(
      updateClinicLifecycleSchema.safeParse({
        action: "suspend",
        reason: "Pending KYC",
      }).success
    ).toBe(true);

    expect(
      updateClinicLifecycleSchema.safeParse({
        subscriptionStatus: "trial",
      }).success
    ).toBe(true);

    expect(updateClinicLifecycleSchema.safeParse({}).success).toBe(false);
  });

  it("validates support request triage payloads", () => {
    expect(
      updateSupportRequestSchema.safeParse({
        status: "resolved",
        adminNotes: "Activated clinic after verification.",
      }).success
    ).toBe(true);

    expect(
      updateSupportRequestSchema.safeParse({
        status: "closed",
      }).success
    ).toBe(false);
  });

  it("separates Super Admin access from ordinary clinic owners", () => {
    const activeAdmin: PlatformAdminDoc = {
      clerkUserId: "user_admin",
      email: "admin@labsync.in",
      name: "Platform Admin",
      status: "active",
      createdAt: now,
      updatedAt: now,
    };
    const revokedAdmin: PlatformAdminDoc = {
      ...activeAdmin,
      clerkUserId: "user_revoked",
      status: "revoked",
    };

    expect(
      isAuthorizedSuperAdminRecord({
        userId: "user_admin",
        allowlist: new Set(),
        adminRecord: activeAdmin,
      })
    ).toBe("firestore");

    expect(
      isAuthorizedSuperAdminRecord({
        userId: "user_env_admin",
        allowlist: new Set(["user_env_admin"]),
        adminRecord: null,
      })
    ).toBe("env_allowlist");

    expect(
      isAuthorizedSuperAdminRecord({
        userId: "user_revoked",
        allowlist: new Set(),
        adminRecord: revokedAdmin,
      })
    ).toBeNull();

    expect(
      isAuthorizedSuperAdminRecord({
        userId: "clinic_owner_1",
        allowlist: new Set(["user_admin"]),
        adminRecord: null,
      })
    ).toBeNull();
  });

  it("matches only verified emails for invited Super Admins", () => {
    const verified = extractVerifiedEmails([
      {
        emailAddress: "unverified@example.com",
        verification: { status: "unverified" },
      },
      {
        emailAddress: " Sudhanshu18K@gmail.com ",
        verification: { status: "verified" },
      },
    ]);

    expect(verified).toEqual(["sudhanshu18k@gmail.com"]);

    expect(
      isAuthorizedSuperAdminByVerifiedEmail({
        verifiedEmails: verified,
        emailAllowlist: new Set(),
        activeInviteEmails: new Set(["sudhanshu18k@gmail.com"]),
      })
    ).toEqual({
      matchedEmail: "sudhanshu18k@gmail.com",
      source: "firestore",
    });

    expect(
      isAuthorizedSuperAdminByVerifiedEmail({
        verifiedEmails: extractVerifiedEmails([
          {
            emailAddress: "sudhanshu18k@gmail.com",
            verification: { status: "unverified" },
          },
        ]),
        emailAllowlist: new Set(),
        activeInviteEmails: new Set(["sudhanshu18k@gmail.com"]),
      })
    ).toBeNull();
  });

  it("immediately blocks clinic operations when suspended or deactivated by Super Admin", () => {
    const account: UserAccountDoc = {
      clerkUserId: "user_1",
      email: "owner@clinic.in",
      fullName: "Dr Owner",
      activeClinicId: "clinic_a",
      clinicIds: ["clinic_a"],
      createdAt: now,
      updatedAt: now,
    };
    const member: ClinicMemberDoc = {
      clerkUserId: "user_1",
      clinicId: "clinic_a",
      role: "owner",
      status: "active",
      createdAt: now,
      updatedAt: now,
    };
    const suspendedClinic: ClinicDoc = {
      id: "clinic_a",
      name: "Clinic A",
      address: "Pune",
      contactNumber: "9876543210",
      logoStoragePath: null,
      logoMimeType: null,
      ownerClerkUserId: "user_1",
      status: "suspended",
      statusReason: "Account paused",
      statusUpdatedAt: now,
      statusUpdatedBy: "user_admin",
      subscriptionStatus: "not_configured",
      createdAt: now,
      updatedAt: now,
    };

    expect(() =>
      evaluateClinicMembership({
        userId: "user_1",
        userAccount: account,
        member,
        clinic: suspendedClinic,
      })
    ).toThrow(ClinicStatusError);

    expect(() =>
      evaluateClinicMembership({
        userId: "user_1",
        userAccount: account,
        member,
        clinic: { ...suspendedClinic, status: "deactivated" },
      })
    ).toThrow(ClinicStatusError);
  });
});
