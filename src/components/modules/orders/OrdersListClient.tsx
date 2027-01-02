"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, FlaskConical, Plus, Search } from "lucide-react";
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
import { StatusPill } from "@/components/glass/StatusPill";
import { formatDisplayDate } from "@/lib/utils/date";
import type { TestOrderDTO } from "@/types/domain";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "P";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0].slice(0, 1)}${parts[parts.length - 1].slice(0, 1)}`.toUpperCase();
}

const SAMPLE_FILTERS = [
  { key: "all", label: "All" },
  { key: "collected", label: "Collected" },
  { key: "processing", label: "Processing" },
  { key: "completed", label: "Completed" },
] as const;

export function OrdersListClient({
  initialOrders,
}: {
  initialOrders: TestOrderDTO[];
}) {
  const [search, setSearch] = React.useState("");
  const [sampleFilter, setSampleFilter] = React.useState<string>("all");

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialOrders.filter((order) => {
      if (
        sampleFilter !== "all" &&
        order.overallSampleStatus !== sampleFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        order.orderNumber.toLowerCase().includes(q) ||
        order.patientNameSnapshot.toLowerCase().includes(q) ||
        order.patientCodeSnapshot.toLowerCase().includes(q) ||
        (order.patientMobileSnapshot?.includes(q) ?? false) ||
        order.tests.some((t) => t.testName.toLowerCase().includes(q))
      );
    });
  }, [initialOrders, search, sampleFilter]);

  return (
    <div className="space-y-6">
      {/* Clean Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[#1F1F1F] sm:text-3xl">
            Test Orders
          </h1>
          <p className="text-xs font-semibold tracking-wider text-[#D6336C] uppercase">
            {initialOrders.length}{" "}
            {initialOrders.length === 1 ? "Total Order" : "Total Orders"}
          </p>
        </div>

        <Button
          asChild
          className="brand-gradient-btn h-11 rounded-full border-0 px-5 text-sm font-semibold text-white shadow-md"
        >
          <Link href="/orders/new">
            <Plus className="size-4" />
            New Test Order
          </Link>
        </Button>
      </div>

      {/* Compact Search & Sample Filter Pills */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-md">
          <Search className="pointer-events-none absolute top-3 left-3.5 size-4 text-[#6B7280]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, patient, mobile, or test..."
            className="h-10 rounded-full border border-white/85 bg-white/80 pl-10 pr-4 text-sm text-[#1F1F1F] shadow-xs backdrop-blur-md placeholder:text-[#6B7280]/80 focus-visible:border-[#D6336C]/40 focus-visible:ring-[#D6336C]/25"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {SAMPLE_FILTERS.map((pill) => (
            <button
              key={pill.key}
              type="button"
              onClick={() => setSampleFilter(pill.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                sampleFilter === pill.key
                  ? "bg-[#6B0F2D] text-white shadow-xs"
                  : "border border-white/85 bg-white/75 text-[#6B7280] hover:bg-white hover:text-[#1F1F1F]"
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<FlaskConical className="size-6" />}
          title={
            search || sampleFilter !== "all"
              ? "No matching test orders"
              : "No test orders created yet"
          }
          description="Create a single-test or multi-test blood order to start tracking sample progress."
          action={
            search || sampleFilter !== "all" ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setSampleFilter("all");
                }}
                className="h-10 rounded-full border-[#6B0F2D]/15 bg-white/85 px-5 text-xs font-semibold text-[#6B0F2D]"
              >
                Clear Filters
              </Button>
            ) : (
              <Button
                asChild
                className="brand-gradient-btn h-10 rounded-full border-0 px-5 text-xs font-semibold text-white"
              >
                <Link href="/orders/new">
                  <Plus className="size-4" />
                  New Test Order
                </Link>
              </Button>
            )
          }
        />
      ) : (
        <GlassCard padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="h-11 border-white/75 bg-white/50 hover:bg-white/50">
                  <TableHead className="pl-6 text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                    Order
                  </TableHead>
                  <TableHead className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                    Patient
                  </TableHead>
                  <TableHead className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                    Tests
                  </TableHead>
                  <TableHead className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                    Sample
                  </TableHead>
                  <TableHead className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                    Verification
                  </TableHead>
                  <TableHead className="pr-6 text-right text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                    Action
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((order) => {
                  const previewTests = order.tests.slice(0, 2);
                  const remainingCount =
                    order.tests.length - previewTests.length;
                  const allTestsTitle = order.tests
                    .map((t) => t.testName)
                    .join(", ");

                  return (
                    <TableRow
                      key={order.id}
                      className="border-white/65 transition-colors hover:bg-[#FDF8FA]/80"
                    >
                      <TableCell className="py-3.5 pl-6">
                        <Link
                          href={`/orders/${order.id}`}
                          className="font-mono text-xs font-bold text-[#6B0F2D] hover:underline"
                        >
                          {order.orderNumber}
                        </Link>
                        <p className="mt-0.5 text-[11px] text-[#6B7280]">
                          {formatDisplayDate(order.orderDate)}
                        </p>
                      </TableCell>
                      <TableCell className="py-3.5">
                        <Link
                          href={`/patients/${order.patientId}`}
                          className="group flex items-center gap-3"
                        >
                          <span
                            aria-hidden="true"
                            className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#F8D7DD]/75 text-xs font-bold text-[#6B0F2D] transition group-hover:bg-[#F8D7DD]"
                          >
                            {getInitials(order.patientNameSnapshot)}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-[#1F1F1F] group-hover:text-[#6B0F2D]">
                              {order.patientNameSnapshot}
                            </span>
                            <span className="font-mono text-[11px] text-[#6B7280]">
                              {order.patientCodeSnapshot}
                            </span>
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell className="max-w-xs py-3.5" title={allTestsTitle}>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {previewTests.map((test) => (
                            <span
                              key={test.testItemId}
                              className="max-w-36 truncate rounded-full bg-[#FDF8FA] px-2.5 py-0.5 text-[11px] font-medium text-[#1F1F1F] ring-1 ring-[#6B0F2D]/15"
                            >
                              {test.testName}
                            </span>
                          ))}
                          {remainingCount > 0 ? (
                            <span className="rounded-full bg-[#E8E6FA]/85 px-2.5 py-0.5 text-[11px] font-semibold text-[#6B0F2D]">
                              +{remainingCount} more
                            </span>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="py-3.5">
                        <StatusPill status={order.overallSampleStatus} />
                      </TableCell>
                      <TableCell className="py-3.5">
                        <StatusPill status={order.overallVerificationStatus} />
                      </TableCell>
                      <TableCell className="py-3.5 pr-6 text-right">
                        <Button
                          asChild
                          variant="outline"
                          className="h-8 rounded-full border-[#6B0F2D]/15 bg-white/90 px-3.5 text-xs font-semibold text-[#6B0F2D] hover:bg-[#F8D7DD]/40"
                        >
                          <Link href={`/orders/${order.id}`}>
                            Open
                            <ArrowRight className="size-3.5" />
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </GlassCard>
      )}
    </div>
  );
}
