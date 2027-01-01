import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { GlassCard } from "./GlassCard";

interface GlassStatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ReactNode;
  tone?: "sky" | "aqua" | "amber" | "emerald" | "rose";
  href?: string;
  tabular?: boolean;
}

const iconToneClasses = {
  sky: "bg-sky-100/90 text-sky-700",
  aqua: "bg-cyan-100/90 text-cyan-700",
  amber: "bg-amber-100/90 text-amber-700",
  emerald: "bg-emerald-100/90 text-emerald-700",
  rose: "bg-rose-100/90 text-rose-700",
};

export function GlassStatCard({
  label,
  value,
  hint,
  icon,
  tone = "sky",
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
        <p className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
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
            "text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl",
            tabular && "tabular-nums"
          )}
        >
          {value}
        </p>
        {hint ? (
          <p className="mt-1 text-xs text-slate-500">{hint}</p>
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
