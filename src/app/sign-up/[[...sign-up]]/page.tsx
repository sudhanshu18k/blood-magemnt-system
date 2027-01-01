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
        <h1 className="text-lg font-semibold text-slate-900">
          Clerk Configuration Needed
        </h1>
        <p className="text-sm text-slate-600">
          Run <code className="rounded bg-sky-50 px-1.5 py-0.5 text-sky-800">npx clerk@latest init</code> or add{" "}
          <code>NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> and{" "}
          <code>CLERK_SECRET_KEY</code> to <code>.env.local</code>.
        </p>
      </GlassCard>
    );
  }

  return <SignUp fallbackRedirectUrl="/onboarding" />;
}

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <Link href="/" className="mb-6 flex items-center gap-2.5">
        <div className="flex size-10 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-400 text-white shadow-md shadow-sky-500/20">
          <Activity className="size-5" />
        </div>
        <span className="text-xl font-bold tracking-tight text-slate-900">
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
