"use client";

import * as React from "react";
import { UserButton } from "@clerk/nextjs";
import { UserRound } from "lucide-react";

const emptySubscribe = () => () => {};

function useIsHydrated(): boolean {
  return React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

export function SafeUserButton() {
  const isHydrated = useIsHydrated();
  const canRenderClerk = Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim()
  );

  if (!canRenderClerk || !isHydrated) {
    return (
      <div
        aria-hidden="true"
        className="flex size-8 items-center justify-center rounded-full border border-white/80 bg-[#F8D7DD]/90 text-[#6B0F2D]"
      >
        <UserRound className="size-4" />
      </div>
    );
  }

  return <UserButton />;
}
