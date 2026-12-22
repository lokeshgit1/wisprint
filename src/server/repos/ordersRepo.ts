import "server-only";
import { AppError } from "@/lib/domain/errors";
import type { OrderStatus } from "@/lib/domain/orderStatus";
import type { OrdersQueryInput } from "@/lib/validation/dashboard";
import { toAppError } from "@/server/infra/dbErrors";
import { getSupabaseAdmin } from "@/server/infra/supabaseAdmin";

export type OrderListRow = {
  id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  status: OrderStatus;
  submitted_at: string;
  file_count: number;
  total_size_bytes: number;
  print_mode: "bw" | "colour" | "unspecified";
  copies: number;
  sides: "single" | "double" | "unspecified";
  instructions: string | null;
  first_viewed_at: string | null;
  files_purged_at: string | null;
  version: number;
};

export type OrderDetailRow = OrderListRow & {
  cancel_reason: string | null;
  printing_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
};

export type OrderEventRow = {
  id: string;
  event_type: "submitted" | "status_changed" | "viewed" | "files_expired" | "pii_scrubbed";
  old_status: string | null;
  new_status: string | null;
  actor_type: "customer" | "staff" | "system" | "admin";
  actor_clerk_user_id: string | null;
  note: string | null;
  created_at: string;
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function decodeOrdersCursor(cursor: string): { submittedAt: string; id: string } {
  try {
    const decoded = Buffer.from(cursor, "base64url").toString("utf8");
    const [submittedAt, id] = decoded.split("|");
    if (!submittedAt || !id || !UUID_REGEX.test(id) || Number.isNaN(Date.parse(submittedAt))) {
      throw new AppError("VALIDATION_FAILED");
    }
    return { submittedAt, id };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError("VALIDATION_FAILED");
  }
}

export function encodeOrdersCursor(submittedAt: string, id: string): string {
  return Buffer.from(`${submittedAt}|${id}`, "utf8").toString("base64url");
}

function getDateBoundsUtc(dateStr: string, timezone: string): { startUtc: string; endUtc: string } {
  // Compute local midnight offset via Intl for the store timezone (default Asia/Kolkata = +05:30).
  const probe = new Date(`${dateStr}T00:00:00Z`);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    timeZoneName: "shortOffset",
  }).formatToParts(probe);
  const offsetText = parts.find((p) => p.type === "timeZoneName")?.value ?? "GMT+05:30";
  const match = /^GMT([+-])(\d{1,2})(?::?(\d{2}))?$/.exec(offsetText);

  let offsetMinutes = 330;
  if (match) {
    const sign = match[1] === "-" ? -1 : 1;
    const hours = Number(match[2] ?? "0");
    const mins = Number(match[3] ?? "0");
    offsetMinutes = sign * (hours * 60 + mins);
  }

  const startMs = probe.getTime() - offsetMinutes * 60_000;
  const endMs = startMs + 86_400_000;
  return {
    startUtc: new Date(startMs).toISOString(),
    endUtc: new Date(endMs).toISOString(),
  };
}

