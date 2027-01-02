"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SafeUserButton } from "@/components/auth/SafeUserButton";
import {
  Activity,
  Building2,
  CalendarClock,
  FileCheck2,
  FlaskConical,
  LayoutDashboard,
  LifeBuoy,
  Menu,
  Package,
  ReceiptIndianRupee,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { StatusPill } from "@/components/glass/StatusPill";
import { NotificationBell } from "@/components/layout/NotificationBell";
import type { ClinicNotificationDTO } from "@/types/domain";

export interface ClinicShellProps {
  clinicName: string;
  clinicStatus: string;
  hasLogo: boolean;
  logoVersion?: string;
  notifications?: ClinicNotificationDTO[];
  isSuperAdmin?: boolean;
  children: React.ReactNode;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  enabled: boolean;
  phaseHint?: string;
}

const navItems: NavItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    enabled: true,
  },
  {
    label: "Patients",
    href: "/patients",
    icon: Users,
    enabled: true,
  },
  {
    label: "Appointments",
    href: "/appointments",
    icon: CalendarClock,
    enabled: true,
  },
  {
    label: "Test Orders",
    href: "/orders",
    icon: FlaskConical,
    enabled: true,
  },
  {
    label: "Reports",
    href: "/reports",
    icon: FileCheck2,
    enabled: true,
  },
  {
    label: "Billing",
    href: "/billing",
    icon: ReceiptIndianRupee,
    enabled: true,
  },
  {
    label: "Inventory",
    href: "/inventory",
    icon: Package,
    enabled: true,
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    enabled: true,
  },
];

const adminSubItems = [
  { label: "Platform Overview", href: "/admin", icon: LayoutDashboard, exact: true },
  { label: "Registered Clinics", href: "/admin/clinics", icon: Building2, exact: false },
  { label: "Platform Activity", href: "/admin/activity", icon: Activity, exact: false },
  { label: "Support Requests", href: "/admin/support", icon: LifeBuoy, exact: false },
];

