"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FlaskConical,
  PhoneOff,
  Search,
  UserPlus,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/glass/EmptyState";
import { GlassCard } from "@/components/glass/GlassCard";
import { PageHeader } from "@/components/glass/PageHeader";
import { QuickPatientDialog } from "@/components/modules/patients/QuickPatientDialog";
import { formatInrFromPaise } from "@/lib/utils/currency";
import { formatIndianMobile } from "@/lib/utils/phone";
import type { PatientDTO } from "@/types/domain";

export function PatientsDirectoryClient({
  initialPatients,
}: {
  initialPatients: PatientDTO[];
}) {
  const router = useRouter();
  const [searchState, setSearchState] = React.useState<{
    query: string;
    results: PatientDTO[];
  } | null>(null);
  const [search, setSearch] = React.useState("");
  const [searching, setSearching] = React.useState(false);
  const [dialogOpen, setDialogOpen] = React.useState(false);

  const trimmedSearch = search.trim();
  const patients =
    trimmedSearch && searchState?.query === trimmedSearch
      ? searchState.results
      : trimmedSearch
        ? (searchState?.results ?? initialPatients)
        : initialPatients;

  React.useEffect(() => {
    if (!trimmedSearch) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/patients?q=${encodeURIComponent(trimmedSearch)}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = (await res.json()) as { patients?: PatientDTO[] };
        setSearchState({
          query: trimmedSearch,
          results: data.patients ?? [],
        });
      } catch {
        // Ignore abort
      } finally {
        setSearching(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedSearch]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Patient Registry"
        title="Patients"
        description="Quickly register walk-in or scheduled patients, match existing records by mobile number, and open full patient profiles."
        actions={
          <Button
            onClick={() => setDialogOpen(true)}
            className="brand-gradient-btn h-10 rounded-xl border-0 px-4 text-white"
          >
            <UserPlus className="size-4" />
            Register Patient
          </Button>
        }
      />

      <GlassCard padding="sm" className="flex items-center gap-3">
        <Search className="ml-2 size-4 shrink-0 text-[#6B7280]" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by patient name, mobile number, or PAT code..."
          className="h-9 border-0 bg-transparent shadow-none focus-visible:ring-0"
        />
        {searching ? (
          <span className="pr-2 text-xs text-[#6B7280]">Searching...</span>
        ) : null}
      </GlassCard>

      {patients.length === 0 ? (
        <EmptyState
          icon={<Users className="size-6" />}
          title={search ? "No matching patients found" : "No patients yet"}
          description={
            search
              ? "Try a different mobile number, patient code, or name."
              : "Register your first patient in seconds using just their name and mobile number."
          }
          action={
            <Button
              onClick={() => setDialogOpen(true)}
              className="brand-gradient-btn rounded-xl border-0 text-white"
            >
              <UserPlus className="size-4" />
              Register First Patient
            </Button>
          }
        />
      ) : (
        <GlassCard padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-white/75 bg-white/45 hover:bg-white/45">
                  <TableHead className="pl-5">Patient</TableHead>
                  <TableHead>Mobile</TableHead>
                  <TableHead>Age / Gender</TableHead>
                  <TableHead>Referring Doctor</TableHead>
                  <TableHead className="text-right">Outstanding</TableHead>
                  <TableHead className="pr-5 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {patients.map((patient) => (
                  <TableRow
                    key={patient.id}
                    className="border-white/65 hover:bg-white/55"
                  >
                    <TableCell className="pl-5">
                      <Link
                        href={`/patients/${patient.id}`}
                        className="block font-semibold text-[#1F1F1F] hover:text-[#6B0F2D]"
                      >
                        {patient.fullName}
                      </Link>
                      <span className="font-mono text-xs text-[#6B7280]">
                        {patient.patientCode}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-[#1F1F1F]">
                      {patient.hasMobile ? (
                        formatIndianMobile(patient.mobileNormalized)
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#6B7280]">
                          <PhoneOff className="size-3.5" />
                          No mobile
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-[#6B7280] capitalize">
                      {patient.ageYears !== null ? `${patient.ageYears} yrs` : "—"}
                      {patient.gender
                        ? ` · ${patient.gender.replaceAll("_", " ")}`
                        : ""}
                    </TableCell>
                    <TableCell className="text-xs text-[#6B7280]">
                      {patient.referringDoctor || "—"}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-semibold tabular-nums text-[#1F1F1F]">
                      {formatInrFromPaise(patient.totalOutstandingPaise)}
                    </TableCell>
                    <TableCell className="pr-5 text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          asChild
                          size="xs"
                          variant="outline"
                          className="rounded-lg border-white/80 bg-white/75 text-[#1F1F1F]"
                        >
                          <Link href={`/patients/${patient.id}`}>Profile</Link>
                        </Button>
                        <Button
                          asChild
                          size="xs"
                          className="brand-gradient-btn rounded-lg border-0 text-white"
                        >
                          <Link href={`/orders/new?patientId=${patient.id}`}>
                            <FlaskConical className="size-3" />
                            Order
                          </Link>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </GlassCard>
      )}

      <QuickPatientDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onCreated={(created) => {
          router.push(`/patients/${created.id}`);
          router.refresh();
        }}
        onSelectExisting={(existing) => {
          router.push(`/patients/${existing.id}`);
        }}
      />
    </div>
  );
}
