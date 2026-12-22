import type { ClientErrorCode } from "@/lib/domain/errors";
import { getErrorMessage } from "@/lib/copy/messages.en";

export class ApiError extends Error {
  public readonly code: ClientErrorCode;
  public readonly httpStatus: number;
  public readonly details?: Record<string, unknown>;
  public readonly retryAfterSeconds?: number;

  constructor(
    code: ClientErrorCode,
    httpStatus: number,
    details?: Record<string, unknown>,
    retryAfterSeconds?: number,
  ) {
    super(getErrorMessage(code));
    this.name = "ApiError";
    this.code = code;
    this.httpStatus = httpStatus;
    this.details = details;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export async function apiFetch<T>(input: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(input, init);
  } catch {
    throw new ApiError("NETWORK_ERROR", 0);
  }

  const retryAfterHeader = response.headers.get("Retry-After");
  const retryAfterSeconds = retryAfterHeader ? Number(retryAfterHeader) : undefined;

  let json: unknown = null;
  try {
    json = await response.json();
  } catch {
    if (!response.ok) {
      throw new ApiError(
        response.status >= 500 ? "SERVICE_UNAVAILABLE" : "INTERNAL",
        response.status,
      );
    }
    return undefined as T;
  }

  if (!response.ok) {
    const errObj = (json as { error?: { code?: string; details?: Record<string, unknown> } })
      ?.error;
    const code = (errObj?.code ?? "INTERNAL") as ClientErrorCode;
    throw new ApiError(
      code,
      response.status,
      errObj?.details,
      Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : undefined,
    );
  }

  return json as T;
}
