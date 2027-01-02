import "server-only";

export interface FirebaseEnvConfig {
  projectId: string;
  clientEmail: string;
  privateKey: string;
  storageBucket: string;
}

export function getFirebaseEnvConfig(): FirebaseEnvConfig | null {
  const jsonRaw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  const storageBucket = process.env.FIREBASE_STORAGE_BUCKET?.trim() ?? "";

  if (jsonRaw) {
    try {
      const parsed = JSON.parse(jsonRaw) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      if (
        parsed.project_id &&
        parsed.client_email &&
        parsed.private_key &&
        storageBucket
      ) {
        return {
          projectId: parsed.project_id,
          clientEmail: parsed.client_email,
          privateKey: parsed.private_key.replace(/\\n/g, "\n"),
          storageBucket,
        };
      }
    } catch {
      return null;
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();

  if (!projectId || !clientEmail || !privateKey || !storageBucket) {
    return null;
  }

  return {
    projectId,
    clientEmail,
    privateKey,
    storageBucket,
  };
}

export function isFirebaseConfigured(): boolean {
  return getFirebaseEnvConfig() !== null;
}

export function getMissingFirebaseEnvVars(): string[] {
  if (getFirebaseEnvConfig() !== null) {
    return [];
  }
  const missing: string[] = [];
  if (!process.env.FIREBASE_PROJECT_ID?.trim()) {
    missing.push("FIREBASE_PROJECT_ID");
  }
  if (!process.env.FIREBASE_CLIENT_EMAIL?.trim()) {
    missing.push("FIREBASE_CLIENT_EMAIL");
  }
  if (!process.env.FIREBASE_PRIVATE_KEY?.trim()) {
    missing.push("FIREBASE_PRIVATE_KEY");
  }
  if (!process.env.FIREBASE_STORAGE_BUCKET?.trim()) {
    missing.push("FIREBASE_STORAGE_BUCKET");
  }
  return missing;
}

export function isClerkServerConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() &&
      process.env.CLERK_SECRET_KEY?.trim()
  );
}

export function shouldAutoActivateClinics(): boolean {
  const flag = process.env.CLINIC_AUTO_ACTIVATE?.trim().toLowerCase();
  if (flag === "false" || flag === "0") {
    return false;
  }
  return true;
}

export function getSuperAdminAllowlist(): Set<string> {
  const raw = process.env.SUPER_ADMIN_CLERK_USER_IDS ?? "";
  return new Set(
    raw
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean)
  );
}

export function getSuperAdminEmailAllowlist(): Set<string> {
  const raw = process.env.SUPER_ADMIN_EMAILS ?? "";
  return new Set(
    raw
      .split(",")
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean)
  );
}
