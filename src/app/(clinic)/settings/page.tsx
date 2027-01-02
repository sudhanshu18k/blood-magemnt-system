import { Suspense } from "react";
import { currentUser } from "@clerk/nextjs/server";
import { GlassCard } from "@/components/glass/GlassCard";
import { type OwnerAccountSummaryDTO } from "@/components/modules/settings/OwnerAccountPanels";
import {
  SettingsWorkspaceClient,
  type SettingsTabKey,
} from "@/components/modules/settings/SettingsWorkspaceClient";
import { hasDirectSuperAdminAccess } from "@/lib/auth/admin-guard";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { isClerkServerConfigured } from "@/lib/env";
import { toClinicSettingsDTO } from "@/lib/services/clinic-service";
import { getClinicExportOverview } from "@/lib/services/export-service";

const VALID_SETTINGS_TABS = new Set<SettingsTabKey>([
  "profile",
  "security",
  "clinic",
  "data",
  "support",
]);

function parseSettingsTab(raw?: string): SettingsTabKey {
  if (raw && VALID_SETTINGS_TABS.has(raw as SettingsTabKey)) {
    return raw as SettingsTabKey;
  }
  return "profile";
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "L";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0].slice(0, 1)}${parts[parts.length - 1].slice(0, 1)}`.toUpperCase();
}

async function SettingsContent({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const resolvedParams = await searchParams;
  const initialTab = parseSettingsTab(resolvedParams?.tab);

  const ctx = await requireClinicContext();
  const clinicDto = toClinicSettingsDTO(ctx.clinic);

  const [clerkUser, exportOverview, isSuperAdmin] = await Promise.all([
    isClerkServerConfigured()
      ? currentUser().catch(() => null)
      : Promise.resolve(null),
    getClinicExportOverview(ctx.clinicId),
    hasDirectSuperAdminAccess(ctx.userId),
  ]);

  const fullName =
    [clerkUser?.firstName, clerkUser?.lastName]
      .filter(Boolean)
      .join(" ")
      .trim() ||
    clerkUser?.username ||
    clinicDto.name;

  const primaryEmail =
    clerkUser?.primaryEmailAddress?.emailAddress ??
    clerkUser?.emailAddresses?.[0]?.emailAddress ??
    "Authenticated via Clerk";

  const phoneNumber =
    clerkUser?.primaryPhoneNumber?.phoneNumber ??
    clerkUser?.phoneNumbers?.[0]?.phoneNumber ??
    null;

  const accountSummary: OwnerAccountSummaryDTO = {
    userId: ctx.userId,
    displayName: fullName,
    initials: getInitials(fullName),
    primaryEmail,
    phoneNumber,
    passwordEnabled: Boolean(clerkUser?.passwordEnabled),
    twoFactorEnabled: Boolean(clerkUser?.twoFactorEnabled),
    clinicName: clinicDto.name,
    clinicId: clinicDto.id,
    clinicRole: ctx.role === "owner" ? "Clinic Owner" : ctx.role,
    isSuperAdmin,
  };

  return (
    <SettingsWorkspaceClient
      key={initialTab}
      initialTab={initialTab}
      account={accountSummary}
      clinic={clinicDto}
      exportCounts={exportOverview.counts}
      recentExports={exportOverview.recentExports}
    />
  );
}

export default function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <Suspense fallback={<GlassCard className="h-96 animate-pulse" />}>
      <SettingsContent searchParams={searchParams} />
    </Suspense>
  );
}
