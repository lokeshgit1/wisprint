/**
 * Canonical error codes and HTTP status mappings.
 * Defined in docs/02-system-design/11-validation-and-error-handling.md#5-error-catalogue.
 */

export const ERROR_CODES = {
  VALIDATION_FAILED: 400,
  WEBHOOK_SIGNATURE_INVALID: 400,
  UNAUTHENTICATED: 401,
  NO_ACTIVE_MEMBERSHIP: 403,
  FORBIDDEN: 403,
  STORE_SUSPENDED: 403,
  INVITATION_EMAIL_MISMATCH: 403,
  NOT_FOUND: 404,
  STORE_NOT_FOUND: 404,
  STORE_PAUSED: 409,
  STORE_UNAVAILABLE: 409,
  IDEMPOTENCY_CONFLICT: 409,
  STATUS_CONFLICT: 409,
  STORE_ALREADY_EXISTS: 409,
  INVITATION_EXISTS: 409,
  SUBMISSION_EXPIRED: 410,
  FILE_EXPIRED: 410,
  INVITATION_INVALID: 410,
  TOO_MANY_FILES: 422,
  FILE_TOO_LARGE: 422,
  LOGO_TOO_LARGE: 422,
  LOGO_TYPE_NOT_ALLOWED: 422,
  ORDER_TOO_LARGE: 422,
  FILE_TYPE_NOT_ALLOWED: 422,
  FILE_EMPTY: 422,
  UPLOAD_INCOMPLETE: 422,
  FILE_SIZE_MISMATCH: 422,
  FILE_CONTENT_MISMATCH: 422,
  FILE_CORRUPT: 422,
  INVALID_TRANSITION: 422,
  CANNOT_MODIFY_OWNER: 422,
  RATE_LIMITED: 429,
  INTERNAL: 500,
  SERVICE_UNAVAILABLE: 503,
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;
export type ClientErrorCode = ErrorCode | "NETWORK_ERROR";

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly details?: Record<string, unknown>;

  constructor(code: ErrorCode, details?: Record<string, unknown>, message?: string) {
    super(message ?? code);
    this.name = "AppError";
    this.code = code;
    this.details = details;
  }

  get httpStatus(): number {
    return ERROR_CODES[this.code];
  }
}

export function isErrorCode(value: string): value is ErrorCode {
  return Object.prototype.hasOwnProperty.call(ERROR_CODES, value);
}
