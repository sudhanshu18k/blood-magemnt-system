"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarPlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl border-white/85 bg-white/92 backdrop-blur-2xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#1F1F1F]">
            <CalendarPlus className="size-5 text-[#D6336C]" />
            New Appointment / Walk-in
          </DialogTitle>
          <DialogDescription className="text-[#6B7280]">
            Record a walk-in patient visit or schedule an upcoming blood draw.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>Patient</Label>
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

          <div className="space-y-2">
            <Label>Visit Type</Label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setValue("visitType", "scheduled")}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  visitType === "scheduled"
                    ? "border-[#6B0F2D] bg-[#E8E6FA]/70 text-[#6B0F2D]"
                    : "border-[#6B7280]/20 bg-white/75 text-[#6B7280]"
                }`}
              >
                Scheduled Appointment
              </button>
              <button
                type="button"
                onClick={() => setValue("visitType", "walk_in")}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  visitType === "walk_in"
                    ? "border-[#D6336C] bg-[#F8D7DD]/65 text-[#6B0F2D]"
                    : "border-[#6B7280]/20 bg-white/75 text-[#6B7280]"
                }`}
              >
                Walk-in Visit
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="appt-date">Date</Label>
              <Input
                id="appt-date"
                type="date"
                className="h-10 rounded-xl bg-white/85"
                {...register("scheduledDate")}
              />
              {errors.scheduledDate ? (
                <p className="text-xs text-rose-600">
                  {errors.scheduledDate.message}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="appt-time">Time</Label>
              <Input
                id="appt-time"
                type="time"
                className="h-10 rounded-xl bg-white/85"
                {...register("scheduledTime")}
              />
              {errors.scheduledTime ? (
                <p className="text-xs text-rose-600">
                  {errors.scheduledTime.message}
                </p>
              ) : null}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="appt-notes">Notes (Optional)</Label>
            <Textarea
              id="appt-notes"
              rows={2}
              placeholder="e.g., Fasting blood sample requested"
              className="rounded-xl bg-white/85"
              {...register("notes")}
            />
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="brand-gradient-btn rounded-xl border-0 text-white"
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
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
