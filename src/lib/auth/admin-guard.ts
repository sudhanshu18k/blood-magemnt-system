import "server-only";

import { connection } from "next/server";
import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import { Timestamp } from "firebase-admin/firestore";
import {
  getSuperAdminAllowlist,
  getSuperAdminEmailAllowlist,
  isClerkServerConfigured,
} from "@/lib/env";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  ConfigurationError,
  ForbiddenError,
  isFirebaseProvisioningError,
  UnauthorizedError,
} from "@/lib/utils/errors";
import type { PlatformAdminDoc } from "@/types/domain";

export interface SuperAdminContext {
  userId: string;
  source: "firestore" | "env_allowlist";
}

export interface PlatformAdminInviteDoc {
  email: string;
  status: "active" | "revoked";
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export function extractVerifiedEmails(
  emailAddresses: readonly {
    emailAddress: string;
    verification?: { status?: string | null } | null;
  }[]
): string[] {
  return emailAddresses
    .filter((entry) => entry.verification?.status === "verified")
    .map((entry) => entry.emailAddress.trim().toLowerCase())
    .filter(Boolean);
}

export function isAuthorizedSuperAdminRecord(params: {
  userId: string;
  allowlist: Set<string>;
  adminRecord: PlatformAdminDoc | null;
}): "env_allowlist" | "firestore" | null {
  const { userId, allowlist, adminRecord } = params;
  if (adminRecord && adminRecord.status === "active") {
    return "firestore";
  }
  if (allowlist.has(userId)) {
    return "env_allowlist";
  }
  return null;
}

export function isAuthorizedSuperAdminByVerifiedEmail(params: {
  verifiedEmails: readonly string[];
  emailAllowlist: Set<string>;
  activeInviteEmails: Set<string>;
}): { matchedEmail: string; source: "env_allowlist" | "firestore" } | null {
  for (const email of params.verifiedEmails) {
    const normalized = email.trim().toLowerCase();
    if (!normalized) continue;
    if (params.activeInviteEmails.has(normalized)) {
      return { matchedEmail: normalized, source: "firestore" };
    }
    if (params.emailAllowlist.has(normalized)) {
      return { matchedEmail: normalized, source: "env_allowlist" };
    }
  }
  return null;
}

async function resolveSuperAdminSource(userId: string): Promise<{
  source: "firestore" | "env_allowlist" | null;
  email: string;
  fullName: string;
  hasClinicWorkspace: boolean;
}> {
  const allowlist = getSuperAdminAllowlist();
  const emailAllowlist = getSuperAdminEmailAllowlist();
  const db = getAdminDb();

  let adminRecord: PlatformAdminDoc | null = null;
  let hasClinicWorkspace = false;

  try {
    const [adminSnap, userAccountSnap] = await Promise.all([
      db.collection("platformAdmins").doc(userId).get(),
      db.collection("userAccounts").doc(userId).get(),
    ]);
    if (adminSnap.exists) {
      adminRecord = adminSnap.data() as PlatformAdminDoc;
    }
    if (userAccountSnap.exists) {
      const account = userAccountSnap.data() as {
        activeClinicId?: string | null;
      };
      hasClinicWorkspace = Boolean(account.activeClinicId);
    }
  } catch (err) {
    if (!allowlist.has(userId)) {
      throw err;
    }
  }

  let directSource = isAuthorizedSuperAdminRecord({
    userId,
    allowlist,
    adminRecord,
  });

  const user = await currentUser();
  const primaryEmail =
    user?.primaryEmailAddress?.emailAddress ??
    user?.emailAddresses[0]?.emailAddress ??
    "";
  const fullName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
    user?.username ||
    primaryEmail ||
    "Super Admin";

  if (!directSource && adminRecord?.status !== "revoked" && user) {
    const verifiedEmails = extractVerifiedEmails(user.emailAddresses ?? []);
    if (verifiedEmails.length > 0) {
      const activeInviteEmails = new Set<string>();
      const inviteRefs = verifiedEmails.map((em) =>
        db.collection("platformAdminInvites").doc(em)
      );
      const inviteSnaps = await db.getAll(...inviteRefs);
      for (const snap of inviteSnaps) {
        if (snap.exists) {
          const invite = snap.data() as PlatformAdminInviteDoc;
          if (invite.status === "active") {
            activeInviteEmails.add(invite.email.trim().toLowerCase());
          }
        }
      }

      const emailMatch = isAuthorizedSuperAdminByVerifiedEmail({
        verifiedEmails,
        emailAllowlist,
        activeInviteEmails,
      });

      if (emailMatch) {
        // Bind verified Clerk User ID into platformAdmins on first admin login
        const now = Timestamp.now();
        await db
          .collection("platformAdmins")
          .doc(userId)
          .set(
            {
              clerkUserId: userId,
              email: emailMatch.matchedEmail,
              name: fullName,
              status: "active",
              createdAt: now,
              updatedAt: now,
            },
            { merge: true }
          );
        directSource = "firestore";
      }
    }
  }

  return {
    source: directSource,
    email: primaryEmail,
    fullName,
    hasClinicWorkspace,
  };
}

export async function requireSuperAdmin(): Promise<SuperAdminContext> {
  await connection();
  if (!isClerkServerConfigured()) {
    throw new ConfigurationError(
      "Clerk authentication keys are missing from environment."
    );
  }
  const { userId } = await auth();
  if (!userId) {
    throw new UnauthorizedError();
  }

  const resolved = await resolveSuperAdminSource(userId);
  if (!resolved.source) {
    throw new ForbiddenError("Platform Super Admin access is required.");
  }

  return { userId, source: resolved.source };
}

export async function requireSuperAdminOrRedirect(): Promise<SuperAdminContext> {
  try {
    return await requireSuperAdmin();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      redirect("/sign-in");
    }
    if (err instanceof ForbiddenError) {
      redirect("/dashboard");
    }
    throw err;
  }
}

