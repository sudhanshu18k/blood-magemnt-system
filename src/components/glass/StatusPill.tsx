import { cn } from "@/lib/utils";

export type StatusTone =
  | "sky"
  | "amber"
  | "emerald"
  | "rose"
  | "slate"
  | "aqua";

const toneClasses: Record<StatusTone, string> = {
  sky: "bg-sky-100/85 text-sky-800 border-sky-200/90",
  aqua: "bg-cyan-100/85 text-cyan-800 border-cyan-200/90",
  amber: "bg-amber-100/85 text-amber-800 border-amber-200/90",
  emerald: "bg-emerald-100/85 text-emerald-800 border-emerald-200/90",
  rose: "bg-rose-100/85 text-rose-800 border-rose-200/90",
  slate: "bg-slate-100/85 text-slate-700 border-slate-200/90",
};

const defaultStatusToneMap: Record<string, { label: string; tone: StatusTone }> = {
  active: { label: "Active", tone: "emerald" },
  pending: { label: "Pending Approval", tone: "amber" },
  suspended: { label: "Suspended", tone: "rose" },
  deactivated: { label: "Deactivated", tone: "slate" },
  scheduled: { label: "Scheduled", tone: "sky" },
  walk_in: { label: "Walk-in", tone: "aqua" },
  completed: { label: "Completed", tone: "emerald" },
  cancelled: { label: "Cancelled", tone: "slate" },
  no_show: { label: "No-show", tone: "rose" },
  collected: { label: "Collected", tone: "sky" },
  processing: { label: "Processing", tone: "amber" },
  pending_verification: { label: "Pending Verification", tone: "amber" },
  verified: { label: "Verified", tone: "emerald" },
  reverification_required: { label: "Re-verification Required", tone: "rose" },
  unpaid: { label: "Unpaid", tone: "rose" },
  partial: { label: "Partial", tone: "amber" },
  paid: { label: "Paid", tone: "emerald" },
  low_stock: { label: "Low Stock", tone: "rose" },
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
          resolvedTone === "sky" && "bg-sky-500",
          resolvedTone === "aqua" && "bg-cyan-500",
          resolvedTone === "amber" && "bg-amber-500",
          resolvedTone === "rose" && "bg-rose-500",
          resolvedTone === "slate" && "bg-slate-400"
        )}
      />
      {resolvedLabel}
    </span>
  );
}
