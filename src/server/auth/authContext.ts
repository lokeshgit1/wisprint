import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { ACTIVE_STORE_COOKIE } from "@/lib/constants";
import { AppError } from "@/lib/domain/errors";
import {
  ADMIN_PERMISSIONS,
  ROLE_PERMISSIONS,
  isBlockedWhileSuspended,
  type AdminPermission,
  type Permission,
  type StoreRole,
  type StoreStatus,
} from "@/lib/domain/permissions";
import { getSupabaseAdmin } from "@/server/infra/supabaseAdmin";

export type AuthContext = {
  userId: string;
  storeId: string;
  storeSlug: string;
  storeStatus: StoreStatus;
  role: StoreRole;
  permissions: ReadonlySet<Permission>;
  membershipId: string;
  displayName: string | null;
};

export type AdminContext = {
  userId: string;
  permissions: ReadonlySet<AdminPermission>;
};

type MembershipRow = {
  id: string;
  role: StoreRole;
  store_id: string;
  display_name: string | null;
  created_at: string;
  stores: {
    slug: string;
    status: StoreStatus;
  };
};

export function selectActiveMembership(
  rows: readonly MembershipRow[],
  cookieStoreId: string | undefined,
): MembershipRow | null {
  if (rows.length === 0) return null;

  if (cookieStoreId) {
    const fromCookie = rows.find((r) => r.store_id === cookieStoreId);
    if (fromCookie) return fromCookie;
  }

  const ownerMembership = rows.find((r) => r.role === "owner");
  if (ownerMembership) return ownerMembership;

  return rows[0] ?? null;
}

export const getAuthContext = cache(async (): Promise<AuthContext> => {
  const { userId } = await auth();
  if (!userId) {
    throw new AppError("UNAUTHENTICATED");
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("store_members")
    .select("id, role, store_id, display_name, created_at, stores!inner(slug, status)")
    .eq("clerk_user_id", userId)
    .eq("status", "active")
    .order("created_at", { ascending: true });

  if (error) {
    throw new AppError("SERVICE_UNAVAILABLE");
  }

  const rows = (data ?? []) as unknown as MembershipRow[];
  const cookieStore = await cookies();
  const selected = selectActiveMembership(rows, cookieStore.get(ACTIVE_STORE_COOKIE)?.value);

  if (!selected) {
    throw new AppError("NO_ACTIVE_MEMBERSHIP");
  }

  return {
    userId,
    storeId: selected.store_id,
    storeSlug: selected.stores.slug,
    storeStatus: selected.stores.status,
    role: selected.role,
    permissions: new Set(ROLE_PERMISSIONS[selected.role]),
    membershipId: selected.id,
    displayName: selected.display_name,
  };
});

export function assertPermission(ctx: AuthContext, permission: Permission): void {
  if (!ctx.permissions.has(permission)) {
    throw new AppError("FORBIDDEN");
  }
  if (ctx.storeStatus === "suspended" && isBlockedWhileSuspended(permission)) {
    throw new AppError("STORE_SUSPENDED");
  }
}

export async function requireStoreAccess(permission: Permission): Promise<AuthContext> {
  const ctx = await getAuthContext();
  assertPermission(ctx, permission);
  return ctx;
}

const twoFactorCache = new Map<string, { enabled: boolean; expiresAt: number }>();

async function isTwoFactorEnabled(userId: string): Promise<boolean> {
  const now = Date.now();
  const cached = twoFactorCache.get(userId);
  if (cached && cached.expiresAt > now) {
    return cached.enabled;
  }

  const client = await clerkClient();
  const user = await client.users.getUser(userId);
  const enabled = Boolean(user.twoFactorEnabled);
  twoFactorCache.set(userId, { enabled, expiresAt: now + 5 * 60 * 1000 });
  return enabled;
}

export async function requirePlatformAdmin(permission: AdminPermission): Promise<AdminContext> {
  const { userId } = await auth();
  if (!userId) {
    throw new AppError("NOT_FOUND");
  }

  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("platform_admins")
    .select("clerk_user_id")
    .eq("clerk_user_id", userId)
    .maybeSingle();

  if (!data) {
    throw new AppError("NOT_FOUND");
  }

  const has2fa = await isTwoFactorEnabled(userId);
  if (!has2fa) {
    throw new AppError("NOT_FOUND");
  }

  const permissions = new Set<AdminPermission>(ADMIN_PERMISSIONS);
  if (!permissions.has(permission)) {
    throw new AppError("NOT_FOUND");
  }

  return { userId, permissions };
}
