import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { isClerkServerConfigured } from "@/lib/env";

async function RootRedirect() {
  await connection();

  if (!isClerkServerConfigured()) {
    redirect("/sign-in");
  }

  let userId: string | null = null;
  try {
    const session = await auth();
    userId = session.userId;
  } catch {
    userId = null;
  }

  if (userId) {
    redirect("/auth-redirect");
  }

  redirect("/sign-in");
  return null;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center p-6">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#D6336C] border-t-transparent" />
        </div>
      }
    >
      <RootRedirect />
    </Suspense>
  );
}
