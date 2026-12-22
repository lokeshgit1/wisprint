import "server-only";
import { z } from "zod";

const booleanFlag = (defaultValue: "true" | "false") =>
  z
    .enum(["true", "false"])
    .default(defaultValue)
    .transform((v) => v === "true");

const EnvSchema = z
  .object({
    APP_ENV: z.enum(["local", "staging", "production"]).default("local"),
    NEXT_PUBLIC_APP_URL: z.string().url(),
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().min(1),
    CLERK_SECRET_KEY: z.string().min(1),
    CLERK_WEBHOOK_SIGNING_SECRET: z.string().optional().default(""),
    NEXT_PUBLIC_CLERK_SIGN_IN_URL: z.string().min(1).default("/sign-in"),
    NEXT_PUBLIC_CLERK_SIGN_UP_URL: z.string().min(1).default("/sign-up"),
    NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    SUPABASE_SECRET_KEY: z.string().min(1),
    CRON_SECRET: z.string().min(32),
    IP_HASH_SALT: z.string().min(32),
    NEXT_PUBLIC_SENTRY_DSN: z.string().optional().default(""),
    SENTRY_DSN: z.string().optional().default(""),
    RETENTION_JOBS_ENABLED: booleanFlag("true"),
    FEATURE_PRINT_PREFERENCES: booleanFlag("true"),
    FEATURE_POSTER: booleanFlag("true"),
    FEATURE_REALTIME: booleanFlag("true"),
    FEATURE_TEAM: booleanFlag("false"),
    FEATURE_ADMIN: booleanFlag("false"),
    STAGING_SUPABASE_PROJECT_REF: z.string().optional().default(""),
    RATE_LIMIT_LOOKUP_PER_IP: z.coerce.number().int().positive().default(60),
    RATE_LIMIT_INTENT_PER_IP: z.coerce.number().int().positive().default(10),
    RATE_LIMIT_INTENT_PER_STORE: z.coerce.number().int().positive().default(300),
    RATE_LIMIT_FINALIZE_PER_IP: z.coerce.number().int().positive().default(20),
  })
  .superRefine((env, ctx) => {
    const appUrl = new URL(env.NEXT_PUBLIC_APP_URL);

    if (env.APP_ENV === "production") {
      if (appUrl.protocol !== "https:") {
        ctx.addIssue({
          code: "custom",
          path: ["NEXT_PUBLIC_APP_URL"],
          message: "NEXT_PUBLIC_APP_URL must use https in production",
        });
      }
      if (
        appUrl.hostname === "localhost" ||
        appUrl.hostname === "127.0.0.1" ||
        appUrl.hostname.endsWith(".vercel.app")
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["NEXT_PUBLIC_APP_URL"],
          message:
            "NEXT_PUBLIC_APP_URL cannot be localhost or *.vercel.app in production (DEC-025)",
        });
      }
      if (
        env.STAGING_SUPABASE_PROJECT_REF &&
        env.NEXT_PUBLIC_SUPABASE_URL.includes(env.STAGING_SUPABASE_PROJECT_REF)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["NEXT_PUBLIC_SUPABASE_URL"],
          message: "Production APP_ENV cannot point to the staging Supabase project",
        });
      }
    }

    if (env.APP_ENV === "staging" || env.APP_ENV === "production") {
      if (!env.CLERK_WEBHOOK_SIGNING_SECRET) {
        ctx.addIssue({
          code: "custom",
          path: ["CLERK_WEBHOOK_SIGNING_SECRET"],
          message: "CLERK_WEBHOOK_SIGNING_SECRET is required in staging and production",
        });
      }
      if (!env.SENTRY_DSN) {
        ctx.addIssue({
          code: "custom",
          path: ["SENTRY_DSN"],
          message: "SENTRY_DSN is required in staging and production",
        });
      }
      if (!env.NEXT_PUBLIC_SENTRY_DSN) {
        ctx.addIssue({
          code: "custom",
          path: ["NEXT_PUBLIC_SENTRY_DSN"],
          message: "NEXT_PUBLIC_SENTRY_DSN is required in staging and production",
        });
      }
    }
  });

export type AppEnv = z.infer<typeof EnvSchema>;

export function parseEnv(raw: Record<string, string | undefined>): AppEnv {
  for (const [key, value] of Object.entries(raw)) {
    if (
      key.startsWith("NEXT_PUBLIC_") &&
      value &&
      raw.SUPABASE_SECRET_KEY &&
      value.includes(raw.SUPABASE_SECRET_KEY)
    ) {
      throw new Error(`Security violation: SUPABASE_SECRET_KEY must not appear in ${key}`);
    }
  }

  const normalized: Record<string, string | undefined> = { ...raw };
  if (
    !normalized.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
    normalized.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    normalized.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = normalized.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  }
  if (!normalized.SUPABASE_SECRET_KEY && normalized.SUPABASE_SERVICE_ROLE_KEY) {
    normalized.SUPABASE_SECRET_KEY = normalized.SUPABASE_SERVICE_ROLE_KEY;
  }

  const parsed = EnvSchema.safeParse(normalized);
  if (!parsed.success) {
    const failedKeys = parsed.error.issues.map((i) => i.path.join(".") || "env").join(", ");
    throw new Error(`Invalid environment configuration for: ${failedKeys}`);
  }
  return parsed.data;
}

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (!cachedEnv) {
    cachedEnv = parseEnv(process.env);
  }
  return cachedEnv;
}
