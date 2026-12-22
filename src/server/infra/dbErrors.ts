import "server-only";
import { AppError, isErrorCode } from "@/lib/domain/errors";

type PostgrestLikeError = {
  code?: string;
  message?: string;
  details?: string | null;
};

const NON_PUBLIC_SQL_CODES = new Set([
  "SLUG_GENERATION_FAILED",
  "ORDER_NUMBER_GENERATION_FAILED",
  "SLUG_IMMUTABLE",
]);

export function toAppError(err: unknown): AppError {
  if (err instanceof AppError) {
    return err;
  }

  if (err !== null && typeof err === "object") {
    const pgErr = err as PostgrestLikeError;
    const msg = typeof pgErr.message === "string" ? pgErr.message.trim() : "";

    if (pgErr.code === "P0001" && msg && !NON_PUBLIC_SQL_CODES.has(msg) && isErrorCode(msg)) {
      if (msg === "STATUS_CONFLICT" && pgErr.details) {
        return new AppError("STATUS_CONFLICT", { currentStatus: pgErr.details });
      }
      return new AppError(msg);
    }
  }

  return new AppError("INTERNAL");
}
