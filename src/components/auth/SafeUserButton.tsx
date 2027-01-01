"use client";

import { UserButton } from "@clerk/nextjs";
import { UserRound } from "lucide-react";

export function SafeUserButton() {
  const canRenderClerk = Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim()
  );

  if (!canRenderClerk) {
    return (
      <div
        title="Account menu available when Clerk keys are configured"
        className="flex size-8 items-center justify-center rounded-full border border-white/80 bg-sky-100 text-sky-700"
      >
        <UserRound className="size-4" />
      </div>
    );
  }

  return <UserButton />;
}
