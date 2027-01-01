import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { GlassCard } from "./GlassCard";

interface GlassStatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ReactNode;
  tone?:
    | "burgundy"
    | "lavender"
    | "blush"
    | "sky"
    | "aqua"
    | "amber"
    | "emerald"
    | "rose";
  href?: string;
  tabular?: boolean;
}

const iconToneClasses = {
  burgundy: "bg-[#F8D7DD]/90 text-[#6B0F2D]",
  lavender: "bg-[#E8E6FA]/95 text-[#6B0F2D]",
  blush: "bg-[#F8D7DD]/90 text-[#D6336C]",
  sky: "bg-[#E8E6FA]/95 text-[#6B0F2D]",
  aqua: "bg-[#F8D7DD]/90 text-[#D6336C]",
  amber: "bg-amber-100/90 text-amber-700",
  emerald: "bg-emerald-100/90 text-emerald-700",
  rose: "bg-rose-100/90 text-rose-700",
};

export function GlassStatCard({
  label,
  value,
  hint,
  icon,
  tone = "burgundy",
  href,
  tabular = true,
}: GlassStatCardProps) {
  const inner = (
    <GlassCard
      className={cn(
        "flex h-full flex-col justify-between gap-3",
        href && "hover:-translate-y-0.5 hover:shadow-lg"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold tracking-wide text-[#6B7280] uppercase">
          {label}
        </p>
        <div
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-xl",
            iconToneClasses[tone]
          )}
        >
          {icon}
        </div>
      </div>
      <div>
        <p
          className={cn(
            "text-2xl font-bold tracking-tight text-[#1F1F1F] sm:text-3xl",
            tabular && "tabular-nums"
          )}
        >
          {value}
        </p>
        {hint ? (
          <p className="mt-1 text-xs text-[#6B7280]">{hint}</p>
        ) : null}
      </div>
    </GlassCard>
  );

  if (href) {
    return (
      <Link href={href} className="block h-full">
        {inner}
      </Link>
    );
  }

  return inner;
}
