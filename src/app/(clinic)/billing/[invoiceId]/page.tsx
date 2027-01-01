import { Suspense } from "react";
import { notFound } from "next/navigation";
import { GlassCard } from "@/components/glass/GlassCard";
import { InvoiceDetailClient } from "@/components/modules/billing/InvoiceDetailClient";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { getInvoiceBundle } from "@/lib/services/billing-service";
import { NotFoundError } from "@/lib/utils/errors";

async function InvoiceDetailLoader({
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
    <InvoiceDetailClient
      key={`${bundle.invoice.updatedAtIso}-${bundle.payments.length}`}
      initialInvoice={bundle.invoice}
      initialPayments={bundle.payments}
    />
  );
}

export default function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ invoiceId: string }>;
}) {
  return (
    <Suspense fallback={<GlassCard className="h-96 animate-pulse" />}>
      <InvoiceDetailLoader paramsPromise={params} />
    </Suspense>
  );
}
