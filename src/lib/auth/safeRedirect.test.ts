import { describe, expect, it } from "vitest";
import { sanitizeRedirectPath } from "./safeRedirect";

describe("sanitizeRedirectPath", () => {
  it("accepts safe relative application paths", () => {
    expect(sanitizeRedirectPath("/dashboard")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/dashboard/qr?welcome=1#top")).toBe("/dashboard/qr?welcome=1#top");
    expect(sanitizeRedirectPath("  /onboarding  ")).toBe("/onboarding");
  });

  it("normalizes same-origin absolute URLs to relative paths", () => {
    expect(
      sanitizeRedirectPath("https://wisprint.vercel.app/dashboard", "https://wisprint.vercel.app"),
    ).toBe("/dashboard");
    expect(
      sanitizeRedirectPath(
        "http://localhost:3100/dashboard/orders?status=new",
        "http://localhost:3100",
      ),
    ).toBe("/dashboard/orders?status=new");
  });

  it("rejects external origins, protocol-relative URLs, backslashes, and schemes", () => {
    expect(
      sanitizeRedirectPath("https://evil.com/dashboard", "https://wisprint.vercel.app"),
    ).toBeNull();
    expect(
      sanitizeRedirectPath("http://localhost:3100/dashboard", "https://wisprint.vercel.app"),
    ).toBeNull();
    expect(sanitizeRedirectPath("https://wisprint.vercel.app/dashboard")).toBeNull();
    expect(sanitizeRedirectPath("//evil.com/dashboard")).toBeNull();
    expect(sanitizeRedirectPath("/\\evil.com/dashboard")).toBeNull();
    expect(sanitizeRedirectPath("javascript:alert(1)")).toBeNull();
    expect(sanitizeRedirectPath("data:text/html,<script>")).toBeNull();
    expect(sanitizeRedirectPath("/dashboard\r\nSet-Cookie: a=b")).toBeNull();
  });

  it("rejects auth entry self-redirect loops", () => {
    expect(sanitizeRedirectPath("/sign-in")).toBeNull();
    expect(sanitizeRedirectPath("/sign-in/sso-callback")).toBeNull();
    expect(sanitizeRedirectPath("/sign-up?foo=1")).toBeNull();
    expect(
      sanitizeRedirectPath("https://wisprint.vercel.app/sign-in", "https://wisprint.vercel.app"),
    ).toBeNull();
  });

  it("returns null for empty or non-string inputs", () => {
    expect(sanitizeRedirectPath(undefined)).toBeNull();
    expect(sanitizeRedirectPath(null)).toBeNull();
    expect(sanitizeRedirectPath("")).toBeNull();
    expect(sanitizeRedirectPath("   ")).toBeNull();
  });
});