function escapeIlike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export const ordersRepo = {
  async listOrders(
    storeId: string,
    query: OrdersQueryInput,
    timezone: string,
  ): Promise<{ rows: OrderListRow[]; hasMore: boolean }> {
    const supabase = getSupabaseAdmin();
    let req = supabase
      .from("orders")
      .select(
        "id, order_number, customer_name, customer_phone, status, submitted_at, file_count, total_size_bytes, print_mode, copies, sides, instructions, first_viewed_at, files_purged_at, version",
      )
      .eq("store_id", storeId)
      .order("submitted_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(query.limit + 1);

    if (query.status === "active") {
      req = req.in("status", ["NEW", "PRINTING"]);
    } else if (query.status !== "all") {
      req = req.eq("status", query.status);
    }

    if (query.from) {
      const { startUtc } = getDateBoundsUtc(query.from, timezone);
      req = req.gte("submitted_at", startUtc);
    }

    if (query.to) {
      const { endUtc } = getDateBoundsUtc(query.to, timezone);
      req = req.lt("submitted_at", endUtc);
    }

    if (query.q && query.q.length > 0) {
      const q = query.q.trim();
      if (/^XR-/i.test(q)) {
        req = req.eq("order_number", q.toUpperCase());
      } else {
        const digits = q.replace(/\D/g, "");
        if (digits.length >= 4 && digits.length === q.replace(/[\s+\-()]/g, "").length) {
          req = req.like("customer_phone", `%${digits}`);
        } else if (Array.from(q).length >= 2) {
          req = req.ilike("customer_name", `%${escapeIlike(q)}%`);
        }
      }
    }

    if (query.cursor) {
      const { submittedAt, id } = decodeOrdersCursor(query.cursor);
      req = req.or(
        `submitted_at.lt.${submittedAt},and(submitted_at.eq.${submittedAt},id.lt.${id})`,
      );
    }

    const { data, error } = await req;
    if (error) {
      throw toAppError(error);
    }

    const allRows = (data ?? []) as OrderListRow[];
    const hasMore = allRows.length > query.limit;
    return {
      rows: hasMore ? allRows.slice(0, query.limit) : allRows,
      hasMore,
    };
  },

  async findById(storeId: string, orderId: string): Promise<OrderDetailRow | null> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("orders")
      .select(
        "id, order_number, customer_name, customer_phone, status, submitted_at, file_count, total_size_bytes, print_mode, copies, sides, instructions, first_viewed_at, files_purged_at, version, cancel_reason, printing_at, completed_at, cancelled_at",
      )
      .eq("store_id", storeId)
      .eq("id", orderId)
      .maybeSingle();

    if (error) {
      throw toAppError(error);
    }
    return data as OrderDetailRow | null;
  },

  async findEventsByOrderId(storeId: string, orderId: string): Promise<OrderEventRow[]> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("order_events")
      .select(
        "id, event_type, old_status, new_status, actor_type, actor_clerk_user_id, note, created_at",
      )
      .eq("store_id", storeId)
      .eq("order_id", orderId)
      .order("created_at", { ascending: true });

    if (error) {
      throw toAppError(error);
    }
    return (data ?? []) as OrderEventRow[];
  },

  async findMemberDisplayNames(
    storeId: string,
    clerkUserIds: readonly string[],
  ): Promise<Map<string, string>> {
    if (clerkUserIds.length === 0) return new Map();
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("store_members")
      .select("clerk_user_id, display_name")
      .eq("store_id", storeId)
      .in("clerk_user_id", [...clerkUserIds]);

    if (error) {
      throw toAppError(error);
    }
    const map = new Map<string, string>();
    for (const row of data ?? []) {
      if (row.display_name) {
        map.set(row.clerk_user_id, row.display_name);
      }
    }
    return map;
  },

  async transitionStatus(
    storeId: string,
    params: {
      orderId: string;
      expectedStatus: OrderStatus;
      newStatus: OrderStatus;
      actorClerkUserId: string;
      cancelReason: string | null;
      terminalFileTtlHours: number | null;
    },
  ): Promise<{ id: string; status: OrderStatus; version: number; updatedAt: string }> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc("transition_order_status", {
      p_store_id: storeId,
      p_order_id: params.orderId,
      p_expected_status: params.expectedStatus,
      p_new_status: params.newStatus,
      p_actor_clerk_user_id: params.actorClerkUserId,
      p_cancel_reason: params.cancelReason,
      p_terminal_file_ttl_hours: params.terminalFileTtlHours,
    });

    if (error) {
      throw toAppError(error);
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      throw toAppError(new Error("Missing transition_order_status result"));
    }

    return {
      id: row.r_order_id,
      status: row.r_status as OrderStatus,
      version: row.r_version,
      updatedAt: row.r_updated_at,
    };
  },

  async markViewed(storeId: string, orderId: string, actorClerkUserId: string): Promise<boolean> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc("mark_order_viewed", {
      p_store_id: storeId,
      p_order_id: orderId,
      p_actor_clerk_user_id: actorClerkUserId,
    });

    if (error) {
      throw toAppError(error);
    }

    return Boolean(data);
  },

  async markListed(storeId: string, orderIds: readonly string[]): Promise<number> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc("mark_orders_listed", {
      p_store_id: storeId,
      p_order_ids: [...orderIds],
    });

    if (error) {
      throw toAppError(error);
    }

    return Number(data ?? 0);
  },

  async getStats(storeId: string): Promise<{
    new: number;
    newUnviewed: number;
    printing: number;
    completedToday: number;
    cancelledToday: number;
    receivedToday: number;
    dayStart: string;
  }> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc("store_dashboard_stats", {
      p_store_id: storeId,
    });

    if (error) {
      throw toAppError(error);
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      return {
        new: 0,
        newUnviewed: 0,
        printing: 0,
        completedToday: 0,
        cancelledToday: 0,
        receivedToday: 0,
        dayStart: new Date().toISOString(),
      };
    }

    return {
      new: row.r_new,
      newUnviewed: row.r_new_unviewed,
      printing: row.r_printing,
      completedToday: row.r_completed_today,
      cancelledToday: row.r_cancelled_today,
      receivedToday: row.r_received_today,
      dayStart: row.r_day_start,
    };
  },
};
