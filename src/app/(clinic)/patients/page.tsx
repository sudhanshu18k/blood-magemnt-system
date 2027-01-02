import { Suspense } from "react";
import { GlassCard } from "@/components/glass/GlassCard";
import { PatientsDirectoryClient } from "@/components/modules/patients/PatientsDirectoryClient";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import {
  countPatientsForClinic,
  listPatientsForClinic,
} from "@/lib/services/patient-service";

async function PatientsDirectoryLoader() {
  const ctx = await requireClinicContext();
  const [patients, totalCount] = await Promise.all([
    listPatientsForClinic(ctx.clinicId),
    countPatientsForClinic(ctx.clinicId),
  ]);
  return (
    <PatientsDirectoryClient
      initialPatients={patients}
      totalCount={totalCount}
    />
  );
}

export default function PatientsPage() {
  return (
    <Suspense fallback={<GlassCard className="h-96 animate-pulse" />}>
      <PatientsDirectoryLoader />
    </Suspense>
  );
}
