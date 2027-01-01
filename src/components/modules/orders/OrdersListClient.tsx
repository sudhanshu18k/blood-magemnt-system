"use client";

import * as React from "react";
import Link from "next/link";
import { FlaskConical, Plus, Search } from "lucide-react";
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
import { formatDisplayDate } from "@/lib/utils/date";
import { formatIndianMobile } from "@/lib/utils/phone";
import type { TestOrderDTO } from "@/types/domain";

export function OrdersListClient({
  initialOrders,
}: {
  initialOrders: TestOrderDTO[];
}) {
  const [search, setSearch] = React.useState("");
  const [sampleFilter, setSampleFilter] = React.useState("all");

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
      <PageHeader
        eyebrow="Laboratory Workflow"
        title="Test Orders"
        description="Track single and multi-test blood orders, sample progression, and verification readiness."
        actions={
          <Button
            asChild
            className="brand-gradient-btn h-10 rounded-xl border-0 px-4 text-white"
          >
            <Link href="/orders/new">
              <Plus className="size-4" />
              New Test Order
            </Link>
          </Button>
        }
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
            placeholder="Search by order #, patient name, mobile, or test name..."
            className="h-9 border-0 bg-transparent shadow-none focus-visible:ring-0"
          />
        </div>
        <select
          aria-label="Filter by sample status"
          value={sampleFilter}
          onChange={(e) => setSampleFilter(e.target.value)}
          className="h-9 rounded-xl border border-white/85 bg-white/80 px-3 text-xs font-medium text-[#1F1F1F]"
        >
          <option value="all">All Sample Statuses</option>
          <option value="collected">Collected</option>
          <option value="processing">Processing</option>
          <option value="completed">Completed</option>
        </select>
      </GlassCard>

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
            <Button
              asChild
              className="brand-gradient-btn rounded-xl border-0 text-white"
            >
              <Link href="/orders/new">
                <Plus className="size-4" />
                Create Test Order
              </Link>
            </Button>
          }
        />
      ) : (
        <GlassCard padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-white/75 bg-white/45 hover:bg-white/45">
                  <TableHead className="pl-5">Order</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead>Tests</TableHead>
                  <TableHead>Sample Status</TableHead>
                  <TableHead>Verification</TableHead>
                  <TableHead className="pr-5 text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((order) => (
                  <TableRow
                    key={order.id}
                    className="border-white/65 hover:bg-white/55"
                  >
                    <TableCell className="pl-5">
                      <Link
                        href={`/orders/${order.id}`}
                        className="font-mono text-xs font-bold text-[#6B0F2D] hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                      <p className="text-[11px] text-[#6B7280]">
                        {formatDisplayDate(order.orderDate)}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/patients/${order.patientId}`}
                        className="font-semibold text-[#1F1F1F] hover:text-[#6B0F2D]"
                      >
                        {order.patientNameSnapshot}
                      </Link>
                      <p className="font-mono text-[11px] text-[#6B7280]">
                        {order.patientCodeSnapshot} ·{" "}
                        {formatIndianMobile(order.patientMobileSnapshot)}
                      </p>
                    </TableCell>
                    <TableCell className="max-w-xs">
                      <div className="flex flex-wrap gap-1">
                        {order.tests.map((test) => (
                          <span
                            key={test.testItemId}
                            className="rounded-md bg-white/80 px-2 py-0.5 text-[11px] font-medium text-[#1F1F1F] ring-1 ring-[#6B7280]/20"
                          >
                            {test.testName}
                          </span>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusPill status={order.overallSampleStatus} />
                    </TableCell>
                    <TableCell>
                      <StatusPill status={order.overallVerificationStatus} />
                    </TableCell>
                    <TableCell className="pr-5 text-right">
                      <Button
                        asChild
                        size="xs"
                        variant="outline"
                        className="rounded-lg border-white/85 bg-white/80"
                      >
                        <Link href={`/orders/${order.id}`}>Track / Open</Link>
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
