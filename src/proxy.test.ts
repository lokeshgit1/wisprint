import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  clerkInvocations: [] as string[],
}));

vi.mock("@clerk/nextjs/server", async () => {
  const actual =
    await vi.importActual<typeof import("@clerk/nextjs/server")>("@clerk/nextjs/server");
  return {
    createRouteMatcher: actual.createRouteMatcher,
    clerkMiddleware:
      (handler: (auth: unknown, req: NextRequest) => Promise<Response | void>) =>
      async (req: NextRequest) => {
        state.clerkInvocations.push(req.nextUrl.pathname);
        const fakeAuth = Object.assign(async () => ({ userId: null }), {
          protect: vi.fn(async () => undefined),
        });
        return (await handler(fakeAuth, req)) ?? new Response(null, { status: 200 });
      },
  };
});

import proxy from "./proxy";

describe("src/proxy", () => {
  beforeEach(() => {
    state.clerkInvocations = [];
  });

  it("runs clerkMiddleware on /sign-in, /sign-up, /onboarding, and /dashboard routes", async () => {
    const clerkRoutes = [
      "/sign-in",
      "/sign-in/sso-callback",
      "/sign-up",
      "/sign-up/sso-callback",
      "/onboarding",
      "/dashboard",
      "/dashboard/qr",
    ];

    for (const pathname of clerkRoutes) {
      await proxy(new NextRequest(`http://localhost:3100${pathname}`), {} as never);
    }

    expect(state.clerkInvocations).toEqual(clerkRoutes);
  });

  it("skips clerkMiddleware on public routes including /s/* without catching /sign-in or /sign-up", async () => {
    const publicRoutes = [
      "/",
      "/privacy",
      "/s",
      "/s/lakshmi-xerox",
      "/s/lakshmi-xerox/success",
      "/api/public/stores/lakshmi-xerox",
      "/api/health",
      "/api/webhooks/clerk",
      "/api/cron/retention",
    ];

    for (const pathname of publicRoutes) {
      await proxy(new NextRequest(`http://localhost:3100${pathname}`), {} as never);
    }

    expect(state.clerkInvocations).toEqual([]);
  });
});
