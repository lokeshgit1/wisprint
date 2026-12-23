import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/domain/errors";
import { ROLE_PERMISSIONS } from "@/lib/domain/permissions";
import type { AuthContext } from "@/server/auth/authContext";

const mocks = vi.hoisted(() => ({
  getAuthContext: vi.fn(),
  redirect: vi.fn((url: string) => {
    const err = new Error(`NEXT_REDIRECT:${url}`) as Error & { digest?: string };
    err.digest = `NEXT_REDIRECT;replace;${url};307;`;
    throw err;
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

vi.mock("@/server/auth/authContext", () => ({
  getAuthContext: mocks.getAuthContext,
}));

import { requireDashboardAuth } from "@/server/auth/dashboardAuth";

const VALID_CTX: AuthContext = {
  userId: "user_1",
  storeId: "11111111-1111-4111-8111-111111111111",
  storeSlug: "alpha-xerox-1234",
  storeStatus: "active",
  role: "owner",
  permissions: new Set(ROLE_PERMISSIONS.owner),
  membershipId: "m-1",
  displayName: "Owner",
};

describe("server/auth/dashboardAuth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns AuthContext when the user has an active store membership", async () => {
    mocks.getAuthContext.mockResolvedValueOnce(VALID_CTX);
    await expect(requireDashboardAuth()).resolves.toEqual(VALID_CTX);
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("redirects to /sign-in on UNAUTHENTICATED", async () => {
    mocks.getAuthContext.mockRejectedValueOnce(new AppError("UNAUTHENTICATED"));
    await expect(requireDashboardAuth()).rejects.toThrow("NEXT_REDIRECT:/sign-in");
    expect(mocks.redirect).toHaveBeenCalledWith("/sign-in");
  });

  it("redirects to /onboarding on NO_ACTIVE_MEMBERSHIP", async () => {
    mocks.getAuthContext.mockRejectedValueOnce(new AppError("NO_ACTIVE_MEMBERSHIP"));
    await expect(requireDashboardAuth()).rejects.toThrow("NEXT_REDIRECT:/onboarding");
    expect(mocks.redirect).toHaveBeenCalledWith("/onboarding");
  });

  it("rethrows unexpected errors such as SERVICE_UNAVAILABLE", async () => {
    mocks.getAuthContext.mockRejectedValueOnce(new AppError("SERVICE_UNAVAILABLE"));
    await expect(requireDashboardAuth()).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});
