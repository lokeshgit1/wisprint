import "server-only";
import * as Sentry from "@sentry/nextjs";
import { AppError } from "@/lib/domain/errors";
import { getEnv } from "@/server/infra/env";
import { log } from "@/server/infra/logger";
import { getSupabaseAdmin } from "@/server/infra/supabaseAdmin";
import { recordAuditEvent } from "@/server/services/auditService";

export function getRateLimitConfig() {
  const env = getEnv();
  return {
    lookupPerIp: env.RATE_LIMIT_LOOKUP_PER_IP,
    intentPerIp: env.RATE_LIMIT_INTENT_PER_IP,
    intentPerStore: env.RATE_LIMIT_INTENT_PER_STORE,
    finalizePerIp: env.RATE_LIMIT_FINALIZE_PER_IP,
  };
}

export type RateLimitInput = {
  key: string;
  windowSeconds: number;
  maxRequests: number;
  scope: string;
  storeId?: string | null;
  ipHash?: string | null;
  requestId?: string | null;
};

export async function checkRateLimit(input: RateLimitInput): Promise<void> {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc("rate_limit_hit", {
      p_key: input.key,
      p_window_seconds: input.windowSeconds,
      p_max: input.maxRequests,
    });

    if (error || !data?.[0]) {
      log("warn", "rate_limit.fail_open", {
        scope: input.scope,
        requestId: input.requestId ?? null,
      });
      return;
    }

    const result = data[0];
    if (!result.r_allowed) {
      // Write audit_events only on the first blocked attempt per window to avoid audit amplification.
      if (result.r_count === input.maxRequests + 1) {
        await recordAuditEvent({
          actorType: "customer",
          action: "rate_limit.exceeded",
          storeId: input.storeId ?? null,
          ipHash: input.ipHash ?? null,
          requestId: input.requestId ?? null,
          metadata: { scope: input.scope },
        });
      }

      const abuseThreshold = input.maxRequests * 5;
      if (
        result.r_count >= abuseThreshold &&
        (result.r_count === abuseThreshold || result.r_count % abuseThreshold === 0)
      ) {
        log("warn", "rate_limit.abuse", {
          scope: input.scope,
          storeId: input.storeId ?? null,
          ipHash: input.ipHash ?? null,
          count: result.r_count,
          maxRequests: input.maxRequests,
          requestId: input.requestId ?? null,
        });
        Sentry.captureMessage("rate_limit.abuse", {
          level: "warning",
          tags: { scope: input.scope },
          extra: {
            count: result.r_count,
            maxRequests: input.maxRequests,
            storeId: input.storeId ?? null,
            ipHash: input.ipHash ?? null,
          },
        });
      }

      throw new AppError("RATE_LIMITED", { retryAfterSeconds: result.r_retry_after_s });
    }
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    log("warn", "rate_limit.fail_open", {
      scope: input.scope,
      requestId: input.requestId ?? null,
    });
  }
}
