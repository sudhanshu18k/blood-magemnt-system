import { Suspense } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FlaskConical,
  IndianRupee,
  Plus,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/glass/EmptyState";
import { GlassCard } from "@/components/glass/GlassCard";
import { GlassStatCard } from "@/components/glass/GlassStatCard";
import { PageHeader } from "@/components/glass/PageHeader";
import { StatusPill } from "@/components/glass/StatusPill";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { getClinicDashboardSnapshot } from "@/lib/services/dashboard-service";
import { formatInrFromPaise } from "@/lib/utils/currency";
import { formatDisplayDate, formatDisplayTime } from "@/lib/utils/date";

async function LiveDashboardContent() {
  const ctx = await requireClinicContext();
  const snapshot = await getClinicDashboardSnapshot(ctx.clinicId);
  const { kpis, todaysAppointments, activeOrders, lowStockItems } = snapshot;

  const isDefaultClinicName =
    ctx.clinic.name === "My Diagnostic Clinic" ||
    ctx.clinic.name.endsWith("'s Clinic");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Daily Operations · ${formatDisplayDate(kpis.todayDateIst)}`}
        title={ctx.clinic.name}
        description="Today's patients, scheduled & walk-in appointments, active blood tests, verification status, and revenue snapshot."
        actions={
          <>
            <Button
              asChild
              variant="outline"
              className="h-10 rounded-xl border-white/85 bg-white/80 text-[#1F1F1F]"
            >
              <Link href="/appointments?new=1">
                <UserPlus className="size-4 text-[#D6336C]" />
                Walk-in / Appointment
              </Link>
            </Button>
            <Button
              asChild
              className="brand-gradient-btn h-10 rounded-xl border-0 px-4 text-white"
            >
              <Link href="/orders/new">
                <Plus className="size-4" />
                New Test Order
              </Link>
            </Button>
          </>
        }
      />

      {isDefaultClinicName && !ctx.clinic.address ? (
        <GlassCard
          variant="subtle"
          padding="sm"
          className="flex flex-wrap items-center justify-between gap-3 border-[#F8D7DD] bg-[#F8D7DD]/35"
        >
          <p className="text-xs text-[#1F1F1F]">
            Customize your clinic name, address, and contact number in{" "}
            <strong>Clinic Settings</strong> whenever you are ready.
          </p>
          <Button
            asChild
            size="xs"
            variant="outline"
            className="rounded-lg border-[#D6336C]/25 bg-white text-[#6B0F2D] hover:bg-[#F8D7DD]/40"
          >
            <Link href="/settings">
              Open Settings <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        </GlassCard>
      ) : null}

      {lowStockItems.length > 0 ? (
        <GlassCard
          variant="subtle"
          padding="sm"
          className="flex flex-wrap items-center justify-between gap-3 border-rose-200 bg-rose-50/80"
        >
          <div className="flex items-center gap-2 text-xs text-rose-900">
            <AlertTriangle className="size-4 shrink-0 text-rose-600" />
            <span>
              <strong>Low-Stock Alert:</strong>{" "}
              {lowStockItems
                .map((i) => `${i.name} (${i.availableQuantity} ${i.unit})`)
                .join(", ")}
            </span>
          </div>
          <Button
            asChild
            size="xs"
            variant="outline"
            className="rounded-lg border-rose-200 bg-white text-rose-800"
          >
            <Link href="/inventory?lowStock=1">
              Manage Stock <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        </GlassCard>
      ) : null}

      {/* 7 Core Daily KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <GlassStatCard
          label="Today's Patients"
          value={kpis.todaysPatientsCount}
          hint="Registered or visited today"
          icon={<Users className="size-4" />}
          tone="burgundy"
          href="/patients"
        />
        <GlassStatCard
          label="Today's Appointments"
          value={kpis.todaysAppointmentsCount}
          hint="Scheduled & walk-in visits"
          icon={<CalendarClock className="size-4" />}
          tone="lavender"
          href="/appointments"
        />
        <GlassStatCard
          label="Tests in Progress"
          value={kpis.testsInProgressCount}
          hint="Collected, processing, or awaiting entry"
          icon={<FlaskConical className="size-4" />}
          tone="amber"
          href="/orders"
        />
        <GlassStatCard
          label="Pending Verification"
          value={kpis.reportsPendingVerificationCount}
          hint="Awaiting external professional sign-off"
          icon={<ClipboardCheck className="size-4" />}
          tone="amber"
          href="/orders"
        />
        <GlassStatCard
          label="Ready for Delivery"
          value={kpis.reportsReadyForDeliveryCount}
          hint="Verified reports ready to share"
          icon={<CheckCircle2 className="size-4" />}
          tone="emerald"
          href="/orders"
        />
        <GlassStatCard
          label="Today's Revenue"
          value={formatInrFromPaise(kpis.todaysRevenuePaise)}
          hint="Cash & UPI collected today"
          icon={<IndianRupee className="size-4" />}
          tone="emerald"
          href="/billing"
        />
        <GlassStatCard
          label="Outstanding Payments"
          value={formatInrFromPaise(kpis.outstandingPaymentsPaise)}
          hint="Unpaid & partial invoice balances"
          icon={<Wallet className="size-4" />}
          tone="rose"
          href="/billing"
        />
      </div>

      {/* Focused Daily Queues */}
      <div className="grid gap-6 lg:grid-cols-2">
        <GlassCard className="space-y-4">
          <div className="flex items-center justify-between border-b border-white/75 pb-3">
            <div className="flex items-center gap-2">
              <CalendarClock className="size-4 text-[#D6336C]" />
              <h2 className="text-base font-semibold text-[#1F1F1F]">
                Today&apos;s Appointments &amp; Walk-ins
              </h2>
            </div>
            <Link
              href="/appointments"
              className="text-xs font-semibold text-[#6B0F2D] hover:underline"
            >
              View all
            </Link>
          </div>

          {todaysAppointments.length === 0 ? (
            <EmptyState
              icon={<CalendarClock className="size-5" />}
              title="No appointments scheduled today"
              description="Add a walk-in or scheduled visit to start today's patient queue."
              action={
                <Button
                  asChild
                  size="sm"
                  className="brand-gradient-btn rounded-xl border-0 text-white"
                >
                  <Link href="/appointments?new=1">Add Walk-in / Visit</Link>
                </Button>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {todaysAppointments.map((appt) => (
                <div
                  key={appt.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/80 bg-white/65 px-3.5 py-2.5"
                >
                  <div>
                    <Link
                      href={`/patients/${appt.patientId}`}
                      className="text-sm font-semibold text-[#1F1F1F] hover:text-[#6B0F2D]"
                    >
                      {appt.patientNameSnapshot}
                    </Link>
                    <p className="font-mono text-[11px] text-[#6B7280]">
                      {formatDisplayTime(appt.scheduledTime)} ·{" "}
                      {appt.patientCodeSnapshot}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusPill status={appt.visitType} />
                    <StatusPill status={appt.status} />
                    {appt.status === "scheduled" && !appt.convertedOrderId ? (
                      <Button
                        asChild
                        size="xs"
                        className="brand-gradient-btn rounded-lg border-0 text-white"
                      >
                        <Link
                          href={`/orders/new?patientId=${appt.patientId}&appointmentId=${appt.id}`}
                        >
                          Order
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>

        <GlassCard className="space-y-4">
          <div className="flex items-center justify-between border-b border-white/75 pb-3">
            <div className="flex items-center gap-2">
              <Clock className="size-4 text-amber-600" />
              <h2 className="text-base font-semibold text-[#1F1F1F]">
                Active Test Orders
              </h2>
            </div>
            <Link
              href="/orders"
              className="text-xs font-semibold text-[#6B0F2D] hover:underline"
            >
              View all
            </Link>
          </div>

          {activeOrders.length === 0 ? (
            <EmptyState
              icon={<FlaskConical className="size-5" />}
              title="No active orders in progress"
              description="Create a new blood test order to track samples from collection to completion."
              action={
                <Button
                  asChild
                  size="sm"
                  className="brand-gradient-btn rounded-xl border-0 text-white"
                >
                  <Link href="/orders/new">Create Test Order</Link>
                </Button>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {activeOrders.map((order) => (
                <div
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/80 bg-white/65 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/orders/${order.id}`}
                      className="font-mono text-xs font-bold text-[#6B0F2D] hover:underline"
                    >
                      {order.orderNumber}
                    </Link>
                    <p className="truncate text-xs font-medium text-[#1F1F1F]">
                      {order.patientNameSnapshot} · {order.tests.length} test(s)
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusPill status={order.overallSampleStatus} />
                    <Button
                      asChild
                      size="xs"
                      variant="outline"
                      className="rounded-lg bg-white/85"
                    >
                      <Link href={`/orders/${order.id}`}>Update</Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<GlassCard className="h-96 animate-pulse" />}>
      <LiveDashboardContent />
    </Suspense>
  );
}
