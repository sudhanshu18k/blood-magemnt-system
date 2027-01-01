import "server-only";

import {
  cert,
  getApps,
  initializeApp,
  type App,
} from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getStorage, type Storage } from "firebase-admin/storage";
import { getFirebaseEnvConfig } from "@/lib/env";
import { ConfigurationError } from "@/lib/utils/errors";

let cachedApp: App | null = null;
let cachedFirestore: Firestore | null = null;
let cachedStorage: Storage | null = null;

function getFirebaseAdminApp(): App {
  if (cachedApp) {
    return cachedApp;
  }

  const existing = getApps();
  if (existing.length > 0) {
    cachedApp = existing[0]!;
    return cachedApp;
  }

  const config = getFirebaseEnvConfig();
  if (!config) {
    throw new ConfigurationError(
      "Firebase Admin SDK is not configured. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, and FIREBASE_STORAGE_BUCKET."
    );
  }

  cachedApp = initializeApp({
    credential: cert({
      projectId: config.projectId,
      clientEmail: config.clientEmail,
      privateKey: config.privateKey,
    }),
    storageBucket: config.storageBucket,
  });

  return cachedApp;
}

export function getAdminDb(): Firestore {
  if (cachedFirestore) {
    return cachedFirestore;
  }
  const app = getFirebaseAdminApp();
  cachedFirestore = getFirestore(app);
  return cachedFirestore;
}

export function getAdminStorageBucket() {
  if (!cachedStorage) {
    const app = getFirebaseAdminApp();
    cachedStorage = getStorage(app);
  }
  return cachedStorage.bucket();
}
