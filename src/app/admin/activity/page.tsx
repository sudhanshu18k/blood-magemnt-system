import { Suspense } from "react";
import Link from "next/link";
import { Activity } from "lucide-react";
import { EmptyState } from "@/components/glass/EmptyState";
import { GlassCard } from "@/components/glass/GlassCard";
import { PageHeader } from "@/components/glass/PageHeader";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireSuperAdminOrRedirect } from "@/lib/auth/admin-guard";
import { listPlatformActivityForAdmin } from "@/lib/services/admin-service";

async function AdminActivityLoader() {
  await requireSuperAdminOrRedirect();
  const activity = await listPlatformActivityForAdmin(120);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Platform Audit Log"
        title="Platform Activity"
        description="Immutable feed of clinic registrations, status changes, data exports, and support ticket triage. Patient clinical records are never displayed here."
      />

      {activity.length === 0 ? (
        <EmptyState
          icon={<Activity className="size-6" />}
          title="No platform activity logged yet"
          description="Platform-level audit events appear here automatically."
        />
      ) : (
        <GlassCard padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-white/75 bg-white/45 hover:bg-white/45">
                  <TableHead className="pl-5">Timestamp</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Clinic</TableHead>
                  <TableHead className="pr-5">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activity.map((log) => (
                  <TableRow
                    key={log.id}
                    className="border-white/65 hover:bg-white/55"
                  >
                    <TableCell className="pl-5 text-xs text-[#6B7280]">
                      {new Date(log.createdAtIso).toLocaleString("en-IN")}
                    </TableCell>
                    <TableCell className="font-mono text-xs font-semibold text-[#6B0F2D]">
                      {log.action}
                    </TableCell>
                    <TableCell className="text-xs text-[#1F1F1F]">
                      <span className="capitalize">
                        {log.actorType.replaceAll("_", " ")}
                      </span>
                      <p className="font-mono text-[11px] text-[#6B7280]">
                        {log.actorUserId}
                      </p>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {log.clinicId ? (
                        <Link
                          href={`/admin/clinics/${log.clinicId}`}
                          className="text-[#6B0F2D] hover:underline"
                        >
                          {log.clinicId}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="pr-5 font-mono text-[11px] text-[#6B7280]">
                      {JSON.stringify(log.details)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </GlassCard>
      )}
    </div>
  );
}

export default function AdminActivityPage() {
  return (
    <Suspense fallback={<GlassCard className="h-96 animate-pulse" />}>
      <AdminActivityLoader />
    </Suspense>
  );
}
