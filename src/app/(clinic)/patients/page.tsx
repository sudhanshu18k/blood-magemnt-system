import { Suspense } from "react";
import { GlassCard } from "@/components/glass/GlassCard";
import { PatientsDirectoryClient } from "@/components/modules/patients/PatientsDirectoryClient";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { listPatientsForClinic } from "@/lib/services/patient-service";

async function PatientsDirectoryLoader() {
  const ctx = await requireClinicContext();
  const patients = await listPatientsForClinic(ctx.clinicId);
  return <PatientsDirectoryClient initialPatients={patients} />;
}

export default function PatientsPage() {
  return (
    <Suspense fallback={<GlassCard className="h-96 animate-pulse" />}>
      <PatientsDirectoryLoader />
    </Suspense>
  );
}
