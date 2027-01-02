"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardEdit,
  FileCheck2,
  FlaskConical,
  Loader2,
  ReceiptIndianRupee,
  ShieldCheck,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/glass/GlassCard";
import { StatusPill } from "@/components/glass/StatusPill";
import { ResultEntryPanel } from "@/components/modules/orders/ResultEntryPanel";
import { DraftAndVerificationPanel } from "@/components/modules/reports/DraftAndVerificationPanel";
import { formatDisplayDate } from "@/lib/utils/date";
import { formatIndianMobile } from "@/lib/utils/phone";
import type { ReportDTO, SampleStatus, TestOrderDTO } from "@/types/domain";

type WorkbenchStep = "samples" | "results" | "reports";

const sampleStages: { value: SampleStatus; shortLabel: string }[] = [
  { value: "collected", shortLabel: "Collected" },
  { value: "processing", shortLabel: "Processing" },
  { value: "completed", shortLabel: "Completed" },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "P";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0].slice(0, 1)}${parts[parts.length - 1].slice(0, 1)}`.toUpperCase();
}

export function OrderWorkbenchClient({
  initialOrder,
  initialReports,
}: {
  initialOrder: TestOrderDTO;
  initialReports: ReportDTO[];
}) {
  const router = useRouter();
  const [order, setOrder] = React.useState(initialOrder);
  const [activeStep, setActiveStep] = React.useState<WorkbenchStep>("samples");
  const [updatingKey, setUpdatingKey] = React.useState<string | null>(null);

  const completedSamplesCount = React.useMemo(
    () => order.tests.filter((t) => t.sampleStatus === "completed").length,
    [order.tests]
  );

  const enteredResultsCount = React.useMemo(
    () => order.tests.filter((t) => t.resultStatus === "entered").length,
    [order.tests]
  );

  async function updateSampleStatus(params: {
    testItemId?: string;
    applyToAll?: boolean;
    sampleStatus: SampleStatus;
  }) {
    const key = params.applyToAll ? "ALL" : (params.testItemId ?? "");
    setUpdatingKey(key);
    try {
      const res = await fetch(`/api/orders/${order.id}/sample`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });

      const data = (await res.json()) as {
        order?: TestOrderDTO;
        error?: { message?: string };
      };

      if (!res.ok || !data.order) {
        toast.error(data.error?.message ?? "Could not update sample status.");
        return;
      }

      setOrder(data.order);
      toast.success("Sample status updated.");
      router.refresh();
    } catch {
      toast.error("Network error while updating sample status.");
    } finally {
      setUpdatingKey(null);
    }
  }

  const kpiCards = [
    {
      label: "Overall Sample Status",
      status: order.overallSampleStatus,
      hint: `${completedSamplesCount} of ${order.tests.length} completed`,
      icon: FlaskConical,
      badgeBg: "bg-[#F8D7DD] text-[#6B0F2D]",
      tone: undefined,
    },
    {
      label: "Result Entry Status",
      status: order.overallResultStatus,
      hint: `${enteredResultsCount} of ${order.tests.length} entered`,
      icon: ClipboardEdit,
      badgeBg: "bg-[#E8E6FA] text-[#6B0F2D]",
      tone: (order.overallResultStatus === "entered"
        ? "emerald"
        : "lavender") as "emerald" | "lavender",
    },
    {
      label: "Verification Status",
      status: order.overallVerificationStatus,
      hint:
        order.overallVerificationStatus === "verified"
          ? "Signed final PDF ready"
          : "Requires external doctor sign-off",
      icon: ShieldCheck,
      badgeBg: "bg-emerald-100/85 text-emerald-700",
      tone: undefined,
    },
  ];

  const stepTabs: {
    key: WorkbenchStep;
    label: string;
    badge: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      key: "samples",
      label: "1. Sample Tracking",
      badge: `${completedSamplesCount}/${order.tests.length}`,
      icon: FlaskConical,
    },
    {
      key: "results",
      label: "2. Result Entry",
      badge: `${enteredResultsCount}/${order.tests.length}`,
      icon: ClipboardEdit,
    },
    {
      key: "reports",
      label: "3. Reports & Verification",
      badge:
        order.overallVerificationStatus === "verified"
          ? "Verified"
          : initialReports.length > 0
            ? "Draft"
            : "Pending",
      icon: FileCheck2,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs font-medium text-[#6B7280]">
        <Link
          href="/orders"
          className="inline-flex items-center gap-1.5 font-semibold text-[#6B0F2D] hover:underline"
        >
          <ArrowLeft className="size-3.5" />
          Back to Test Orders
        </Link>
        <span>/</span>
        <span className="font-mono">{order.orderNumber}</span>
      </div>

      {/* Clean Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-semibold tracking-wider text-[#D6336C] uppercase">
            Test Order · {formatDisplayDate(order.orderDate)}
          </p>
          <h1 className="font-mono text-2xl font-semibold tracking-tight text-[#1F1F1F] sm:text-3xl">
            {order.orderNumber}
          </h1>
          <p className="text-xs text-[#6B7280]">
            Patient:{" "}
            <Link
              href={`/patients/${order.patientId}`}
              className="font-semibold text-[#6B0F2D] hover:underline"
            >
              {order.patientNameSnapshot}
            </Link>{" "}
            <span className="font-mono">({order.patientCodeSnapshot})</span> ·{" "}
            {order.tests.length} test{order.tests.length > 1 ? "s" : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            asChild
            variant="outline"
            className="h-10 rounded-full border border-white/90 bg-white/85 px-4 text-xs font-semibold text-[#1F1F1F] shadow-sm hover:bg-white"
          >
            <Link href={`/patients/${order.patientId}`}>
              <User className="size-3.5 text-[#D6336C]" />
              Patient Profile
            </Link>
          </Button>
          <Button
            asChild
            className="brand-gradient-btn h-10 rounded-full border-0 px-5 text-xs font-semibold text-white shadow-md"
          >
            <Link
              href={`/billing?patientId=${order.patientId}&orderId=${order.id}&new=1`}
            >
              <ReceiptIndianRupee className="size-3.5" />
              Create Invoice
            </Link>
          </Button>
        </div>
      </div>

      {/* 3 Compact Icon KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <GlassCard
              key={card.label}
              padding="sm"
              className="flex items-start justify-between gap-3"
            >
              <div className="min-w-0 space-y-1.5">
                <p className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                  {card.label}
                </p>
                <StatusPill status={card.status} tone={card.tone} />
                <p className="truncate text-xs text-[#6B7280]">{card.hint}</p>
              </div>
              <div
                className={`flex size-10 shrink-0 items-center justify-center rounded-2xl ${card.badgeBg}`}
              >
                <Icon className="size-5" />
              </div>
            </GlassCard>
          );
        })}
      </div>

      {/* Balanced 12-Column Workbench */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Workspace (8 cols): Step Tabs + Active Panel */}
        <div className="space-y-5 lg:col-span-8">
          <div className="inline-flex w-full flex-wrap items-center gap-1 rounded-2xl border border-white/85 bg-white/75 p-1.5 shadow-xs backdrop-blur-md">
            {stepTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeStep === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveStep(tab.key)}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    isActive
                      ? "bg-white text-[#6B0F2D] shadow-sm ring-1 ring-[#F8D7DD]"
                      : "text-[#6B7280] hover:text-[#1F1F1F]"
                  }`}
                >
                  <Icon
                    className={`size-3.5 shrink-0 ${
                      isActive ? "text-[#D6336C]" : "text-[#6B7280]"
                    }`}
                  />
                  <span className="truncate">{tab.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      isActive
                        ? "bg-[#F8D7DD]/70 text-[#6B0F2D]"
                        : "bg-white/80 text-[#6B7280]"
                    }`}
                  >
                    {tab.badge}
                  </span>
                </button>
              );
            })}
          </div>

          {activeStep === "samples" ? (
            <GlassCard className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/75 pb-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#F8D7DD] text-[#6B0F2D]">
                    <FlaskConical className="size-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-[#1F1F1F]">
                      Sample Tracking ({order.tests.length} Test
                      {order.tests.length > 1 ? "s" : ""})
                    </h2>
                    <p className="text-xs text-[#6B7280]">
                      Track sample progression per test through Collected →
                      Processing → Completed.
                    </p>
                  </div>
                </div>

                {order.tests.length > 1 ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-[#6B7280]">
                      Mark all:
                    </span>
                    {sampleStages.map((stage) => (
                      <Button
                        key={stage.value}
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={updatingKey !== null}
                        onClick={() =>
                          updateSampleStatus({
                            applyToAll: true,
                            sampleStatus: stage.value,
                          })
                        }
                        className="h-7 rounded-full border-[#6B0F2D]/15 bg-white px-2.5 text-[11px] font-semibold text-[#6B0F2D] hover:bg-[#F8D7DD]/45"
                      >
                        {stage.shortLabel}
                      </Button>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="space-y-2.5">
                {order.tests.map((test, index) => {
                  const isBusy =
                    updatingKey === test.testItemId || updatingKey === "ALL";
                  return (
                    <div
                      key={test.testItemId}
                      className="flex flex-col gap-3 rounded-2xl border border-white/85 bg-white/75 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#F8D7DD]/80 text-xs font-bold text-[#6B0F2D]">
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#1F1F1F]">
                            {test.testName}
                          </p>
                          <p className="text-[11px] text-[#6B7280] capitalize">
                            Result: {test.resultStatus} · Verification:{" "}
                            {test.verificationStatus.replaceAll("_", " ")}
                          </p>
                        </div>
                      </div>

                      <div className="inline-flex shrink-0 items-center rounded-full border border-[#6B0F2D]/10 bg-[#FDF8FA] p-0.5">
                        {sampleStages.map((stage) => {
                          const isActive = test.sampleStatus === stage.value;
                          return (
                            <button
                              key={stage.value}
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                updateSampleStatus({
                                  testItemId: test.testItemId,
                                  sampleStatus: stage.value,
                                })
                              }
                              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                                isActive
                                  ? "brand-gradient-btn text-white shadow-xs"
                                  : "text-[#6B7280] hover:text-[#1F1F1F]"
                              }`}
                            >
                              {isBusy && isActive ? (
                                <Loader2 className="size-3 animate-spin" />
                              ) : isActive ? (
                                <CheckCircle2 className="size-3" />
                              ) : null}
                              {stage.shortLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/75 pt-3.5 text-xs">
                <span className="text-[#6B7280]">
                  Next: Enter laboratory parameter measurements
                </span>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setActiveStep("results")}
                  className="brand-gradient-btn h-9 rounded-full border-0 px-4 text-xs font-semibold text-white"
                >
                  Continue to Result Entry
                  <ArrowRight className="size-3.5" />
                </Button>
              </div>
            </GlassCard>
          ) : null}

          {activeStep === "results" ? (
            <div className="space-y-4">
              <ResultEntryPanel
                order={order}
                onOrderUpdated={(updated) => setOrder(updated)}
              />
              <div className="flex justify-end">
                <Button
                  type="button"
                  onClick={() => setActiveStep("reports")}
                  className="brand-gradient-btn h-10 rounded-full border-0 px-5 text-xs font-semibold text-white shadow-sm"
                >
                  Continue to Reports &amp; Verification
                  <ArrowRight className="size-3.5" />
                </Button>
              </div>
            </div>
          ) : null}

          {activeStep === "reports" ? (
            <DraftAndVerificationPanel
              order={order}
              reports={initialReports}
              onReportCreated={() => router.refresh()}
            />
          ) : null}
        </div>

        {/* Right Sticky Sidebar (4 cols): Order Summary & Checklist */}
        <div className="space-y-5 lg:sticky lg:top-6 lg:col-span-4">
          <GlassCard className="space-y-4">
            <h3 className="text-sm font-semibold text-[#1F1F1F]">
              Order Summary
            </h3>

            <Link
              href={`/patients/${order.patientId}`}
              className="group flex items-center gap-3 rounded-2xl border border-white/85 bg-[#FDF8FA]/80 p-3 transition hover:bg-white"
            >
              <span
                aria-hidden="true"
                className="brand-gradient-btn flex size-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
              >
                {getInitials(order.patientNameSnapshot)}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-[#1F1F1F] group-hover:text-[#6B0F2D]">
                  {order.patientNameSnapshot}
                </span>
                <span className="block font-mono text-[11px] text-[#6B7280]">
                  {order.patientCodeSnapshot} ·{" "}
                  {formatIndianMobile(order.patientMobileSnapshot)}
                </span>
              </span>
            </Link>

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-white/85 bg-white/65 p-2.5">
                <dt className="text-[11px] text-[#6B7280]">Order Date</dt>
                <dd className="mt-0.5 font-semibold text-[#1F1F1F]">
                  {formatDisplayDate(order.orderDate)}
                </dd>
              </div>
              <div className="rounded-xl border border-white/85 bg-white/65 p-2.5">
                <dt className="text-[11px] text-[#6B7280]">Referring Doctor</dt>
                <dd className="mt-0.5 truncate font-semibold text-[#1F1F1F]">
                  {order.referringDoctor || "—"}
                </dd>
              </div>
              <div className="col-span-2 rounded-xl border border-white/85 bg-white/65 p-2.5">
                <dt className="text-[11px] text-[#6B7280]">Delivery Status</dt>
                <dd className="mt-0.5 font-semibold capitalize text-[#1F1F1F]">
                  {order.deliveryStatus.replaceAll("_", " ")}
                </dd>
              </div>
              {order.notes ? (
                <div className="col-span-2 rounded-xl border border-white/85 bg-white/65 p-2.5">
                  <dt className="text-[11px] text-[#6B7280]">Order Notes</dt>
                  <dd className="mt-0.5 text-[#1F1F1F]">{order.notes}</dd>
                </div>
              ) : null}
            </dl>
          </GlassCard>

          <GlassCard variant="subtle" className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-[#6B7280] uppercase">
              Workflow Checklist
            </h3>
            <div className="space-y-2">
              {[
                {
                  key: "samples" as const,
                  title: "Samples Completed",
                  done: completedSamplesCount === order.tests.length,
                  meta: `${completedSamplesCount}/${order.tests.length}`,
                },
                {
                  key: "results" as const,
                  title: "Results Entered",
                  done: enteredResultsCount === order.tests.length,
                  meta: `${enteredResultsCount}/${order.tests.length}`,
                },
                {
                  key: "reports" as const,
                  title: "Professional Verification",
                  done: order.overallVerificationStatus === "verified",
                  meta:
                    order.overallVerificationStatus === "verified"
                      ? "Done"
                      : "Pending",
                },
              ].map((step) => (
                <button
                  key={step.key}
                  type="button"
                  onClick={() => setActiveStep(step.key)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                    activeStep === step.key
                      ? "border-[#F8D7DD] bg-white font-semibold text-[#6B0F2D] shadow-xs"
                      : "border-white/80 bg-white/65 text-[#1F1F1F] hover:bg-white"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className={`flex size-5 items-center justify-center rounded-full ${
                        step.done
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-[#F8D7DD]/75 text-[#6B0F2D]"
                      }`}
                    >
                      {step.done ? <Check className="size-3" /> : "•"}
                    </span>
                    {step.title}
                  </span>
                  <span className="font-mono text-[11px] text-[#6B7280]">
                    {step.meta}
                  </span>
                </button>
              ))}
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
