import { describe, expect, it } from "vitest";
import { scrubSentryBreadcrumb, scrubSentryEvent } from "@/lib/privacy/sentryScrub";

describe("lib/privacy/sentryScrub", () => {
  it("TC-UNIT-13 scrubs PII, request bodies, cookies, headers, and signed storage URLs", () => {
    const event = scrubSentryEvent({
      message:
        "Failed for +919876543210 user@example.com https://proj.supabase.co/storage/v1/object/sign/doc?token=secret",
      request: {
        method: "POST",
        url: "https://proj.supabase.co/storage/v1/object/sign/doc.pdf?token=topsecret",
        data: { customerPhone: "+919876543210" },
        cookies: { __session: "clerk_cookie" },
        query_string: "token=secret",
        headers: {
          "user-agent": "Vitest",
          "x-request-id": "req-1",
          authorization: "Bearer secret-jwt",
          cookie: "__session=abc",
        },
      },
      exception: {
        values: [{ type: "Error", value: "JWT eyJhbGciOiJIUzI1NiJ9.abc.def rejected" }],
      },
      user: { id: "user_123", email: "owner@example.com", ip_address: "1.2.3.4" },
    });

    expect(event.message).not.toContain("9876543210");
    expect(event.message).not.toContain("user@example.com");
    expect(event.message).not.toContain("token=secret");
    expect(event.request?.data).toBeUndefined();
    expect(event.request?.cookies).toBeUndefined();
    expect(event.request?.query_string).toBeUndefined();
    expect(event.request?.url).toBe(
      "https://proj.supabase.co/storage/v1/object/sign/doc.pdf?[REDACTED]",
    );
    expect(event.request?.headers).toEqual({
      "user-agent": "Vitest",
      "x-request-id": "req-1",
    });
    expect(event.exception?.values?.[0]?.value).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(event.user).toEqual({ id: "user_123" });

    const crumb = scrubSentryBreadcrumb({
      category: "fetch",
      data: {
        method: "PUT",
        status_code: 200,
        url: "https://proj.supabase.co/storage/v1/upload/sign/file.pdf?token=upload-secret",
      },
    });
    expect(crumb.data?.url).toBeUndefined();
    expect(crumb.data?.method).toBe("PUT");
    expect(crumb.data?.status_code).toBe(200);
  });
});
