import "server-only";
import { getSupabaseAdmin } from "@/server/infra/supabaseAdmin";

export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("stores").select("id").limit(1);
    return !error;
  } catch {
    return false;
  }
}