function SidebarNav({
  pathname,
  isSuperAdmin = false,
  onNavigate,
}: {
  pathname: string;
  isSuperAdmin?: boolean;
  onNavigate?: () => void;
}) {
  const isAdminSection =
    pathname === "/admin" || pathname.startsWith("/admin/");

  return (
    <nav aria-label="Clinic navigation" className="flex-1 space-y-2 px-3.5 py-4">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive =
          item.enabled &&
          (pathname === item.href || pathname.startsWith(`${item.href}/`));

        if (!item.enabled) {
          return (
            <div
              key={item.href}
              aria-disabled="true"
              className="flex items-center justify-between rounded-xl px-4 py-3.5 text-sm font-medium text-[#6B7280]/60 select-none"
            >
              <span className="flex items-center gap-3.5">
                <Icon className="size-4 shrink-0" />
                {item.label}
              </span>
              {item.phaseHint ? (
                <span className="rounded-full bg-[#E8E6FA]/80 px-2 py-0.5 text-[10px] font-semibold text-[#6B7280]">
                  {item.phaseHint}
                </span>
              ) : null}
            </div>
          );
        }

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3.5 rounded-xl px-4 py-3.5 text-sm font-medium transition-all duration-200",
              isActive
                ? "brand-gradient-btn text-white"
                : "text-[#1F1F1F]/80 hover:bg-[#F8D7DD]/50 hover:text-[#6B0F2D]"
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span>{item.label}</span>
          </Link>
        );
      })}

      {isSuperAdmin ? (
        <div className="pt-2">
          <div className="mb-2 border-t border-white/75" />
          <Link
            href="/admin"
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3.5 rounded-xl px-4 py-3.5 text-sm font-medium transition-all duration-200",
              isAdminSection
                ? "brand-gradient-btn text-white"
                : "text-[#1F1F1F]/80 hover:bg-[#F8D7DD]/50 hover:text-[#6B0F2D]"
            )}
          >
            <ShieldCheck className="size-4 shrink-0" />
            <span>Admin</span>
          </Link>

          {isAdminSection ? (
            <div className="mt-1.5 space-y-1 pl-3">
              {adminSubItems.map((sub) => {
                const SubIcon = sub.icon;
                const isSubActive = sub.exact
                  ? pathname === sub.href
                  : pathname === sub.href ||
                    pathname.startsWith(`${sub.href}/`);
                return (
                  <Link
                    key={sub.href}
                    href={sub.href}
                    onClick={onNavigate}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-medium transition-all duration-200",
                      isSubActive
                        ? "bg-[#F8D7DD]/75 text-[#6B0F2D] font-semibold"
                        : "text-[#6B7280] hover:bg-white/70 hover:text-[#6B0F2D]"
                    )}
                  >
                    <SubIcon className="size-3.5 shrink-0" />
                    <span>{sub.label}</span>
                  </Link>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}
    </nav>
  );
}

function BrandHeader({
  clinicName,
  clinicStatus,
  hasLogo,
  logoVersion,
}: Omit<ClinicShellProps, "children">) {
  return (
    <div className="border-b border-white/75 px-4 py-4">
      <Link href="/dashboard" className="flex items-center gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#6B0F2D] to-[#D6336C] text-white shadow-md shadow-[#6B0F2D]/20">
          {hasLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/settings/logo${logoVersion ? `?v=${encodeURIComponent(logoVersion)}` : ""}`}
              alt={`${clinicName} logo`}
              className="size-full object-cover"
            />
          ) : (
            <Activity className="size-5" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold tracking-wider text-[#D6336C] uppercase">
              LabSync
            </span>
          </div>
          <p className="truncate text-sm font-semibold text-[#1F1F1F]">
            {clinicName}
          </p>
        </div>
      </Link>
      <div className="mt-3 flex items-center justify-between">
        <StatusPill status={clinicStatus} />
        <span className="text-[11px] font-medium text-[#6B7280]">
          Single-Owner MVP
        </span>
      </div>
    </div>
  );
}

export function ClinicShell({
  clinicName,
  clinicStatus,
  hasLogo,
  logoVersion,
  notifications = [],
  isSuperAdmin = false,
  children,
}: ClinicShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className="flex min-h-screen w-full">
      {/* Desktop Floating Glass Sidebar Card */}
      <aside className="no-print hidden shrink-0 lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-72 lg:py-4 lg:pl-4">
        <div className="glass-sidebar flex h-full w-full flex-col overflow-hidden rounded-2xl">
          <BrandHeader
            clinicName={clinicName}
            clinicStatus={clinicStatus}
            hasLogo={hasLogo}
            logoVersion={logoVersion}
          />
          <div className="flex-1 overflow-y-auto">
            <SidebarNav pathname={pathname} isSuperAdmin={isSuperAdmin} />
          </div>
          <div className="border-t border-white/75 p-3.5">
            <div className="flex items-center justify-between rounded-xl border border-white/80 bg-white/75 px-3 py-2.5 shadow-sm">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#1F1F1F]">
                  Clinic Owner
                </p>
                <p className="truncate text-[11px] text-[#6B7280]">
                  Signed in via Clerk
                </p>
              </div>
              <SafeUserButton />
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Glass Header */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-white/80 bg-white/70 px-4 py-3 backdrop-blur-xl lg:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Open navigation menu"
                  className="rounded-xl border-white/85 bg-white/80"
                >
                  <Menu className="size-5 text-[#1F1F1F]" />
                </Button>
              </SheetTrigger>
              <SheetContent
                side="left"
                className="w-72 border-r border-white/80 bg-white/88 p-0 backdrop-blur-2xl"
              >
                <SheetHeader className="sr-only">
                  <SheetTitle>Clinic Navigation</SheetTitle>
                </SheetHeader>
                <BrandHeader
                  clinicName={clinicName}
                  clinicStatus={clinicStatus}
                  hasLogo={hasLogo}
                  logoVersion={logoVersion}
                />
                <SidebarNav
                  pathname={pathname}
                  isSuperAdmin={isSuperAdmin}
                  onNavigate={() => setMobileOpen(false)}
                />
              </SheetContent>
            </Sheet>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#1F1F1F]">
                {clinicName}
              </p>
              <p className="text-[11px] font-medium text-[#D6336C]">LabSync</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell initialNotifications={notifications} />
            <SafeUserButton />
          </div>
        </header>

        {/* Desktop Sticky Floating Top-Right Notification Bell */}
        <div className="no-print pointer-events-none sticky top-4 z-30 mt-4 hidden justify-end px-7 lg:flex">
          <div className="pointer-events-auto">
            <NotificationBell initialNotifications={notifications} />
          </div>
        </div>

        <main className="w-full flex-1 px-4 py-5 sm:px-6 lg:px-7 lg:pt-3 lg:pb-6 print:max-w-none print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}
