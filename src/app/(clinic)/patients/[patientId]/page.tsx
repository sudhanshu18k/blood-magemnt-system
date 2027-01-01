import { Suspense } from "react";
import { notFound } from "next/navigation";
import { GlassCard } from "@/components/glass/GlassCard";
import { PatientProfileClient } from "@/components/modules/patients/PatientProfileClient";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { getPatientProfileBundle } from "@/lib/services/patient-service";
import { NotFoundError } from "@/lib/utils/errors";

async function PatientProfileLoader({
  paramsPromise,
}: {
  paramsPromise: Promise<{ patientId: string }>;
}) {
  const ctx = await requireClinicContext();
  const { patientId } = await paramsPromise;

  let bundle: Awaited<ReturnType<typeof getPatientProfileBundle>> | null = null;
  try {
    bundle = await getPatientProfileBundle(ctx.clinicId, patientId);
  } catch (err) {
    if (!(err instanceof NotFoundError)) {
      throw err;
    }
  }

  if (!bundle) {
    notFound();
  }

  return (
    <PatientProfileClient
      key={bundle.patient.updatedAtIso}
      initialPatient={bundle.patient}
      appointments={bundle.appointments}
      orders={bundle.orders}
      reports={bundle.reports}
      invoices={bundle.invoices}
      payments={bundle.payments}
    />
  );
}

export default function PatientProfilePage({
  params,
}: {
  params: Promise<{ patientId: string }>;
}) {
  return (
    <Suspense fallback={<GlassCard className="h-[32rem] animate-pulse" />}>
      <PatientProfileLoader paramsPromise={params} />
    </Suspense>
  );
}
