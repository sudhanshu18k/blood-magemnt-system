import { NextResponse, type NextRequest } from "next/server";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isPublicRoute = createRouteMatcher([
  "/",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/r/(.*)",
  "/api/r/(.*)",
  "/api/health",
]);

const isApiRoute = createRouteMatcher(["/api/(.*)"]);

const clerkHandler = clerkMiddleware(async (auth, req: NextRequest) => {
  if (req.nextUrl.pathname === "/") {
    const { userId } = await auth();
    return NextResponse.redirect(
      new URL(userId ? "/auth-redirect" : "/sign-in", req.url)
    );
  }

  if (isPublicRoute(req)) {
    return NextResponse.next();
  }

  if (isApiRoute(req)) {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required.",
          },
        },
        { status: 401 }
      );
    }
    return NextResponse.next();
  }

  await auth.protect();
  return NextResponse.next();
});

export default function proxy(
  req: NextRequest,
  event: Parameters<typeof clerkHandler>[1]
) {
  const hasClerkSecret = Boolean(process.env.CLERK_SECRET_KEY?.trim());
  const hasPublishable = Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim()
  );

  // Never crash Next.js runtime if Clerk keys have not been added to .env.local yet.
  if (!hasClerkSecret || !hasPublishable) {
    if (isPublicRoute(req)) {
      return NextResponse.next();
    }

    if (isApiRoute(req)) {
      return NextResponse.json(
        {
          error: {
            code: "SERVICE_UNAVAILABLE",
            message:
              "Clerk authentication keys are missing from environment (.env.local).",
          },
        },
        { status: 503 }
      );
    }

    return NextResponse.redirect(new URL("/sign-in", req.url));
  }

  return clerkHandler(req, event);
}

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
