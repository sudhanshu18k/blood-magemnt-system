import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SafeUserButton } from "@/components/auth/SafeUserButton";
import { Activity, ShieldAlert } from "lucide-react";
import { GlassCard } from "@/components/glass/GlassCard";
import { StatusPill } from "@/components/glass/StatusPill";
import { FirebaseSetupCard } from "@/components/modules/setup/FirebaseSetupCard";
import { SupportRequestForm } from "@/components/modules/settings/SupportRequestForm";
import { resolveClinicAccessForUi } from "@/lib/auth/tenant-context";

async function ClinicStatusContent() {
  const access = await resolveClinicAccessForUi();

  if (access.state === "unauthenticated") {
    redirect("/sign-in");
  }
  if (access.state === "firebase_unavailable") {
    return (
      <FirebaseSetupCard
        projectId={access.projectId}
        reason={access.message}
      />
    );
  }
  if (access.state === "needs_onboarding") {
    redirect("/onboarding");
  }
  if (access.state === "ready") {
    redirect("/dashboard");
  }

  const { clinic, status } = access;

  return (
    <div className="w-full max-w-2xl space-y-6">
      <GlassCard padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
              <ShieldAlert className="size-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-[#1F1F1F]">
                {clinic.name}
              </h1>
              <p className="text-xs text-[#6B7280]">
                Clinic ID: <span className="font-mono">{clinic.id}</span>
              </p>
            </div>
          </div>
          <StatusPill status={status} />
        </div>

        <p className="text-sm leading-relaxed text-[#6B7280]">
          {status === "pending" &&
            "Your clinic registration has been received and is awaiting platform administrator activation. Once activated, your workspace will unlock automatically."}
          {status === "suspended" &&
            "Access to daily clinic operations is temporarily suspended by the platform administrator."}
          {status === "deactivated" &&
            "This clinic account has been deactivated by the platform administrator."}
        </p>

        {clinic.statusReason ? (
          <div className="rounded-xl border border-amber-200/80 bg-amber-50/80 px-4 py-3 text-sm text-amber-900">
            <strong>Status Note:</strong> {clinic.statusReason}
          </div>
        ) : null}
      </GlassCard>

      <SupportRequestForm />
    </div>
  );
}

export default function ClinicStatusPage() {
  return (
    <div className="flex min-h-screen flex-col px-4 py-8 sm:px-6">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex size-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#6B0F2D] to-[#D6336C] text-white shadow-md shadow-[#6B0F2D]/20">
            <Activity className="size-5" />
          </div>
          <span className="text-lg font-bold text-[#1F1F1F]">LabSync</span>
        </div>
        <SafeUserButton />
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 items-center justify-center py-8">
        <Suspense
          fallback={
            <GlassCard className="h-64 w-full max-w-2xl animate-pulse" />
          }
        >
          <ClinicStatusContent />
        </Suspense>
      </main>
    </div>
  );
}
