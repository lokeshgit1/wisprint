export const PERMISSIONS = [
  "orders.read",
  "orders.update_status",
  "files.read",
  "qr.read",
  "store.update",
  "team.manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];
export type StoreRole = "owner" | "operator";
export type StoreStatus = "active" | "paused" | "suspended";

export const ROLE_PERMISSIONS: Record<StoreRole, readonly Permission[]> = {
  owner: PERMISSIONS,
  operator: ["orders.read", "orders.update_status", "files.read", "qr.read"],
};

export const ADMIN_PERMISSIONS = [
  "admin.stores.read",
  "admin.stores.suspend",
  "admin.orders.lookup",
  "admin.audit.read",
  "admin.jobs.read",
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

const SUSPENDED_BLOCKED_PERMISSIONS = new Set<Permission>(["store.update", "team.manage"]);

export function hasPermission(role: StoreRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function isBlockedWhileSuspended(permission: Permission): boolean {
  return SUSPENDED_BLOCKED_PERMISSIONS.has(permission);
}
