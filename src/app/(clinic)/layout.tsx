import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ClinicShell } from "@/components/layout/ClinicShell";
import { GlassCard } from "@/components/glass/GlassCard";
import { resolveClinicAccessForUi } from "@/lib/auth/tenant-context";
import { isFirebaseConfigured } from "@/lib/env";

function ClinicShellSkeleton() {
  return (
    <div className="flex min-h-screen w-full p-6">
      <GlassCard className="h-40 w-full animate-pulse" />
    </div>
  );
}

async function AuthenticatedClinicShell({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  if (!isFirebaseConfigured()) {
    return (
      <div className="mx-auto max-w-2xl p-8">
        <GlassCard className="space-y-2">
          <h1 className="text-lg font-semibold text-slate-900">
            Firebase Configuration Required
          </h1>
          <p className="text-sm text-slate-600">
            Configure your Firebase Admin SDK environment variables in{" "}
            <code>.env.local</code> to load your clinic workspace.
          </p>
        </GlassCard>
      </div>
    );
  }

  const access = await resolveClinicAccessForUi();

  if (access.state === "unauthenticated") {
    redirect("/sign-in");
  }
  if (access.state === "needs_onboarding") {
    redirect("/onboarding");
  }
  if (access.state === "inactive_clinic") {
    redirect("/clinic-status");
  }

  const { clinic } = access.context;
  const logoVersion = clinic.logoUpdatedAt?.toMillis?.()
    ? String(clinic.logoUpdatedAt.toMillis())
    : undefined;

  return (
    <ClinicShell
      clinicName={clinic.name}
      clinicStatus={clinic.status}
      hasLogo={Boolean(clinic.logoStoragePath)}
      logoVersion={logoVersion}
    >
      {children}
    </ClinicShell>
  );
}

export default function ClinicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<ClinicShellSkeleton />}>
      <AuthenticatedClinicShell>{children}</AuthenticatedClinicShell>
    </Suspense>
  );
}
