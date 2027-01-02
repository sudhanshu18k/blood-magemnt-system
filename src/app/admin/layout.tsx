import { Suspense } from "react";
import { redirect } from "next/navigation";
import { GlassCard } from "@/components/glass/GlassCard";
import { ClinicShell } from "@/components/layout/ClinicShell";
import { FirebaseSetupCard } from "@/components/modules/setup/FirebaseSetupCard";
import { resolveSuperAdminForUi } from "@/lib/auth/admin-guard";
import { resolveClinicAccessForUi } from "@/lib/auth/tenant-context";
import { getClinicNotifications } from "@/lib/services/notification-service";

function AdminSkeleton() {
  return (
    <div className="flex min-h-screen w-full p-6">
      <GlassCard className="h-44 w-full animate-pulse" />
    </div>
  );
}

async function AuthenticatedAdminShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const access = await resolveSuperAdminForUi();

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

  if (access.state === "forbidden") {
    redirect("/dashboard");
  }

  // Keep all LabSync clinic navigation + notifications seamlessly available alongside Admin
  const clinicAccess = await resolveClinicAccessForUi();
  if (clinicAccess.state === "ready") {
    const { clinic } = clinicAccess.context;
    const logoVersion = clinic.logoUpdatedAt?.toMillis?.()
      ? String(clinic.logoUpdatedAt.toMillis())
      : undefined;
    const notifications = await getClinicNotifications(clinic.id);

    return (
      <ClinicShell
        clinicName={clinic.name}
        clinicStatus={clinic.status}
        hasLogo={Boolean(clinic.logoStoragePath)}
        logoVersion={logoVersion}
        notifications={notifications}
        isSuperAdmin
      >
        {children}
      </ClinicShell>
    );
  }

  return (
    <ClinicShell
      clinicName={
        clinicAccess.state === "inactive_clinic"
          ? clinicAccess.clinic.name
          : access.user.fullName
      }
      clinicStatus={
        clinicAccess.state === "inactive_clinic"
          ? clinicAccess.status
          : "active"
      }
      hasLogo={false}
      notifications={[]}
      isSuperAdmin
    >
      {children}
    </ClinicShell>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <AuthenticatedAdminShell>{children}</AuthenticatedAdminShell>
    </Suspense>
  );
}
