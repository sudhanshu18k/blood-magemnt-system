import { Suspense } from "react";
import Link from "next/link";
import {
  Activity,
  Ban,
  Building2,
  CheckCircle2,
  Clock,
  LifeBuoy,
  PauseCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/glass/EmptyState";
import { GlassCard } from "@/components/glass/GlassCard";
import { GlassStatCard } from "@/components/glass/GlassStatCard";
import { PageHeader } from "@/components/glass/PageHeader";
import { StatusPill } from "@/components/glass/StatusPill";
import { requireSuperAdminOrRedirect } from "@/lib/auth/admin-guard";
import { getAdminPlatformOverview } from "@/lib/services/admin-service";

async function AdminOverviewContent() {
  await requireSuperAdminOrRedirect();
  const overview = await getAdminPlatformOverview();
  const { counts, recentClinics, recentActivity } = overview;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Platform Super Admin"
        title="LabSync Platform Overview"
        description="Monitor registered diagnostic clinics, account lifecycle statuses, platform activity, and clinic support tickets."
        actions={
          <Button
            asChild
            className="brand-gradient-btn h-10 rounded-full border-0 px-5 text-white"
          >
            <Link href="/admin/clinics">Manage Clinics</Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <GlassStatCard
          label="Total Registered Clinics"
          value={counts.totalClinics}
          icon={<Building2 className="size-4" />}
          tone="burgundy"
          href="/admin/clinics"
        />
        <GlassStatCard
          label="Active Clinics"
          value={counts.activeClinics}
          icon={<CheckCircle2 className="size-4" />}
          tone="emerald"
          href="/admin/clinics"
        />
        <GlassStatCard
          label="Pending Activation"
          value={counts.pendingClinics}
          icon={<Clock className="size-4" />}
          tone="amber"
          href="/admin/clinics"
        />
        <GlassStatCard
          label="Suspended Clinics"
          value={counts.suspendedClinics}
          icon={<PauseCircle className="size-4" />}
          tone="rose"
          href="/admin/clinics"
        />
        <GlassStatCard
          label="Deactivated Clinics"
          value={counts.deactivatedClinics}
          icon={<Ban className="size-4" />}
          tone="lavender"
          href="/admin/clinics"
        />
        <GlassStatCard
          label="Open Support Tickets"
          value={counts.openSupportRequests}
          icon={<LifeBuoy className="size-4" />}
          tone="amber"
          href="/admin/support"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <GlassCard className="space-y-4">
          <div className="flex items-center justify-between border-b border-white/75 pb-3">
            <div className="flex items-center gap-2">
              <Building2 className="size-4 text-[#D6336C]" />
              <h2 className="text-base font-semibold text-[#1F1F1F]">
                Recent Registered Clinics
              </h2>
            </div>
            <Link
              href="/admin/clinics"
              className="text-xs font-semibold text-[#6B0F2D] hover:underline"
            >
              View all
            </Link>
          </div>

          {recentClinics.length === 0 ? (
            <EmptyState
              icon={<Building2 className="size-5" />}
              title="No clinics registered yet"
              description="Registered diagnostic clinics will appear here once owners sign up."
            />
          ) : (
            <div className="space-y-2.5">
              {recentClinics.map((clinic) => (
                <div
                  key={clinic.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/80 bg-white/65 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <Link
                      href={`/admin/clinics/${clinic.id}`}
                      className="text-sm font-semibold text-[#1F1F1F] hover:text-[#6B0F2D]"
                    >
                      {clinic.name}
                    </Link>
                    <p className="text-[11px] text-[#6B7280]">
                      {clinic.ownerEmail || clinic.ownerClerkUserId} · Sub:{" "}
                      {clinic.subscriptionStatus.replaceAll("_", " ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusPill status={clinic.status} />
                    <Button
                      asChild
                      size="xs"
                      variant="outline"
                      className="rounded-lg bg-white/80"
                    >
                      <Link href={`/admin/clinics/${clinic.id}`}>Manage</Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>

        <GlassCard className="space-y-4">
          <div className="flex items-center justify-between border-b border-white/75 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="size-4 text-[#D6336C]" />
              <h2 className="text-base font-semibold text-[#1F1F1F]">
                Recent Platform Activity
              </h2>
            </div>
            <Link
              href="/admin/activity"
              className="text-xs font-semibold text-[#6B0F2D] hover:underline"
            >
              View all
            </Link>
          </div>

          {recentActivity.length === 0 ? (
            <EmptyState
              icon={<Activity className="size-5" />}
              title="No platform activity yet"
              description="Clinic registrations, status updates, exports, and support ticket actions appear here."
            />
          ) : (
            <div className="space-y-2.5">
              {recentActivity.slice(0, 10).map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/80 bg-white/65 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-mono font-semibold text-[#6B0F2D]">
                      {log.action}
                    </p>
                    <p className="text-[11px] text-[#6B7280]">
                      Clinic: {log.clinicId ?? "platform"} ·{" "}
                      {log.actorType.replaceAll("_", " ")}
                    </p>
                  </div>
                  <span className="text-[11px] text-[#6B7280]">
                    {new Date(log.createdAtIso).toLocaleString("en-IN")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>
    </div>
  );
}

export default function AdminOverviewPage() {
  return (
    <Suspense fallback={<GlassCard className="h-96 animate-pulse" />}>
      <AdminOverviewContent />
    </Suspense>
  );
}
