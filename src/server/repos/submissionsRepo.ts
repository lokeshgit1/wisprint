import "server-only";
import type { AllowedDocExt, AllowedDocMime } from "@/lib/domain/files";
import { toAppError } from "@/server/infra/dbErrors";
import { getSupabaseAdmin } from "@/server/infra/supabaseAdmin";
import type { Database, Json } from "@/types/database.types";

export type ManifestFileItem = {
  file_id: string;
  client_file_id: string;
  original_filename: string;
  ext: AllowedDocExt;
  mime_type: AllowedDocMime;
  size_bytes: number;
  storage_path: string;
  sort_index: number;
  print_mode?: "bw" | "colour" | "unspecified" | null;
  sides?: "single" | "double" | "unspecified" | null;
  copies?: number | null;
  instructions?: string | null;
};

export type SubmissionRow = Database["public"]["Tables"]["submissions"]["Row"];

export type ReceiptRecord = {
  orderNumber: string;
  submittedAt: string;
  fileCount: number;
  store: {
    name: string;
    slug: string;
  };
};

export const submissionsRepo = {
  async findByIdempotencyKey(
    storeId: string,
    idempotencyKey: string,
  ): Promise<SubmissionRow | null> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("submissions")
      .select(
        "id, store_id, idempotency_key, manifest_hash, status, order_id, customer_name, customer_phone, instructions, print_mode, copies, sides, file_manifest, file_count, total_size_bytes, failure_code, client_ip_hash, client_fill_ms, privacy_notice_version, expires_at, finalized_at, objects_cleaned_at, created_at, updated_at",
      )
      .eq("store_id", storeId)
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();

    if (error) {
      throw toAppError(error);
    }
    return data;
  },

  async findByIdAndKey(
    submissionId: string,
    idempotencyKey: string,
  ): Promise<SubmissionRow | null> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("submissions")
      .select(
        "id, store_id, idempotency_key, manifest_hash, status, order_id, customer_name, customer_phone, instructions, print_mode, copies, sides, file_manifest, file_count, total_size_bytes, failure_code, client_ip_hash, client_fill_ms, privacy_notice_version, expires_at, finalized_at, objects_cleaned_at, created_at, updated_at",
      )
      .eq("id", submissionId)
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();

    if (error) {
      throw toAppError(error);
    }
    return data;
  },

  async insertPending(
    storeId: string,
    payload: {
      idempotencyKey: string;
      manifestHash: string;
      orderId: string;
      customerName: string;
      customerPhone: string;
      instructions: string | null;
      printMode: "bw" | "colour" | "unspecified";
      copies: number;
      sides: "single" | "double" | "unspecified";
      fileManifest: ManifestFileItem[];
      fileCount: number;
      totalSizeBytes: number;
      clientIpHash: string;
      privacyNoticeVersion: string;
      expiresAt: string;
    },
  ): Promise<{ inserted: SubmissionRow | null; conflict: boolean }> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("submissions")
      .insert({
        store_id: storeId,
        idempotency_key: payload.idempotencyKey,
        manifest_hash: payload.manifestHash,
        status: "pending",
        order_id: payload.orderId,
        customer_name: payload.customerName,
        customer_phone: payload.customerPhone,
        instructions: payload.instructions,
        print_mode: payload.printMode,
        copies: payload.copies,
        sides: payload.sides,
        file_manifest: payload.fileManifest as unknown as Json,
        file_count: payload.fileCount,
        total_size_bytes: payload.totalSizeBytes,
        client_ip_hash: payload.clientIpHash,
        privacy_notice_version: payload.privacyNoticeVersion,
        expires_at: payload.expiresAt,
      })
      .select(
        "id, store_id, idempotency_key, manifest_hash, status, order_id, customer_name, customer_phone, instructions, print_mode, copies, sides, file_manifest, file_count, total_size_bytes, failure_code, client_ip_hash, client_fill_ms, privacy_notice_version, expires_at, finalized_at, objects_cleaned_at, created_at, updated_at",
      )
      .single();

    if (error) {
      if ((error as { code?: string }).code === "23505") {
        return { inserted: null, conflict: true };
      }
      throw toAppError(error);
    }

    return { inserted: data, conflict: false };
  },

  async findOrderReceipt(storeId: string, orderId: string): Promise<ReceiptRecord | null> {
    const supabase = getSupabaseAdmin();
    const [{ data: order }, { data: store }] = await Promise.all([
      supabase
        .from("orders")
        .select("order_number, submitted_at, file_count")
        .eq("store_id", storeId)
        .eq("id", orderId)
        .maybeSingle(),
      supabase.from("stores").select("name, slug").eq("id", storeId).maybeSingle(),
    ]);

    if (!order || !store) {
      return null;
    }

    return {
      orderNumber: order.order_number,
      submittedAt: order.submitted_at,
      fileCount: order.file_count,
      store: {
        name: store.name,
        slug: store.slug,
      },
    };
  },

  async finalizeRpc(params: {
    submissionId: string;
    idempotencyKey: string;
    clientFillMs: number | null;
    activeFileTtlHours: number;
  }): Promise<{
    orderId: string;
    orderNumber: string;
    submittedAt: string;
    fileCount: number;
    replayed: boolean;
  }> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc("finalize_submission", {
      p_submission_id: params.submissionId,
      p_idempotency_key: params.idempotencyKey,
      p_client_fill_ms: params.clientFillMs,
      p_active_file_ttl_hours: params.activeFileTtlHours,
    });

    if (error) {
      throw toAppError(error);
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      throw toAppError(new Error("Missing finalize_submission result"));
    }

    return {
      orderId: row.r_order_id,
      orderNumber: row.r_order_number,
      submittedAt: row.r_submitted_at,
      fileCount: row.r_file_count,
      replayed: row.r_replayed,
    };
  },
};
