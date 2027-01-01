import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@clerk/nextjs/server";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/glass/GlassCard";
import { isClerkServerConfigured, isFirebaseConfigured } from "@/lib/env";
import { resolveClinicAccessForUi } from "@/lib/auth/tenant-context";
import { ConfigurationError } from "@/lib/utils/errors";

async function HomeEntryActions() {
  await connection();
  if (!isClerkServerConfigured()) {
    return (
      <div className="space-y-3">
        <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-amber-200/80 bg-amber-50/85 px-3.5 py-2 text-xs text-amber-900">
          <span>
            Clerk keys are not configured in <code>.env.local</code> yet. Run{" "}
            <code>npx clerk@latest init</code> or copy keys from Clerk Dashboard
            to enable Sign In &amp; Registration.
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            asChild
            className="aqua-gradient-btn h-11 rounded-xl border-0 px-6 text-sm font-semibold text-white"
          >
            <Link href="/sign-up">
              Setup Guide
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  let userId: string | null = null;
  try {
    const session = await auth();
    userId = session.userId;
  } catch {
    userId = null;
  }

  if (userId && isFirebaseConfigured()) {
    let destination: string | null = null;
    try {
      const access = await resolveClinicAccessForUi();
      if (access.state === "ready") {
        destination = "/dashboard";
      } else if (access.state === "needs_onboarding") {
        destination = "/onboarding";
      } else if (access.state === "inactive_clinic") {
        destination = "/clinic-status";
      }
    } catch (err) {
      if (!(err instanceof ConfigurationError)) {
        throw err;
      }
    }
    if (destination) {
      redirect(destination);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {userId ? (
        <Button
          asChild
          className="aqua-gradient-btn h-11 rounded-xl border-0 px-6 text-sm font-semibold text-white"
        >
          <Link href="/onboarding">
            Continue Setup
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      ) : (
        <>
          <Button
            asChild
            className="aqua-gradient-btn h-11 rounded-xl border-0 px-6 text-sm font-semibold text-white"
          >
            <Link href="/sign-up">
              Register Your Clinic
              <ArrowRight className="size-4" />
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="h-11 rounded-xl border-white/85 bg-white/75 px-6 text-sm font-semibold text-slate-800 backdrop-blur-md hover:bg-white"
          >
            <Link href="/sign-in">Clinic Owner Sign In</Link>
          </Button>
        </>
      )}
    </div>
  );
}

const highlights = [
  {
    icon: CheckCircle2,
    title: "Built for Single-Person Clinics",
    description:
      "Fast walk-in registration, flexible blood test orders, and clean daily operations with zero clutter.",
  },
  {
    icon: FileCheck2,
    title: "Verified Report Integrity",
    description:
      "Draft PDFs are watermarked Pending Verification until your external pathologist signs and approves.",
  },
  {
    icon: ShieldCheck,
    title: "Strict Multi-Tenant Isolation",
    description:
      "Every clinic runs in its own isolated cloud workspace with private encrypted PDF and data storage.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col justify-between px-4 py-8 sm:px-6 lg:px-10">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-400 text-white shadow-md shadow-sky-500/25">
            <Activity className="size-5" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              LabSync
            </span>
            <p className="text-xs font-medium text-sky-700">
              Diagnostic Clinic OS
            </p>
          </div>
        </div>
        <Link
          href="/sign-in"
          className="rounded-xl border border-white/80 bg-white/70 px-4 py-2 text-sm font-medium text-slate-700 backdrop-blur-md transition hover:bg-white"
        >
          Sign In
        </Link>
      </header>

      <main className="mx-auto my-12 w-full max-w-6xl space-y-10">
        <GlassCard padding="lg" className="relative overflow-hidden">
          <div className="max-w-3xl space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-200/80 bg-sky-50/85 px-3.5 py-1 text-xs font-semibold text-sky-800">
              <Sparkles className="size-3.5 text-sky-600" />
              Designed for Independent Blood Testing Clinics in India
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl sm:leading-tight">
              Run your entire diagnostic clinic from one{" "}
              <span className="bg-gradient-to-r from-sky-600 to-cyan-500 bg-clip-text text-transparent">
                calm, crystal-clear
              </span>{" "}
              workspace.
            </h1>
            <p className="text-base leading-relaxed text-slate-600 sm:text-lg">
              Manage patients, walk-ins, test orders, sample tracking,
              external pathologist verification, billing in ₹, and WhatsApp
              report delivery without technical complexity.
            </p>
            <Suspense
              fallback={
                <div className="h-11 w-48 animate-pulse rounded-xl bg-white/70" />
              }
            >
              <HomeEntryActions />
            </Suspense>
          </div>
        </GlassCard>

        <div className="grid gap-5 md:grid-cols-3">
          {highlights.map((item) => {
            const Icon = item.icon;
            return (
              <GlassCard key={item.title} variant="subtle" className="space-y-3">
                <div className="flex size-10 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-100 to-cyan-100 text-sky-700">
                  <Icon className="size-5" />
                </div>
                <h2 className="text-base font-semibold text-slate-900">
                  {item.title}
                </h2>
                <p className="text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </GlassCard>
            );
          })}
        </div>
      </main>

      <footer className="mx-auto w-full max-w-6xl text-center text-xs text-slate-500">
        LabSync MVP — Built for independent diagnostic clinics. Does not replace
        qualified medical judgment.
      </footer>
    </div>
  );
}
