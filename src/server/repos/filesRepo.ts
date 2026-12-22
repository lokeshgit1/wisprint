import "server-only";
import type { PrintMode, PrintSides } from "@/lib/domain/printPreferences";
import { toAppError } from "@/server/infra/dbErrors";
import { getSupabaseAdmin } from "@/server/infra/supabaseAdmin";

export type OrderFileRow = {
  id: string;
  order_id: string;
  original_filename: string;
  extension: "pdf" | "jpg" | "png";
  mime_type: "application/pdf" | "image/jpeg" | "image/png";
  file_size_bytes: number;
  storage_path: string;
  sort_index: number;
  expires_at: string;
  deleted_at: string | null;
  print_mode: PrintMode | null;
  sides: PrintSides | null;
  copies: number | null;
  instructions: string | null;
};

const FILE_SELECT_COLUMNS =
  "id, order_id, original_filename, extension, mime_type, file_size_bytes, storage_path, sort_index, expires_at, deleted_at, print_mode, sides, copies, instructions";

export const filesRepo = {
  async findByOrderId(storeId: string, orderId: string): Promise<OrderFileRow[]> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("order_files")
      .select(FILE_SELECT_COLUMNS)
      .eq("store_id", storeId)
      .eq("order_id", orderId)
      .order("sort_index", { ascending: true });

    if (error) {
      throw toAppError(error);
    }
    return (data ?? []) as OrderFileRow[];
  },

  async findForOrder(
    storeId: string,
    orderId: string,
    fileId: string,
  ): Promise<OrderFileRow | null> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("order_files")
      .select(FILE_SELECT_COLUMNS)
      .eq("store_id", storeId)
      .eq("order_id", orderId)
      .eq("id", fileId)
      .maybeSingle();

    if (error) {
      throw toAppError(error);
    }
    return data as OrderFileRow | null;
  },
};
