import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  clerkInvocations: [] as string[],
  protectCalls: 0,
  userId: null as string | null,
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
        const fakeAuth = Object.assign(async () => ({ userId: state.userId }), {
          protect: vi.fn(async () => {
            state.protectCalls += 1;
          }),
        });
        return (await handler(fakeAuth, req)) ?? new Response(null, { status: 200 });
      },
  };
});

import proxy from "./proxy";

describe("src/proxy", () => {
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

  beforeEach(() => {
    state.clerkInvocations = [];
    state.protectCalls = 0;
    state.userId = null;
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3100";
  });

  afterEach(() => {
    process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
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
    expect(state.protectCalls).toBe(3); // /onboarding, /dashboard, /dashboard/qr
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

  it("returns 401 text/plain UNAUTHENTICATED for unauthenticated Server Action POSTs without calling protect()", async () => {
    const req = new NextRequest("http://localhost:3100/dashboard/store-profile", {
      method: "POST",
      headers: {
        origin: "http://localhost:3100",
        "next-action": "abc123actionid",
      },
    });

    const res = await proxy(req, {} as never);
    if (!res) throw new Error("Expected response");
    expect(res.status).toBe(401);
    expect(res.headers.get("content-type")).toContain("text/plain");
    expect(await res.text()).toBe("UNAUTHENTICATED");
    expect(state.protectCalls).toBe(0);
  });

  it("returns 403 text/plain FORBIDDEN for cross-origin Server Action POSTs", async () => {
    state.userId = "user_123";
    const req = new NextRequest("http://localhost:3100/dashboard/store-profile", {
      method: "POST",
      headers: {
        origin: "https://evil.example",
        "next-action": "abc123actionid",
      },
    });

    const res = await proxy(req, {} as never);
    if (!res) throw new Error("Expected response");
    expect(res.status).toBe(403);
    expect(await res.text()).toBe("FORBIDDEN");
    expect(state.protectCalls).toBe(0);
  });

  it("allows authenticated same-origin Server Action POSTs without falling through to auth.protect()", async () => {
    state.userId = "user_123";
    const req = new NextRequest("http://localhost:3100/dashboard/store-profile", {
      method: "POST",
      headers: {
        origin: "http://localhost:3100",
        "next-action": "abc123actionid",
      },
    });

    const res = await proxy(req, {} as never);
    if (!res) throw new Error("Expected response");
    expect(res.status).toBe(200);
    expect(state.protectCalls).toBe(0);
  });
});
