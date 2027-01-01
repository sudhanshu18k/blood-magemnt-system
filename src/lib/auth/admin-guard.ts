import "server-only";

import { connection } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { isClerkServerConfigured, getSuperAdminAllowlist } from "@/lib/env";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  ConfigurationError,
  ForbiddenError,
  UnauthorizedError,
} from "@/lib/utils/errors";
import type { PlatformAdminDoc } from "@/types/domain";

export interface SuperAdminContext {
  userId: string;
  source: "firestore" | "env_allowlist";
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

  const allowlist = getSuperAdminAllowlist();
  let adminRecord: PlatformAdminDoc | null = null;

  try {
    const snap = await getAdminDb().collection("platformAdmins").doc(userId).get();
    if (snap.exists) {
      adminRecord = snap.data() as PlatformAdminDoc;
    }
  } catch (err) {
    if (!allowlist.has(userId)) {
      throw err;
    }
  }

  const source = isAuthorizedSuperAdminRecord({
    userId,
    allowlist,
    adminRecord,
  });

  if (!source) {
    throw new ForbiddenError("Platform Super Admin access is required.");
  }

  return { userId, source };
}
