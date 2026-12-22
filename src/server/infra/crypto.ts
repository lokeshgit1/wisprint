import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { getEnv } from "@/server/infra/env";

export function normalizeIpForHash(rawIp: string): string {
  const trimmed = rawIp.trim().toLowerCase();
  if (!trimmed || trimmed === "unknown") {
    return "unknown";
  }

  // Strip IPv4-mapped IPv6 prefix ::ffff:1.2.3.4
  if (trimmed.startsWith("::ffff:")) {
    return trimmed.slice(7);
  }

  // Reduce IPv6 addresses to /64 prefix (first 4 hextets) per TC-UNIT-14
  if (trimmed.includes(":")) {
    const parts = trimmed.split(":").filter((p) => p.length > 0);
    return `${parts.slice(0, 4).join(":")}::/64`;
  }

  return trimmed;
}

export function hashIp(rawIp: string, salt = getEnv().IP_HASH_SALT): string {
  const normalized = normalizeIpForHash(rawIp);
  return createHash("sha256").update(`${salt}:${normalized}`).digest("hex").slice(0, 16);
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}
