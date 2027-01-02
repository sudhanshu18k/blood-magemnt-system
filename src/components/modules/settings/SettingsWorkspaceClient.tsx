"use client";

import * as React from "react";
import {
  Archive,
  Building2,
  LifeBuoy,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { GlassCard } from "@/components/glass/GlassCard";
import { PageHeader } from "@/components/glass/PageHeader";
import { ClinicProfileForm } from "@/components/modules/settings/ClinicProfileForm";
import { DataExportClient } from "@/components/modules/settings/DataExportClient";
import {
  OwnerProfilePanel,
  OwnerSecurityPanel,
  type OwnerAccountSummaryDTO,
} from "@/components/modules/settings/OwnerAccountPanels";
import { SupportRequestForm } from "@/components/modules/settings/SupportRequestForm";
import type {
  ClinicExportCountsDTO,
  ClinicExportJobDTO,
  ClinicSettingsDTO,
} from "@/types/domain";

export type SettingsTabKey =
  | "profile"
  | "security"
  | "clinic"
  | "data"
  | "support";

interface SettingsTabItem {
  key: SettingsTabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SETTINGS_TABS: SettingsTabItem[] = [
  {
    key: "profile",
    label: "Profile",
    icon: UserRound,
  },
  {
    key: "security",
    label: "Security",
    icon: ShieldCheck,
  },
  {
    key: "clinic",
    label: "Clinic",
    icon: Building2,
  },
  {
    key: "data",
    label: "Data & Export",
    icon: Archive,
  },
  {
    key: "support",
    label: "Support",
    icon: LifeBuoy,
  },
];

export function SettingsWorkspaceClient({
  initialTab,
  account,
  clinic,
  exportCounts,
  recentExports,
}: {
  initialTab: SettingsTabKey;
  account: OwnerAccountSummaryDTO;
  clinic: ClinicSettingsDTO;
  exportCounts: ClinicExportCountsDTO;
  recentExports: ClinicExportJobDTO[];
}) {
  const [activeTab, setActiveTab] =
    React.useState<SettingsTabKey>(initialTab);

  function handleSelectTab(nextTab: SettingsTabKey) {
    setActiveTab(nextTab);
    if (typeof window !== "undefined") {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set("tab", nextTab);
      window.history.replaceState(null, "", nextUrl.toString());
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Configuration"
        title="Settings"
        description="Manage your owner account, security, clinic profile, data exports, and LabSync support."
      />

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <aside className="w-full shrink-0 lg:w-64">
          <GlassCard padding="sm">
            <nav
              aria-label="Settings sections"
              className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:flex lg:flex-col lg:gap-1"
            >
              {SETTINGS_TABS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.key;

                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleSelectTab(item.key)}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm transition-all duration-150",
                      isActive
                        ? "bg-white/95 font-semibold text-[#6B0F2D] shadow-sm ring-1 ring-[#F8D7DD]"
                        : "font-medium text-[#6B7280] hover:bg-white/65 hover:text-[#1F1F1F]"
                    )}
                  >
                    <Icon
                      className={cn(
                        "size-4 shrink-0",
                        isActive ? "text-[#D6336C]" : "text-[#6B7280]"
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </GlassCard>
        </aside>

        <div className="min-w-0 flex-1">
          {activeTab === "profile" ? (
            <OwnerProfilePanel account={account} />
          ) : null}

          {activeTab === "security" ? (
            <OwnerSecurityPanel account={account} />
          ) : null}

          {activeTab === "clinic" ? (
            <ClinicProfileForm initialClinic={clinic} />
          ) : null}

          {activeTab === "data" ? (
            <DataExportClient
              clinicName={clinic.name}
              initialCounts={exportCounts}
              initialExports={recentExports}
              embedded
            />
          ) : null}

          {activeTab === "support" ? <SupportRequestForm /> : null}
        </div>
      </div>
    </div>
  );
}
