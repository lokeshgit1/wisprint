# Authentication and Authorisation

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §7.1 (AUTH-01…AUTH-06), §9.3, §13.1 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §4, §16, §27 · **Related:** [ADR-0002](../01-architecture/adr/ADR-0002-clerk-identity-with-database-memberships.md) · [ADR-0003](../01-architecture/adr/ADR-0003-server-side-authorization-with-rls-defense-in-depth.md) · [Multi-tenancy & access control](../01-architecture/05-multi-tenancy-and-access-control.md)

## 1. Responsibilities

| Concern | Owner | Notes |
| --- | --- | --- |
| Sign-up, sign-in, password reset, email verification, sessions | Clerk | Hosted components (`<SignIn/>`, `<SignUp/>`) under our routes |
| Which store, which role | Our database | `store_members`; resolved on every request |
| What a role may do | Our code | `src/lib/domain/permissions.ts` (central, unit-tested: TC-UNIT-09) |
| Platform admin | Our database | `platform_admins` (P1) |

## 2. Clerk configuration

| Setting | Value | Why |
| --- | --- | --- |
| Instances | Development (local + staging), Production (custom domain) | Separate users and keys per environment |
| Identifiers | Email address (required, verified) | AUTH-01; invitations match on verified email |
| Factors | Email verification code (passwordless) + Google OAuth (proposed, OQ-023); password optional | Fewer forgotten passwords; shop owners may not all use Google |
| Username / phone sign-in | Off in the MVP (phone OTP is BL-034) | SMS cost and complexity |
| Paths | `/sign-in`, `/sign-up`; after sign-up → `/onboarding`; after sign-in → `/dashboard` | |
| Session | Maximum lifetime 7 days; inactivity timeout 24 h (verify plan support) | Shared counter PCs (R-028) |
| Supabase integration | Enabled: `role: authenticated` claim in session tokens | Realtime RLS ([realtime](08-realtime-and-notifications.md#3-configuration-per-environment)) |
| Webhook | Endpoint `/api/webhooks/clerk`; events `user.updated`, `user.deleted` | Membership snapshots and offboarding |
| Bot protection | Clerk's built-in sign-up bot protection on (if available on the plan) | Spam accounts |
| Admin accounts (P1) | Two-factor required | ADM-01 |

`ClerkProvider` wraps only the `(auth)`, `(dashboard)` and `(admin)` route groups (DEC-023). Customer pages load no Clerk script.

## 3. Route protection (`proxy.ts`)

The Next.js proxy (named `middleware.ts` before Next.js 16) runs `clerkMiddleware()` as a **coarse gate**. It checks for a session and redirects; it never decides tenant access.

| Route pattern | Proxy behaviour | Final authority |
| --- | --- | --- |
| `/`, `/privacy`, `/s/(.*)` | Public; no Clerk work | — |
| `/api/public/(.*)`, `/api/health` | Public | Rate limits, service checks |
| `/api/webhooks/clerk` | Public | Svix signature |
| `/api/cron/(.*)` | Public | `CRON_SECRET` bearer |
| `/sign-in(.*)`, `/sign-up(.*)` | Public | Clerk |
| `/onboarding`, `/dashboard(.*)`, `/invite/(.*)` | Page GET: `auth.protect()` → redirect to `/sign-in?redirect_url=…`. Server Action `POST` (`next-action`): origin + session check → `401`/`403` `text/plain` (no 404 rewrite) | `requireDashboardAuth()` in layout and all dashboard pages; `getAuthContext()` in actions |
| `/api/dashboard/(.*)` | `auth.protect()` → 401 JSON (no redirect) | `getAuthContext()` in each handler |
| `/admin(.*)`, `/api/admin/(.*)` (P1) | `auth.protect()` | `requirePlatformAdmin()` |

The matcher excludes `_next`, static files and images.

**Mutation guard.** For `POST`, `PATCH` and `DELETE` on `/api/dashboard/*` and `/api/admin/*`, the proxy rejects requests whose `Origin` header does not match the app origin (`403 FORBIDDEN`). Together with JSON-only bodies, this blocks CSRF. Server actions have Next.js's built-in Origin check.

## 4. Auth context

```ts
// src/server/auth/authContext.ts (server-only)
export type AuthContext = {
  userId: string;                 // Clerk user ID, e.g. "user_2abc…"
  storeId: string;                // from the active membership, never from the client
  storeSlug: string;
  storeStatus: 'active' | 'paused' | 'suspended';
  role: 'owner' | 'operator';
  permissions: ReadonlySet<Permission>;
  membershipId: string;
  displayName: string | null;
};

export const getAuthContext = cache(async (): Promise<AuthContext> => { /* see steps */ });
export function assertPermission(ctx: AuthContext, p: Permission): void;          // throws AppError
export async function requireStoreAccess(p: Permission): Promise<AuthContext>;    // getAuthContext + assertPermission
export async function requirePlatformAdmin(p: AdminPermission): Promise<AdminContext>; // P1
```

**Resolution steps:**

1. `const { userId } = await auth()` (Clerk server SDK verifies the session). No user → `UNAUTHENTICATED` (401).
2. Load the user's **active** memberships, joined with the store:

   ```ts
   supabaseAdmin.from('store_members')
     .select('id, role, store_id, display_name, stores!inner(slug, status)')
     .eq('clerk_user_id', userId)
     .eq('status', 'active')
   ```

3. None → `NO_ACTIVE_MEMBERSHIP` (403). Pages redirect to `/onboarding`.
4. Several → use the `xr_active_store` cookie if it names one of them. Otherwise pick the owner membership, then the oldest. The MVP UI has no switcher (DEC-026).
5. Build `permissions` from the role (`ROLE_PERMISSIONS[role]`).
6. `assertPermission(ctx, p)`:
   - missing permission → `FORBIDDEN` (403)
   - `store.update` or `team.manage` while `storeStatus = 'suspended'` → `STORE_SUSPENDED` (403)

   Order operations stay allowed while suspended (DEC-038).

`cache()` (React) memoises the context for one request. There is no cross-request caching, so a disabled member loses access on the very next request (TEAM-03).

### 4.1 Using the context

```ts
// Route handler pattern: transport only
export const GET = withApi(async (req, { params }) => {
  const ctx = await getAuthContext();
  const url = await filesService.getDownloadUrl(ctx, params.orderId, params.fileId);
  return redirect(url);
});

// Service: authorisation and tenant scoping live here
export async function getDownloadUrl(ctx: AuthContext, orderId: string, fileId: string) {
  assertPermission(ctx, 'files.read');
  const file = await filesRepo.findForOrder(ctx.storeId, orderId, fileId); // 404 if not in this store/order
  // … expired check, audit, sign
}
```

`withApi` provides:

- the request ID
- `AppError` → JSON envelope
- unknown error → `INTERNAL` + Sentry
- structured access log (no PII)

Services take `ctx` as their **first argument** and use `ctx.storeId` in every query. The repository helpers' type signatures require it.

## 5. Permissions

Defined once in `src/lib/domain/permissions.ts`:

```ts
export const PERMISSIONS = ['orders.read', 'orders.update_status', 'files.read', 'qr.read',
                            'store.update', 'team.manage'] as const;
export const ROLE_PERMISSIONS = {
  owner:    PERMISSIONS,
  operator: ['orders.read', 'orders.update_status', 'files.read', 'qr.read'],
} as const;
export const ADMIN_PERMISSIONS = ['admin.stores.read', 'admin.stores.suspend', 'admin.orders.lookup',
                                  'admin.audit.read', 'admin.jobs.read'] as const;
```

The full matrix and the reasoning are in [multi-tenancy §3](../01-architecture/05-multi-tenancy-and-access-control.md#3-who-can-access-what). In the MVP, every platform admin holds all admin permissions. The list exists so that roles can be split later.

## 6. Page guards

| Route group | Guard (server component layout) | Outcome |
| --- | --- | --- |
| `(dashboard)` | `getAuthContext()` | No membership → `/onboarding`; suspended → banner on every page; operator on an owner-only page → "You don't have access to this page" (403 page) |
| `/onboarding` | Signed in | Already has a membership → `/dashboard` |
| `(admin)` (P1) | `requirePlatformAdmin()` | Not an admin → 404 page (no hint that admin exists) |
| `/invite/[token]` (P1) | Signed in (proxy) | Shows the acceptance screen |

Navigation items are filtered by permission for UX. The server enforces them anyway.

## 7. Clerk webhooks (`/api/webhooks/clerk`)

| Event | Action | Audit |
| --- | --- | --- |
| `user.updated` | Update `store_members.email` (primary verified) and `display_name` for all of the user's rows | — |
| `user.deleted` | `store_members.status = 'disabled'` for all of the user's rows. If the user owned a store, log a warning; the support runbook decides what happens to the store | `member.disabled` (actor `system`) |

Verification: `verifyWebhook(req)` from `@clerk/nextjs/webhooks` using `CLERK_WEBHOOK_SIGNING_SECRET`. Failure → 400.

## 8. Staff invitations (P1, TEAM-01…TEAM-05)

```mermaid
sequenceDiagram
  autonumber
  actor O as Owner
  participant N as Next.js
  participant DB as Postgres
  participant CK as Clerk
  actor S as Staff member
  O->>N: POST /api/dashboard/team/invitations email
  N->>N: token = 32 random bytes base64url, hash = sha256 token
  N->>DB: insert store_invitations pending, expires in 7 days
  N->>CK: createInvitation email, redirectUrl /invite/token, optional
  N-->>O: Invite link to copy and share, for example on WhatsApp
  S->>N: opens /invite/token - signs up or signs in
  N->>CK: get user - verified email addresses
  N->>DB: accept_store_invitation hash, userId, emails
  DB-->>N: operator membership active
  N-->>S: Redirect to /dashboard
```

| Rule | Detail |
| --- | --- |
| Token | 32 random bytes, base64url. Only the SHA-256 is stored. Single use; 7-day expiry |
| Delivery | The owner always gets a **copyable link** to share by WhatsApp or SMS (familiar to shop staff). A Clerk invitation email is also sent when enabled. Clerk's behaviour for emails that already have accounts is verified in P6-T02 |
| Acceptance | The signed-in user's **verified** email must equal the invited email (`INVITATION_EMAIL_MISMATCH` otherwise). Possessing the link alone is not enough |
| Role | Always `operator` in the MVP. Ownership transfer goes through the support runbook |
| Revoke / disable | The owner revokes pending invitations and disables or re-enables operators. The owner membership cannot be modified (`CANNOT_MODIFY_OWNER`) |

## 9. Platform admins (P1, ADM-01)

- `requirePlatformAdmin()` = Clerk session + `platform_admins` row + the Clerk user has two-factor enabled. The two-factor check reads `twoFactorEnabled` from the Clerk Backend API, cached for 5 minutes in memory per instance.
- Admin rows are granted only by a migration or the runbook SQL, which is reviewed and logged. There is no UI to create admins.
- Admin APIs live under `/api/admin/*` and use separate services (`src/server/services/admin/*`). They never reuse store-scoped services with a forged context.
- Every admin call writes an audit event (ADM-06).

## 10. Threats and tests

| Threat | Control | Test |
| --- | --- | --- |
| Request for another store's order or file | Tenant predicate + 404 | TC-ISO-01…05, TC-ISO-11 |
| Client sends `storeId` | Strict schemas reject unknown keys; context-only tenant | TC-ISO-05 |
| Disabled member keeps access | No cross-request caching; RLS for realtime | TC-ISO-09 |
| Operator does owner actions | Permission checks in actions | TC-ISO-09, TC-UNIT-09 |
| Non-admin reaches admin APIs | Admin guard → 404 | TC-ISO-10 |
| Forged webhook | Svix signature | TC-INT-15 |
| CSRF on JSON APIs | Origin check + JSON content type; SameSite cookies | TC-INT-01 |
| Stolen session on a shared PC | Inactivity timeout, *Sign out* in the header, staff guidance | Manual (pilot checklist) |
