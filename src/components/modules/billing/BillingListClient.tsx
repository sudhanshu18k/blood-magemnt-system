"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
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
import { PageHeader } from "@/components/glass/PageHeader";
import { StatusPill } from "@/components/glass/StatusPill";
import { CreateInvoiceDialog } from "@/components/modules/billing/CreateInvoiceDialog";
import { RecordPaymentDialog } from "@/components/modules/billing/RecordPaymentDialog";
import { formatInrFromPaise } from "@/lib/utils/currency";
import { formatDisplayDate } from "@/lib/utils/date";
import type { InvoiceDTO, PatientDTO, TestOrderDTO } from "@/types/domain";

export function BillingListClient({
  initialInvoices,
  prefillPatient = null,
  linkedOrder = null,
  openNewByDefault = false,
}: {
  initialInvoices: InvoiceDTO[];
  prefillPatient?: PatientDTO | null;
  linkedOrder?: TestOrderDTO | null;
  openNewByDefault?: boolean;
}) {
  const router = useRouter();
  const [invoices, setInvoices] = React.useState(initialInvoices);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [createOpen, setCreateOpen] = React.useState(openNewByDefault);
  const [payingInvoice, setPayingInvoice] = React.useState<InvoiceDTO | null>(
    null
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== "all" && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.patientNameSnapshot.toLowerCase().includes(q) ||
        inv.patientCodeSnapshot.toLowerCase().includes(q) ||
        (inv.orderNumberSnapshot?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [invoices, search, statusFilter]);

  const totalOutstandingPaise = React.useMemo(
    () =>
      invoices
        .filter((i) => i.status !== "void")
        .reduce((sum, i) => sum + i.balanceDuePaise, 0),
    [invoices]
  );

  const totalCollectedPaise = React.useMemo(
    () =>
      invoices
        .filter((i) => i.status !== "void")
        .reduce((sum, i) => sum + i.paidAmountPaise, 0),
    [invoices]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Finance & Receipts"
        title="Billing & Payments"
        description="Create flexible manual invoices in ₹, record Cash/UPI full or partial payments without overwriting history, and print A4 bills."
        actions={
          <Button
            onClick={() => setCreateOpen(true)}
            className="brand-gradient-btn h-10 rounded-xl border-0 px-4 text-white"
          >
            <Plus className="size-4" />
            Create Invoice
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <GlassCard variant="subtle" padding="sm">
          <p className="text-xs font-medium text-[#6B7280]">Total Invoices</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#1F1F1F]">
            {invoices.filter((i) => i.status !== "void").length}
          </p>
        </GlassCard>
        <GlassCard variant="subtle" padding="sm">
          <p className="text-xs font-medium text-[#6B7280]">
            Total Collected (Shown)
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700">
            {formatInrFromPaise(totalCollectedPaise)}
          </p>
        </GlassCard>
        <GlassCard variant="subtle" padding="sm">
          <p className="text-xs font-medium text-[#6B7280]">
            Outstanding Balance
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#D6336C]">
            {formatInrFromPaise(totalOutstandingPaise)}
          </p>
        </GlassCard>
      </div>

      <GlassCard
        padding="sm"
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex flex-1 items-center gap-2">
          <Search className="ml-2 size-4 shrink-0 text-[#6B7280]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by invoice #, patient name, or order #..."
            className="h-9 border-0 bg-transparent shadow-none focus-visible:ring-0"
          />
        </div>
        <select
          aria-label="Filter by invoice status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-xl border border-white/85 bg-white/80 px-3 text-xs font-medium text-[#1F1F1F]"
        >
          <option value="all">All Statuses</option>
          <option value="unpaid">Unpaid</option>
          <option value="partial">Partial</option>
          <option value="paid">Paid</option>
          <option value="void">Void</option>
        </select>
      </GlassCard>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ReceiptIndianRupee className="size-6" />}
          title="No invoices found"
          description="Create an invoice manually for any patient or directly from a test order."
          action={
            <Button
              onClick={() => setCreateOpen(true)}
              className="brand-gradient-btn rounded-xl border-0 text-white"
            >
              <Plus className="size-4" />
              Create Invoice
            </Button>
          }
        />
      ) : (
        <GlassCard padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-white/75 bg-white/45 hover:bg-white/45">
                  <TableHead className="pl-5">Invoice</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead className="text-right">Net Total</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead className="text-right">Balance Due</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="pr-5 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((inv) => (
                  <TableRow
                    key={inv.id}
                    className="border-white/65 hover:bg-white/55"
                  >
                    <TableCell className="pl-5">
                      <Link
                        href={`/billing/${inv.id}`}
                        className="font-mono text-xs font-bold text-[#6B0F2D] hover:underline"
                      >
                        {inv.invoiceNumber}
                      </Link>
                      <p className="text-[11px] text-[#6B7280]">
                        {formatDisplayDate(inv.invoiceDate)}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/patients/${inv.patientId}`}
                        className="font-semibold text-[#1F1F1F] hover:text-[#6B0F2D]"
                      >
                        {inv.patientNameSnapshot}
                      </Link>
                      <p className="font-mono text-[11px] text-[#6B7280]">
                        {inv.patientCodeSnapshot}
                        {inv.orderNumberSnapshot
                          ? ` · ${inv.orderNumberSnapshot}`
                          : ""}
                      </p>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-semibold tabular-nums">
                      {formatInrFromPaise(inv.netAmountPaise)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums text-emerald-700">
                      {formatInrFromPaise(inv.paidAmountPaise)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-semibold tabular-nums text-rose-700">
                      {formatInrFromPaise(inv.balanceDuePaise)}
                    </TableCell>
                    <TableCell>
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
                    <TableCell className="pr-5 text-right">
                      <div className="flex justify-end gap-1.5">
                        {inv.balanceDuePaise > 0 && inv.status !== "void" ? (
                          <Button
                            type="button"
                            size="xs"
                            onClick={() => setPayingInvoice(inv)}
                            className="rounded-lg border-0 bg-emerald-600 text-white hover:bg-emerald-700"
                          >
                            <Wallet className="size-3" />
                            Pay
                          </Button>
                        ) : null}
                        <Button
                          asChild
                          size="xs"
                          variant="outline"
                          className="rounded-lg"
                        >
                          <Link href={`/billing/${inv.id}/print`}>
                            <Printer className="size-3" />
                            A4
                          </Link>
                        </Button>
                        <Button
                          asChild
                          size="xs"
                          variant="outline"
                          className="rounded-lg"
                        >
                          <Link href={`/billing/${inv.id}`}>View</Link>
                        </Button>
                      </div>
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
        onRecorded={({ invoice: updated }) => {
          setInvoices((prev) =>
            prev.map((i) => (i.id === updated.id ? updated : i))
          );
          router.refresh();
        }}
      />
    </div>
  );
}
