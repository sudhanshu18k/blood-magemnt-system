import { Suspense } from "react";
import { GlassCard } from "@/components/glass/GlassCard";
import { BillingListClient } from "@/components/modules/billing/BillingListClient";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { listInvoicesForClinic } from "@/lib/services/billing-service";
import { getTestOrderByIdForClinic } from "@/lib/services/order-service";
import { getPatientByIdForClinic } from "@/lib/services/patient-service";
import type { PatientDTO, TestOrderDTO } from "@/types/domain";

async function BillingLoader({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{
    patientId?: string;
    orderId?: string;
    new?: string;
  }>;
}) {
  const ctx = await requireClinicContext();
  const searchParams = await searchParamsPromise;

  const [invoices, linkedOrder] = await Promise.all([
    listInvoicesForClinic(ctx.clinicId),
    searchParams.orderId
      ? getTestOrderByIdForClinic(ctx.clinicId, searchParams.orderId).catch(
          () => null
        )
      : Promise.resolve(null as TestOrderDTO | null),
  ]);

  const effectivePatientId = linkedOrder?.patientId ?? searchParams.patientId;
  let prefillPatient: PatientDTO | null = null;
  if (effectivePatientId) {
    prefillPatient = await getPatientByIdForClinic(
      ctx.clinicId,
      effectivePatientId
    ).catch(() => null);
  }

  return (
    <BillingListClient
      initialInvoices={invoices}
      prefillPatient={prefillPatient}
      linkedOrder={linkedOrder}
      openNewByDefault={
        searchParams.new === "1" ||
        Boolean(linkedOrder) ||
        Boolean(prefillPatient)
      }
    />
  );
}

export default function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ patientId?: string; orderId?: string; new?: string }>;
}) {
  return (
    <Suspense fallback={<GlassCard className="h-96 animate-pulse" />}>
      <BillingLoader searchParamsPromise={searchParams} />
    </Suspense>
  );
}
