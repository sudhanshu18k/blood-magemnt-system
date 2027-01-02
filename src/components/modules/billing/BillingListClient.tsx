"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownUp,
  Clock,
  Eye,
  FileSpreadsheet,
  IndianRupee,
  Plus,
  Printer,
  ReceiptIndianRupee,
  Search,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/glass/EmptyState";
import { GlassCard } from "@/components/glass/GlassCard";
import { StatusPill } from "@/components/glass/StatusPill";
import { CreateInvoiceDialog } from "@/components/modules/billing/CreateInvoiceDialog";
import { RecordPaymentDialog } from "@/components/modules/billing/RecordPaymentDialog";
import { formatInrFromPaise } from "@/lib/utils/currency";
import { formatDisplayDate, getTodayIstDateString } from "@/lib/utils/date";
import type {
  InvoiceDTO,
  PatientDTO,
  PaymentDTO,
  TestOrderDTO,
} from "@/types/domain";

type BillingTab = "invoices" | "payments";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "P";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0].slice(0, 1)}${parts[parts.length - 1].slice(0, 1)}`.toUpperCase();
}

export function BillingListClient({
  initialInvoices,
  initialPayments = [],
  prefillPatient = null,
  linkedOrder = null,
  openNewByDefault = false,
}: {
  initialInvoices: InvoiceDTO[];
  initialPayments?: PaymentDTO[];
  prefillPatient?: PatientDTO | null;
  linkedOrder?: TestOrderDTO | null;
  openNewByDefault?: boolean;
}) {
  const router = useRouter();
  const [invoices, setInvoices] = React.useState(initialInvoices);
  const [payments, setPayments] = React.useState(initialPayments);
  const [activeTab, setActiveTab] = React.useState<BillingTab>("invoices");
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [methodFilter, setMethodFilter] = React.useState<
    "all" | "cash" | "upi"
  >("all");
  const [sortOrder, setSortOrder] = React.useState<"desc" | "asc">("desc");
  const [createOpen, setCreateOpen] = React.useState(openNewByDefault);
  const [payingInvoice, setPayingInvoice] = React.useState<InvoiceDTO | null>(
    null
  );

  const todayIst = getTodayIstDateString();

  const nonVoidInvoices = React.useMemo(
    () => invoices.filter((i) => i.status !== "void"),
    [invoices]
  );

  const totalCollectedPaise = React.useMemo(
    () => nonVoidInvoices.reduce((sum, i) => sum + i.paidAmountPaise, 0),
    [nonVoidInvoices]
  );

  const totalOutstandingPaise = React.useMemo(
    () => nonVoidInvoices.reduce((sum, i) => sum + i.balanceDuePaise, 0),
    [nonVoidInvoices]
  );

  const awaitingSettlementCount = React.useMemo(
    () => nonVoidInvoices.filter((i) => i.balanceDuePaise > 0).length,
    [nonVoidInvoices]
  );

  const paidInvoicesCount = React.useMemo(
    () => nonVoidInvoices.filter((i) => i.status === "paid").length,
    [nonVoidInvoices]
  );

  const partialInvoicesCount = React.useMemo(
    () => nonVoidInvoices.filter((i) => i.status === "partial").length,
    [nonVoidInvoices]
  );

  const todayCashPaise = React.useMemo(
    () =>
      payments
        .filter((p) => p.paymentDate === todayIst && p.method === "cash")
        .reduce((sum, p) => sum + p.amountPaise, 0),
    [payments, todayIst]
  );

  const todayUpiPaise = React.useMemo(
    () =>
      payments
        .filter((p) => p.paymentDate === todayIst && p.method === "upi")
        .reduce((sum, p) => sum + p.amountPaise, 0),
    [payments, todayIst]
  );

  const filteredInvoices = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = invoices.filter((inv) => {
      if (statusFilter !== "all" && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.patientNameSnapshot.toLowerCase().includes(q) ||
        inv.patientCodeSnapshot.toLowerCase().includes(q) ||
        (inv.orderNumberSnapshot?.toLowerCase().includes(q) ?? false)
      );
    });
    return [...list].sort((a, b) =>
      sortOrder === "desc"
        ? b.createdAtIso.localeCompare(a.createdAtIso)
        : a.createdAtIso.localeCompare(b.createdAtIso)
    );
  }, [invoices, search, statusFilter, sortOrder]);

  const filteredPayments = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((pay) => {
      if (methodFilter !== "all" && pay.method !== methodFilter) return false;
      if (!q) return true;
      return (
        pay.receiptNumber.toLowerCase().includes(q) ||
        pay.invoiceNumberSnapshot.toLowerCase().includes(q) ||
        pay.patientNameSnapshot.toLowerCase().includes(q) ||
        (pay.upiReference?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [payments, search, methodFilter]);

  const kpiCards = [
    {
      label: "Total Revenue",
      value: formatInrFromPaise(totalCollectedPaise),
      hint: "All-time collected",
      icon: IndianRupee,
      badgeBg: "bg-emerald-100/85 text-emerald-700",
      pillClass: "bg-emerald-50 text-emerald-700",
      valueClass: "text-[#1F1F1F]",
    },
    {
      label: "Today's Inflow",
      value: formatInrFromPaise(todayCashPaise + todayUpiPaise),
      hint: `Cash: ${formatInrFromPaise(todayCashPaise)} · UPI: ${formatInrFromPaise(todayUpiPaise)}`,
      icon: Wallet,
      badgeBg: "bg-[#E8E6FA] text-[#6B0F2D]",
      pillClass: "bg-[#E8E6FA]/75 text-[#6B0F2D]",
      valueClass: "text-[#1F1F1F]",
    },
    {
      label: "Pending Due",
      value: formatInrFromPaise(totalOutstandingPaise),
      hint: `${awaitingSettlementCount} awaiting settlement`,
      icon: Clock,
      badgeBg: "bg-rose-100/85 text-[#D6336C]",
      pillClass: "bg-[#F8D7DD]/70 text-[#6B0F2D]",
      valueClass: "text-[#D6336C]",
    },
    {
      label: "Total Invoices",
      value: String(nonVoidInvoices.length),
      hint: `${paidInvoicesCount} paid · ${partialInvoicesCount} partial`,
      icon: FileSpreadsheet,
      badgeBg: "bg-[#F8D7DD] text-[#6B0F2D]",
      pillClass: "bg-white/80 text-[#6B7280]",
      valueClass: "text-[#1F1F1F]",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Clean Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[#1F1F1F] sm:text-3xl">
            Billing &amp; Invoices
          </h1>
          <p className="text-xs font-semibold tracking-wider text-[#D6336C] uppercase">
            {nonVoidInvoices.length}{" "}
            {nonVoidInvoices.length === 1
              ? "Total Invoice"
              : "Total Invoices"}
          </p>
        </div>

        <Button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="brand-gradient-btn h-11 rounded-full border-0 px-5 text-sm font-semibold text-white shadow-md"
        >
          <Plus className="size-4" />
          Create Invoice
        </Button>
      </div>

      {/* Tab Switcher */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-white/85 bg-white/75 p-1 shadow-xs backdrop-blur-md">
        <button
          type="button"
          onClick={() => setActiveTab("invoices")}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
            activeTab === "invoices"
              ? "bg-white text-[#6B0F2D] shadow-sm ring-1 ring-[#F8D7DD]"
              : "text-[#6B7280] hover:text-[#1F1F1F]"
          }`}
        >
          <ReceiptIndianRupee
            className={`size-3.5 ${
              activeTab === "invoices" ? "text-[#D6336C]" : "text-[#6B7280]"
            }`}
          />
          Patient Invoices
          <span className="rounded-full bg-[#F8D7DD]/70 px-2 py-0.5 text-[10px] font-bold text-[#6B0F2D]">
            {invoices.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("payments")}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
            activeTab === "payments"
              ? "bg-white text-[#6B0F2D] shadow-sm ring-1 ring-[#F8D7DD]"
              : "text-[#6B7280] hover:text-[#1F1F1F]"
          }`}
        >
          <Wallet
            className={`size-3.5 ${
              activeTab === "payments" ? "text-[#D6336C]" : "text-[#6B7280]"
            }`}
          />
          Payments History Log
          <span className="rounded-full bg-[#E8E6FA]/80 px-2 py-0.5 text-[10px] font-bold text-[#6B0F2D]">
            {payments.length}
          </span>
        </button>
      </div>

      {/* 4 Pastel Icon KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <GlassCard
              key={card.label}
              padding="sm"
              className="flex items-start justify-between gap-3"
            >
              <div className="min-w-0 space-y-2">
                <p className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                  {card.label}
                </p>
                <p
                  className={`font-mono text-2xl font-bold tabular-nums ${card.valueClass}`}
                >
                  {card.value}
                </p>
                <span
                  className={`inline-block max-w-full truncate rounded-full px-2.5 py-0.5 text-[11px] font-medium ${card.pillClass}`}
                >
                  {card.hint}
                </span>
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

      {/* Search & Filter Pills Row */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-64 flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-3 left-3.5 size-4 text-[#6B7280]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeTab === "invoices"
                  ? "Search patient, invoice #, or order #..."
                  : "Search receipt #, invoice #, patient, or UTR..."
              }
              className="h-10 rounded-full border border-white/85 bg-white/80 pl-10 pr-4 text-sm text-[#1F1F1F] shadow-xs backdrop-blur-md placeholder:text-[#6B7280]/80 focus-visible:border-[#D6336C]/40 focus-visible:ring-[#D6336C]/25"
            />
          </div>

          {activeTab === "invoices" ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: "all", label: "All" },
                  { key: "paid", label: "Paid" },
                  { key: "partial", label: "Partial" },
                  { key: "unpaid", label: "Unpaid" },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setStatusFilter(pill.key)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    statusFilter === pill.key
                      ? "bg-[#6B0F2D] text-white shadow-xs"
                      : "border border-white/85 bg-white/75 text-[#6B7280] hover:bg-white hover:text-[#1F1F1F]"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: "all", label: "All Methods" },
                  { key: "cash", label: "Cash" },
                  { key: "upi", label: "UPI" },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setMethodFilter(pill.key)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    methodFilter === pill.key
                      ? "bg-[#6B0F2D] text-white shadow-xs"
                      : "border border-white/85 bg-white/75 text-[#6B7280] hover:bg-white hover:text-[#1F1F1F]"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {activeTab === "invoices" ? (
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setSortOrder((prev) => (prev === "desc" ? "asc" : "desc"))
            }
            className="h-9 self-start rounded-full border-white/85 bg-white/80 px-4 text-xs font-semibold text-[#1F1F1F] shadow-xs hover:bg-white lg:self-auto"
          >
            <ArrowDownUp className="size-3.5 text-[#6B0F2D]" />
            {sortOrder === "desc" ? "Newest First" : "Oldest First"}
          </Button>
        ) : null}
      </div>

      {/* Invoices Table or Payments History Log */}
      {activeTab === "invoices" ? (
        filteredInvoices.length === 0 ? (
          <EmptyState
            icon={<ReceiptIndianRupee className="size-6" />}
            title="No invoice history available"
            description="Create a flexible manual invoice for any patient or directly from a test order."
            action={
              search || statusFilter !== "all" ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("all");
                  }}
                  className="h-10 rounded-full border-[#6B0F2D]/15 bg-white/85 px-5 text-xs font-semibold text-[#6B0F2D]"
                >
                  Clear Filters
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="brand-gradient-btn h-10 rounded-full border-0 px-5 text-xs font-semibold text-white"
                >
                  <Plus className="size-4" />
                  Create Invoice
                </Button>
              )
            }
          />
        ) : (
          <GlassCard padding="none" className="overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="h-11 border-white/75 bg-white/50 hover:bg-white/50">
                    <TableHead className="pl-6 text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                      Invoice
                    </TableHead>
                    <TableHead className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                      Patient
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                      Net Total
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                      Paid
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                      Due
                    </TableHead>
                    <TableHead className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                      Status
                    </TableHead>
                    <TableHead className="pr-6 text-right text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredInvoices.map((inv) => (
                    <TableRow
                      key={inv.id}
                      className="border-white/65 transition-colors hover:bg-[#FDF8FA]/80"
                    >
                      <TableCell className="py-3.5 pl-6">
                        <Link
                          href={`/billing/${inv.id}`}
                          className="font-mono text-xs font-bold text-[#6B0F2D] hover:underline"
                        >
                          {inv.invoiceNumber}
                        </Link>
                        <p className="mt-0.5 text-[11px] text-[#6B7280]">
                          {formatDisplayDate(inv.invoiceDate)}
                        </p>
                      </TableCell>
                      <TableCell className="py-3.5">
                        <Link
                          href={`/patients/${inv.patientId}`}
                          className="group flex items-center gap-3"
                        >
                          <span
                            aria-hidden="true"
                            className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#F8D7DD]/75 text-xs font-bold text-[#6B0F2D] transition group-hover:bg-[#F8D7DD]"
                          >
                            {getInitials(inv.patientNameSnapshot)}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-[#1F1F1F] group-hover:text-[#6B0F2D]">
                              {inv.patientNameSnapshot}
                            </span>
                            <span className="font-mono text-[11px] text-[#6B7280]">
                              {inv.patientCodeSnapshot}
                              {inv.orderNumberSnapshot
                                ? ` · ${inv.orderNumberSnapshot}`
                                : ""}
                            </span>
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell className="py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-[#1F1F1F]">
                        {formatInrFromPaise(inv.netAmountPaise)}
                      </TableCell>
                      <TableCell className="py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-emerald-700">
                        {formatInrFromPaise(inv.paidAmountPaise)}
                      </TableCell>
                      <TableCell className="py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-[#D6336C]">
                        {formatInrFromPaise(inv.balanceDuePaise)}
                      </TableCell>
                      <TableCell className="py-3.5">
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
                      </TableCell>
                      <TableCell className="py-3.5 pr-6 text-right">
                        <div className="flex justify-end gap-2">
                          {inv.balanceDuePaise > 0 && inv.status !== "void" ? (
                            <Button
                              type="button"
                              size="xs"
                              onClick={() => setPayingInvoice(inv)}
                              className="h-8 rounded-full border-0 bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                            >
                              <Wallet className="size-3.5" />
                              Pay
                            </Button>
                          ) : null}
                          <Button
                            asChild
                            size="xs"
                            variant="outline"
                            className="h-8 rounded-full border-[#6B0F2D]/15 bg-white/90 px-3 text-xs font-semibold text-[#1F1F1F] hover:bg-[#F8D7DD]/40"
                          >
                            <Link href={`/billing/${inv.id}/print`}>
                              <Printer className="size-3.5" />
                              A4
                            </Link>
                          </Button>
                          <Button
                            asChild
                            size="xs"
                            variant="outline"
                            className="h-8 rounded-full border-[#6B0F2D]/15 bg-white/90 px-3 text-xs font-semibold text-[#6B0F2D] hover:bg-[#F8D7DD]/40"
                          >
                            <Link href={`/billing/${inv.id}`}>
                              <Eye className="size-3.5" />
                              View
                            </Link>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </GlassCard>
        )
      ) : filteredPayments.length === 0 ? (
        <EmptyState
          icon={<Wallet className="size-6" />}
          title="No payment receipts recorded"
          description="Cash and UPI payment receipts appear here with permanent timestamps without overwriting prior payments."
          action={
            search || methodFilter !== "all" ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setMethodFilter("all");
                }}
                className="h-10 rounded-full border-[#6B0F2D]/15 bg-white/85 px-5 text-xs font-semibold text-[#6B0F2D]"
              >
                Clear Filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <GlassCard padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="h-11 border-white/75 bg-white/50 hover:bg-white/50">
                  <TableHead className="pl-6 text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                    Receipt
                  </TableHead>
                  <TableHead className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                    Patient
                  </TableHead>
                  <TableHead className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                    Invoice
                  </TableHead>
                  <TableHead className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                    Method
                  </TableHead>
                  <TableHead className="pr-6 text-right text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                    Amount
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPayments.map((pay) => (
                  <TableRow
                    key={pay.id}
                    className="border-white/65 transition-colors hover:bg-[#FDF8FA]/80"
                  >
                    <TableCell className="py-3.5 pl-6">
                      <span className="font-mono text-xs font-bold text-[#1F1F1F]">
                        {pay.receiptNumber}
                      </span>
                      <p className="mt-0.5 text-[11px] text-[#6B7280]">
                        {formatDisplayDate(pay.paymentDate)}
                      </p>
                    </TableCell>
                    <TableCell className="py-3.5">
                      <Link
                        href={`/patients/${pay.patientId}`}
                        className="font-semibold text-[#1F1F1F] hover:text-[#6B0F2D]"
                      >
                        {pay.patientNameSnapshot}
                      </Link>
                    </TableCell>
                    <TableCell className="py-3.5">
                      <Link
                        href={`/billing/${pay.invoiceId}`}
                        className="font-mono text-xs font-semibold text-[#6B0F2D] hover:underline"
                      >
                        {pay.invoiceNumberSnapshot}
                      </Link>
                    </TableCell>
                    <TableCell className="py-3.5">
                      <StatusPill
                        status={pay.method}
                        label={pay.method.toUpperCase()}
                        tone={pay.method === "cash" ? "emerald" : "lavender"}
                      />
                      {pay.upiReference ? (
                        <p className="mt-0.5 font-mono text-[11px] text-[#6B7280]">
                          Ref: {pay.upiReference}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="py-3.5 pr-6 text-right font-mono text-xs font-bold tabular-nums text-emerald-700">
                      {formatInrFromPaise(pay.amountPaise)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </GlassCard>
      )}

      <CreateInvoiceDialog
        key={`${prefillPatient?.id ?? "none"}-${linkedOrder?.id ?? "none"}`}
        open={createOpen}
        onOpenChange={setCreateOpen}
        defaultPatient={prefillPatient}
        linkedOrder={linkedOrder}
        onCreated={(created) => {
          setInvoices((prev) => [created, ...prev]);
          router.refresh();
        }}
      />

      <RecordPaymentDialog
        key={payingInvoice?.id ?? "none"}
        open={Boolean(payingInvoice)}
        onOpenChange={(open) => {
          if (!open) setPayingInvoice(null);
        }}
        invoice={payingInvoice}
        onRecorded={({ invoice: updated, payment }) => {
          setInvoices((prev) =>
            prev.map((i) => (i.id === updated.id ? updated : i))
          );
          setPayments((prev) => [payment, ...prev]);
          router.refresh();
        }}
      />
    </div>
  );
}
