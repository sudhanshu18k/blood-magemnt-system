"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  CalendarClock,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  List,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmDialog } from "@/components/glass/ConfirmDialog";
import { EmptyState } from "@/components/glass/EmptyState";
import { GlassCard } from "@/components/glass/GlassCard";
import { PageHeader } from "@/components/glass/PageHeader";
import { StatusPill } from "@/components/glass/StatusPill";
import { AppointmentFormDialog } from "@/components/modules/appointments/AppointmentFormDialog";
import {
  formatDisplayDate,
  formatDisplayTime,
  getIstMonthBounds,
  getTodayIstDateString,
} from "@/lib/utils/date";
import { formatIndianMobile } from "@/lib/utils/phone";
import type {
  AppointmentDTO,
  AppointmentStatus,
  PatientDTO,
} from "@/types/domain";

export function AppointmentsWorkspaceClient({
  initialAppointments,
  prefillPatient = null,
  openNewByDefault = false,
}: {
  initialAppointments: AppointmentDTO[];
  prefillPatient?: PatientDTO | null;
  openNewByDefault?: boolean;
}) {
  const router = useRouter();
  const [appointments, setAppointments] = React.useState(initialAppointments);
  const [viewMode, setViewMode] = React.useState<"list" | "calendar">("list");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [typeFilter, setTypeFilter] = React.useState<string>("all");
  const [selectedDate, setSelectedDate] = React.useState<string>("");
  const [monthKey, setMonthKey] = React.useState(() =>
    getTodayIstDateString().slice(0, 7)
  );
  const [dialogOpen, setDialogOpen] = React.useState(openNewByDefault);
  const [pendingAction, setPendingAction] = React.useState<{
    appointment: AppointmentDTO;
    nextStatus: "cancelled" | "no_show";
  } | null>(null);
  const [updatingId, setUpdatingId] = React.useState<string | null>(null);

  const filteredAppointments = React.useMemo(() => {
    return appointments.filter((appt) => {
      if (statusFilter !== "all" && appt.status !== statusFilter) return false;
      if (typeFilter !== "all" && appt.visitType !== typeFilter) return false;
      if (selectedDate && appt.scheduledDate !== selectedDate) return false;
      return true;
    });
  }, [appointments, statusFilter, typeFilter, selectedDate]);

  const monthBounds = React.useMemo(
    () => getIstMonthBounds(monthKey),
    [monthKey]
  );

  const appointmentsByDate = React.useMemo(() => {
    const map = new Map<string, AppointmentDTO[]>();
    for (const appt of appointments) {
      const list = map.get(appt.scheduledDate) ?? [];
      list.push(appt);
      map.set(appt.scheduledDate, list);
    }
    return map;
  }, [appointments]);

  function shiftMonth(delta: number) {
    const d = new Date(
      Date.UTC(monthBounds.year, monthBounds.month - 1 + delta, 1)
    );
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    setMonthKey(`${yyyy}-${mm}`);
  }

  async function updateStatus(
    appointmentId: string,
    nextStatus: AppointmentStatus
  ) {
    setUpdatingId(appointmentId);
    try {
      const res = await fetch(`/api/appointments/${appointmentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      const data = (await res.json()) as {
        appointment?: AppointmentDTO;
        error?: { message?: string };
      };

      if (!res.ok || !data.appointment) {
        toast.error(data.error?.message ?? "Failed to update appointment.");
        return;
      }

      setAppointments((prev) =>
        prev.map((a) => (a.id === appointmentId ? data.appointment! : a))
      );
      toast.success("Appointment status updated.");
      router.refresh();
    } catch {
      toast.error("Network error while updating appointment.");
    } finally {
      setUpdatingId(null);
      setPendingAction(null);
    }
  }

  const monthTitle = new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(monthBounds.year, monthBounds.month - 1, 1)));

  const todayIst = getTodayIstDateString();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Schedule & Walk-ins"
        title="Appointments"
        description="Manage scheduled visits and walk-in patients, switch between Calendar and List views, and convert appointments directly into test orders."
        actions={
          <>
            <div className="flex rounded-xl border border-white/80 bg-white/70 p-1">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === "list"
                    ? "bg-[#6B0F2D] text-white shadow-sm"
                    : "text-[#6B7280] hover:text-[#1F1F1F]"
                }`}
              >
                <List className="size-3.5" />
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode("calendar")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === "calendar"
                    ? "bg-[#6B0F2D] text-white shadow-sm"
                    : "text-[#6B7280] hover:text-[#1F1F1F]"
                }`}
              >
                <Calendar className="size-3.5" />
                Calendar
              </button>
            </div>
            <Button
              onClick={() => setDialogOpen(true)}
              className="brand-gradient-btn h-10 rounded-xl border-0 px-4 text-white"
            >
              <CalendarPlus className="size-4" />
              New Appointment
            </Button>
          </>
        }
      />

      {/* Filters Bar */}
      <GlassCard
        padding="sm"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by appointment status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-xl border border-white/85 bg-white/80 px-3 text-xs font-medium text-[#1F1F1F]"
          >
            <option value="all">All Statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
            <option value="no_show">No-show</option>
          </select>

          <select
            aria-label="Filter by visit type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-9 rounded-xl border border-white/85 bg-white/80 px-3 text-xs font-medium text-[#1F1F1F]"
          >
            <option value="all">All Visit Types</option>
            <option value="scheduled">Scheduled</option>
            <option value="walk_in">Walk-in</option>
          </select>

          <Button
            type="button"
            size="sm"
            variant={selectedDate === todayIst ? "default" : "outline"}
            onClick={() =>
              setSelectedDate((prev) => (prev === todayIst ? "" : todayIst))
            }
            className="rounded-xl text-xs"
          >
            Today Only
          </Button>

          {selectedDate && selectedDate !== todayIst ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setSelectedDate("")}
              className="rounded-xl text-xs"
            >
              Date: {formatDisplayDate(selectedDate)} ×
            </Button>
          ) : null}
        </div>
        <p className="text-xs font-medium text-[#6B7280]">
          Showing {filteredAppointments.length} appointment(s)
        </p>
      </GlassCard>

      {viewMode === "calendar" ? (
        <GlassCard className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#1F1F1F]">
              {monthTitle}
            </h2>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="icon-sm"
                variant="outline"
                onClick={() => shiftMonth(-1)}
                className="rounded-lg"
                aria-label="Previous month"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setMonthKey(todayIst.slice(0, 7));
                  setSelectedDate(todayIst);
                }}
                className="rounded-lg text-xs"
              >
                Today
              </Button>
              <Button
                type="button"
                size="icon-sm"
                variant="outline"
                onClick={() => shiftMonth(1)}
                className="rounded-lg"
                aria-label="Next month"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-[#6B7280]">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: monthBounds.firstWeekday }).map((_, idx) => (
              <div key={`empty-${idx}`} className="min-h-20 rounded-xl" />
            ))}
            {Array.from({ length: monthBounds.daysInMonth }).map((_, idx) => {
              const dayNum = idx + 1;
              const dateKey = `${monthKey}-${String(dayNum).padStart(2, "0")}`;
              const dayAppts = appointmentsByDate.get(dateKey) ?? [];
              const isSelected = selectedDate === dateKey;
              const isToday = todayIst === dateKey;

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() =>
                    setSelectedDate((prev) => (prev === dateKey ? "" : dateKey))
                  }
                  className={`flex min-h-20 flex-col items-start justify-between rounded-xl border p-2 text-left transition ${
                    isSelected
                      ? "border-[#6B0F2D] bg-[#F8D7DD]/70 ring-2 ring-[#D6336C]/35"
                      : isToday
                        ? "border-[#D6336C]/45 bg-[#E8E6FA]/75 hover:bg-[#E8E6FA]"
                        : "border-white/80 bg-white/60 hover:bg-white/85"
                  }`}
                >
                  <span
                    className={`text-xs font-semibold ${
                      isToday ? "text-[#6B0F2D]" : "text-[#1F1F1F]"
                    }`}
                  >
                    {dayNum}
                  </span>
                  {dayAppts.length > 0 ? (
                    <div className="w-full space-y-1">
                      <span className="inline-block rounded-full bg-[#6B0F2D] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        {dayAppts.length} visit{dayAppts.length > 1 ? "s" : ""}
                      </span>
                    </div>
                  ) : null}
                </button>
              );
            })}
          </div>
        </GlassCard>
      ) : null}

      {/* Appointments Table */}
      {filteredAppointments.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="size-6" />}
          title="No appointments match this view"
          description="Record a walk-in patient or schedule an appointment to convert visits smoothly into blood test orders."
          action={
            <Button
              onClick={() => setDialogOpen(true)}
              className="brand-gradient-btn rounded-xl border-0 text-white"
            >
              <CalendarPlus className="size-4" />
              New Appointment
            </Button>
          }
        />
      ) : (
        <GlassCard padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-white/75 bg-white/45 hover:bg-white/45">
                  <TableHead className="pl-5">Date &amp; Time</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="pr-5 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAppointments.map((appt) => (
                  <TableRow
                    key={appt.id}
                    className="border-white/65 hover:bg-white/55"
                  >
                    <TableCell className="pl-5">
                      <p className="text-xs font-semibold text-[#1F1F1F]">
                        {formatDisplayDate(appt.scheduledDate)}
                      </p>
                      <p className="font-mono text-xs text-[#6B7280]">
                        {formatDisplayTime(appt.scheduledTime)}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/patients/${appt.patientId}`}
                        className="font-semibold text-[#1F1F1F] hover:text-[#6B0F2D]"
                      >
                        {appt.patientNameSnapshot}
                      </Link>
                      <p className="font-mono text-[11px] text-[#6B7280]">
                        {appt.patientCodeSnapshot} ·{" "}
                        {formatIndianMobile(appt.patientMobileSnapshot)}
                      </p>
                      {appt.notes ? (
                        <p className="mt-0.5 text-xs text-[#6B7280]">
                          {appt.notes}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <StatusPill status={appt.visitType} />
                    </TableCell>
                    <TableCell>
                      <StatusPill status={appt.status} />
                    </TableCell>
                    <TableCell className="pr-5 text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {appt.convertedOrderId ? (
                          <Button
                            asChild
                            size="xs"
                            variant="outline"
                            className="rounded-lg border-emerald-200 bg-emerald-50/70 text-emerald-800"
                          >
                            <Link href={`/orders/${appt.convertedOrderId}`}>
                              View Order
                            </Link>
                          </Button>
                        ) : appt.status === "scheduled" ? (
                          <>
                            <Button
                              asChild
                              size="xs"
                              className="brand-gradient-btn rounded-lg border-0 text-white"
                            >
                              <Link
                                href={`/orders/new?patientId=${appt.patientId}&appointmentId=${appt.id}`}
                              >
                                <FlaskConical className="size-3" />
                                Convert to Order
                              </Link>
                            </Button>
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              disabled={updatingId === appt.id}
                              onClick={() => updateStatus(appt.id, "completed")}
                              className="rounded-lg"
                            >
                              Complete
                            </Button>
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              disabled={updatingId === appt.id}
                              onClick={() =>
                                setPendingAction({
                                  appointment: appt,
                                  nextStatus: "no_show",
                                })
                              }
                              className="rounded-lg text-[#6B7280]"
                            >
                              No-show
                            </Button>
                            <Button
                              type="button"
                              size="xs"
                              variant="destructive"
                              disabled={updatingId === appt.id}
                              onClick={() =>
                                setPendingAction({
                                  appointment: appt,
                                  nextStatus: "cancelled",
                                })
                              }
                              className="rounded-lg"
                            >
                              Cancel
                            </Button>
                          </>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </GlassCard>
      )}

      <AppointmentFormDialog
        key={`${prefillPatient?.id ?? "none"}-${selectedDate || "today"}`}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        defaultPatient={prefillPatient}
        defaultDate={selectedDate || undefined}
        onCreated={(created) => {
          setAppointments((prev) => [created, ...prev]);
          router.refresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingAction)}
        onOpenChange={(open) => {
          if (!open) setPendingAction(null);
        }}
        destructive
        loading={Boolean(
          pendingAction && updatingId === pendingAction.appointment.id
        )}
        title={
          pendingAction?.nextStatus === "cancelled"
            ? "Cancel appointment?"
            : "Mark appointment as no-show?"
        }
        description={
          pendingAction
            ? `Update ${pendingAction.appointment.patientNameSnapshot}'s appointment on ${formatDisplayDate(pendingAction.appointment.scheduledDate)}?`
            : ""
        }
        confirmLabel={
          pendingAction?.nextStatus === "cancelled"
            ? "Cancel Appointment"
            : "Mark No-show"
        }
        onConfirm={async () => {
          if (pendingAction) {
            await updateStatus(
              pendingAction.appointment.id,
              pendingAction.nextStatus
            );
          }
        }}
      />
    </div>
  );
}
