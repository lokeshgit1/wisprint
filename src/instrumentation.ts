import * as Sentry from "@sentry/nextjs";
import { scrubSentryBreadcrumb, scrubSentryEvent } from "@/lib/privacy/sentryScrub";

export async function register(): Promise<void> {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) {
    return;
  }

  const appEnv = process.env.APP_ENV ?? "local";
  Sentry.init({
    dsn,
    environment: appEnv,
    tracesSampleRate: appEnv === "production" ? 0.1 : 1.0,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpBodies: [],
      urlQueryParams: false,
      httpHeaders: {
        request: { allow: ["user-agent", "content-type", "x-request-id"] },
        response: false,
      },
    },
    beforeSend(event) {
      return scrubSentryEvent(event);
    },
    beforeBreadcrumb(breadcrumb) {
      return scrubSentryBreadcrumb(breadcrumb);
    },
  });
}

export const onRequestError = Sentry.captureRequestError;
