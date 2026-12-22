import "server-only";
import { MAX_FILE_BYTES, MAX_ORDER_BYTES, VERIFY_CONCURRENCY } from "@/lib/constants";
import { AppError, type ErrorCode } from "@/lib/domain/errors";
import { detectMagicType, hasPdfEofTrailer } from "@/lib/domain/files";
import {
  getDocumentInfo,
  readDocumentBytesRange,
  removeDocumentObjects,
} from "@/server/infra/storage";
import type { ManifestFileItem } from "@/server/repos/submissionsRepo";

export type FileVerificationFailure = {
  clientFileId: string;
  fileId: string;
  code: ErrorCode;
  storagePath: string;
};

async function runWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let index = 0;

  async function next() {
    while (index < items.length) {
      const current = index;
      index += 1;
      const item = items[current];
      if (item !== undefined) {
        results[current] = await worker(item);
      }
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => next());
  await Promise.all(workers);
  return results;
}

async function verifySingleManifestFile(
  file: ManifestFileItem,
): Promise<FileVerificationFailure | null> {
  const info = await getDocumentInfo(file.storage_path);
  if (!info.exists || info.size === null) {
    return {
      clientFileId: file.client_file_id,
      fileId: file.file_id,
      code: "UPLOAD_INCOMPLETE",
      storagePath: file.storage_path,
    };
  }

  if (info.size <= 0 || info.size > MAX_FILE_BYTES || info.size !== file.size_bytes) {
    return {
      clientFileId: file.client_file_id,
      fileId: file.file_id,
      code: "FILE_SIZE_MISMATCH",
      storagePath: file.storage_path,
    };
  }

  const headEnd = Math.min(info.size - 1, 1023);
  const headBytes = await readDocumentBytesRange(file.storage_path, 0, headEnd);
  const detected = detectMagicType(headBytes);
  if (detected !== file.mime_type) {
    return {
      clientFileId: file.client_file_id,
      fileId: file.file_id,
      code: "FILE_CONTENT_MISMATCH",
      storagePath: file.storage_path,
    };
  }

  if (file.mime_type === "application/pdf") {
    const tailStart = Math.max(0, info.size - 1024);
    const tailBytes =
      tailStart === 0 && info.size <= 1024
        ? headBytes
        : await readDocumentBytesRange(file.storage_path, tailStart, info.size - 1);

    if (!hasPdfEofTrailer(tailBytes)) {
      return {
        clientFileId: file.client_file_id,
        fileId: file.file_id,
        code: "FILE_CORRUPT",
        storagePath: file.storage_path,
      };
    }
  }

  return null;
}

export async function verifySubmissionObjects(
  manifest: readonly ManifestFileItem[],
): Promise<void> {
  const totalDeclared = manifest.reduce((sum, f) => sum + f.size_bytes, 0);
  if (totalDeclared > MAX_ORDER_BYTES) {
    throw new AppError("ORDER_TOO_LARGE");
  }

  const results = await runWithConcurrency(manifest, VERIFY_CONCURRENCY, verifySingleManifestFile);
  const failures = results.filter((r): r is FileVerificationFailure => r !== null);

  if (failures.length === 0) {
    return;
  }

  const offendingPaths = failures
    .filter((f) => f.code !== "UPLOAD_INCOMPLETE")
    .map((f) => f.storagePath);

  if (offendingPaths.length > 0) {
    await removeDocumentObjects(offendingPaths).catch(() => undefined);
  }

  const primaryCode = failures[0]?.code ?? "UPLOAD_INCOMPLETE";
  throw new AppError(primaryCode, {
    files: failures.map(({ clientFileId, fileId, code }) => ({
      clientFileId,
      fileId,
      code,
    })),
  });
}
