"use client";

import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatInrFromPaise } from "@/lib/utils/currency";
import { formatDisplayDate } from "@/lib/utils/date";
import { formatIndianMobile } from "@/lib/utils/phone";
import type { ClinicSettingsDTO, InvoiceDTO, PaymentDTO } from "@/types/domain";

export function A4InvoicePrintClient({
  clinic,
  invoice,
  payments,
}: {
  clinic: ClinicSettingsDTO;
  invoice: InvoiceDTO;
  payments: PaymentDTO[];
}) {
  return (
    <div className="space-y-4">
      <style>{`
        @page {
          size: A4 portrait;
          margin: 12mm;
        }
      `}</style>

      {/* Toolbar hidden when printing */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/85 bg-white/80 px-4 py-3 backdrop-blur-xl">
        <Button asChild variant="outline" size="sm" className="rounded-xl">
          <Link href={`/billing/${invoice.id}`}>
            <ArrowLeft className="size-4" />
            Back to Invoice
          </Link>
        </Button>
        <Button
          type="button"
          onClick={() => window.print()}
          className="brand-gradient-btn rounded-xl border-0 px-5 text-white"
        >
          <Printer className="size-4" />
          Print / Save A4 PDF
        </Button>
      </div>

      {/* Crisp White A4 Sheet */}
      <div className="mx-auto max-w-[210mm] rounded-2xl border border-slate-200 bg-white p-8 text-slate-900 shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-200 pb-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {clinic.name}
            </h1>
            {clinic.address ? (
              <p className="mt-1 max-w-md text-xs text-slate-600">
                {clinic.address}
              </p>
            ) : null}
            {clinic.contactNumber ? (
              <p className="mt-0.5 font-mono text-xs text-slate-600">
                Contact: {clinic.contactNumber}
              </p>
            ) : null}
          </div>
          <div className="text-right">
            <p className="text-xs font-bold tracking-widest text-slate-700 uppercase">
              Invoice &amp; Receipt
            </p>
            <p className="mt-1 font-mono text-base font-bold text-slate-900">
              {invoice.invoiceNumber}
            </p>
            <p className="text-xs text-slate-600">
              Date: {formatDisplayDate(invoice.invoiceDate)}
            </p>
          </div>
        </div>

        {/* Patient & Status Block */}
        <div className="mt-5 grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
          <div>
            <p className="font-semibold text-slate-500 uppercase">Billed To</p>
            <p className="mt-1 text-sm font-bold text-slate-900">
              {invoice.patientNameSnapshot}
            </p>
            <p className="font-mono text-slate-600">
              Patient ID: {invoice.patientCodeSnapshot}
            </p>
            <p className="font-mono text-slate-600">
              Mobile: {formatIndianMobile(invoice.patientMobileSnapshot)}
            </p>
          </div>
          <div className="text-right">
            <p className="font-semibold text-slate-500 uppercase">
              Bill Status
            </p>
            <p className="mt-1 text-sm font-bold uppercase text-slate-900">
              {invoice.status}
            </p>
            {invoice.orderNumberSnapshot ? (
              <p className="mt-1 font-mono text-slate-600">
                Test Order: {invoice.orderNumberSnapshot}
              </p>
            ) : null}
          </div>
        </div>

        {/* Line Items */}
        <table className="mt-6 w-full border-collapse text-xs">
          <thead>
            <tr className="border-y border-slate-300 bg-slate-100 text-left text-slate-700">
              <th className="py-2.5 pl-3">#</th>
              <th className="py-2.5">Description</th>
              <th className="py-2.5 pr-3 text-right">Amount (₹)</th>
            </tr>
          </thead>
          <tbody>
            {invoice.lineItems.map((item, idx) => (
              <tr key={item.lineId} className="border-b border-slate-200">
                <td className="py-2.5 pl-3 font-mono text-slate-500">
                  {idx + 1}
                </td>
                <td className="py-2.5 text-slate-900">{item.description}</td>
                <td className="py-2.5 pr-3 text-right font-mono font-medium tabular-nums">
                  {formatInrFromPaise(item.amountPaise)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        <div className="mt-4 ml-auto w-64 space-y-1.5 text-xs">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="font-mono tabular-nums">
              {formatInrFromPaise(invoice.subtotalPaise)}
            </span>
          </div>
          {invoice.discountPaise > 0 ? (
            <div className="flex justify-between text-slate-600">
              <span>Discount</span>
              <span className="font-mono tabular-nums">
                - {formatInrFromPaise(invoice.discountPaise)}
              </span>
            </div>
          ) : null}
          <div className="flex justify-between border-t border-slate-300 pt-1.5 text-sm font-bold text-slate-900">
            <span>Net Total</span>
            <span className="font-mono tabular-nums">
              {formatInrFromPaise(invoice.netAmountPaise)}
            </span>
          </div>
          <div className="flex justify-between text-emerald-700">
            <span>Total Paid</span>
            <span className="font-mono font-semibold tabular-nums">
              {formatInrFromPaise(invoice.paidAmountPaise)}
            </span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-slate-900">
            <span>Balance Due</span>
            <span className="font-mono tabular-nums">
              {formatInrFromPaise(invoice.balanceDuePaise)}
            </span>
          </div>
        </div>

        {/* Payments / Receipts Ledger */}
        {payments.length > 0 ? (
          <div className="mt-8">
            <p className="mb-2 text-xs font-bold tracking-wider text-slate-700 uppercase">
              Payment Receipts
            </p>
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-y border-slate-300 bg-slate-50 text-left text-slate-600">
                  <th className="py-2 pl-2">Receipt #</th>
                  <th className="py-2">Date</th>
                  <th className="py-2">Method</th>
                  <th className="py-2">Reference</th>
                  <th className="py-2 pr-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} className="border-b border-slate-200">
                    <td className="py-2 pl-2 font-mono font-medium">
                      {p.receiptNumber}
                    </td>
                    <td className="py-2">{formatDisplayDate(p.paymentDate)}</td>
                    <td className="py-2 uppercase">{p.method}</td>
                    <td className="py-2 text-slate-600">
                      {p.upiReference || p.notes || "—"}
                    </td>
                    <td className="py-2 pr-2 text-right font-mono font-semibold tabular-nums">
                      {formatInrFromPaise(p.amountPaise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {invoice.notes ? (
          <p className="mt-6 text-xs text-slate-600">
            <strong>Notes:</strong> {invoice.notes}
          </p>
        ) : null}

        <div className="mt-10 flex items-end justify-between border-t border-slate-200 pt-4 text-[11px] text-slate-500">
          <span>Thank you for choosing {clinic.name}.</span>
          <span>Authorized Signatory</span>
        </div>
      </div>
    </div>
  );
}
