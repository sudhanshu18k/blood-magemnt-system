import { Suspense } from "react";
import { notFound } from "next/navigation";
import { GlassCard } from "@/components/glass/GlassCard";
import { A4InvoicePrintClient } from "@/components/modules/billing/A4InvoicePrintClient";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { getInvoiceBundle } from "@/lib/services/billing-service";
import { toClinicSettingsDTO } from "@/lib/services/clinic-service";
import { NotFoundError } from "@/lib/utils/errors";

async function PrintInvoiceLoader({
  paramsPromise,
}: {
  paramsPromise: Promise<{ invoiceId: string }>;
}) {
  const ctx = await requireClinicContext();
  const { invoiceId } = await paramsPromise;

  let bundle: Awaited<ReturnType<typeof getInvoiceBundle>> | null = null;
  try {
    bundle = await getInvoiceBundle(ctx.clinicId, invoiceId);
  } catch (err) {
    if (!(err instanceof NotFoundError)) {
      throw err;
    }
  }

  if (!bundle) {
    notFound();
  }

  return (
    <A4InvoicePrintClient
      clinic={toClinicSettingsDTO(ctx.clinic)}
      invoice={bundle.invoice}
      payments={bundle.payments}
    />
  );
}

export default function PrintInvoicePage({
  params,
}: {
  params: Promise<{ invoiceId: string }>;
}) {
  return (
    <Suspense fallback={<GlassCard className="h-96 animate-pulse" />}>
      <PrintInvoiceLoader paramsPromise={params} />
    </Suspense>
  );
}
