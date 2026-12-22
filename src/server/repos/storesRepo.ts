import "server-only";
import { getSupabaseAdmin } from "@/server/infra/supabaseAdmin";
import { toAppError } from "@/server/infra/dbErrors";
import type { Database } from "@/types/database.types";

export type PublicStoreRow = Pick<
  Database["public"]["Tables"]["stores"]["Row"],
  "slug" | "name" | "phone" | "public_phone_visible" | "address" | "logo_storage_path" | "status"
>;

export type StoreProfileRow = Pick<
  Database["public"]["Tables"]["stores"]["Row"],
  | "id"
  | "slug"
  | "name"
  | "phone"
  | "public_phone_visible"
  | "address"
  | "logo_storage_path"
  | "status"
  | "status_reason"
  | "timezone"
>;

export type PublicStoreWithIdRow = PublicStoreRow & { id: string };

export const storesRepo = {
  async findPublicBySlug(slug: string): Promise<PublicStoreRow | null> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("stores")
      .select("slug, name, phone, public_phone_visible, address, logo_storage_path, status")
      .eq("slug", slug)
      .maybeSingle();

    if (error) {
      throw toAppError(error);
    }
    return data;
  },

  async findPublicWithIdBySlug(slug: string): Promise<PublicStoreWithIdRow | null> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("stores")
      .select("id, slug, name, phone, public_phone_visible, address, logo_storage_path, status")
      .eq("slug", slug)
      .maybeSingle();

    if (error) {
      throw toAppError(error);
    }
    return data;
  },

  async findProfileById(storeId: string): Promise<StoreProfileRow | null> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("stores")
      .select(
        "id, slug, name, phone, public_phone_visible, address, logo_storage_path, status, status_reason, timezone",
      )
      .eq("id", storeId)
      .maybeSingle();

    if (error) {
      throw toAppError(error);
    }
    return data;
  },

  async createWithOwner(params: {
    ownerClerkUserId: string;
    ownerEmail: string;
    ownerDisplayName: string;
    name: string;
    phone: string;
    address: string;
    slugBase: string;
  }): Promise<{ storeId: string; slug: string }> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc("create_store_with_owner", {
      p_owner_clerk_user_id: params.ownerClerkUserId,
      p_owner_email: params.ownerEmail,
      p_owner_display_name: params.ownerDisplayName,
      p_name: params.name,
      p_phone: params.phone,
      p_address: params.address,
      p_slug_base: params.slugBase,
    });

    if (error) {
      throw toAppError(error);
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      throw toAppError(new Error("Missing create_store_with_owner result"));
    }

    return { storeId: row.r_store_id, slug: row.r_slug };
  },

  async updateProfile(
    storeId: string,
    patch: {
      name: string;
      phone: string;
      address: string;
      public_phone_visible: boolean;
    },
  ): Promise<void> {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("stores").update(patch).eq("id", storeId);

    if (error) {
      throw toAppError(error);
    }
  },

  async updateLogoPath(storeId: string, logoStoragePath: string | null): Promise<void> {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("stores")
      .update({ logo_storage_path: logoStoragePath })
      .eq("id", storeId);

    if (error) {
      throw toAppError(error);
    }
  },

  async setAvailability(
    storeId: string,
    status: "active" | "paused",
    actorClerkUserId: string,
  ): Promise<"active" | "paused"> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc("set_store_availability", {
      p_store_id: storeId,
      p_status: status,
      p_actor_clerk_user_id: actorClerkUserId,
    });

    if (error) {
      throw toAppError(error);
    }

    return data as "active" | "paused";
  },
};
