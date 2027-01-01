"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Ban,
  Printer,
  ReceiptIndianRupee,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmDialog } from "@/components/glass/ConfirmDialog";
import { GlassCard } from "@/components/glass/GlassCard";
import { PageHeader } from "@/components/glass/PageHeader";
import { StatusPill } from "@/components/glass/StatusPill";
import { RecordPaymentDialog } from "@/components/modules/billing/RecordPaymentDialog";
import { formatInrFromPaise } from "@/lib/utils/currency";
import { formatDisplayDate } from "@/lib/utils/date";
import type { InvoiceDTO, PaymentDTO } from "@/types/domain";

export function InvoiceDetailClient({
  initialInvoice,
  initialPayments,
}: {
  initialInvoice: InvoiceDTO;
  initialPayments: PaymentDTO[];
}) {
  const router = useRouter();
  const [invoice, setInvoice] = React.useState(initialInvoice);
  const [payments, setPayments] = React.useState(initialPayments);
  const [payOpen, setPayOpen] = React.useState(false);
  const [voidOpen, setVoidOpen] = React.useState(false);
  const [voiding, setVoiding] = React.useState(false);

  async function handleVoid() {
    setVoiding(true);
    try {
      const res = await fetch(`/api/billing/invoices/${invoice.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as {
        invoice?: InvoiceDTO;
        error?: { message?: string };
      };
      if (!res.ok || !data.invoice) {
        toast.error(data.error?.message ?? "Could not void invoice.");
        return;
      }
      setInvoice(data.invoice);
      toast.success("Invoice voided.");
      router.refresh();
    } catch {
      toast.error("Network error while voiding invoice.");
    } finally {
      setVoiding(false);
      setVoidOpen(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs font-medium text-[#6B7280]">
        <Link
          href="/billing"
          className="inline-flex items-center gap-1 text-[#6B0F2D] hover:underline"
        >
          <ArrowLeft className="size-3.5" />
          Back to Billing
        </Link>
        <span>/</span>
        <span className="font-mono">{invoice.invoiceNumber}</span>
      </div>

      <PageHeader
        eyebrow={`Invoice · ${formatDisplayDate(invoice.invoiceDate)}`}
        title={invoice.invoiceNumber}
        description={`Patient: ${invoice.patientNameSnapshot} (${invoice.patientCodeSnapshot})`}
        actions={
          <>
            <Button
              asChild
              variant="outline"
              className="h-10 rounded-xl border-white/85 bg-white/80 text-[#1F1F1F]"
            >
              <Link href={`/billing/${invoice.id}/print`}>
                <Printer className="size-4 text-[#D6336C]" />
                A4 Print View
              </Link>
            </Button>
            {invoice.paidAmountPaise === 0 && invoice.status === "unpaid" ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setVoidOpen(true)}
                className="h-10 rounded-xl border-rose-200 bg-rose-50/80 text-rose-700"
              >
                <Ban className="size-4" />
                Void Invoice
              </Button>
            ) : null}
            {invoice.balanceDuePaise > 0 && invoice.status !== "void" ? (
              <Button
                type="button"
                onClick={() => setPayOpen(true)}
                className="h-10 rounded-xl border-0 bg-emerald-600 px-4 text-white hover:bg-emerald-700"
              >
                <Wallet className="size-4" />
                Record Payment
              </Button>
            ) : null}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-4">
        <GlassCard variant="subtle" padding="sm">
          <p className="text-xs text-[#6B7280]">Status</p>
          <div className="mt-1.5">
            <StatusPill
              status={invoice.status}
              tone={
                invoice.status === "paid"
                  ? "emerald"
                  : invoice.status === "partial"
                    ? "amber"
                    : invoice.status === "void"
                      ? "slate"
                      : "rose"
              }
            />
          </div>
        </GlassCard>
        <GlassCard variant="subtle" padding="sm">
          <p className="text-xs text-[#6B7280]">Net Payable</p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#1F1F1F]">
            {formatInrFromPaise(invoice.netAmountPaise)}
          </p>
        </GlassCard>
        <GlassCard variant="subtle" padding="sm">
          <p className="text-xs text-[#6B7280]">Paid to Date</p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-700">
            {formatInrFromPaise(invoice.paidAmountPaise)}
          </p>
        </GlassCard>
        <GlassCard variant="subtle" padding="sm">
          <p className="text-xs text-[#6B7280]">Balance Due</p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#D6336C]">
            {formatInrFromPaise(invoice.balanceDuePaise)}
          </p>
        </GlassCard>
      </div>

      {/* Line Items */}
      <GlassCard className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#1F1F1F]">
            Billable Items
          </h2>
          {invoice.orderId ? (
            <Link
              href={`/orders/${invoice.orderId}`}
              className="font-mono text-xs font-semibold text-[#6B0F2D] hover:underline"
            >
              Order: {invoice.orderNumberSnapshot}
            </Link>
          ) : null}
        </div>

        <Table>
          <TableHeader>
            <TableRow className="border-white/75 bg-white/45">
              <TableHead>Description</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoice.lineItems.map((line) => (
              <TableRow key={line.lineId} className="border-white/65">
                <TableCell className="text-sm text-[#1F1F1F]">
                  {line.description}
                </TableCell>
                <TableCell className="text-right font-mono text-sm tabular-nums text-[#1F1F1F]">
                  {formatInrFromPaise(line.amountPaise)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <div className="ml-auto max-w-xs space-y-1 border-t border-white/80 pt-3 text-xs">
          <div className="flex justify-between text-[#6B7280]">
            <span>Subtotal</span>
            <span className="font-mono">
              {formatInrFromPaise(invoice.subtotalPaise)}
            </span>
          </div>
          <div className="flex justify-between text-[#6B7280]">
            <span>Discount</span>
            <span className="font-mono">
              - {formatInrFromPaise(invoice.discountPaise)}
            </span>
          </div>
          <div className="flex justify-between text-sm font-bold text-[#1F1F1F]">
            <span>Net Total</span>
            <span className="font-mono">
              {formatInrFromPaise(invoice.netAmountPaise)}
            </span>
          </div>
        </div>
      </GlassCard>

      {/* Immutable Payment History */}
      <GlassCard className="space-y-4">
        <div className="flex items-center gap-2">
          <ReceiptIndianRupee className="size-5 text-emerald-600" />
          <div>
            <h2 className="text-base font-semibold text-[#1F1F1F]">
              Payment Receipts History ({payments.length})
            </h2>
            <p className="text-xs text-[#6B7280]">
              Append-only payment ledger. Previous receipts are never
              overwritten.
            </p>
          </div>
        </div>

        {payments.length === 0 ? (
          <p className="text-xs text-[#6B7280]">
            No payments recorded yet for this invoice.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-white/75 bg-white/45">
                  <TableHead>Receipt #</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>UPI Ref / Note</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((pay) => (
                  <TableRow key={pay.id} className="border-white/65">
                    <TableCell className="font-mono text-xs font-semibold text-[#1F1F1F]">
                      {pay.receiptNumber}
                    </TableCell>
                    <TableCell className="text-xs text-[#6B7280]">
                      {formatDisplayDate(pay.paymentDate)}
                    </TableCell>
                    <TableCell>
                      <StatusPill
                        status={pay.method}
                        label={pay.method.toUpperCase()}
                        tone={pay.method === "upi" ? "lavender" : "emerald"}
                      />
                    </TableCell>
                    <TableCell className="text-xs text-[#6B7280]">
                      {pay.upiReference || pay.notes || "—"}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-semibold tabular-nums text-emerald-700">
                      {formatInrFromPaise(pay.amountPaise)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </GlassCard>

      <RecordPaymentDialog
        key={`${invoice.id}-${invoice.balanceDuePaise}`}
        open={payOpen}
        onOpenChange={setPayOpen}
        invoice={invoice}
        onRecorded={({ invoice: updated, payment }) => {
          setInvoice(updated);
          setPayments((prev) => [...prev, payment]);
          router.refresh();
        }}
      />

      <ConfirmDialog
        open={voidOpen}
        onOpenChange={setVoidOpen}
        destructive
        loading={voiding}
        title="Void this unpaid invoice?"
        description={`Voiding ${invoice.invoiceNumber} removes its ${formatInrFromPaise(invoice.netAmountPaise)} balance from ${invoice.patientNameSnapshot}'s outstanding total.`}
        confirmLabel="Void Invoice"
        onConfirm={handleVoid}
      />
    </div>
  );
}
