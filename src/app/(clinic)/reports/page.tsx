import { Suspense } from "react";
import { GlassCard } from "@/components/glass/GlassCard";
import { ReportsDirectoryClient } from "@/components/modules/reports/ReportsDirectoryClient";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { listPatientsForClinic } from "@/lib/services/patient-service";
import { listAllReportsForClinic } from "@/lib/services/report-service";

async function ReportsLoader() {
  const ctx = await requireClinicContext();
  const [reports, patients] = await Promise.all([
    listAllReportsForClinic(ctx.clinicId),
    listPatientsForClinic(ctx.clinicId, { limit: 250 }),
  ]);

  const mobileByPatient = new Map(
    patients.map((p) => [p.id, p.mobileNormalized])
  );
  const enriched = reports.map((rep) => ({
    ...rep,
    patientMobile: mobileByPatient.get(rep.patientId) ?? null,
  }));

  return <ReportsDirectoryClient initialReports={enriched} />;
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<GlassCard className="h-96 animate-pulse" />}>
      <ReportsLoader />
    </Suspense>
  );
}
