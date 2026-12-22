import "server-only";
import { randomUUID } from "node:crypto";
import { hashIp } from "@/server/infra/crypto";

export type RequestContext = {
  requestId: string;
  ipHash: string;
};

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  return realIp || "unknown";
}

export function getRequestContext(headers: Headers): RequestContext {
  const requestId = headers.get("x-request-id")?.trim() || randomUUID();
  const ipHash = hashIp(extractClientIp(headers));
  return { requestId, ipHash };
}
