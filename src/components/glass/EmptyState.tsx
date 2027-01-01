import * as React from "react";
import { GlassCard } from "./GlassCard";

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <GlassCard
      variant="subtle"
      className="flex flex-col items-center justify-center px-6 py-12 text-center"
    >
      <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F8D7DD] to-[#E8E6FA] text-[#6B0F2D] shadow-sm">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-[#1F1F1F]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#6B7280]">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </GlassCard>
  );
}
