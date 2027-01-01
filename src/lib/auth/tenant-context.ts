import "server-only";

import { connection } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";
import { isClerkServerConfigured } from "@/lib/env";
import { getAdminDb } from "@/lib/firebase/admin";
import { ensureClinicForAuthenticatedUser } from "@/lib/services/clinic-service";
import {
  ClinicStatusError,
  ConfigurationError,
  ForbiddenError,
  isFirebaseProvisioningError,
  OnboardingRequiredError,
  UnauthorizedError,
} from "@/lib/utils/errors";
import type {
  ClinicDoc,
  ClinicMemberDoc,
  ClinicMemberRole,
  ClinicStatus,
  UserAccountDoc,
} from "@/types/domain";

export interface AuthenticatedClinicContext {
  userId: string;
  clinicId: string;
  role: ClinicMemberRole;
  clinic: ClinicDoc;
}

export type ClinicAccessOptions = {
  /**
   * Allow clinics whose status is not yet active (e.g., pending/suspended)
   * when reading the status screen or submitting support requests.
   */
  allowInactiveClinic?: boolean;
};

/**
 * Pure server-side verification helper so tenant isolation invariants
 * can be exhaustively unit-tested without mocking the entire Firebase runtime.
 */
export function evaluateClinicMembership(params: {
  userId: string;
  userAccount: UserAccountDoc | null;
  member: ClinicMemberDoc | null;
  clinic: ClinicDoc | null;
  options?: ClinicAccessOptions;
}): AuthenticatedClinicContext {
  const { userId, userAccount, member, clinic, options } = params;

  if (!userAccount || !userAccount.activeClinicId) {
    throw new OnboardingRequiredError();
  }

  const clinicId = userAccount.activeClinicId;

  if (!clinic || clinic.id !== clinicId) {
    throw new ForbiddenError("Clinic record could not be verified.");
  }

  if (!member || member.clinicId !== clinicId || member.clerkUserId !== userId) {
    throw new ForbiddenError("You are not a member of this clinic.");
  }

  if (member.status !== "active") {
    throw new ForbiddenError("Your clinic membership is not active.");
  }

  if (!options?.allowInactiveClinic && clinic.status !== "active") {
    throw new ClinicStatusError(clinic.status, clinic.statusReason);
  }

  return {
    userId,
    clinicId,
    role: member.role,
    clinic,
  };
}

export async function requireAuthenticatedUser(): Promise<{
  userId: string;
  email: string;
  fullName: string;
}> {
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

  const user = await currentUser();
  const primaryEmail =
    user?.primaryEmailAddress?.emailAddress ??
    user?.emailAddresses[0]?.emailAddress ??
    "";
  const fullName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
    user?.username ||
    primaryEmail ||
    "Clinic Owner";

  return { userId, email: primaryEmail, fullName };
}

/**
 * Strictly resolves the active clinic from the authenticated Clerk session and Firestore
 * membership records. Never accepts or trusts a client-supplied clinicId.
 */
export async function requireClinicContext(
  options?: ClinicAccessOptions
): Promise<AuthenticatedClinicContext> {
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

  const db = getAdminDb();
  let userAccountSnap = await db.collection("userAccounts").doc(userId).get();
  let userAccount = userAccountSnap.exists
    ? (userAccountSnap.data() as UserAccountDoc)
    : null;

  if (!userAccount?.activeClinicId) {
    const user = await currentUser();
    const primaryEmail =
      user?.primaryEmailAddress?.emailAddress ??
      user?.emailAddresses[0]?.emailAddress ??
      "";
    const fullName =
      [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
      user?.username ||
      primaryEmail ||
      "Clinic Owner";

    await ensureClinicForAuthenticatedUser({
      userId,
      email: primaryEmail,
      fullName,
    });

    userAccountSnap = await db.collection("userAccounts").doc(userId).get();
    userAccount = userAccountSnap.exists
      ? (userAccountSnap.data() as UserAccountDoc)
      : null;
  }

  if (!userAccount?.activeClinicId) {
    throw new OnboardingRequiredError();
  }

  const clinicRef = db.collection("clinics").doc(userAccount.activeClinicId);
  const memberRef = clinicRef.collection("members").doc(userId);

  const [clinicSnap, memberSnap] = await Promise.all([
    clinicRef.get(),
    memberRef.get(),
  ]);

  const clinic = clinicSnap.exists ? (clinicSnap.data() as ClinicDoc) : null;
  const member = memberSnap.exists ? (memberSnap.data() as ClinicMemberDoc) : null;

  return evaluateClinicMembership({
    userId,
    userAccount,
    member,
    clinic,
    options,
  });
}

export async function resolveClinicAccessForUi(): Promise<
  | { state: "unauthenticated" }
  | { state: "firebase_unavailable"; projectId: string; message: string }
  | { state: "needs_onboarding"; userId: string }
  | { state: "inactive_clinic"; clinic: ClinicDoc; status: ClinicStatus }
  | { state: "ready"; context: AuthenticatedClinicContext }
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
    const context = await requireClinicContext({ allowInactiveClinic: true });
    if (context.clinic.status !== "active") {
      return {
        state: "inactive_clinic",
        clinic: context.clinic,
        status: context.clinic.status,
      };
    }
    return { state: "ready", context };
  } catch (err) {
    if (err instanceof OnboardingRequiredError) {
      return { state: "needs_onboarding", userId };
    }
    if (err instanceof ConfigurationError || isFirebaseProvisioningError(err)) {
      const projectId =
        process.env.FIREBASE_PROJECT_ID?.trim() || "your-project";
      return {
        state: "firebase_unavailable",
        projectId,
        message:
          err instanceof Error
            ? err.message
            : "Firebase Firestore or Storage is not enabled yet.",
      };
    }
    throw err;
  }
}
