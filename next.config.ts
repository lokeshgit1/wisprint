import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

function getSupabaseHosts(): { httpsOrigin: string; wssOrigin: string } {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (raw) {
    try {
      const parsed = new URL(raw);
      const wsProtocol = parsed.protocol === "http:" ? "ws" : "wss";
      return {
        httpsOrigin: parsed.origin,
        wssOrigin: `${wsProtocol}://${parsed.host}`,
      };
    } catch {
      // Fall through to wildcard Supabase origins if build env passes a placeholder URL.
    }
  }
  return {
    httpsOrigin: "https://*.supabase.co",
    wssOrigin: "wss://*.supabase.co",
  };
}

function getClerkHost(): string {
  const rawKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  if (rawKey) {
    const parts = rawKey.split("_");
    const encoded = parts[2];
    if (encoded) {
      try {
        const decoded = Buffer.from(encoded, "base64").toString("utf8").replace(/\$$/, "");
        if (decoded && !decoded.includes("placeholder") && /^[a-z0-9.-]+$/i.test(decoded)) {
          return `https://${decoded}`;
        }
      } catch {
        // Ignore malformed publishable key during static build.
      }
    }
  }
  return "https://*.clerk.accounts.dev";
}

function getSentryOrigin(): string {
  const rawDsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (rawDsn) {
    try {
      return new URL(rawDsn).origin;
    } catch {
      // Ignore malformed DSN during static build.
    }
  }
  return "";
}

function buildCspValue(): string {
  const { httpsOrigin, wssOrigin } = getSupabaseHosts();
  const clerkOrigin = getClerkHost();
  const sentryOrigin = getSentryOrigin();
  const sentryConnectSources = [
    sentryOrigin,
    "https://*.ingest.sentry.io",
    "https://*.ingest.us.sentry.io",
    "https://*.ingest.de.sentry.io",
  ].filter(Boolean);
  const clerkOrigins = [clerkOrigin, "https://*.clerk.accounts.dev", "https://*.clerk.com"].filter(
    Boolean,
  );
  const clerkProtectOrigin = "https://*.protect.clerk.com";

  const directives = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' ${clerkOrigins.join(" ")} ${clerkProtectOrigin} https://challenges.cloudflare.com`,
    `connect-src 'self' ${httpsOrigin} ${wssOrigin} https://*.supabase.co wss://*.supabase.co ${clerkOrigins.join(" ")} ${clerkProtectOrigin}:* https://clerk-telemetry.com https://*.clerk-telemetry.com ${sentryConnectSources.join(" ")}`,
    `img-src 'self' data: blob: ${httpsOrigin} https://*.supabase.co https://img.clerk.com`,
    `frame-src 'self' blob: ${httpsOrigin} https://*.supabase.co ${clerkOrigins.join(" ")} ${clerkProtectOrigin} https://challenges.cloudflare.com`,
    "worker-src 'self' blob:",
    "style-src 'self' 'unsafe-inline'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];

  return directives.join("; ");
}

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_APP_ENV: process.env.APP_ENV ?? "local",
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
  images: {
    unoptimized: true,
  },
  async headers() {
    const cspHeaderName =
      process.env.APP_ENV === "staging"
        ? "Content-Security-Policy-Report-Only"
        : "Content-Security-Policy";

    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains",
          },
          {
            key: cspHeaderName,
            value: buildCspValue(),
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
          },
        ],
      },
      {
        source: "/dashboard/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      {
        source: "/api/dashboard/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      {
        source: "/api/admin/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      {
        source: "/api/cron/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ];
  },
};

const hasSentryBuildConfig = Boolean(
  process.env.SENTRY_AUTH_TOKEN && process.env.SENTRY_ORG && process.env.SENTRY_PROJECT,
);

export default hasSentryBuildConfig
  ? withSentryConfig(nextConfig, {
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: process.env.SENTRY_AUTH_TOKEN,
      silent: !process.env.CI,
      widenClientFileUpload: true,
      sourcemaps: {
        delete: true,
      },
    })
  : nextConfig;
