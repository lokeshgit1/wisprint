const REDACT_KEYS = new Set([
  "name",
  "customerName",
  "customer_name",
  "phone",
  "customerPhone",
  "customer_phone",
  "email",
  "filename",
  "originalFilename",
  "original_filename",
  "token",
  "authorization",
  "signedUrl",
  "url",
  "instructions",
  "cancelReason",
  "cancel_reason",
]);

export function redactString(input: string): string {
  return input
    .replace(/\+91[\s-]?\d{10}\b/g, "[REDACTED_PHONE]")
    .replace(/\b[6-9]\d{9}\b/g, "[REDACTED_PHONE]")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[REDACTED_EMAIL]")
    .replace(/https?:\/\/\S*(?:token|sig|signature|X-Amz-)=\S+/gi, "[REDACTED_URL]")
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[REDACTED_JWT]");
}

export function redactValue(value: unknown): unknown {
  if (typeof value === "string") {
    return redactString(value);
  }
  if (Array.isArray(value)) {
    return value.map(redactValue);
  }
  if (value !== null && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      output[key] = REDACT_KEYS.has(key) ? "[REDACTED]" : redactValue(entry);
    }
    return output;
  }
  return value;
}
