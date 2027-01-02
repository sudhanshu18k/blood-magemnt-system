"use client";

import * as React from "react";
import { Check, PhoneOff, Search, UserPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { QuickPatientDialog } from "@/components/modules/patients/QuickPatientDialog";
import { formatIndianMobile } from "@/lib/utils/phone";
import type { PatientDTO } from "@/types/domain";

interface PatientSearchSelectProps {
  selectedPatient: PatientDTO | null;
  onSelect: (patient: PatientDTO | null) => void;
  disabled?: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "P";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0].slice(0, 1)}${parts[parts.length - 1].slice(0, 1)}`.toUpperCase();
}

export function PatientSearchSelect({
  selectedPatient,
  onSelect,
  disabled = false,
}: PatientSearchSelectProps) {
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<PatientDTO[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [quickAddOpen, setQuickAddOpen] = React.useState(false);

  React.useEffect(() => {
    if (selectedPatient) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const url = query.trim()
          ? `/api/patients?q=${encodeURIComponent(query.trim())}`
          : `/api/patients`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return;
        const data = (await res.json()) as { patients?: PatientDTO[] };
        setResults((data.patients ?? []).slice(0, 8));
      } catch {
        // Ignore abort
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, selectedPatient]);

  if (selectedPatient) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#F8D7DD] bg-[#F8D7DD]/45 px-3.5 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div
            aria-hidden="true"
            className="brand-gradient-btn flex size-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white shadow-xs"
          >
            {getInitials(selectedPatient.fullName)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#1F1F1F]">
              {selectedPatient.fullName}{" "}
              <span className="font-mono text-xs font-normal text-[#6B0F2D]">
                ({selectedPatient.patientCode})
              </span>
            </p>
            <p className="font-mono text-xs text-[#6B7280]">
              {selectedPatient.hasMobile
                ? formatIndianMobile(selectedPatient.mobileNormalized)
                : "No mobile number"}
            </p>
          </div>
        </div>
        {!disabled ? (
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label="Change patient"
            onClick={() => {
              onSelect(null);
              setQuery("");
            }}
            className="size-8 shrink-0 rounded-full text-[#6B0F2D] hover:bg-white/75"
          >
            <X className="size-4" />
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-3.5 left-3.5 size-4 text-[#6B7280]" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search patient by name, mobile, or PAT code..."
            className="h-11 rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 pl-10 text-sm text-[#1F1F1F] placeholder:text-[#6B7280]/75 focus-visible:border-[#D6336C]/45 focus-visible:ring-[#D6336C]/25"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => setQuickAddOpen(true)}
          className="h-11 shrink-0 rounded-xl border-[#6B0F2D]/15 bg-[#F8D7DD]/35 px-3.5 text-xs font-semibold text-[#6B0F2D] hover:bg-[#F8D7DD]/65"
        >
          <UserPlus className="size-4" />
          New Patient
        </Button>
      </div>

      <div className="max-h-44 overflow-y-auto rounded-2xl border border-[#6B0F2D]/10 bg-[#FDF8FA]/65 p-1.5">
        {loading ? (
          <p className="px-3 py-3 text-xs text-[#6B7280]">
            Loading patients...
          </p>
        ) : results.length === 0 ? (
          <p className="px-3 py-3 text-xs text-[#6B7280]">
            No matching patients. Click &ldquo;New Patient&rdquo; to register.
          </p>
        ) : (
          <div className="space-y-1">
            {results.map((patient) => (
              <button
                key={patient.id}
                type="button"
                onClick={() => onSelect(patient)}
                className="group flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs transition hover:bg-white hover:shadow-xs"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#F8D7DD]/75 text-[11px] font-bold text-[#6B0F2D]"
                  >
                    {getInitials(patient.fullName)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#1F1F1F]">
                      {patient.fullName}{" "}
                      <span className="font-mono font-normal text-[#6B7280]">
                        {patient.patientCode}
                      </span>
                    </p>
                    <p className="font-mono text-[11px] text-[#6B7280]">
                      {patient.hasMobile ? (
                        formatIndianMobile(patient.mobileNormalized)
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <PhoneOff className="size-3" /> No mobile
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <Check className="size-4 shrink-0 text-[#D6336C] opacity-0 transition group-hover:opacity-100" />
              </button>
            ))}
          </div>
        )}
      </div>

      <QuickPatientDialog
        open={quickAddOpen}
        onOpenChange={setQuickAddOpen}
        onCreated={(patient) => onSelect(patient)}
        onSelectExisting={(patient) => onSelect(patient)}
      />
    </div>
  );
}