/**
 * Fast, single-Firestore-read check for rendering the Admin sidebar entry cleanly
 * without invoking an external Clerk currentUser() call on every clinic navigation.
 */
export async function hasDirectSuperAdminAccess(
  userId: string
): Promise<boolean> {
  if (getSuperAdminAllowlist().has(userId)) {
    return true;
  }
  try {
    const snap = await getAdminDb()
      .collection("platformAdmins")
      .doc(userId)
      .get();
    if (!snap.exists) {
      return false;
    }
    const doc = snap.data() as PlatformAdminDoc;
    return doc.status === "active";
  } catch {
    return false;
  }
}

export async function checkCurrentUserIsSuperAdmin(
  userId: string
): Promise<boolean> {
  try {
    const resolved = await resolveSuperAdminSource(userId);
    return Boolean(resolved.source);
  } catch {
    return false;
  }
}

export async function resolveSuperAdminForUi(): Promise<
  | { state: "unauthenticated" }
  | { state: "firebase_unavailable"; projectId: string; message: string }
  | { state: "forbidden"; userId: string; email: string }
  | {
      state: "authorized";
      context: SuperAdminContext;
      user: {
        userId: string;
        email: string;
        fullName: string;
        hasClinicWorkspace: boolean;
      };
    }
> {
  await connection();
  if (!isClerkServerConfigured()) {
    return { state: "unauthenticated" };
  }
  const { userId } = await auth();
  if (!userId) {
    return { state: "unauthenticated" };
  }

  try {
    const resolved = await resolveSuperAdminSource(userId);
    if (!resolved.source) {
      return { state: "forbidden", userId, email: resolved.email };
    }
    return {
      state: "authorized",
      context: { userId, source: resolved.source },
      user: {
        userId,
        email: resolved.email,
        fullName: resolved.fullName,
        hasClinicWorkspace: resolved.hasClinicWorkspace,
      },
    };
  } catch (err) {
    if (err instanceof ConfigurationError || isFirebaseProvisioningError(err)) {
      return {
        state: "firebase_unavailable",
        projectId: process.env.FIREBASE_PROJECT_ID?.trim() || "your-project",
        message:
          err instanceof Error
            ? err.message
            : "Firebase backend is unavailable.",
      };
    }
    throw err;
  }
}
