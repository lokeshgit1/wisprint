import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { AppError } from "@/lib/domain/errors";
import { getErrorMessage } from "@/lib/copy/messages.en";
import { toAppError } from "@/server/infra/dbErrors";
import { log } from "@/server/infra/logger";
import { getRequestContext, type RequestContext } from "@/server/infra/requestContext";

export type ApiHandlerContext<TParams = Record<string, string>> = {
  params: Promise<TParams>;
  requestContext: RequestContext;
};

type RouteHandler<TParams = Record<string, string>> = (
  req: NextRequest,
  ctx: ApiHandlerContext<TParams>,
) => Promise<Response>;

const SECURITY_WARN_CODES = new Set(["FORBIDDEN", "WEBHOOK_SIGNATURE_INVALID", "RATE_LIMITED"]);

export function withApi<TParams = Record<string, string>>(
  routeLabel: string,
  handler: RouteHandler<TParams>,
) {
  return async (req: NextRequest, nextCtx: { params: Promise<TParams> }): Promise<Response> => {
    const startedAt = Date.now();
    const requestContext = getRequestContext(req.headers);

    try {
      const response = await handler(req, {
        params: nextCtx.params,
        requestContext,
      });

      const headers = new Headers(response.headers);
      headers.set("x-request-id", requestContext.requestId);
      if (!headers.has("Cache-Control")) {
        headers.set("Cache-Control", "no-store");
      }

      log("info", "http.request", {
        requestId: requestContext.requestId,
        route: routeLabel,
        status: response.status,
        durationMs: Date.now() - startedAt,
      });

      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    } catch (err) {
      const appError = err instanceof AppError ? err : toAppError(err);
      const isServerError = appError.httpStatus >= 500;
      const level = isServerError
        ? "error"
        : SECURITY_WARN_CODES.has(appError.code)
          ? "warn"
          : "info";

      if (isServerError) {
        Sentry.captureException(err, {
          tags: { route: routeLabel, requestId: requestContext.requestId },
        });
      }

      log(level, "http.request", {
        requestId: requestContext.requestId,
        route: routeLabel,
        status: appError.httpStatus,
        code: appError.code,
        durationMs: Date.now() - startedAt,
      });

      const body = {
        error: {
          code: appError.code,
          message: getErrorMessage(appError.code),
          ...(appError.details ? { details: appError.details } : {}),
          requestId: requestContext.requestId,
        },
      };

      const headers: Record<string, string> = {
        "x-request-id": requestContext.requestId,
        "Cache-Control": "no-store",
      };
      if (
        appError.code === "RATE_LIMITED" &&
        typeof appError.details?.retryAfterSeconds === "number"
      ) {
        headers["Retry-After"] = String(Math.max(1, Math.ceil(appError.details.retryAfterSeconds)));
      }

      return NextResponse.json(body, {
        status: appError.httpStatus,
        headers,
      });
    }
  };
}
