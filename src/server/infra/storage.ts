import "server-only";
import { getSupabaseAdmin } from "@/server/infra/supabaseAdmin";

const LOGO_BUCKET = "store-logos";
const DOC_BUCKET = "customer-documents";

const LOGO_PATH_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$/i;
const DOC_PATH_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|png)$/i;

export function assertValidLogoPath(path: string): void {
  if (!LOGO_PATH_PATTERN.test(path)) {
    throw new Error("Invalid store logo storage path");
  }
}

export function assertValidDocumentPath(path: string): void {
  if (!DOC_PATH_PATTERN.test(path)) {
    throw new Error("Invalid customer document storage path");
  }
}

export async function removeStoreLogoObject(path: string): Promise<void> {
  assertValidLogoPath(path);
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.storage.from(LOGO_BUCKET).remove([path]);
  if (error) {
    throw error;
  }
}

export function getPublicLogoUrl(path: string | null): string | null {
  if (!path) return null;
  if (!LOGO_PATH_PATTERN.test(path)) return null;
  const supabase = getSupabaseAdmin();
  const { data } = supabase.storage.from(LOGO_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

async function createSignedBucketUploadUrl(
  bucket: string,
  path: string,
  assertValidPath: (p: string) => void,
): Promise<{ signedUrl: string; token: string }> {
  assertValidPath(path);
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUploadUrl(path, { upsert: false });

  if (error || !data) {
    throw error ?? new Error("Failed to create signed upload URL");
  }

  return { signedUrl: data.signedUrl, token: data.token };
}

async function getBucketObjectInfo(
  bucket: string,
  path: string,
  assertValidPath: (p: string) => void,
): Promise<{ exists: boolean; size: number | null }> {
  assertValidPath(path);
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.storage.from(bucket).info(path);
  if (error || !data) {
    return { exists: false, size: null };
  }
  const size = typeof data.size === "number" ? data.size : null;
  return { exists: true, size };
}

async function readBucketBytesRange(
  bucket: string,
  path: string,
  assertValidPath: (p: string) => void,
  start: number,
  endInclusive: number,
): Promise<Uint8Array> {
  assertValidPath(path);
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 60);
  if (error || !data?.signedUrl) {
    throw error ?? new Error("Failed to create signed read URL");
  }

  const res = await fetch(data.signedUrl, {
    headers: {
      Range: `bytes=${start}-${endInclusive}`,
    },
  });

  if (!res.ok) {
    throw new Error(`Storage range read failed with status ${res.status}`);
  }

  const buf = new Uint8Array(await res.arrayBuffer());
  // If storage returned the full file (200 instead of 206), slice to the requested range.
  if (res.status === 200 && buf.length > endInclusive + 1) {
    return buf.slice(start, endInclusive + 1);
  }
  return buf;
}

export function createSignedLogoUploadUrl(
  path: string,
): Promise<{ signedUrl: string; token: string }> {
  return createSignedBucketUploadUrl(LOGO_BUCKET, path, assertValidLogoPath);
}

export function getLogoInfo(path: string): Promise<{ exists: boolean; size: number | null }> {
  return getBucketObjectInfo(LOGO_BUCKET, path, assertValidLogoPath);
}

export function readLogoBytesRange(
  path: string,
  start: number,
  endInclusive: number,
): Promise<Uint8Array> {
  return readBucketBytesRange(LOGO_BUCKET, path, assertValidLogoPath, start, endInclusive);
}

export function createSignedDocumentUploadUrl(
  path: string,
): Promise<{ signedUrl: string; token: string }> {
  return createSignedBucketUploadUrl(DOC_BUCKET, path, assertValidDocumentPath);
}

export function getDocumentInfo(path: string): Promise<{ exists: boolean; size: number | null }> {
  return getBucketObjectInfo(DOC_BUCKET, path, assertValidDocumentPath);
}

export function readDocumentBytesRange(
  path: string,
  start: number,
  endInclusive: number,
): Promise<Uint8Array> {
  return readBucketBytesRange(DOC_BUCKET, path, assertValidDocumentPath, start, endInclusive);
}

export async function removeDocumentObjects(paths: readonly string[]): Promise<void> {
  if (paths.length === 0) return;
  for (const p of paths) {
    assertValidDocumentPath(p);
  }
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.storage.from(DOC_BUCKET).remove([...paths]);
  if (error) {
    throw error;
  }
}

export async function createSignedDocumentReadUrl(
  path: string,
  expiresInSeconds: number,
  downloadFilename?: string,
): Promise<string> {
  assertValidDocumentPath(path);
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.storage
    .from(DOC_BUCKET)
    .createSignedUrl(
      path,
      expiresInSeconds,
      downloadFilename ? { download: downloadFilename } : undefined,
    );

  if (error || !data?.signedUrl) {
    throw error ?? new Error("Failed to create signed read URL");
  }
  return data.signedUrl;
}
