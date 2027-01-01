import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Activity } from "lucide-react";
import { SafeUserButton } from "@/components/auth/SafeUserButton";
import { GlassCard } from "@/components/glass/GlassCard";
import { FirebaseSetupCard } from "@/components/modules/setup/FirebaseSetupCard";
import { resolveClinicAccessForUi } from "@/lib/auth/tenant-context";
import { getMissingFirebaseEnvVars, isFirebaseConfigured } from "@/lib/env";

async function AutoProvisionRedirect() {
  await connection();
  if (!isFirebaseConfigured()) {
    return <FirebaseSetupCard missingKeys={getMissingFirebaseEnvVars()} />;
  }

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
  if (access.state === "inactive_clinic") {
    redirect("/clinic-status");
  }

  redirect("/dashboard");
}

export default function OnboardingPage() {
  return (
    <div className="flex min-h-screen flex-col px-4 py-8 sm:px-6">
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex size-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#6B0F2D] to-[#D6336C] text-white shadow-md shadow-[#6B0F2D]/20">
            <Activity className="size-5" />
          </div>
          <div>
            <span className="text-lg font-bold text-[#1F1F1F]">LabSync</span>
            <p className="text-xs font-medium text-[#D6336C]">
              Setting up workspace
            </p>
          </div>
        </div>
        <SafeUserButton />
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 items-center justify-center py-8">
        <Suspense
          fallback={
            <GlassCard className="flex h-40 w-full max-w-md items-center justify-center">
              <p className="text-sm text-[#6B7280]">
                Preparing your clinic workspace...
              </p>
            </GlassCard>
          }
        >
          <AutoProvisionRedirect />
        </Suspense>
      </main>
    </div>
  );
}
