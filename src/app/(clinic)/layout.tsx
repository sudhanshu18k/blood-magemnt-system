import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ClinicShell } from "@/components/layout/ClinicShell";
import { GlassCard } from "@/components/glass/GlassCard";
import { FirebaseSetupCard } from "@/components/modules/setup/FirebaseSetupCard";
import { hasDirectSuperAdminAccess } from "@/lib/auth/admin-guard";
import { resolveClinicAccessForUi } from "@/lib/auth/tenant-context";
import { getMissingFirebaseEnvVars, isFirebaseConfigured } from "@/lib/env";
import { getClinicNotifications } from "@/lib/services/notification-service";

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
      <div className="mx-auto flex min-h-screen max-w-2xl items-center justify-center p-6">
        <FirebaseSetupCard missingKeys={getMissingFirebaseEnvVars()} />
      </div>
    );
  }

  const access = await resolveClinicAccessForUi();

  if (access.state === "unauthenticated") {
    redirect("/sign-in");
  }
  if (access.state === "firebase_unavailable") {
    return (
      <div className="mx-auto flex min-h-screen max-w-2xl items-center justify-center p-6">
        <FirebaseSetupCard
          projectId={access.projectId}
          reason={access.message}
        />
      </div>
    );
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
  const [notifications, isSuperAdmin] = await Promise.all([
    getClinicNotifications(access.context.clinicId),
    hasDirectSuperAdminAccess(access.context.userId),
  ]);

  return (
    <ClinicShell
      clinicName={clinic.name}
      clinicStatus={clinic.status}
      hasLogo={Boolean(clinic.logoStoragePath)}
      logoVersion={logoVersion}
      notifications={notifications}
      isSuperAdmin={isSuperAdmin}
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
