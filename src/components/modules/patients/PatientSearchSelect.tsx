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
      <div className="flex items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50/85 px-3.5 py-2.5">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">
            {selectedPatient.fullName}{" "}
            <span className="font-mono text-xs font-normal text-sky-700">
              ({selectedPatient.patientCode})
            </span>
          </p>
          <p className="font-mono text-xs text-slate-600">
            {selectedPatient.hasMobile
              ? formatIndianMobile(selectedPatient.mobileNormalized)
              : "No mobile number"}
          </p>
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
          >
            <X className="size-4" />
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-3 left-3 size-4 text-slate-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search patient by name, mobile, or PAT code..."
            className="h-10 rounded-xl bg-white/85 pl-9"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => setQuickAddOpen(true)}
          className="h-10 shrink-0 rounded-xl border-sky-200 bg-white/85 text-sky-800"
        >
          <UserPlus className="size-4" />
          New Patient
        </Button>
      </div>

      <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200/80 bg-white/80 p-1">
        {loading ? (
          <p className="px-3 py-2.5 text-xs text-slate-500">
            Loading patients...
          </p>
        ) : results.length === 0 ? (
          <p className="px-3 py-2.5 text-xs text-slate-500">
            No matching patients. Click &ldquo;New Patient&rdquo; to register.
          </p>
        ) : (
          results.map((patient) => (
            <button
              key={patient.id}
              type="button"
              onClick={() => onSelect(patient)}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition hover:bg-sky-50"
            >
              <div>
                <p className="font-semibold text-slate-900">
                  {patient.fullName}{" "}
                  <span className="font-mono font-normal text-slate-500">
                    {patient.patientCode}
                  </span>
                </p>
                <p className="font-mono text-[11px] text-slate-500">
                  {patient.hasMobile ? (
                    formatIndianMobile(patient.mobileNormalized)
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <PhoneOff className="size-3" /> No mobile
                    </span>
                  )}
                </p>
              </div>
              <Check className="size-4 text-sky-600 opacity-0 group-hover:opacity-100" />
            </button>
          ))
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
