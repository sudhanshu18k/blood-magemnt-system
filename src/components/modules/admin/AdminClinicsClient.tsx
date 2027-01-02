"use client";

import * as React from "react";
import Link from "next/link";
import { Building2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/glass/EmptyState";
import { GlassCard } from "@/components/glass/GlassCard";
import { PageHeader } from "@/components/glass/PageHeader";
import { StatusPill } from "@/components/glass/StatusPill";
import type { AdminClinicSummaryDTO } from "@/types/domain";

export function AdminClinicsClient({
  initialClinics,
}: {
  initialClinics: AdminClinicSummaryDTO[];
}) {
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialClinics.filter((clinic) => {
      if (statusFilter !== "all" && clinic.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        clinic.name.toLowerCase().includes(q) ||
        clinic.id.toLowerCase().includes(q) ||
        (clinic.ownerEmail?.toLowerCase().includes(q) ?? false) ||
        (clinic.ownerName?.toLowerCase().includes(q) ?? false) ||
        (clinic.contactNumber?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [initialClinics, search, statusFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Platform Governance"
        title="Registered Clinics"
        description="Inspect clinic registrations, subscription status, and activate, suspend, or deactivate clinic access."
      />

      <GlassCard
        padding="sm"
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex flex-1 items-center gap-2">
          <Search className="ml-2 size-4 shrink-0 text-[#6B7280]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by clinic name, clinic ID, owner email, or phone..."
            className="h-9 border-0 bg-transparent shadow-none focus-visible:ring-0"
          />
        </div>
        <select
          aria-label="Filter clinics by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-xl border border-white/85 bg-white/80 px-3 text-xs font-medium text-[#1F1F1F]"
        >
          <option value="all">All Statuses ({initialClinics.length})</option>
          <option value="active">Active</option>
          <option value="pending">Pending Approval</option>
          <option value="suspended">Suspended</option>
          <option value="deactivated">Deactivated</option>
        </select>
      </GlassCard>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Building2 className="size-6" />}
          title="No clinics match your filter"
          description="Try clearing the search query or selecting a different account status filter."
        />
      ) : (
        <GlassCard padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-white/75 bg-white/45 hover:bg-white/45">
                  <TableHead className="pl-5">Clinic</TableHead>
                  <TableHead>Owner Account</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Account Status</TableHead>
                  <TableHead>Subscription</TableHead>
                  <TableHead>Registered</TableHead>
                  <TableHead className="pr-5 text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((clinic) => (
                  <TableRow
                    key={clinic.id}
                    className="border-white/65 hover:bg-white/55"
                  >
                    <TableCell className="pl-5">
                      <Link
                        href={`/admin/clinics/${clinic.id}`}
                        className="font-semibold text-[#1F1F1F] hover:text-[#6B0F2D]"
                      >
                        {clinic.name}
                      </Link>
                      <p className="font-mono text-[11px] text-[#6B7280]">
                        {clinic.id}
                      </p>
                    </TableCell>
                    <TableCell className="text-xs">
                      <p className="font-medium text-[#1F1F1F]">
                        {clinic.ownerName || "Owner"}
                      </p>
                      <p className="text-[#6B7280]">
                        {clinic.ownerEmail || clinic.ownerClerkUserId}
                      </p>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-[#6B7280]">
                      {clinic.contactNumber || "—"}
                    </TableCell>
                    <TableCell>
                      <StatusPill status={clinic.status} />
                    </TableCell>
                    <TableCell>
                      <StatusPill status={clinic.subscriptionStatus} />
                    </TableCell>
                    <TableCell className="text-xs text-[#6B7280]">
                      {new Date(clinic.createdAtIso).toLocaleDateString("en-IN")}
                    </TableCell>
                    <TableCell className="pr-5 text-right">
                      <Button
                        asChild
                        size="xs"
                        className="brand-gradient-btn rounded-lg border-0 text-white"
                      >
                        <Link href={`/admin/clinics/${clinic.id}`}>
                          Manage
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </GlassCard>
      )}
    </div>
  );
}
