import { Suspense } from "react";
import { GlassCard } from "@/components/glass/GlassCard";
import { CreateOrderForm } from "@/components/modules/orders/CreateOrderForm";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { getAppointmentByIdForClinic } from "@/lib/services/appointment-service";
import { getRecentClinicTestNames } from "@/lib/services/order-service";
import { getPatientByIdForClinic } from "@/lib/services/patient-service";
import type { AppointmentDTO, PatientDTO } from "@/types/domain";

async function CreateOrderLoader({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ patientId?: string; appointmentId?: string }>;
}) {
  const ctx = await requireClinicContext();
  const searchParams = await searchParamsPromise;

  let linkedAppointment: AppointmentDTO | null = null;
  if (searchParams.appointmentId) {
    try {
      linkedAppointment = await getAppointmentByIdForClinic(
        ctx.clinicId,
        searchParams.appointmentId
      );
    } catch {
      linkedAppointment = null;
    }
  }

  const effectivePatientId =
    linkedAppointment?.patientId ?? searchParams.patientId;
  let initialPatient: PatientDTO | null = null;
  if (effectivePatientId) {
    try {
      initialPatient = await getPatientByIdForClinic(
        ctx.clinicId,
        effectivePatientId
      );
    } catch {
      initialPatient = null;
    }
  }

  const recentTestNames = await getRecentClinicTestNames(ctx.clinicId);

  return (
    <CreateOrderForm
      initialPatient={initialPatient}
      linkedAppointment={linkedAppointment}
      recentTestNames={recentTestNames}
    />
  );
}

export default function NewOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ patientId?: string; appointmentId?: string }>;
}) {
  return (
    <Suspense fallback={<GlassCard className="h-[32rem] animate-pulse" />}>
      <CreateOrderLoader searchParamsPromise={searchParams} />
    </Suspense>
  );
}
