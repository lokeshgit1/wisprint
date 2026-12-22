import { afterEach, describe, expect, it, vi } from "vitest";
import { getQrPng, getQrSvg, getStoreQrUrl } from "@/server/services/qrService";
import { ROLE_PERMISSIONS } from "@/lib/domain/permissions";
import type { AuthContext } from "@/server/auth/authContext";

const mocks = vi.hoisted(() => ({
  getEnv: vi.fn(),
  recordAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/server/infra/env", () => ({
  getEnv: mocks.getEnv,
}));

vi.mock("@/server/services/auditService", () => ({
  recordAuditEvent: mocks.recordAuditEvent,
}));

const OWNER_CTX: AuthContext = {
  userId: "user_1",
  storeId: "11111111-1111-4111-8111-111111111111",
  storeSlug: "lakshmi-xerox-k4p2",
  storeStatus: "active",
  role: "owner",
  permissions: new Set(ROLE_PERMISSIONS.owner),
  membershipId: "m-1",
  displayName: "Owner",
};

describe("server/services/qrService", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("refuses vercel.app origin in production (DEC-025)", () => {
    mocks.getEnv.mockReturnValue({
      APP_ENV: "production",
      NEXT_PUBLIC_APP_URL: "https://qr-xerox.vercel.app",
    });

    expect(() => getStoreQrUrl("lakshmi-xerox-k4p2")).toThrow();
  });

  it("generates SVG and PNG QR codes with -TEST suffix outside production", async () => {
    mocks.getEnv.mockReturnValue({
      APP_ENV: "local",
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    });

    const svg = await getQrSvg(OWNER_CTX);
    expect(svg).toContain("<svg");

    const png = await getQrPng(OWNER_CTX, { size: 512, download: true, requestId: "req-1" });
    expect(png.filename).toBe("lakshmi-xerox-k4p2-qr-TEST.png");
    expect(png.buffer.subarray(0, 8)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
    expect(mocks.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: "qr.downloaded", metadata: { size: 512 } }),
    );
  });
});
