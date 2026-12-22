export type SavedSubmissionSession = {
  key: string;
  manifestHash: string;
  submissionId?: string;
};

export type SavedReceipt = {
  orderNumber: string;
  submittedAt: string;
  fileCount: number;
  fileNames: string[];
  storeName: string;
  storeSlug: string;
};

function submissionStorageKey(slug: string): string {
  return `xr:submission:${slug}`;
}

function receiptStorageKey(slug: string): string {
  return `xr:receipt:${slug}`;
}

export function loadSubmissionSession(slug: string): SavedSubmissionSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(submissionStorageKey(slug));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedSubmissionSession;
    if (typeof parsed.key === "string" && typeof parsed.manifestHash === "string") {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSubmissionSession(slug: string, session: SavedSubmissionSession): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(submissionStorageKey(slug), JSON.stringify(session));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function clearSubmissionSession(slug: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(submissionStorageKey(slug));
  } catch {
    // Ignore
  }
}

export function saveReceipt(slug: string, receipt: SavedReceipt): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(receiptStorageKey(slug), JSON.stringify(receipt));
  } catch {
    // Ignore
  }
}

export function loadReceipt(slug: string): SavedReceipt | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(receiptStorageKey(slug));
    if (!raw) return null;
    return JSON.parse(raw) as SavedReceipt;
  } catch {
    return null;
  }
}

export async function hashManifestClient(canonicalString: string): Promise<string> {
  const data = new TextEncoder().encode(canonicalString);
  const digest = await window.crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
