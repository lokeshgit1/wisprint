import "server-only";
import type { NextRequest } from "next/server";
import { verifyWebhook, type WebhookEvent } from "@clerk/nextjs/webhooks";
import { AppError } from "@/lib/domain/errors";
import { getEnv } from "@/server/infra/env";
import { log } from "@/server/infra/logger";
import { getSupabaseAdmin } from "@/server/infra/supabaseAdmin";
import { recordAuditEvent } from "@/server/services/auditService";

type ClerkUserPayload = Extract<WebhookEvent, { data: { email_addresses: unknown } }>["data"];

function extractPrimaryVerifiedEmail(user: ClerkUserPayload): string | null {
  const { primary_email_address_id, email_addresses } = user;
  const primary = email_addresses.find((e) => e.id === primary_email_address_id);
  if (primary?.verification?.status === "verified") {
    return primary.email_address.toLowerCase();
  }
  const anyVerified = email_addresses.find((e) => e.verification?.status === "verified");
  return anyVerified ? anyVerified.email_address.toLowerCase() : null;
}

function extractDisplayName(user: ClerkUserPayload): string | null {
  const parts = [user.first_name, user.last_name]
    .filter((p): p is string => typeof p === "string" && p.trim().length > 0)
    .map((p) => p.trim());
  if (parts.length > 0) {
    return parts.join(" ");
  }
  return null;
}

export async function processClerkWebhookEvent(
  event: WebhookEvent,
  requestId: string,
): Promise<void> {
  const supabase = getSupabaseAdmin();

  if (event.type === "user.updated") {
    const userId = event.data.id;
    const email = extractPrimaryVerifiedEmail(event.data);
    const displayName = extractDisplayName(event.data);

    const { error } = await supabase
      .from("store_members")
      .update({ email, display_name: displayName })
      .eq("clerk_user_id", userId);

    if (error) {
      throw new AppError("SERVICE_UNAVAILABLE");
    }

    log("info", "webhook.clerk_processed", {
      requestId,
      eventType: event.type,
      clerkUserId: userId,
    });
    return;
  }

  if (event.type === "user.deleted") {
    const userId = event.data.id;
    if (!userId) return;

    const { data: disabledRows, error } = await supabase
      .from("store_members")
      .update({ status: "disabled" })
      .eq("clerk_user_id", userId)
      .neq("status", "disabled")
      .select("id, store_id, role");

    if (error) {
      throw new AppError("SERVICE_UNAVAILABLE");
    }

    for (const row of disabledRows ?? []) {
      if (row.role === "owner") {
        log("warn", "webhook.owner_deleted", {
          requestId,
          storeId: row.store_id,
          clerkUserId: userId,
        });
      }
      await recordAuditEvent({
        actorType: "system",
        action: "member.disabled",
        storeId: row.store_id,
        requestId,
        metadata: { memberId: row.id },
      });
    }

    log("info", "webhook.clerk_processed", {
      requestId,
      eventType: event.type,
      clerkUserId: userId,
      disabledCount: disabledRows?.length ?? 0,
    });
  }
}

export async function handleClerkWebhookRequest(
  req: NextRequest,
  requestId: string,
): Promise<void> {
  const env = getEnv();
  if (!env.CLERK_WEBHOOK_SIGNING_SECRET) {
    throw new AppError("WEBHOOK_SIGNATURE_INVALID");
  }

  let event: WebhookEvent;
  try {
    event = await verifyWebhook(req, {
      signingSecret: env.CLERK_WEBHOOK_SIGNING_SECRET,
    });
  } catch {
    throw new AppError("WEBHOOK_SIGNATURE_INVALID");
  }

  await processClerkWebhookEvent(event, requestId);
}
