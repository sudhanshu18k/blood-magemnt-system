import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { SafeUserButton } from "@/components/auth/SafeUserButton";
import { Activity, AlertTriangle } from "lucide-react";
import { GlassCard } from "@/components/glass/GlassCard";
import { OnboardingForm } from "@/components/modules/onboarding/OnboardingForm";
import { resolveClinicAccessForUi } from "@/lib/auth/tenant-context";
import { isFirebaseConfigured } from "@/lib/env";

async function OnboardingGate() {
  await connection();
  if (!isFirebaseConfigured()) {
    return (
      <GlassCard className="w-full max-w-xl space-y-3">
        <div className="flex items-center gap-2.5 text-amber-700">
          <AlertTriangle className="size-5 shrink-0" />
          <h2 className="text-base font-semibold">
            Firebase Admin Configuration Required
          </h2>
        </div>
        <p className="text-sm text-slate-600">
          Please configure <code>FIREBASE_PROJECT_ID</code>,{" "}
          <code>FIREBASE_CLIENT_EMAIL</code>, <code>FIREBASE_PRIVATE_KEY</code>,
          and <code>FIREBASE_STORAGE_BUCKET</code> in your environment before
          creating clinics.
        </p>
      </GlassCard>
    );
  }

  const access = await resolveClinicAccessForUi();

  if (access.state === "unauthenticated") {
    redirect("/sign-in");
  }
  if (access.state === "ready") {
    redirect("/dashboard");
  }
  if (access.state === "inactive_clinic") {
    redirect("/clinic-status");
  }

  return <OnboardingForm />;
}

export default function OnboardingPage() {
  return (
    <div className="flex min-h-screen flex-col px-4 py-8 sm:px-6">
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex size-10 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-400 text-white shadow-md shadow-sky-500/20">
            <Activity className="size-5" />
          </div>
          <div>
            <span className="text-lg font-bold text-slate-900">LabSync</span>
            <p className="text-xs font-medium text-sky-700">Clinic Setup</p>
          </div>
        </div>
        <SafeUserButton />
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 items-center justify-center py-8">
        <Suspense
          fallback={
            <GlassCard className="h-[32rem] w-full max-w-xl animate-pulse" />
          }
        >
          <OnboardingGate />
        </Suspense>
      </main>
    </div>
  );
}
