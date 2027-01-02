"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  FlaskConical,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  PhoneOff,
  Pill,
  Printer,
  ReceiptIndianRupee,
  Stethoscope,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/glass/EmptyState";
import { GlassCard } from "@/components/glass/GlassCard";
import { StatusPill } from "@/components/glass/StatusPill";
import { RecordPaymentDialog } from "@/components/modules/billing/RecordPaymentDialog";
import { EditPatientProfileDialog } from "@/components/modules/patients/EditPatientProfileDialog";
import { WhatsAppShareDialog } from "@/components/modules/reports/WhatsAppShareDialog";
import { formatInrFromPaise } from "@/lib/utils/currency";
import {
  formatDisplayDate,
  formatDisplayTime,
  getTodayIstDateString,
} from "@/lib/utils/date";
import { formatIndianMobile } from "@/lib/utils/phone";
import type {
  AppointmentDTO,
  InvoiceDTO,
  PatientDTO,
  PaymentDTO,
  ReportDTO,
  TestOrderDTO,
} from "@/types/domain";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "P";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0].slice(0, 1)}${parts[parts.length - 1].slice(0, 1)}`.toUpperCase();
}

function VerifiedReportRow({
  report,
  onShare,
}: {
  report: ReportDTO;
  onShare: (rep: ReportDTO) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200/80 bg-white/80 p-3.5">
      <div className="min-w-0">
        <p className="truncate font-mono text-xs font-semibold text-[#1F1F1F] sm:text-sm">
          {report.orderNumberSnapshot} · {report.fileName}
        </p>
        {report.verification ? (
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Verified by {report.verification.reviewerName} (
            {report.verification.reviewerQualification}) on{" "}
            {report.verification.verifiedDate}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          asChild
          size="xs"
          variant="outline"
          className="h-8 rounded-full border-[#6B0F2D]/15 bg-white px-3 text-xs"
        >
          <a
            href={`/api/reports/${report.id}/download?disposition=inline`}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink className="size-3" />
            Preview
          </a>
        </Button>
        <Button
          asChild
          size="xs"
          variant="outline"
          className="h-8 rounded-full border-[#6B0F2D]/15 bg-white px-3 text-xs"
        >
          <a href={`/api/reports/${report.id}/download`}>
            <Download className="size-3" />
            Download
          </a>
        </Button>
        <Button
          type="button"
          size="xs"
          onClick={() => onShare(report)}
          className="h-8 rounded-full border-0 bg-emerald-600 px-3 text-xs text-white hover:bg-emerald-700"
        >
          <MessageCircle className="size-3" />
          WhatsApp
        </Button>
      </div>
    </div>
  );
}

interface TimelineEntry {
  id: string;
  sortKey: string;
  kind: "order" | "appointment";
  title: string;
  subtitle: string;
  dateLabel: string;
  status: string;
  href: string;
  actionLabel: string;
}

export function PatientProfileClient({
  initialPatient,
  appointments,
  orders,
  reports,
  invoices,
  payments,
}: {
  initialPatient: PatientDTO;
  appointments: AppointmentDTO[];
  orders: TestOrderDTO[];
  reports: ReportDTO[];
  invoices: InvoiceDTO[];
  payments: PaymentDTO[];
}) {
  const router = useRouter();
  const [patient, setPatient] = React.useState(initialPatient);
  const [activeTab, setActiveTab] = React.useState("overview");
  const [editOpen, setEditOpen] = React.useState(false);
  const [shareReport, setShareReport] = React.useState<ReportDTO | null>(null);
  const [payingInvoice, setPayingInvoice] = React.useState<InvoiceDTO | null>(
    null
  );

  const verifiedReports = React.useMemo(
    () =>
      reports.filter((r) => r.kind === "verified" && r.status === "verified"),
    [reports]
  );

  const activeInvoices = React.useMemo(
    () => invoices.filter((inv) => inv.status !== "void"),
    [invoices]
  );

  const totalBilledPaise = React.useMemo(
    () => activeInvoices.reduce((acc, inv) => acc + inv.netAmountPaise, 0),
    [activeInvoices]
  );

  const totalPaidPaise = React.useMemo(
    () => payments.reduce((acc, pay) => acc + pay.amountPaise, 0),
    [payments]
  );

  const timelineItems = React.useMemo<TimelineEntry[]>(() => {
    const orderEntries: TimelineEntry[] = orders.map((order) => ({
      id: `ord-${order.id}`,
      sortKey: order.orderedAtIso,
      kind: "order",
      title: `${order.orderNumber} — ${order.tests.map((t) => t.testName).join(", ") || "Diagnostic Order"}`,
      subtitle: `${order.tests.length} test(s) · Sample: ${order.overallSampleStatus}`,
      dateLabel: formatDisplayDate(order.orderDate),
      status: order.overallVerificationStatus,
      href: `/orders/${order.id}`,
      actionLabel: "Open Order",
    }));

    const apptEntries: TimelineEntry[] = appointments.map((appt) => ({
      id: `appt-${appt.id}`,
      sortKey: appt.scheduledAtIso,
      kind: "appointment",
      title:
        appt.visitType === "walk_in"
          ? "Walk-in Clinic Visit"
          : "Scheduled Appointment",
      subtitle: appt.notes || `${formatDisplayTime(appt.scheduledTime)} slot`,
      dateLabel: `${formatDisplayDate(appt.scheduledDate)} · ${formatDisplayTime(appt.scheduledTime)}`,
      status: appt.status,
      href: appt.convertedOrderId
        ? `/orders/${appt.convertedOrderId}`
        : `/orders/new?patientId=${patient.id}&appointmentId=${appt.id}`,
      actionLabel: appt.convertedOrderId ? "View Order" : "Convert to Order",
    }));

    return [...orderEntries, ...apptEntries]
      .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
      .slice(0, 6);
  }, [appointments, orders, patient.id]);

  const memberSinceLabel = formatDisplayDate(
    getTodayIstDateString(new Date(patient.createdAtIso))
  );

  const kpiCards = [
    {
      label: "Appointments",
      value: String(appointments.length),
      hint: "Scheduled & walk-in visits",
      icon: CalendarClock,
      badgeBg: "bg-[#E8E6FA] text-[#6B0F2D]",
    },
    {
      label: "Test Orders",
      value: String(orders.length),
      hint: "Blood panels & tests ordered",
      icon: FlaskConical,
      badgeBg: "bg-[#F8D7DD] text-[#6B0F2D]",
    },
    {
      label: "Verified Reports",
      value: String(verifiedReports.length),
      hint: "Signed PDF reports ready",
      icon: FileCheck2,
      badgeBg: "bg-emerald-100/85 text-emerald-700",
    },
    {
      label: "Outstanding Balance",
      value: formatInrFromPaise(patient.totalOutstandingPaise),
      hint: `Total billed: ${formatInrFromPaise(totalBilledPaise)}`,
      icon: Wallet,
      badgeBg: "bg-rose-100/85 text-[#D6336C]",
      mono: true,
    },
  ];

  const metaParts: string[] = [patient.patientCode];
  if (patient.ageYears !== null) metaParts.push(`${patient.ageYears} yrs`);
  if (patient.gender) {
    metaParts.push(patient.gender.replaceAll("_", " "));
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs font-medium text-[#6B7280]">
        <Link
          href="/patients"
          className="inline-flex items-center gap-1.5 font-semibold text-[#6B0F2D] hover:underline"
        >
          <ArrowLeft className="size-3.5" />
          Back to Patients
        </Link>
      </div>

      {/* Profile Hero Card */}
      <GlassCard className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
        <div className="flex min-w-0 items-start gap-4 sm:items-center">
          <div
            aria-hidden="true"
            className="brand-gradient-btn flex size-14 shrink-0 items-center justify-center rounded-2xl text-xl font-bold text-white shadow-md sm:size-16"
          >
            {getInitials(patient.fullName)}
          </div>

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="truncate text-2xl font-semibold tracking-tight text-[#1F1F1F]">
                {patient.fullName}
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F8D7DD] bg-[#F8D7DD]/65 px-2.5 py-0.5 text-xs font-semibold text-[#6B0F2D] capitalize">
                <span className="size-1.5 rounded-full bg-[#D6336C]" />
                {metaParts.join(" · ")}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6B7280]">
              <span className="inline-flex items-center gap-1.5">
                {patient.hasMobile ? (
                  <>
                    <Phone className="size-3.5 text-[#D6336C]" />
                    <span className="font-mono font-medium text-[#1F1F1F]">
                      {formatIndianMobile(patient.mobileNormalized)}
                    </span>
                  </>
                ) : (
                  <>
                    <PhoneOff className="size-3.5" />
                    No mobile on file
                  </>
                )}
              </span>

              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-3.5" />
                Patient since {memberSinceLabel}
              </span>

              {patient.referringDoctor ? (
                <span className="inline-flex items-center gap-1.5">
                  <Stethoscope className="size-3.5 text-[#6B0F2D]" />
                  {patient.referringDoctor}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            asChild
            variant="outline"
            className="h-9 rounded-full border-[#6B0F2D]/15 bg-white/85 px-3.5 text-xs font-semibold text-[#1F1F1F] hover:bg-[#F8D7DD]/40"
          >
            <Link href={`/appointments?patientId=${patient.id}&new=1`}>
              <CalendarClock className="size-3.5 text-[#D6336C]" />
              Schedule Appointment
            </Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setActiveTab("reports")}
            className="h-9 rounded-full border-[#6B0F2D]/15 bg-white/85 px-3.5 text-xs font-semibold text-[#1F1F1F] hover:bg-[#F8D7DD]/40"
          >
            <FileText className="size-3.5 text-[#6B0F2D]" />
            View Reports
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const openInv = invoices.find(
                (i) => i.balanceDuePaise > 0 && i.status !== "void"
              );
              if (openInv) {
                setPayingInvoice(openInv);
              } else {
                setActiveTab("billing");
              }
            }}
            className="h-9 rounded-full border-[#6B0F2D]/15 bg-white/85 px-3.5 text-xs font-semibold text-[#1F1F1F] hover:bg-[#F8D7DD]/40"
          >
            <ReceiptIndianRupee className="size-3.5 text-emerald-700" />
            Record Payment
          </Button>
          <Button
            asChild
            className="brand-gradient-btn h-9 rounded-full border-0 px-4 text-xs font-semibold text-white shadow-sm"
          >
            <Link href={`/orders/new?patientId=${patient.id}`}>
              <FlaskConical className="size-3.5" />
              Create Test Order
            </Link>
          </Button>
        </div>
      </GlassCard>

      {/* 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <GlassCard key={card.label} padding="sm" className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                  {card.label}
                </p>
                <p
                  className={
                    card.mono
                      ? "mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#1F1F1F]"
                      : "mt-1.5 text-2xl font-bold tabular-nums text-[#1F1F1F]"
                  }
                >
                  {card.value}
                </p>
                <p className="mt-1 truncate text-xs text-[#6B7280]">
                  {card.hint}
                </p>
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

      {/* Navigation Pills + Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
        <TabsList className="flex h-auto flex-wrap gap-1.5 rounded-2xl border border-white/80 bg-white/70 p-1.5 backdrop-blur-xl">
          <TabsTrigger value="overview" className="rounded-xl px-4 py-2 text-xs font-semibold">
            Overview
          </TabsTrigger>
          <TabsTrigger value="appointments" className="rounded-xl px-4 py-2 text-xs font-semibold">
            Appointments ({appointments.length})
          </TabsTrigger>
          <TabsTrigger value="orders" className="rounded-xl px-4 py-2 text-xs font-semibold">
            Test Orders &amp; Results ({orders.length})
          </TabsTrigger>
          <TabsTrigger value="reports" className="rounded-xl px-4 py-2 text-xs font-semibold">
            Verified Reports ({verifiedReports.length})
          </TabsTrigger>
          <TabsTrigger value="billing" className="rounded-xl px-4 py-2 text-xs font-semibold">
            Invoices &amp; Payments ({invoices.length})
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab: Airy 2-Column Layout */}
        <TabsContent value="overview">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Column: Clinical Info & Billing Summary */}
            <div className="space-y-5 lg:col-span-5">
              <GlassCard className="space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-white/75 pb-3">
                  <div className="flex items-center gap-2">
                    <Stethoscope className="size-4 text-[#D6336C]" />
                    <h2 className="text-base font-semibold text-[#1F1F1F]">
                      Clinical &amp; Contact Notes
                    </h2>
                  </div>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => setEditOpen(true)}
                    className="rounded-full border-[#6B0F2D]/15 bg-white px-3 text-xs font-semibold text-[#6B0F2D]"
                  >
                    <Pencil className="size-3" />
                    Edit
                  </Button>
                </div>

                <div className="grid gap-3 text-xs sm:grid-cols-2">
                  <div className="rounded-xl border border-white/85 bg-white/65 p-3">
                    <p className="text-[11px] font-medium text-[#6B7280]">
                      Date of Birth / Age
                    </p>
                    <p className="mt-0.5 font-semibold text-[#1F1F1F]">
                      {patient.dateOfBirth
                        ? formatDisplayDate(patient.dateOfBirth)
                        : "—"}
                      {patient.ageYears !== null
                        ? ` (${patient.ageYears} yrs)`
                        : ""}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/85 bg-white/65 p-3">
                    <p className="text-[11px] font-medium text-[#6B7280]">
                      Referring Doctor
                    </p>
                    <p className="mt-0.5 truncate font-semibold text-[#1F1F1F]">
                      {patient.referringDoctor || "Self / Walk-in"}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border border-white/85 bg-white/65 p-3 text-xs">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-[#6B7280]" />
                  <div>
                    <p className="text-[11px] font-medium text-[#6B7280]">
                      Address
                    </p>
                    <p className="mt-0.5 text-[#1F1F1F]">
                      {patient.address || "No residential address recorded."}
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div
                    className={
                      patient.allergies
                        ? "rounded-xl border border-rose-200/90 bg-rose-50/75 p-3 text-xs"
                        : "rounded-xl border border-white/85 bg-white/60 p-3 text-xs"
                    }
                  >
                    <p className="flex items-center gap-1.5 font-semibold text-[#6B0F2D]">
                      <AlertTriangle className="size-3.5 text-[#D6336C]" />
                      Allergies
                    </p>
                    <p className="mt-1 text-[#1F1F1F]">
                      {patient.allergies || "No known allergies recorded."}
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/85 bg-white/60 p-3 text-xs">
                    <p className="flex items-center gap-1.5 font-semibold text-[#1F1F1F]">
                      <Pill className="size-3.5 text-[#D6336C]" />
                      Current Medications
                    </p>
                    <p className="mt-1 text-[#6B7280]">
                      {patient.currentMedications ||
                        "No current medications listed."}
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/85 bg-white/60 p-3 text-xs">
                    <p className="font-semibold text-[#1F1F1F]">
                      Relevant Medical Notes
                    </p>
                    <p className="mt-1 whitespace-pre-line text-[#6B7280]">
                      {patient.medicalNotes || "No clinical notes added yet."}
                    </p>
                  </div>
                </div>
              </GlassCard>

              {/* Billing Summary Card */}
              <GlassCard className="space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-white/75 pb-3">
                  <div className="flex items-center gap-2">
                    <ReceiptIndianRupee className="size-4 text-[#D6336C]" />
                    <h2 className="text-base font-semibold text-[#1F1F1F]">
                      Billing Summary
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("billing")}
                    className="text-xs font-semibold text-[#6B0F2D] hover:underline"
                  >
                    View all
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-xl border border-white/85 bg-white/65 p-3">
                    <p className="text-[10px] font-semibold tracking-wider text-[#6B7280] uppercase">
                      Invoiced
                    </p>
                    <p className="mt-1 font-mono text-sm font-bold text-[#1F1F1F]">
                      {formatInrFromPaise(totalBilledPaise)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/85 bg-white/65 p-3">
                    <p className="text-[10px] font-semibold tracking-wider text-[#6B7280] uppercase">
                      Paid
                    </p>
                    <p className="mt-1 font-mono text-sm font-bold text-emerald-700">
                      {formatInrFromPaise(totalPaidPaise)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#F8D7DD] bg-[#F8D7DD]/35 p-3">
                    <p className="text-[10px] font-semibold tracking-wider text-[#6B0F2D] uppercase">
                      Balance
                    </p>
                    <p className="mt-1 font-mono text-sm font-bold text-[#6B0F2D]">
                      {formatInrFromPaise(patient.totalOutstandingPaise)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <span className="text-[#6B7280]">
                    {invoices.length} invoice(s) · {payments.length} receipt(s)
                  </span>
                  <Button
                    asChild
                    size="xs"
                    variant="outline"
                    className="rounded-full border-[#6B0F2D]/15 bg-white px-3 text-xs font-semibold text-[#6B0F2D]"
                  >
                    <Link href={`/billing?patientId=${patient.id}&new=1`}>
                      + Create Invoice
                    </Link>
                  </Button>
                </div>
              </GlassCard>
            </div>

            {/* Right Column: Diagnostic Timeline & Verified Reports */}
            <div className="space-y-5 lg:col-span-7">
              <GlassCard className="space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-white/75 pb-3">
                  <div className="flex items-center gap-2">
                    <Activity className="size-4 text-[#D6336C]" />
                    <h2 className="text-base font-semibold text-[#1F1F1F]">
                      Diagnostic &amp; Visit Timeline
                    </h2>
                  </div>
                  <span className="rounded-full bg-[#E8E6FA]/75 px-2.5 py-0.5 text-[11px] font-semibold text-[#6B0F2D]">
                    {orders.length} Orders · {appointments.length} Visits
                  </span>
                </div>

                {timelineItems.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#6B0F2D]/15 bg-white/50 p-6 text-center text-xs text-[#6B7280]">
                    No appointments or test orders recorded yet. Use{" "}
                    <strong className="text-[#6B0F2D]">Create Test Order</strong>{" "}
                    above to begin.
                  </div>
                ) : (
                  <div className="relative ml-2.5 space-y-4 border-l-2 border-[#F8D7DD] pl-5">
                    {timelineItems.map((item) => (
                      <div
                        key={item.id}
                        className="relative flex flex-col justify-between gap-3 rounded-2xl border border-white/85 bg-white/75 p-3.5 sm:flex-row sm:items-center"
                      >
                        <span
                          aria-hidden="true"
                          className={
                            item.kind === "order"
                              ? "absolute -left-[27px] top-5 size-3 rounded-full border-2 border-white bg-[#D6336C] shadow-xs"
                              : "absolute -left-[27px] top-5 size-3 rounded-full border-2 border-white bg-[#6B0F2D] shadow-xs"
                          }
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-semibold tracking-wide text-[#D6336C] uppercase">
                              {item.dateLabel}
                            </span>
                            <StatusPill status={item.status} />
                          </div>
                          <p className="truncate text-sm font-semibold text-[#1F1F1F]">
                            {item.title}
                          </p>
                          <p className="truncate text-xs text-[#6B7280]">
                            {item.subtitle}
                          </p>
                        </div>
                        <Button
                          asChild
                          size="xs"
                          variant="outline"
                          className="shrink-0 rounded-full border-[#6B0F2D]/15 bg-white px-3 text-xs font-semibold text-[#6B0F2D]"
                        >
                          <Link href={item.href}>{item.actionLabel}</Link>
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </GlassCard>

              <GlassCard className="space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-white/75 pb-3">
                  <div className="flex items-center gap-2">
                    <FileCheck2 className="size-4 text-emerald-600" />
                    <h2 className="text-base font-semibold text-[#1F1F1F]">
                      Verified Reports Ready
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("reports")}
                    className="text-xs font-semibold text-[#6B0F2D] hover:underline"
                  >
                    All reports ({verifiedReports.length})
                  </button>
                </div>

                {verifiedReports.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-[#6B0F2D]/15 bg-white/50 p-5 text-center text-xs text-[#6B7280]">
                    No professionally verified PDF reports uploaded yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {verifiedReports.slice(0, 3).map((rep) => (
                      <VerifiedReportRow
                        key={rep.id}
                        report={rep}
                        onShare={setShareReport}
                      />
                    ))}
                  </div>
                )}
              </GlassCard>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="appointments">
          {appointments.length === 0 ? (
            <EmptyState
              icon={<CalendarClock className="size-6" />}
              title="No appointments recorded"
              description="Schedule an appointment or walk-in visit for this patient."
              action={
                <Button
                  asChild
                  className="brand-gradient-btn rounded-full border-0 text-white"
                >
                  <Link href={`/appointments?patientId=${patient.id}&new=1`}>
                    Schedule Appointment
                  </Link>
                </Button>
              }
            />
          ) : (
            <GlassCard className="space-y-3">
              {appointments.map((appt) => (
                <div
                  key={appt.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/80 bg-white/70 p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#1F1F1F]">
                        {formatDisplayDate(appt.scheduledDate)} at{" "}
                        {formatDisplayTime(appt.scheduledTime)}
                      </span>
                      <StatusPill status={appt.visitType} />
                      <StatusPill status={appt.status} />
                    </div>
                    {appt.notes ? (
                      <p className="mt-1 text-xs text-[#6B7280]">{appt.notes}</p>
                    ) : null}
                  </div>
                  {appt.convertedOrderId ? (
                    <Button
                      asChild
                      size="xs"
                      variant="outline"
                      className="rounded-full"
                    >
                      <Link href={`/orders/${appt.convertedOrderId}`}>
                        View Linked Order
                      </Link>
                    </Button>
                  ) : appt.status === "scheduled" ? (
                    <Button
                      asChild
                      size="xs"
                      className="brand-gradient-btn rounded-full border-0 text-white"
                    >
                      <Link
                        href={`/orders/new?patientId=${patient.id}&appointmentId=${appt.id}`}
                      >
                        Convert to Test Order
                      </Link>
                    </Button>
                  ) : null}
                </div>
              ))}
            </GlassCard>
          )}
        </TabsContent>

        <TabsContent value="orders">
          {orders.length === 0 ? (
            <EmptyState
              icon={<FlaskConical className="size-6" />}
              title="No test orders yet"
              description="Create a single-test or multi-test blood order for this patient."
              action={
                <Button
                  asChild
                  className="brand-gradient-btn rounded-full border-0 text-white"
                >
                  <Link href={`/orders/new?patientId=${patient.id}`}>
                    Create Test Order
                  </Link>
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {orders.map((order) => (
                <GlassCard key={order.id} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <Link
                        href={`/orders/${order.id}`}
                        className="font-mono text-sm font-bold text-[#6B0F2D] hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                      <p className="text-xs text-[#6B7280]">
                        Order Date: {formatDisplayDate(order.orderDate)} ·{" "}
                        {order.tests.length} test(s)
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill status={order.overallSampleStatus} />
                      <StatusPill status={order.overallVerificationStatus} />
                      <Button
                        asChild
                        size="xs"
                        variant="outline"
                        className="rounded-full"
                      >
                        <Link href={`/orders/${order.id}`}>Open Order</Link>
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {order.tests.map((test) => (
                      <div
                        key={test.testItemId}
                        className="rounded-xl border border-white/80 bg-white/75 px-3 py-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[#1F1F1F]">
                            {test.testName}
                          </span>
                          <span className="text-[11px] text-[#6B7280]">
                            Sample: {test.sampleStatus} · Result:{" "}
                            {test.resultStatus}
                          </span>
                        </div>
                        {test.parameters.length > 0 ? (
                          <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                            {test.parameters.map((param) => (
                              <div
                                key={param.parameterId}
                                className="flex items-center justify-between rounded-lg bg-[#E8E6FA]/35 px-2.5 py-1"
                              >
                                <span className="text-[#6B7280]">
                                  {param.parameterName}
                                </span>
                                <span className="font-mono font-semibold text-[#1F1F1F]">
                                  {param.resultValue} {param.unit}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </GlassCard>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="reports">
          {verifiedReports.length === 0 ? (
            <EmptyState
              icon={<FileText className="size-6" />}
              title="No verified PDF reports yet"
              description="Verified reports appear here once test results are entered and signed by a qualified external professional."
            />
          ) : (
            <GlassCard className="space-y-3">
              {verifiedReports.map((rep) => (
                <VerifiedReportRow
                  key={rep.id}
                  report={rep}
                  onShare={setShareReport}
                />
              ))}
            </GlassCard>
          )}
        </TabsContent>

        <TabsContent value="billing" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#6B7280]">
              Outstanding Balance:{" "}
              <strong className="font-mono text-sm text-[#D6336C]">
                {formatInrFromPaise(patient.totalOutstandingPaise)}
              </strong>
            </p>
            <Button
              asChild
              size="sm"
              className="brand-gradient-btn rounded-full border-0 text-white"
            >
              <Link href={`/billing?patientId=${patient.id}&new=1`}>
                <ReceiptIndianRupee className="size-3.5" />
                Create Invoice
              </Link>
            </Button>
          </div>

          {invoices.length === 0 ? (
            <EmptyState
              icon={<ReceiptIndianRupee className="size-6" />}
              title="No invoices recorded yet"
              description="Create a manual invoice for this patient to record Cash or UPI payments."
            />
          ) : (
            <GlassCard className="space-y-3">
              <h3 className="text-sm font-semibold text-[#1F1F1F]">
                Invoice History ({invoices.length})
              </h3>
              {invoices.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/80 bg-white/75 p-3.5 text-xs"
                >
                  <div>
                    <Link
                      href={`/billing/${inv.id}`}
                      className="font-mono text-sm font-bold text-[#6B0F2D] hover:underline"
                    >
                      {inv.invoiceNumber}
                    </Link>
                    <p className="text-[#6B7280]">
                      {formatDisplayDate(inv.invoiceDate)} · Net:{" "}
                      {formatInrFromPaise(inv.netAmountPaise)} · Due:{" "}
                      <span className="font-semibold text-[#D6336C]">
                        {formatInrFromPaise(inv.balanceDuePaise)}
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill
                      status={inv.status}
                      tone={
                        inv.status === "paid"
                          ? "emerald"
                          : inv.status === "partial"
                            ? "amber"
                            : inv.status === "void"
                              ? "slate"
                              : "rose"
                      }
                    />
                    {inv.balanceDuePaise > 0 && inv.status !== "void" ? (
                      <Button
                        type="button"
                        size="xs"
                        onClick={() => setPayingInvoice(inv)}
                        className="rounded-full border-0 bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        <Wallet className="size-3" />
                        Pay
                      </Button>
                    ) : null}
                    <Button
                      asChild
                      size="xs"
                      variant="outline"
                      className="rounded-full"
                    >
                      <Link href={`/billing/${inv.id}/print`}>
                        <Printer className="size-3" />
                        A4
                      </Link>
                    </Button>
                  </div>
                </div>
              ))}
            </GlassCard>
          )}

          {payments.length > 0 ? (
            <GlassCard variant="subtle" className="space-y-3">
              <h3 className="text-sm font-semibold text-[#1F1F1F]">
                Payment Receipts History ({payments.length})
              </h3>
              <div className="space-y-2">
                {payments.map((pay) => (
                  <div
                    key={pay.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/80 bg-white/75 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-mono font-semibold text-[#1F1F1F]">
                        {pay.receiptNumber}
                      </span>{" "}
                      <span className="text-[#6B7280]">
                        · {formatDisplayDate(pay.paymentDate)} ·{" "}
                        {pay.method.toUpperCase()}
                        {pay.upiReference ? ` (${pay.upiReference})` : ""}
                      </span>
                    </div>
                    <span className="font-mono font-semibold text-emerald-700">
                      {formatInrFromPaise(pay.amountPaise)}
                    </span>
                  </div>
                ))}
              </div>
            </GlassCard>
          ) : null}
        </TabsContent>
      </Tabs>

      <EditPatientProfileDialog
        key={`${patient.id}-${patient.updatedAtIso}`}
        open={editOpen}
        onOpenChange={setEditOpen}
        patient={patient}
        onUpdated={(updated) => {
          setPatient(updated);
          router.refresh();
        }}
      />

      <WhatsAppShareDialog
        open={Boolean(shareReport)}
        onOpenChange={(open) => {
          if (!open) setShareReport(null);
        }}
        report={shareReport}
        patientMobile={patient.mobileNormalized}
      />

      <RecordPaymentDialog
        key={payingInvoice?.id ?? "none"}
        open={Boolean(payingInvoice)}
        onOpenChange={(open) => {
          if (!open) setPayingInvoice(null);
        }}
        invoice={payingInvoice}
        onRecorded={() => {
          router.refresh();
        }}
      />
    </div>
  );
}
