import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/client/apiFetch";
import { isNextRedirectError, runServerAction, runWithSessionRetry } from "@/client/serverAction";

describe("client/serverAction", () => {
  it("detects Next.js redirect errors and rethrows them unmodified", async () => {
    const redirectErr = Object.assign(new Error("NEXT_REDIRECT"), {
      digest: "NEXT_REDIRECT;replace;/dashboard/qr?welcome=1;307;",
    });
    expect(isNextRedirectError(redirectErr)).toBe(true);
    expect(isNextRedirectError(new Error("other"))).toBe(false);

    await expect(
      runServerAction(async () => {
        throw redirectErr;
      }),
    ).rejects.toBe(redirectErr);
  });

  it("refreshes session once and retries when a Server Action throws UNAUTHENTICATED", async () => {
    const refreshSession = vi.fn().mockResolvedValue("new-token");
    const onUnauthenticated = vi.fn();
    const invoke = vi
      .fn()
      .mockRejectedValueOnce(new Error("UNAUTHENTICATED"))
      .mockResolvedValueOnce({ ok: true as const });

    const res = await runServerAction(invoke, { refreshSession, onUnauthenticated });
    expect(res).toEqual({ ok: true });
    expect(refreshSession).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledTimes(2);
    expect(onUnauthenticated).not.toHaveBeenCalled();
  });

  it("invokes onUnauthenticated when UNAUTHENTICATED persists after refresh", async () => {
    const refreshSession = vi.fn().mockResolvedValue(null);
    const onUnauthenticated = vi.fn();
    const invoke = vi.fn().mockResolvedValue({
      ok: false as const,
      error: { code: "UNAUTHENTICATED", message: "Please sign in to continue." },
    });

    const res = await runServerAction(invoke, { refreshSession, onUnauthenticated });
    expect(res.ok).toBe(false);
    expect(refreshSession).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledTimes(2);
    expect(onUnauthenticated).toHaveBeenCalledTimes(1);
  });

  it("maps unexpected server action responses to structured ActionResult instead of throwing", async () => {
    const res = await runServerAction(async () => {
      throw new Error("An unexpected response was received from the server.");
    });
    expect(res).toEqual({
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Something went wrong. Try again.",
      },
    });
  });

  it("maps UnrecognizedActionError to a reload prompt", async () => {
    const err = new Error("Server Action was not found");
    err.name = "UnrecognizedActionError";
    const res = await runServerAction(async () => {
      throw err;
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("STALE_CLIENT");
    }
  });

  it("retries apiFetch requests once after refreshing token on 401 UNAUTHENTICATED", async () => {
    const refreshSession = vi.fn().mockResolvedValue("fresh");
    const onUnauthenticated = vi.fn();
    const req = vi
      .fn()
      .mockRejectedValueOnce(new ApiError("UNAUTHENTICATED", 401))
      .mockResolvedValueOnce({ logoUrl: "https://cdn.example/logo.png" });

    const out = await runWithSessionRetry(req, { refreshSession, onUnauthenticated });
    expect(out).toEqual({ logoUrl: "https://cdn.example/logo.png" });
    expect(refreshSession).toHaveBeenCalledTimes(1);
    expect(onUnauthenticated).not.toHaveBeenCalled();
  });
});
