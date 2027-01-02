import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { SignUp } from "@clerk/nextjs";
import { Activity } from "lucide-react";
import { GlassCard } from "@/components/glass/GlassCard";

async function SignUpContent() {
  await connection();
  const canRenderClerk = Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim()
  );

  if (!canRenderClerk) {
    return (
      <GlassCard className="max-w-md space-y-3 text-center">
        <h1 className="text-lg font-semibold text-[#1F1F1F]">
          Clerk Configuration Needed
        </h1>
        <p className="text-sm text-[#6B7280]">
          Run <code className="rounded bg-[#F8D7DD]/70 px-1.5 py-0.5 text-[#6B0F2D]">npx clerk@latest init</code> or add{" "}
          <code>NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> and{" "}
          <code>CLERK_SECRET_KEY</code> to <code>.env.local</code>.
        </p>
      </GlassCard>
    );
  }

  return <SignUp fallbackRedirectUrl="/auth-redirect" />;
}

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <Link href="/" className="mb-6 flex items-center gap-2.5">
        <div className="flex size-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#6B0F2D] to-[#D6336C] text-white shadow-md shadow-[#6B0F2D]/20">
          <Activity className="size-5" />
        </div>
        <span className="text-xl font-bold tracking-tight text-[#1F1F1F]">
          LabSync
        </span>
      </Link>
      <Suspense
        fallback={
          <GlassCard className="h-96 w-full max-w-md animate-pulse" />
        }
      >
        <SignUpContent />
      </Suspense>
    </div>
  );
}
