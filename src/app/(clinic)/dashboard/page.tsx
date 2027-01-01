import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Lock,
  Settings,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/glass/GlassCard";
import { PageHeader } from "@/components/glass/PageHeader";
import { StatusPill } from "@/components/glass/StatusPill";
import { requireClinicContext } from "@/lib/auth/tenant-context";

async function DashboardFoundationContent() {
  const ctx = await requireClinicContext();
  const hasLogo = Boolean(ctx.clinic.logoStoragePath);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Clinic Operations Workspace"
        title={`Welcome, ${ctx.clinic.name}`}
        description="Phase 1 foundation is active. Your multi-tenant workspace, Clerk authentication, and private cloud storage are secured."
        actions={
          <Button
            asChild
            className="aqua-gradient-btn h-10 rounded-xl border-0 px-4 text-white"
          >
            <Link href="/settings">
              <Settings className="size-4" />
              Clinic Settings
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <GlassCard className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex size-10 items-center justify-center rounded-2xl bg-sky-100 text-sky-700">
              <Building2 className="size-5" />
            </div>
            <StatusPill status={ctx.clinic.status} />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Clinic Profile
            </p>
            <p className="mt-1 text-xs text-slate-600">
              {ctx.clinic.address || "Address not set yet — update in Settings"}
            </p>
            <p className="mt-1 font-mono text-xs text-slate-500">
              Contact:{" "}
              {ctx.clinic.contactNumber || "Not set yet"}
            </p>
          </div>
        </GlassCard>

        <GlassCard className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex size-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <Lock className="size-5" />
            </div>
            <StatusPill status="active" label="Isolated" tone="emerald" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Tenant Isolation Active
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Clinic ID{" "}
              <span className="font-mono font-medium text-slate-800">
                {ctx.clinicId}
              </span>{" "}
              is verified server-side on every request.
            </p>
          </div>
        </GlassCard>

        <GlassCard className="space-y-3 sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between">
            <div className="flex size-10 items-center justify-center rounded-2xl bg-cyan-100 text-cyan-700">
              <CheckCircle2 className="size-5" />
            </div>
            <StatusPill
              status={hasLogo ? "active" : "pending"}
              label={hasLogo ? "Logo Ready" : "Logo Optional"}
              tone={hasLogo ? "emerald" : "sky"}
            />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-semibold text-slate-900">
              Clinic Branding
            </p>
            <p className="text-xs text-slate-600">
              {hasLogo
                ? "Your clinic logo is saved in private cloud storage."
                : "Upload your clinic logo in Settings for headers and A4 invoices."}
            </p>
            <Link
              href="/settings"
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-800"
            >
              Manage branding <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </GlassCard>
      </div>

      <GlassCard variant="subtle" className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <Clock className="size-4 text-sky-600" />
          Next Implementation Phases
        </div>
        <div className="grid gap-3 text-xs text-slate-600 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-white/80 bg-white/60 p-3">
            <p className="font-semibold text-slate-900">Phase 2 — Daily Ops</p>
            <p className="mt-1">
              Live KPI dashboard, Patients, Appointments, Test Orders &amp;
              Sample Tracking.
            </p>
          </div>
          <div className="rounded-xl border border-white/80 bg-white/60 p-3">
            <p className="font-semibold text-slate-900">
              Phase 3 — Results &amp; Reports
            </p>
            <p className="mt-1">
              Manual result entry, Draft PDFs, External verification &amp;
              WhatsApp sharing.
            </p>
          </div>
          <div className="rounded-xl border border-white/80 bg-white/60 p-3">
            <p className="font-semibold text-slate-900">
              Phase 4 — Billing &amp; Inventory
            </p>
            <p className="mt-1">
              Paise-accurate Cash/UPI invoices, A4 printing &amp; low-stock
              alerts.
            </p>
          </div>
          <div className="rounded-xl border border-white/80 bg-white/60 p-3">
            <p className="font-semibold text-slate-900">
              Phase 5 — Admin &amp; Export
            </p>
            <p className="mt-1">
              Complete clinic ZIP export &amp; Super Admin platform controls.
            </p>
          </div>
        </div>
      </GlassCard>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={<GlassCard className="h-64 animate-pulse" />}
    >
      <DashboardFoundationContent />
    </Suspense>
  );
}
