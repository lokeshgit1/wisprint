import { describe, expect, it } from "vitest";
import { parseEnv } from "@/server/infra/env";

const VALID_LOCAL_ENV = {
  APP_ENV: "local",
  NEXT_PUBLIC_APP_URL: "http://localhost:3000",
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_test_123",
  CLERK_SECRET_KEY: "sk_test_123",
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_123",
  SUPABASE_SECRET_KEY: "sb_secret_value_that_is_not_public",
  CRON_SECRET: "a_cron_secret_that_is_at_least_32_characters_long",
  IP_HASH_SALT: "an_ip_hash_salt_that_is_at_least_32_characters_long",
};

describe("server/infra/env", () => {
  it("parses valid local environment configuration", () => {
    const env = parseEnv(VALID_LOCAL_ENV);
    expect(env.APP_ENV).toBe("local");
    expect(env.FEATURE_TEAM).toBe(false);
    expect(env.RETENTION_JOBS_ENABLED).toBe(true);
  });

  it("rejects vercel.app URLs in production (DEC-025)", () => {
    expect(() =>
      parseEnv({
        ...VALID_LOCAL_ENV,
        APP_ENV: "production",
        NEXT_PUBLIC_APP_URL: "https://qr-xerox.vercel.app",
        CLERK_WEBHOOK_SIGNING_SECRET: "whsec_prod",
        SENTRY_DSN: "https://example@sentry.io/1",
        NEXT_PUBLIC_SENTRY_DSN: "https://example@sentry.io/1",
      }),
    ).toThrow(/NEXT_PUBLIC_APP_URL/);
  });

  it("rejects SUPABASE_SECRET_KEY leaked into any NEXT_PUBLIC_* variable", () => {
    expect(() =>
      parseEnv({
        ...VALID_LOCAL_ENV,
        NEXT_PUBLIC_LEAK: VALID_LOCAL_ENV.SUPABASE_SECRET_KEY,
      }),
    ).toThrow(/Security violation/);
  });

  it("rejects short CRON_SECRET", () => {
    expect(() =>
      parseEnv({
        ...VALID_LOCAL_ENV,
        CRON_SECRET: "too-short",
      }),
    ).toThrow(/CRON_SECRET/);
  });
});
