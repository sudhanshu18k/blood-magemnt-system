import { NextResponse } from "next/server";
import { isClerkServerConfigured, isFirebaseConfigured } from "@/lib/env";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "labsync",
    timestamp: new Date().toISOString(),
    integrations: {
      clerkConfigured: isClerkServerConfigured(),
      firebaseConfigured: isFirebaseConfigured(),
    },
  });
}
