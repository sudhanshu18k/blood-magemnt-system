"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CalendarClock,
  CalendarPlus,
  Footprints,
  Loader2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PatientSearchSelect } from "@/components/modules/patients/PatientSearchSelect";
import {
  getCurrentIstTimeString,
  getTodayIstDateString,
} from "@/lib/utils/date";
import {
  createAppointmentSchema,
  type CreateAppointmentValues,
} from "@/lib/validation/appointment";
import type { AppointmentDTO, PatientDTO } from "@/types/domain";

interface AppointmentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultPatient?: PatientDTO | null;
  defaultVisitType?: "scheduled" | "walk_in";
  defaultDate?: string;
  onCreated: (appointment: AppointmentDTO) => void;
}

const fieldInputClass =
  "h-11 rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 px-3.5 text-sm text-[#1F1F1F] placeholder:text-[#6B7280]/75 focus-visible:border-[#D6336C]/45 focus-visible:ring-[#D6336C]/25";

export function AppointmentFormDialog({
  open,
  onOpenChange,
  defaultPatient = null,
  defaultVisitType = "scheduled",
  defaultDate,
  onCreated,
}: AppointmentFormDialogProps) {
  const [selectedPatient, setSelectedPatient] =
    React.useState<PatientDTO | null>(defaultPatient);
  const [submitting, setSubmitting] = React.useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    formState: { errors },
  } = useForm<CreateAppointmentValues>({
    resolver: zodResolver(createAppointmentSchema),
    defaultValues: {
      patientId: defaultPatient?.id ?? "",
      visitType: defaultVisitType,
      scheduledDate: defaultDate ?? getTodayIstDateString(),
      scheduledTime: getCurrentIstTimeString(),
      notes: "",
    },
  });

  const visitType = useWatch({ control, name: "visitType" });

  function handleDialogOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setSelectedPatient(defaultPatient);
      reset({
        patientId: defaultPatient?.id ?? "",
        visitType: defaultVisitType,
        scheduledDate: defaultDate ?? getTodayIstDateString(),
        scheduledTime: getCurrentIstTimeString(),
        notes: "",
      });
    }
    onOpenChange(nextOpen);
  }

  function handleSelectPatient(patient: PatientDTO | null) {
    setSelectedPatient(patient);
    setValue("patientId", patient?.id ?? "", { shouldValidate: true });
  }

  async function onSubmit(values: CreateAppointmentValues) {
    setSubmitting(true);
    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const data = (await res.json()) as {
        appointment?: AppointmentDTO;
        error?: { message?: string };
      };

      if (!res.ok || !data.appointment) {
        toast.error(data.error?.message ?? "Could not create appointment.");
        return;
      }

      toast.success(
        `${values.visitType === "walk_in" ? "Walk-in" : "Appointment"} recorded for ${data.appointment.patientNameSnapshot}.`
      );
      onOpenChange(false);
      onCreated(data.appointment);
    } catch {
      toast.error("Network error while creating appointment.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[92vh] overflow-y-auto rounded-3xl border border-white/85 bg-white/95 p-6 shadow-2xl backdrop-blur-2xl sm:max-w-lg sm:p-7"
      >
        <DialogHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#F8D7DD] text-[#6B0F2D]">
              <CalendarPlus className="size-5" />
            </div>
            <div className="space-y-1 text-left">
              <DialogTitle className="text-xl font-semibold tracking-tight text-[#1F1F1F]">
                New Appointment / Walk-in
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6B7280]">
                Record a walk-in patient visit or schedule an upcoming blood
                draw.
              </DialogDescription>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleDialogOpenChange(false)}
            aria-label="Close modal"
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#6B0F2D]/10 bg-[#F8D7DD]/45 text-[#1F1F1F] transition hover:bg-[#F8D7DD]/80"
          >
            <X className="size-4" />
          </button>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-2 space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-[#1F1F1F]">
              Patient
            </Label>
            <PatientSearchSelect
              selectedPatient={selectedPatient}
              onSelect={handleSelectPatient}
            />
            {errors.patientId ? (
              <p className="text-xs font-medium text-rose-600">
                {errors.patientId.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-[#1F1F1F]">
              Visit Type
            </Label>
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#6B0F2D]/10 bg-[#FDF8FA] p-1">
              <button
                type="button"
                onClick={() => setValue("visitType", "scheduled")}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                  visitType === "scheduled"
                    ? "bg-white text-[#6B0F2D] shadow-sm ring-1 ring-[#F8D7DD]"
                    : "text-[#6B7280] hover:text-[#1F1F1F]"
                }`}
              >
                <CalendarClock
                  className={`size-3.5 ${
                    visitType === "scheduled"
                      ? "text-[#D6336C]"
                      : "text-[#6B7280]"
                  }`}
                />
                Scheduled
              </button>
              <button
                type="button"
                onClick={() => setValue("visitType", "walk_in")}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                  visitType === "walk_in"
                    ? "bg-white text-[#6B0F2D] shadow-sm ring-1 ring-[#F8D7DD]"
                    : "text-[#6B7280] hover:text-[#1F1F1F]"
                }`}
              >
                <Footprints
                  className={`size-3.5 ${
                    visitType === "walk_in"
                      ? "text-[#D6336C]"
                      : "text-[#6B7280]"
                  }`}
                />
                Walk-in Visit
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label
                htmlFor="appt-date"
                className="text-xs font-semibold text-[#1F1F1F]"
              >
                Date
              </Label>
              <Input
                id="appt-date"
                type="date"
                className={fieldInputClass}
                {...register("scheduledDate")}
              />
              {errors.scheduledDate ? (
                <p className="text-xs font-medium text-rose-600">
                  {errors.scheduledDate.message}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label
                htmlFor="appt-time"
                className="text-xs font-semibold text-[#1F1F1F]"
              >
                Time
              </Label>
              <Input
                id="appt-time"
                type="time"
                className={fieldInputClass}
                {...register("scheduledTime")}
              />
              {errors.scheduledTime ? (
                <p className="text-xs font-medium text-rose-600">
                  {errors.scheduledTime.message}
                </p>
              ) : null}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="appt-notes"
              className="text-xs font-semibold text-[#1F1F1F]"
            >
              Notes (Optional)
            </Label>
            <Textarea
              id="appt-notes"
              rows={2}
              placeholder="e.g., Fasting blood sample requested"
              className="rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 px-3.5 py-2.5 text-sm text-[#1F1F1F] placeholder:text-[#6B7280]/75 focus-visible:border-[#D6336C]/45 focus-visible:ring-[#D6336C]/25"
              {...register("notes")}
            />
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-[#6B0F2D]/10 pt-5 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleDialogOpenChange(false)}
              className="h-10 rounded-full border-[#6B0F2D]/15 bg-[#F8D7DD]/35 px-5 text-sm font-semibold text-[#1F1F1F] hover:bg-[#F8D7DD]/65"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="brand-gradient-btn h-10 rounded-full border-0 px-6 text-sm font-semibold text-white shadow-md"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Appointment"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
