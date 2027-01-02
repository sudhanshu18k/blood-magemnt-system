"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Download,
  FlaskConical,
  Loader2,
  PhoneOff,
  Search,
  UserPlus,
  UserRound,
  Users,
} from "lucide-react";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "P";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0].slice(0, 1)}${parts[parts.length - 1].slice(0, 1)}`.toUpperCase();
}
import { toast } from "sonner";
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
import { QuickPatientDialog } from "@/components/modules/patients/QuickPatientDialog";
import { formatInrFromPaise } from "@/lib/utils/currency";
import { formatIndianMobile } from "@/lib/utils/phone";
import type { PatientDTO } from "@/types/domain";

export function PatientsDirectoryClient({
  initialPatients,
  totalCount,
}: {
  initialPatients: PatientDTO[];
  totalCount?: number;
}) {
  const router = useRouter();
  const [searchState, setSearchState] = React.useState<{
    query: string;
    results: PatientDTO[];
  } | null>(null);
  const [search, setSearch] = React.useState("");
  const [searching, setSearching] = React.useState(false);
  const [exportingCsv, setExportingCsv] = React.useState(false);
  const [dialogOpen, setDialogOpen] = React.useState(false);

  const registeredCount = totalCount ?? initialPatients.length;

  async function handleExportCsv() {
    setExportingCsv(true);
    try {
      const res = await fetch("/api/patients?format=csv");
      if (!res.ok) {
        const errPayload = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        toast.error(
          errPayload?.error?.message ?? "Could not export patients CSV."
        );
        return;
      }

      const blob = await res.blob();
      const fileName =
        res.headers.get("X-Export-Filename") ||
        `patients-${new Date().toISOString().slice(0, 10)}.csv`;
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
      toast.success("Patients directory exported to CSV.");
    } catch {
      toast.error("Network error while exporting patients CSV.");
    } finally {
      setExportingCsv(false);
    }
  }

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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[#1F1F1F] sm:text-3xl">
            Patients Directory
          </h1>
          <p className="text-xs font-semibold tracking-wider text-[#D6336C] uppercase">
            {registeredCount}{" "}
            {registeredCount === 1 ? "Patient" : "Patients"} Registered
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            disabled={exportingCsv || registeredCount === 0}
            onClick={handleExportCsv}
            className="h-11 rounded-full border border-white/90 bg-white/85 px-5 text-sm font-semibold text-[#1F1F1F] shadow-sm backdrop-blur-md hover:bg-white"
          >
            {exportingCsv ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Exporting...
              </>
            ) : (
              <>
                <Download className="size-4" />
                Export CSV
              </>
            )}
          </Button>
          <Button
            type="button"
            onClick={() => setDialogOpen(true)}
            className="brand-gradient-btn h-11 rounded-full border-0 px-5 text-sm font-semibold text-white shadow-md"
          >
            <UserPlus className="size-4" />
            Add New Patient
          </Button>
        </div>
      </div>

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
              className="brand-gradient-btn h-11 rounded-full border-0 px-5 text-sm font-semibold text-white shadow-md"
            >
              <UserPlus className="size-4" />
              Add New Patient
            </Button>
          }
        />
      ) : (
        <GlassCard padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="h-11 border-white/75 bg-white/50 hover:bg-white/50">
                  <TableHead className="pl-6 text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                    Patient
                  </TableHead>
                  <TableHead className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                    Mobile
                  </TableHead>
                  <TableHead className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                    Age / Gender
                  </TableHead>
                  <TableHead className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                    Referring Doctor
                  </TableHead>
                  <TableHead className="text-right text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                    Outstanding
                  </TableHead>
                  <TableHead className="pr-6 text-right text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {patients.map((patient) => (
                  <TableRow
                    key={patient.id}
                    className="border-white/65 transition-colors hover:bg-[#FDF8FA]/80"
                  >
                    <TableCell className="py-3.5 pl-6">
                      <Link
                        href={`/patients/${patient.id}`}
                        className="group flex items-center gap-3"
                      >
                        <span
                          aria-hidden="true"
                          className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#F8D7DD]/75 text-xs font-bold text-[#6B0F2D] transition group-hover:bg-[#F8D7DD]"
                        >
                          {getInitials(patient.fullName)}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-[#1F1F1F] group-hover:text-[#6B0F2D]">
                            {patient.fullName}
                          </span>
                          <span className="font-mono text-xs text-[#6B7280]">
                            {patient.patientCode}
                          </span>
                        </span>
                      </Link>
                    </TableCell>
                    <TableCell className="py-3.5 font-mono text-xs text-[#1F1F1F]">
                      {patient.hasMobile ? (
                        formatIndianMobile(patient.mobileNormalized)
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[#6B7280]">
                          <PhoneOff className="size-3.5" />
                          No mobile
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="py-3.5 text-xs text-[#6B7280] capitalize">
                      {patient.ageYears !== null ? `${patient.ageYears} yrs` : "—"}
                      {patient.gender
                        ? ` · ${patient.gender.replaceAll("_", " ")}`
                        : ""}
                    </TableCell>
                    <TableCell className="py-3.5 text-xs text-[#6B7280]">
                      {patient.referringDoctor || "—"}
                    </TableCell>
                    <TableCell className="py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-[#1F1F1F]">
                      <span
                        className={
                          patient.totalOutstandingPaise > 0
                            ? "text-[#6B0F2D]"
                            : "text-[#1F1F1F]"
                        }
                      >
                        {formatInrFromPaise(patient.totalOutstandingPaise)}
                      </span>
                    </TableCell>
                    <TableCell className="py-3.5 pr-6 text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          asChild
                          variant="outline"
                          className="h-8 rounded-full border-[#6B0F2D]/15 bg-white/90 px-3.5 text-xs font-semibold text-[#1F1F1F] shadow-xs hover:bg-[#F8D7DD]/40"
                        >
                          <Link href={`/patients/${patient.id}`}>
                            <UserRound className="size-3.5 text-[#6B0F2D]" />
                            Profile
                          </Link>
                        </Button>
                        <Button
                          asChild
                          className="brand-gradient-btn h-8 rounded-full border-0 px-3.5 text-xs font-semibold text-white shadow-sm"
                        >
                          <Link href={`/orders/new?patientId=${patient.id}`}>
                            <FlaskConical className="size-3.5" />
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
