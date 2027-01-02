"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  CalendarClock,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  History,
  List,
  Plus,
  UserX,
  XCircle,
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
import { StatusPill } from "@/components/glass/StatusPill";
import { AppointmentFormDialog } from "@/components/modules/appointments/AppointmentFormDialog";
import {
  formatDisplayDate,
  formatDisplayTime,
  getIstMonthBounds,
  getTodayIstDateString,
} from "@/lib/utils/date";
import type {
  AppointmentDTO,
  AppointmentStatus,
  PatientDTO,
} from "@/types/domain";

type AppointmentsViewMode = "list" | "calendar" | "history";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "P";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0].slice(0, 1)}${parts[parts.length - 1].slice(0, 1)}`.toUpperCase();
}

function formatShortDayMonth(dateStr: string): string {
  const parsed = new Date(`${dateStr}T00:00:00+05:30`);
  if (Number.isNaN(parsed.getTime())) {
    return dateStr;
  }
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    timeZone: "Asia/Kolkata",
  }).format(parsed);
}

function AppointmentActionControls({
  appointment,
  disabled,
  onComplete,
  onNoShow,
  onCancel,
}: {
  appointment: AppointmentDTO;
  disabled: boolean;
  onComplete: () => void;
  onNoShow: () => void;
  onCancel: () => void;
}) {
  if (appointment.convertedOrderId) {
    return (
      <Button
        asChild
        variant="outline"
        className="h-8 rounded-full border-emerald-200 bg-emerald-50/75 px-3.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100/75"
      >
        <Link href={`/orders/${appointment.convertedOrderId}`}>View Order</Link>
      </Button>
    );
  }

  if (appointment.status === "scheduled") {
    return (
      <>
        <Button
          asChild
          className="brand-gradient-btn h-8 rounded-full border-0 px-3.5 text-xs font-semibold text-white shadow-sm"
        >
          <Link
            href={`/orders/new?patientId=${appointment.patientId}&appointmentId=${appointment.id}`}
          >
            <FlaskConical className="size-3.5" />
            Order
          </Link>
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={onComplete}
          className="h-8 rounded-full border-emerald-200 bg-white/90 px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
        >
          <Check className="size-3.5" />
          Complete
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="outline"
          disabled={disabled}
          onClick={onNoShow}
          title="Mark No-show"
          aria-label="Mark No-show"
          className="size-8 rounded-full border-[#6B0F2D]/15 bg-white/90 text-[#6B7280] hover:bg-amber-50 hover:text-amber-700"
        >
          <UserX className="size-3.5" />
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="outline"
          disabled={disabled}
          onClick={onCancel}
          title="Cancel appointment"
          aria-label="Cancel appointment"
          className="size-8 rounded-full border-rose-200 bg-white/90 text-rose-600 hover:bg-rose-50"
        >
          <XCircle className="size-3.5" />
        </Button>
      </>
    );
  }

  return (
    <Button
      asChild
      variant="outline"
      className="h-8 rounded-full border-[#6B0F2D]/15 bg-white/90 px-3.5 text-xs font-semibold text-[#1F1F1F]"
    >
      <Link href={`/patients/${appointment.patientId}`}>Profile</Link>
    </Button>
  );
}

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
  const todayIst = getTodayIstDateString();

  const [appointments, setAppointments] = React.useState(initialAppointments);
  const [viewMode, setViewMode] = React.useState<AppointmentsViewMode>("list");
  const [listFilter, setListFilter] = React.useState<
    "all" | "today" | "scheduled" | "walk_in"
  >("all");
  const [historyFilter, setHistoryFilter] = React.useState<
    "all" | "completed" | "cancelled" | "no_show"
  >("all");
  const [selectedDate, setSelectedDate] = React.useState<string>(todayIst);
  const [monthKey, setMonthKey] = React.useState(() => todayIst.slice(0, 7));
  const [dialogOpen, setDialogOpen] = React.useState(openNewByDefault);
  const [dialogDate, setDialogDate] = React.useState<string | undefined>(
    undefined
  );
  const [pendingAction, setPendingAction] = React.useState<{
    appointment: AppointmentDTO;
    nextStatus: "cancelled" | "no_show";
  } | null>(null);
  const [updatingId, setUpdatingId] = React.useState<string | null>(null);

  const activeAppointments = React.useMemo(
    () => appointments.filter((appt) => appt.status === "scheduled"),
    [appointments]
  );

  const historyAppointments = React.useMemo(
    () => appointments.filter((appt) => appt.status !== "scheduled"),
    [appointments]
  );

  const visibleAppointments = React.useMemo(() => {
    if (viewMode === "list") {
      return activeAppointments.filter((appt) => {
        if (listFilter === "today" && appt.scheduledDate !== todayIst) {
          return false;
        }
        if (
          (listFilter === "scheduled" || listFilter === "walk_in") &&
          appt.visitType !== listFilter
        ) {
          return false;
        }
        return true;
      });
    }

    if (viewMode === "history") {
      return historyAppointments.filter((appt) => {
        if (historyFilter !== "all" && appt.status !== historyFilter) {
          return false;
        }
        return true;
      });
    }

    return [];
  }, [
    viewMode,
    activeAppointments,
    historyAppointments,
    listFilter,
    historyFilter,
    todayIst,
  ]);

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
    for (const list of map.values()) {
      list.sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
    }
    return map;
  }, [appointments]);

  const agendaDate = selectedDate || todayIst;
  const agendaAppointments = appointmentsByDate.get(agendaDate) ?? [];

  function shiftMonth(delta: number) {
    const d = new Date(
      Date.UTC(monthBounds.year, monthBounds.month - 1 + delta, 1)
    );
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    setMonthKey(`${yyyy}-${mm}`);
  }

  function openNewDialog(dateOverride?: string) {
    setDialogDate(dateOverride);
    setDialogOpen(true);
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
      toast.success("Appointment updated.");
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

  const viewTabs: {
    key: AppointmentsViewMode;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { key: "list", label: "List", icon: List },
    { key: "calendar", label: "Calendar", icon: Calendar },
    { key: "history", label: "History", icon: History },
  ];

  return (
    <div className="space-y-6">
      {/* Clean Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[#1F1F1F] sm:text-3xl">
            Appointments
          </h1>
          <p className="text-xs font-semibold tracking-wider text-[#D6336C] uppercase">
            {appointments.length}{" "}
            {appointments.length === 1
              ? "Total Appointment"
              : "Total Appointments"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center rounded-full border border-white/85 bg-white/75 p-1 shadow-xs backdrop-blur-md">
            {viewTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = viewMode === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setViewMode(tab.key)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    isActive
                      ? "bg-white text-[#6B0F2D] shadow-sm ring-1 ring-[#F8D7DD]"
                      : "text-[#6B7280] hover:text-[#1F1F1F]"
                  }`}
                >
                  <Icon
                    className={`size-3.5 ${
                      isActive ? "text-[#D6336C]" : "text-[#6B7280]"
                    }`}
                  />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <Button
            type="button"
            onClick={() =>
              openNewDialog(viewMode === "calendar" ? agendaDate : undefined)
            }
            className="brand-gradient-btn h-11 rounded-full border-0 px-5 text-sm font-semibold text-white shadow-md"
          >
            <Plus className="size-4" />
            New Appointment
          </Button>
        </div>
      </div>

      {/* Minimal Filter Pills Bar (List & History) */}
      {viewMode === "list" ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: "all", label: `Active (${activeAppointments.length})` },
                { key: "today", label: "Today" },
                { key: "scheduled", label: "Scheduled" },
                { key: "walk_in", label: "Walk-in" },
              ] as const
            ).map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => setListFilter(pill.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  listFilter === pill.key
                    ? "bg-[#6B0F2D] text-white shadow-xs"
                    : "border border-white/85 bg-white/75 text-[#6B7280] hover:bg-white hover:text-[#1F1F1F]"
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
          <p className="text-xs font-medium text-[#6B7280]">
            {visibleAppointments.length} active
          </p>
        </div>
      ) : null}

      {viewMode === "history" ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                {
                  key: "all",
                  label: `All Past (${historyAppointments.length})`,
                },
                { key: "completed", label: "Completed" },
                { key: "cancelled", label: "Cancelled" },
                { key: "no_show", label: "No-show" },
              ] as const
            ).map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => setHistoryFilter(pill.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  historyFilter === pill.key
                    ? "bg-[#6B0F2D] text-white shadow-xs"
                    : "border border-white/85 bg-white/75 text-[#6B7280] hover:bg-white hover:text-[#1F1F1F]"
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
          <p className="text-xs font-medium text-[#6B7280]">
            {visibleAppointments.length} record(s)
          </p>
        </div>
      ) : null}

      {/* Side-by-Side Calendar + Day Agenda */}
      {viewMode === "calendar" ? (
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left: Monthly Calendar */}
          <GlassCard className="space-y-4 lg:col-span-7 xl:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#1F1F1F]">
                {monthTitle}
              </h2>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="icon-sm"
                  variant="outline"
                  onClick={() => shiftMonth(-1)}
                  className="rounded-full border-[#6B0F2D]/15 bg-white/85"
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
                  className="rounded-full border-[#6B0F2D]/15 bg-white/85 px-3.5 text-xs font-semibold"
                >
                  Today
                </Button>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="outline"
                  onClick={() => shiftMonth(1)}
                  className="rounded-full border-[#6B0F2D]/15 bg-white/85"
                  aria-label="Next month"
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: monthBounds.firstWeekday }).map((_, idx) => (
                <div key={`empty-${idx}`} className="min-h-24 rounded-xl" />
              ))}
              {Array.from({ length: monthBounds.daysInMonth }).map((_, idx) => {
                const dayNum = idx + 1;
                const dateKey = `${monthKey}-${String(dayNum).padStart(2, "0")}`;
                const dayAppts = appointmentsByDate.get(dateKey) ?? [];
                const isSelected = agendaDate === dateKey;
                const isToday = todayIst === dateKey;

                return (
                  <button
                    key={dateKey}
                    type="button"
                    onClick={() => setSelectedDate(dateKey)}
                    className={`flex min-h-24 min-w-0 flex-col items-start justify-between rounded-xl border p-2 text-left transition ${
                      isSelected
                        ? "border-[#6B0F2D] bg-[#F8D7DD]/55 ring-2 ring-[#D6336C]/30"
                        : isToday
                          ? "border-[#D6336C]/45 bg-[#E8E6FA]/70 hover:bg-[#E8E6FA]"
                          : "border-white/80 bg-white/65 hover:bg-white/90"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span
                        className={`text-xs font-semibold ${
                          isToday || isSelected
                            ? "text-[#6B0F2D]"
                            : "text-[#1F1F1F]"
                        }`}
                      >
                        {dayNum}
                      </span>
                      {dayAppts.length > 0 ? (
                        <span className="rounded-full bg-[#6B0F2D] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                          {dayAppts.length}
                        </span>
                      ) : null}
                    </div>

                    {dayAppts.length > 0 ? (
                      <div className="mt-1.5 w-full space-y-1">
                        {dayAppts.slice(0, 2).map((appt) => {
                          const chipTone =
                            appt.status === "completed"
                              ? "bg-emerald-100/90 text-emerald-800"
                              : appt.status === "scheduled"
                                ? "bg-[#F8D7DD]/85 text-[#6B0F2D]"
                                : "bg-slate-100 text-slate-500 line-through";

                          return (
                            <div
                              key={appt.id}
                              title={`${formatDisplayTime(appt.scheduledTime)} · ${appt.patientNameSnapshot}`}
                              className={`w-full truncate rounded-md px-1.5 py-0.5 text-[10px] font-medium leading-tight ${chipTone}`}
                            >
                              {formatDisplayTime(appt.scheduledTime)} ·{" "}
                              {appt.patientNameSnapshot}
                            </div>
                          );
                        })}
                        {dayAppts.length > 2 ? (
                          <p className="pl-0.5 text-[10px] font-semibold text-[#D6336C]">
                            +{dayAppts.length - 2} more
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </GlassCard>

          {/* Right: Selected Day Agenda */}
          <GlassCard className="space-y-4 lg:col-span-5 xl:col-span-4">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/75 pb-3">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-[#D6336C] uppercase">
                  Day Agenda
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold text-[#1F1F1F]">
                    {formatDisplayDate(agendaDate)}
                  </h2>
                  {agendaDate === todayIst ? (
                    <span className="rounded-full bg-[#E8E6FA] px-2 py-0.5 text-[10px] font-semibold text-[#6B0F2D]">
                      Today
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-[#6B7280]">
                  {agendaAppointments.length}{" "}
                  {agendaAppointments.length === 1 ? "visit" : "visits"}{" "}
                  scheduled
                </p>
              </div>

              <Button
                type="button"
                size="xs"
                onClick={() => openNewDialog(agendaDate)}
                className="brand-gradient-btn h-8 rounded-full border-0 px-3 text-xs font-semibold text-white shadow-xs"
              >
                <Plus className="size-3.5" />
                Add
              </Button>
            </div>

            {agendaAppointments.length === 0 ? (
              <div className="space-y-3 rounded-2xl border border-dashed border-[#6B0F2D]/15 bg-white/55 p-6 text-center">
                <div className="mx-auto flex size-10 items-center justify-center rounded-2xl bg-[#F8D7DD]/70 text-[#6B0F2D]">
                  <CalendarPlus className="size-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#1F1F1F]">
                    No visits on {formatDisplayDate(agendaDate)}
                  </p>
                  <p className="text-xs text-[#6B7280]">
                    Add an appointment or walk-in slot directly for this date.
                  </p>
                </div>
                <Button
                  type="button"
                  onClick={() => openNewDialog(agendaDate)}
                  className="brand-gradient-btn h-10 rounded-full border-0 px-5 text-xs font-semibold text-white shadow-sm"
                >
                  <CalendarPlus className="size-3.5" />
                  Book for {formatShortDayMonth(agendaDate)}
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {agendaAppointments.map((appt) => (
                  <div
                    key={appt.id}
                    className="space-y-3 rounded-2xl border border-white/85 bg-white/75 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/patients/${appt.patientId}`}
                        className="group flex min-w-0 items-center gap-2.5"
                      >
                        <span
                          aria-hidden="true"
                          className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#F8D7DD]/75 text-xs font-bold text-[#6B0F2D] transition group-hover:bg-[#F8D7DD]"
                        >
                          {getInitials(appt.patientNameSnapshot)}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-[#1F1F1F] group-hover:text-[#6B0F2D]">
                            {appt.patientNameSnapshot}
                          </span>
                          <span className="block truncate font-mono text-[11px] text-[#6B7280]">
                            {formatDisplayTime(appt.scheduledTime)} ·{" "}
                            {appt.patientCodeSnapshot}
                          </span>
                        </span>
                      </Link>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <StatusPill status={appt.status} />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/75 pt-2.5">
                      <StatusPill status={appt.visitType} />
                      <div className="flex flex-wrap items-center gap-1.5">
                        <AppointmentActionControls
                          appointment={appt}
                          disabled={updatingId === appt.id}
                          onComplete={() => updateStatus(appt.id, "completed")}
                          onNoShow={() =>
                            setPendingAction({
                              appointment: appt,
                              nextStatus: "no_show",
                            })
                          }
                          onCancel={() =>
                            setPendingAction({
                              appointment: appt,
                              nextStatus: "cancelled",
                            })
                          }
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        </div>
      ) : null}

      {/* Clean Appointments Table (List & History) */}
      {viewMode !== "calendar" ? (
        visibleAppointments.length === 0 ? (
          <EmptyState
            icon={
              viewMode === "history" ? (
                <History className="size-6" />
              ) : (
                <CalendarClock className="size-6" />
              )
            }
            title={
              viewMode === "history"
                ? "No appointment history yet"
                : "No active appointments"
            }
            description={
              viewMode === "history"
                ? "Completed, cancelled, and no-show appointments appear here."
                : "Add a scheduled appointment or walk-in patient to get started."
            }
            action={
              viewMode === "list" && historyAppointments.length > 0 ? (
                <div className="flex flex-wrap justify-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setViewMode("history")}
                    className="h-10 rounded-full border-[#6B0F2D]/15 bg-white/85 px-5 text-xs font-semibold text-[#6B0F2D]"
                  >
                    <History className="size-3.5" />
                    View History ({historyAppointments.length})
                  </Button>
                  <Button
                    type="button"
                    onClick={() => openNewDialog()}
                    className="brand-gradient-btn h-10 rounded-full border-0 px-5 text-xs font-semibold text-white"
                  >
                    <Plus className="size-3.5" />
                    New Appointment
                  </Button>
                </div>
              ) : viewMode !== "history" ? (
                <Button
                  type="button"
                  onClick={() => openNewDialog()}
                  className="brand-gradient-btn h-10 rounded-full border-0 px-5 text-xs font-semibold text-white"
                >
                  <Plus className="size-3.5" />
                  New Appointment
                </Button>
              ) : undefined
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
                      Date &amp; Time
                    </TableHead>
                    <TableHead className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                      Type
                    </TableHead>
                    <TableHead className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                      Status
                    </TableHead>
                    <TableHead className="pr-6 text-right text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleAppointments.map((appt) => (
                    <TableRow
                      key={appt.id}
                      className="border-white/65 transition-colors hover:bg-[#FDF8FA]/80"
                    >
                      <TableCell className="py-3.5 pl-6">
                        <Link
                          href={`/patients/${appt.patientId}`}
                          className="group flex items-center gap-3"
                        >
                          <span
                            aria-hidden="true"
                            className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#F8D7DD]/75 text-xs font-bold text-[#6B0F2D] transition group-hover:bg-[#F8D7DD]"
                          >
                            {getInitials(appt.patientNameSnapshot)}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-[#1F1F1F] group-hover:text-[#6B0F2D]">
                              {appt.patientNameSnapshot}
                            </span>
                            <span className="block truncate text-xs text-[#6B7280]">
                              <span className="font-mono">
                                {appt.patientCodeSnapshot}
                              </span>
                              {appt.notes ? ` · ${appt.notes}` : ""}
                            </span>
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell className="py-3.5">
                        <p className="text-xs font-semibold text-[#1F1F1F]">
                          {formatDisplayDate(appt.scheduledDate)}
                        </p>
                        <p className="font-mono text-xs text-[#6B7280]">
                          {formatDisplayTime(appt.scheduledTime)}
                        </p>
                      </TableCell>
                      <TableCell className="py-3.5">
                        <StatusPill status={appt.visitType} />
                      </TableCell>
                      <TableCell className="py-3.5">
                        <StatusPill status={appt.status} />
                      </TableCell>
                      <TableCell className="py-3.5 pr-6 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <AppointmentActionControls
                            appointment={appt}
                            disabled={updatingId === appt.id}
                            onComplete={() =>
                              updateStatus(appt.id, "completed")
                            }
                            onNoShow={() =>
                              setPendingAction({
                                appointment: appt,
                                nextStatus: "no_show",
                              })
                            }
                            onCancel={() =>
                              setPendingAction({
                                appointment: appt,
                                nextStatus: "cancelled",
                              })
                            }
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </GlassCard>
        )
      ) : null}

      <AppointmentFormDialog
        key={`${prefillPatient?.id ?? "none"}-${dialogDate ?? "today"}`}
        open={dialogOpen}
        onOpenChange={(nextOpen) => {
          setDialogOpen(nextOpen);
          if (!nextOpen) {
            setDialogDate(undefined);
          }
        }}
        defaultPatient={prefillPatient}
        defaultDate={dialogDate}
        onCreated={(created) => {
          setAppointments((prev) => [created, ...prev]);
          setSelectedDate(created.scheduledDate);
          setMonthKey(created.scheduledDate.slice(0, 7));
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
