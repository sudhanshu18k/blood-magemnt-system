"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CheckCheck,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { ClinicNotificationDTO } from "@/types/domain";

export function NotificationBell({
  initialNotifications = [],
}: {
  initialNotifications?: ClinicNotificationDTO[];
}) {
  const [open, setOpen] = React.useState(false);
  const [liveNotifications, setLiveNotifications] = React.useState<
    ClinicNotificationDTO[] | null
  >(null);
  const [seenIds, setSeenIds] = React.useState<Set<string>>(() => new Set());
  const [refreshing, setRefreshing] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const notifications = liveNotifications ?? initialNotifications;

  const closePopover = React.useCallback(() => {
    setOpen(false);
    setLiveNotifications(null);
  }, []);

  React.useEffect(() => {
    if (!open) {
      return;
    }

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        closePopover();
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closePopover();
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open, closePopover]);

  async function refreshNotifications() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) {
        return;
      }
      const data = (await res.json()) as {
        notifications?: ClinicNotificationDTO[];
      };
      if (Array.isArray(data.notifications)) {
        setLiveNotifications(data.notifications);
      }
    } catch {
      // Retain server-rendered notifications if offline
    } finally {
      setRefreshing(false);
    }
  }

  function handleToggle() {
    if (open) {
      closePopover();
      return;
    }
    setOpen(true);
    void refreshNotifications();
  }

  function handleMarkAllSeen() {
    setSeenIds(new Set(notifications.map((n) => n.id)));
  }

  const unreadCount = notifications.filter((n) => !seenIds.has(n.id)).length;
  const lowStockCount = notifications.filter(
    (n) => n.kind === "low_stock"
  ).length;
  const appointmentCount = notifications.filter(
    (n) => n.kind === "appointment"
  ).length;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={cn(
          "relative inline-flex size-9 items-center justify-center rounded-xl border border-white/90 bg-white/82 text-[#1F1F1F] shadow-[0_8px_24px_-6px_rgba(107,15,45,0.14)] backdrop-blur-xl transition hover:bg-white hover:text-[#6B0F2D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6336C]/40 lg:size-10 lg:rounded-2xl",
          open && "bg-white text-[#6B0F2D] ring-2 ring-[#D6336C]/25"
        )}
      >
        <Bell className="size-4" />
        {unreadCount > 0 ? (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D6336C] px-1 text-[10px] font-bold leading-none text-white shadow-sm">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Clinic notifications"
          className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-white/90 bg-white/95 shadow-xl backdrop-blur-2xl sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-[#6B7280]/15 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-[#1F1F1F]">
                Notifications
              </p>
              <p className="text-[11px] text-[#6B7280]">
                {refreshing
                  ? "Checking latest alerts..."
                  : `${lowStockCount} low-stock · ${appointmentCount} upcoming appointment${appointmentCount === 1 ? "" : "s"}`}
              </p>
            </div>
            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={handleMarkAllSeen}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#6B0F2D] hover:bg-[#F8D7DD]/45"
              >
                <CheckCheck className="size-3.5" />
                Mark seen
              </button>
            ) : null}
          </div>

          <div className="max-h-80 divide-y divide-[#6B7280]/10 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
                <div className="mb-2 flex size-10 items-center justify-center rounded-xl bg-[#E8E6FA]/75 text-[#6B0F2D]">
                  <Bell className="size-4" />
                </div>
                <p className="text-xs font-semibold text-[#1F1F1F]">
                  All caught up
                </p>
                <p className="mt-0.5 text-[11px] text-[#6B7280]">
                  No low-stock alerts or pending scheduled visits right now.
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const isUnread = !seenIds.has(item.id);
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => {
                      setSeenIds((prev) => new Set(prev).add(item.id));
                      closePopover();
                    }}
                    className={cn(
                      "flex items-start gap-3 px-4 py-3 text-left transition hover:bg-[#F8D7DD]/30",
                      isUnread && "bg-[#E8E6FA]/25"
                    )}
                  >
                    <div
                      className={cn(
                        "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl",
                        item.kind === "low_stock"
                          ? "bg-rose-100/90 text-rose-700"
                          : "bg-[#E8E6FA] text-[#6B0F2D]"
                      )}
                    >
                      {item.kind === "low_stock" ? (
                        <AlertTriangle className="size-4" />
                      ) : (
                        <CalendarClock className="size-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-xs font-semibold text-[#1F1F1F]">
                          {item.title}
                        </p>
                        {isUnread ? (
                          <span
                            aria-hidden="true"
                            className="size-1.5 shrink-0 rounded-full bg-[#D6336C]"
                          />
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#6B7280]">
                        {item.description}
                      </p>
                    </div>
                    <ChevronRight className="mt-1 size-3.5 shrink-0 text-[#6B7280]" />
                  </Link>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between border-t border-[#6B7280]/15 bg-[#fdf8fa]/80 px-4 py-2 text-[11px] font-semibold">
            <Link
              href="/inventory?lowStock=1"
              onClick={closePopover}
              className="text-[#6B0F2D] hover:underline"
            >
              Low-stock items
            </Link>
            <Link
              href="/appointments"
              onClick={closePopover}
              className="text-[#6B0F2D] hover:underline"
            >
              Today&apos;s appointments
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
