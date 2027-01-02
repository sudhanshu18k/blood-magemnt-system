import { Suspense } from "react";
import { GlassCard } from "@/components/glass/GlassCard";
import { DataExportClient } from "@/components/modules/settings/DataExportClient";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { getClinicExportOverview } from "@/lib/services/export-service";

async function ExportDataLoader() {
  const ctx = await requireClinicContext();
  const overview = await getClinicExportOverview(ctx.clinicId);

  return (
    <DataExportClient
      clinicName={ctx.clinic.name}
      initialCounts={overview.counts}
      initialExports={overview.recentExports}
    />
  );
}

export default function ClinicDataExportPage() {
  return (
    <Suspense fallback={<GlassCard className="h-96 animate-pulse" />}>
      <ExportDataLoader />
    </Suspense>
  );
}
