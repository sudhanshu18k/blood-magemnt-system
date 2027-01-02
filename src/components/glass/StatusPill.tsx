import { cn } from "@/lib/utils";

export type StatusTone =
  | "burgundy"
  | "lavender"
  | "blush"
  | "sky"
  | "amber"
  | "emerald"
  | "rose"
  | "slate"
  | "aqua";

const toneClasses: Record<StatusTone, string> = {
  burgundy: "bg-[#6B0F2D]/10 text-[#6B0F2D] border-[#6B0F2D]/20",
  lavender: "bg-[#E8E6FA]/90 text-[#6B0F2D] border-[#D7D2F5]",
  blush: "bg-[#F8D7DD]/90 text-[#6B0F2D] border-[#F1BBC6]",
  sky: "bg-[#E8E6FA]/90 text-[#6B0F2D] border-[#D7D2F5]",
  aqua: "bg-[#F8D7DD]/90 text-[#6B0F2D] border-[#F1BBC6]",
  amber: "bg-amber-100/85 text-amber-800 border-amber-200/90",
  emerald: "bg-emerald-100/85 text-emerald-800 border-emerald-200/90",
  rose: "bg-rose-100/85 text-rose-800 border-rose-200/90",
  slate: "bg-[#1F1F1F]/5 text-[#6B7280] border-[#6B7280]/20",
};

const defaultStatusToneMap: Record<string, { label: string; tone: StatusTone }> = {
  active: { label: "Active", tone: "emerald" },
  pending: { label: "Pending Approval", tone: "amber" },
  suspended: { label: "Suspended", tone: "rose" },
  deactivated: { label: "Deactivated", tone: "slate" },
  scheduled: { label: "Scheduled", tone: "lavender" },
  walk_in: { label: "Walk-in", tone: "blush" },
  completed: { label: "Completed", tone: "emerald" },
  cancelled: { label: "Cancelled", tone: "slate" },
  no_show: { label: "No-show", tone: "rose" },
  collected: { label: "Collected", tone: "lavender" },
  processing: { label: "Processing", tone: "amber" },
  pending_verification: { label: "Pending Verification", tone: "amber" },
  verified: { label: "Verified", tone: "emerald" },
  reverification_required: { label: "Re-verification Required", tone: "rose" },
  unpaid: { label: "Unpaid", tone: "rose" },
  partial: { label: "Partial", tone: "amber" },
  paid: { label: "Paid", tone: "emerald" },
  low_stock: { label: "Low Stock", tone: "rose" },
  open: { label: "Open", tone: "amber" },
  in_progress: { label: "In Progress", tone: "lavender" },
  resolved: { label: "Resolved", tone: "emerald" },
  not_configured: { label: "Not Configured", tone: "slate" },
  trial: { label: "Trial", tone: "lavender" },
  past_due: { label: "Past Due", tone: "rose" },
};

export function StatusPill({
  status,
  label,
  tone,
  className,
}: {
  status: string;
  label?: string;
  tone?: StatusTone;
  className?: string;
}) {
  const mapped = defaultStatusToneMap[status];
  const resolvedTone = tone ?? mapped?.tone ?? "slate";
  const resolvedLabel =
    label ?? mapped?.label ?? status.replaceAll("_", " ");

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize backdrop-blur-sm",
        toneClasses[resolvedTone],
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 rounded-full",
          resolvedTone === "emerald" && "bg-emerald-500",
          (resolvedTone === "burgundy" ||
            resolvedTone === "lavender" ||
            resolvedTone === "blush" ||
            resolvedTone === "sky" ||
            resolvedTone === "aqua") &&
            "bg-[#D6336C]",
          resolvedTone === "amber" && "bg-amber-500",
          resolvedTone === "rose" && "bg-rose-500",
          resolvedTone === "slate" && "bg-[#6B7280]"
        )}
      />
      {resolvedLabel}
    </span>
  );
}
