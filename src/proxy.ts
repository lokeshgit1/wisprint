import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { getErrorMessage } from "@/lib/copy/messages.en";

const isClerkFreeRoute = createRouteMatcher([
  "/",
  "/privacy",
  "/s",
  "/s/(.*)",
  "/api/public/(.*)",
  "/api/health",
  "/api/webhooks/clerk",
  "/api/cron/(.*)",
]);

const isPublicAuthUiRoute = createRouteMatcher([
  "/sign-in",
  "/sign-in/(.*)",
  "/sign-up",
  "/sign-up/(.*)",
]);

const isProtectedApiRoute = createRouteMatcher(["/api/dashboard/(.*)", "/api/admin/(.*)"]);
const MUTATION_METHODS = new Set(["POST", "PATCH", "DELETE", "PUT"]);

function isServerActionRequest(req: NextRequest): boolean {
  return req.method === "POST" && req.headers.has("next-action");
}

function normalizeOrigin(raw: string | undefined): string | null {
  if (!raw) {
    return null;
  }
  try {
    const candidate = raw.includes("://") ? raw : `https://${raw}`;
    return new URL(candidate).origin;
  } catch {
    return null;
  }
}

function isAllowedOrigin(req: Request): boolean {
  const origin = normalizeOrigin(req.headers.get("origin") ?? undefined);
  if (!origin) {
    return false;
  }

  const allowedOrigins = new Set<string>();
  const appOrigin = normalizeOrigin(process.env.NEXT_PUBLIC_APP_URL);
  if (appOrigin) {
    allowedOrigins.add(appOrigin);
  }

  // Allow Vercel per-PR preview hostnames in staging while keeping production locked to NEXT_PUBLIC_APP_URL.
  if (process.env.APP_ENV === "staging") {
    for (const host of [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL]) {
      const previewOrigin = normalizeOrigin(host);
      if (previewOrigin) {
        allowedOrigins.add(previewOrigin);
      }
    }
  }

  return allowedOrigins.has(origin);
}

const clerkHandler = clerkMiddleware(async (auth, req) => {
  if (isPublicAuthUiRoute(req)) {
    return;
  }

  if (isProtectedApiRoute(req)) {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        {
          error: {
            code: "UNAUTHENTICATED",
            message: getErrorMessage("UNAUTHENTICATED"),
          },
        },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }

    if (MUTATION_METHODS.has(req.method) && !isAllowedOrigin(req)) {
      return NextResponse.json(
        {
          error: {
            code: "FORBIDDEN",
            message: getErrorMessage("FORBIDDEN"),
          },
        },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }
    return;
  }

  // Handle Next.js Server Actions explicitly before auth.protect(): Next.js 16 omits
  // `next-url` unless an interception route is active, causing Clerk's protect() to fall
  // through to notFound() (/clerk_* 404 HTML) instead of returning a Server Action response.
  if (isServerActionRequest(req)) {
    if (!isAllowedOrigin(req)) {
      return new NextResponse("FORBIDDEN", {
        status: 403,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }

    const { userId } = await auth();
    if (!userId) {
      return new NextResponse("UNAUTHENTICATED", {
        status: 401,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }
    return;
  }

  await auth.protect();
});

export default function proxy(req: NextRequest, event: NextFetchEvent) {
  if (isClerkFreeRoute(req)) {
    return NextResponse.next();
  }
  return clerkHandler(req, event);
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
