"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SafeUserButton } from "@/components/auth/SafeUserButton";
import {
  Activity,
  CalendarClock,
  FileCheck2,
  FlaskConical,
  LayoutDashboard,
  Menu,
  Package,
  ReceiptIndianRupee,
  Settings,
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

export interface ClinicShellProps {
  clinicName: string;
  clinicStatus: string;
  hasLogo: boolean;
  logoVersion?: string;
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
    enabled: false,
    phaseHint: "Phase 4",
  },
  {
    label: "Inventory",
    href: "/inventory",
    icon: Package,
    enabled: false,
    phaseHint: "Phase 4",
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    enabled: true,
  },
];

function SidebarNav({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Clinic navigation" className="flex-1 space-y-1.5 px-3 py-4">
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
              className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-400 select-none"
            >
              <span className="flex items-center gap-3">
                <Icon className="size-4 shrink-0" />
                {item.label}
              </span>
              {item.phaseHint ? (
                <span className="rounded-full bg-slate-100/80 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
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
              "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200",
              isActive
                ? "aqua-gradient-btn text-white"
                : "text-slate-700 hover:bg-white/80 hover:text-sky-700"
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span>{item.label}</span>
          </Link>
        );
      })}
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
        <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-400 text-white shadow-md shadow-sky-500/20">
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
            <span className="text-xs font-bold tracking-wider text-sky-700 uppercase">
              LabSync
            </span>
          </div>
          <p className="truncate text-sm font-semibold text-slate-900">
            {clinicName}
          </p>
        </div>
      </Link>
      <div className="mt-3 flex items-center justify-between">
        <StatusPill status={clinicStatus} />
        <span className="text-[11px] font-medium text-slate-500">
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
  children,
}: ClinicShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className="flex min-h-screen w-full">
      {/* Desktop Glass Sidebar */}
      <aside className="no-print glass-sidebar hidden w-68 shrink-0 flex-col lg:flex lg:sticky lg:top-0 lg:h-screen">
        <BrandHeader
          clinicName={clinicName}
          clinicStatus={clinicStatus}
          hasLogo={hasLogo}
          logoVersion={logoVersion}
        />
        <SidebarNav pathname={pathname} />
        <div className="border-t border-white/75 px-4 py-3.5">
          <div className="flex items-center justify-between rounded-2xl bg-white/65 px-3 py-2 shadow-sm">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-800">
                Clinic Owner
              </p>
              <p className="truncate text-[11px] text-slate-500">
                Signed in via Clerk
              </p>
            </div>
            <SafeUserButton />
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
                  <Menu className="size-5 text-slate-700" />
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
                  onNavigate={() => setMobileOpen(false)}
                />
              </SheetContent>
            </Sheet>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">
                {clinicName}
              </p>
              <p className="text-[11px] font-medium text-sky-700">LabSync</p>
            </div>
          </div>
          <SafeUserButton />
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
