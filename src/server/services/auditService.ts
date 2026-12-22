import "server-only";
import { getSupabaseAdmin } from "@/server/infra/supabaseAdmin";
import { log } from "@/server/infra/logger";
import type { Json } from "@/types/database.types";

export type AuditEventInput = {
  actorType: "customer" | "staff" | "admin" | "system";
  actorClerkUserId?: string | null;
  action: string;
  storeId?: string | null;
  orderId?: string | null;
  fileId?: string | null;
  ipHash?: string | null;
  requestId?: string | null;
  metadata?: Record<string, Json | undefined>;
  strict?: boolean;
};

export async function recordAuditEvent(input: AuditEventInput): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from("audit_events").insert({
    actor_type: input.actorType,
    actor_clerk_user_id: input.actorClerkUserId ?? null,
    action: input.action,
    store_id: input.storeId ?? null,
    order_id: input.orderId ?? null,
    file_id: input.fileId ?? null,
    ip_hash: input.ipHash ?? null,
    request_id: input.requestId ?? null,
    metadata: (input.metadata ?? {}) as Json,
  });

  if (error) {
    log("error", "audit.insert_failed", {
      action: input.action,
      storeId: input.storeId ?? null,
      requestId: input.requestId ?? null,
    });
    if (input.strict) {
      throw error;
    }
  }
}
