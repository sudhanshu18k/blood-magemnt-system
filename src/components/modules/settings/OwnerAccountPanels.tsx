"use client";

import * as React from "react";
import { useClerk } from "@clerk/nextjs";
import {
  Building2,
  ExternalLink,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/glass/GlassCard";
import { StatusPill } from "@/components/glass/StatusPill";

export interface OwnerAccountSummaryDTO {
  userId: string;
  displayName: string;
  initials: string;
  primaryEmail: string;
  phoneNumber: string | null;
  passwordEnabled: boolean;
  twoFactorEnabled: boolean;
  clinicName: string;
  clinicId: string;
  clinicRole: string;
  isSuperAdmin: boolean;
}

const emptySubscribe = () => () => {};

function useIsHydrated(): boolean {
  return React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

function ClerkOpenProfileButton({
  label,
  icon,
}: {
  label: string;
  icon: "profile" | "security";
}) {
  const clerk = useClerk();
  const Icon = icon === "security" ? KeyRound : ExternalLink;

  return (
    <Button
      type="button"
      onClick={() => {
        clerk.openUserProfile();
      }}
      className="brand-gradient-btn h-10 rounded-xl border-0 px-5 text-white shadow-sm"
    >
      <Icon className="size-4" />
      {label}
    </Button>
  );
}

function SafeClerkProfileButton({
  label,
  icon,
}: {
  label: string;
  icon: "profile" | "security";
}) {
  const isHydrated = useIsHydrated();
  const canRenderClerk = Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim()
  );
  const Icon = icon === "security" ? KeyRound : ExternalLink;

  if (!canRenderClerk || !isHydrated) {
    return (
      <Button
        type="button"
        disabled
        className="brand-gradient-btn h-10 rounded-xl border-0 px-5 text-white opacity-75"
      >
        <Icon className="size-4" />
        {label}
      </Button>
    );
  }

  return <ClerkOpenProfileButton label={label} icon={icon} />;
}

function ReadOnlyField({
  label,
  value,
  hint,
  icon,
  mono = false,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold text-[#1F1F1F]">{label}</p>
      <div className="flex items-center gap-2.5 rounded-xl border border-[#6B0F2D]/15 bg-white/75 px-3.5 py-2.5 text-sm text-[#1F1F1F]">
        {icon ? (
          <span className="shrink-0 text-[#6B7280]">{icon}</span>
        ) : null}
        <span className={mono ? "truncate font-mono text-xs" : "truncate"}>
          {value}
        </span>
      </div>
      {hint ? <p className="text-[11px] text-[#6B7280]">{hint}</p> : null}
    </div>
  );
}

export function OwnerProfilePanel({
  account,
}: {
  account: OwnerAccountSummaryDTO;
}) {
  return (
    <GlassCard className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/75 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-xl bg-[#F8D7DD] text-[#6B0F2D]">
            <UserRound className="size-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#1F1F1F]">
              Profile Information
            </h2>
            <p className="text-xs text-[#6B7280]">
              Your owner identity linked to this diagnostic clinic workspace
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill
            status="active"
            label={
              account.isSuperAdmin ? "Owner · Super Admin" : "Clinic Owner"
            }
            tone="rose"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 border-b border-white/75 pb-5">
        <div
          aria-hidden="true"
          className="brand-gradient-btn flex size-14 shrink-0 items-center justify-center rounded-2xl text-xl font-bold text-white shadow-md"
        >
          {account.initials}
        </div>
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold text-[#1F1F1F]">
            {account.displayName}
          </p>
          <p className="truncate text-sm text-[#6B7280]">
            {account.primaryEmail}
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <ReadOnlyField
          label="Display Name"
          value={account.displayName}
          icon={<UserRound className="size-4" />}
        />

        <ReadOnlyField
          label="Email Address"
          value={account.primaryEmail}
          hint="Email login is managed securely by Clerk."
          icon={<Mail className="size-4" />}
        />

        <ReadOnlyField
          label="Phone Number"
          value={account.phoneNumber ?? "Not added in Clerk profile"}
          hint="Helps with account recovery and owner alerts."
          icon={<Phone className="size-4" />}
        />

        <ReadOnlyField
          label="Assigned Clinic"
          value={`${account.clinicName} (${account.clinicId})`}
          hint={`Membership role: ${account.clinicRole}`}
          icon={<Building2 className="size-4" />}
        />
      </div>

      <div className="flex flex-col justify-between gap-3 border-t border-white/75 pt-4 sm:flex-row sm:items-center">
        <p className="text-xs text-[#6B7280]">
          Need to update your name, email address, or photo? Edit your Clerk
          account directly.
        </p>
        <div className="shrink-0">
          <SafeClerkProfileButton
            label="Manage Account in Clerk"
            icon="profile"
          />
        </div>
      </div>
    </GlassCard>
  );
}

export function OwnerSecurityPanel({
  account,
}: {
  account: OwnerAccountSummaryDTO;
}) {
  const securityControls = [
    {
      title: "Password Authentication",
      description:
        "Sign-in credentials, password resets, and verification checks are enforced by Clerk.",
      status: account.passwordEnabled ? "Configured" : "Email / OAuth",
      tone: (account.passwordEnabled ? "emerald" : "lavender") as
        | "emerald"
        | "lavender",
    },
    {
      title: "Two-Factor Authentication (2FA)",
      description:
        "Protect patient diagnostic records, verified reports, and billing entries with a second factor.",
      status: account.twoFactorEnabled ? "Enabled" : "Recommended",
      tone: (account.twoFactorEnabled ? "emerald" : "amber") as
        | "emerald"
        | "amber",
    },
    {
      title: "Multi-Tenant Server Isolation",
      description:
        "Every API route, Firestore collection query, and ZIP data export checks your Clerk session and clinic membership server-side.",
      status: "Enforced",
      tone: "emerald" as const,
    },
  ];

  return (
    <GlassCard className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/75 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-xl bg-[#E8E6FA] text-[#6B0F2D]">
            <ShieldCheck className="size-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#1F1F1F]">
              Security &amp; Sessions
            </h2>
            <p className="text-xs text-[#6B7280]">
              Account protection, active devices, and strict clinic isolation
            </p>
          </div>
        </div>
        <StatusPill status="active" label="Clerk Protected" tone="emerald" />
      </div>

      <div className="space-y-3">
        {securityControls.map((control) => (
          <div
            key={control.title}
            className="flex flex-col justify-between gap-3 rounded-2xl border border-white/85 bg-white/65 p-4 sm:flex-row sm:items-center"
          >
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#1F1F1F]">
                {control.title}
              </p>
              <p className="max-w-xl text-xs text-[#6B7280]">
                {control.description}
              </p>
            </div>
            <div className="shrink-0">
              <StatusPill
                status={control.status.toLowerCase()}
                label={control.status}
                tone={control.tone}
              />
            </div>
          </div>
        ))}
      </div>

      <ReadOnlyField
        label="Authenticated Clerk User ID"
        value={account.userId}
        icon={<Lock className="size-4" />}
        mono
      />

      <div className="flex flex-col justify-between gap-3 border-t border-white/75 pt-4 sm:flex-row sm:items-center">
        <p className="text-xs text-[#6B7280]">
          Review signed-in devices, set up 2FA, or change your password inside
          Clerk security settings.
        </p>
        <div className="shrink-0">
          <SafeClerkProfileButton
            label="Manage Password, 2FA & Sessions"
            icon="security"
          />
        </div>
      </div>
    </GlassCard>
  );
}
