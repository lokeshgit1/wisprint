import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/domain/errors";

class RedirectSignal extends Error {
  constructor(readonly url: string) {
    super(`NEXT_REDIRECT:${url}`);
  }
}

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  headers: vi.fn(),
  getAuthContext: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new RedirectSignal(url);
  }),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mocks.auth,
}));

vi.mock("next/headers", () => ({
  headers: mocks.headers,
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

vi.mock("@/server/auth/authContext", () => ({
  getAuthContext: mocks.getAuthContext,
}));

import { redirectIfAuthenticatedOnAuthEntry } from "./authEntryRedirect";

describe("server/auth/authEntryRedirect", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.headers.mockResolvedValue(new Headers({ host: "wisprint.vercel.app" }));
  });

  it("does nothing when user is unauthenticated", async () => {
    mocks.auth.mockResolvedValue({ userId: null });

    await expect(redirectIfAuthenticatedOnAuthEntry({})).resolves.toBeUndefined();
    expect(mocks.redirect).not.toHaveBeenCalled();
    expect(mocks.getAuthContext).not.toHaveBeenCalled();
  });

  it("skips redirect on sso-callback or verification sub-routes", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });

    await expect(
      redirectIfAuthenticatedOnAuthEntry({ catchAllSegments: ["sso-callback"] }),
    ).resolves.toBeUndefined();
    expect(mocks.redirect).not.toHaveBeenCalled();
    expect(mocks.auth).not.toHaveBeenCalled();
  });

  it("skips redirect when transient Clerk handshake/ticket query params exist", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });

    await expect(
      redirectIfAuthenticatedOnAuthEntry({
        searchParams: { __clerk_ticket: "ticket_abc" },
      }),
    ).resolves.toBeUndefined();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("redirects signed-in users without a store to /onboarding", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.getAuthContext.mockRejectedValue(new AppError("NO_ACTIVE_MEMBERSHIP"));

    await expect(
      redirectIfAuthenticatedOnAuthEntry({
        searchParams: { redirect_url: "/dashboard/qr" },
      }),
    ).rejects.toMatchObject({ url: "/onboarding" });
  });

  it("redirects signed-in store owners to sanitized dashboard redirect_url", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.getAuthContext.mockResolvedValue({ userId: "user_123", storeId: "store_1" });

    await expect(
      redirectIfAuthenticatedOnAuthEntry({
        searchParams: { redirect_url: "https://wisprint.vercel.app/dashboard/qr?welcome=1" },
      }),
    ).rejects.toMatchObject({ url: "/dashboard/qr?welcome=1" });
  });

  it("ignores unsafe external or non-dashboard redirect_url values and defaults to /dashboard", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.getAuthContext.mockResolvedValue({ userId: "user_123", storeId: "store_1" });

    await expect(
      redirectIfAuthenticatedOnAuthEntry({
        searchParams: { redirect_url: "https://evil.com/phish" },
      }),
    ).rejects.toMatchObject({ url: "/dashboard" });

    await expect(
      redirectIfAuthenticatedOnAuthEntry({
        searchParams: { redirect_url: "/" },
      }),
    ).rejects.toMatchObject({ url: "/dashboard" });
  });
});
