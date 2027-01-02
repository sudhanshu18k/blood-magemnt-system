import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { checkCurrentUserIsSuperAdmin } from "@/lib/auth/admin-guard";
import { isClerkServerConfigured } from "@/lib/env";

async function PostLoginRouter() {
  await connection();
  if (!isClerkServerConfigured()) {
    redirect("/sign-in");
  }

  const { userId } = await auth();
  if (!userId) {
    redirect("/sign-in");
  }

  if (await checkCurrentUserIsSuperAdmin(userId)) {
    redirect("/admin");
  }

  redirect("/dashboard");
  return null;
}

export default function AuthRedirectPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center p-6">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#D6336C] border-t-transparent" />
        </div>
      }
    >
      <PostLoginRouter />
    </Suspense>
  );
}
