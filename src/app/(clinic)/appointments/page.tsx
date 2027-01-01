import { Suspense } from "react";
import { GlassCard } from "@/components/glass/GlassCard";
import { AppointmentsWorkspaceClient } from "@/components/modules/appointments/AppointmentsWorkspaceClient";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { listAppointmentsForClinic } from "@/lib/services/appointment-service";
import { getPatientByIdForClinic } from "@/lib/services/patient-service";
import type { PatientDTO } from "@/types/domain";

async function AppointmentsLoader({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ patientId?: string; new?: string }>;
}) {
  const ctx = await requireClinicContext();
  const searchParams = await searchParamsPromise;

  let prefillPatient: PatientDTO | null = null;
  if (searchParams.patientId) {
    try {
      prefillPatient = await getPatientByIdForClinic(
        ctx.clinicId,
        searchParams.patientId
      );
    } catch {
      prefillPatient = null;
    }
  }

  const appointments = await listAppointmentsForClinic(ctx.clinicId);
  return (
    <AppointmentsWorkspaceClient
      initialAppointments={appointments}
      prefillPatient={prefillPatient}
      openNewByDefault={searchParams.new === "1" || Boolean(prefillPatient)}
    />
  );
}

export default function AppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ patientId?: string; new?: string }>;
}) {
  return (
    <Suspense fallback={<GlassCard className="h-[32rem] animate-pulse" />}>
      <AppointmentsLoader searchParamsPromise={searchParams} />
    </Suspense>
  );
}
