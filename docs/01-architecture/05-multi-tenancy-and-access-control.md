# Multi-Tenancy and Access Control

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §4, §6.2–§6.3, §9.3, §11, §13.1, §18.3 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §27 · **Related:** [ADR-0002](adr/ADR-0002-clerk-identity-with-database-memberships.md) · [ADR-0003](adr/ADR-0003-server-side-authorization-with-rls-defense-in-depth.md) · [Auth design](../02-system-design/09-authentication-and-authorization.md) · [Functions & RLS](../02-system-design/03-database-functions-and-rls.md)

## 1. Tenant model

- **Tenant = store.** Each store is an isolated tenant. One deployment and one database serve all stores (a shared schema with a tenant key).
- **Tenant key = `store_id` (UUID).** It appears on every tenant-owned row:

| Table | Tenant column | Why it is on this table |
| --- | --- | --- |
| `stores` | `id` | The tenant itself |
| `store_members`, `store_invitations` | `store_id` | Membership belongs to one store |
| `submissions` | `store_id` | Resolved from the slug at intent time |
| `orders` | `store_id` | PRD §10.4 |
| `order_files` | `store_id` (denormalised) | PRD §10.5: secure filtering without a join |
| `order_events` | `store_id` (denormalised) | PRD §10.7 |
| `audit_events` | `store_id` (nullable for platform-level events) | Filtering and investigations |

- **Platform tables** (`platform_admins`, `rate_limit_counters`, `job_runs`) have no tenant key. Only the server and platform admins use them.

## 2. Identity vs authorisation

| Concern | System | Data |
| --- | --- | --- |
| *Who is this person?* | **Clerk** | Clerk user ID (`user_...`), verified email, session |
| *Which store may they act for, and as what?* | **Our database** | `store_members (store_id, clerk_user_id, role, status)` |
| *Are they a platform admin?* | **Our database** | `platform_admins (clerk_user_id)` |

**Why the database and not Clerk metadata or Clerk Organizations:**

- PRD AUTH-03 requires membership records.
- Every permission check sits next to the data it protects, and the membership can be audited and queried in SQL.
- See [ADR-0002](adr/ADR-0002-clerk-identity-with-database-memberships.md).

> **Rule (PRD §9.3):** a Clerk user ID is **not** a Supabase `auth.uid()`. We never write RLS that assumes Supabase Auth. The only place RLS sees a Clerk identity is the realtime policy. There, Supabase's third-party auth integration exposes it as `auth.jwt()->>'sub'`, and the policy is tested independently (TC-ISO-08).

## 3. Who can access what

### 3.1 Actors and their access paths

| Actor | Authenticated by | Authorised by | Reaches data through |
| --- | --- | --- | --- |
| Customer (anonymous) | — | Slug → store resolved **on the server**; store must be `active` | Public route handlers only. Never Supabase directly, except PUTs to its own signed upload URLs |
| Store owner / operator | Clerk session (verified server-side on every request) | Active `store_members` row + role permission | Services with the secret key, with every query scoped by `store_id`; realtime via RLS |
| Platform admin (P1) | Clerk session | Row in `platform_admins` | Separate `/api/admin/*` services; every action audited |

### 3.2 Roles and permissions

Permission names are the code constants in `src/lib/domain/permissions.ts`.

| Permission | Meaning | Owner | Operator |
| --- | --- | :---: | :---: |
| `orders.read` | List orders; view order detail and history | ✔ | ✔ |
| `orders.update_status` | Change status (including cancel), mark viewed | ✔ | ✔ |
| `files.read` | Preview, download, download-all | ✔ | ✔ |
| `qr.read` | View/download the store QR and poster | ✔ | ✔ (read-only, Workflow §27) |
| `store.update` | Edit profile, logo, availability (pause/resume) | ✔ | ✘ |
| `team.manage` (P1) | Invite, revoke, disable members | ✔ | ✘ |

Platform admin permissions are separate and are **not** granted through store roles: `admin.stores.read`, `admin.stores.suspend`, `admin.orders.lookup`, `admin.audit.read`, `admin.jobs.read`.

### 3.3 Permission matrix (Workflow §27, implementation view)

| Action | Guest customer | Operator | Owner | Platform admin |
| --- | --- | --- | --- | --- |
| View public store page | ✔ | ✔ | ✔ | ✔ |
| Submit order to an **active** store | ✔ | ✔ (as any visitor) | ✔ (as any visitor) | — |
| View own submission receipt | ✔ (same browser session only) | — | — | — |
| List / view orders | ✘ | own store | own store | metadata lookup only (P1) |
| Preview / download files | ✘ | own store | own store | ✘ by default; break-glass procedure only |
| Update order status | ✘ | own store | own store | ✘ (support goes through the store) |
| Edit store profile / availability | ✘ | ✘ | own store | suspend / reactivate only |
| View / download QR | ✘ | own store (read) | own store | — |
| Manage staff (P1) | ✘ | ✘ | own store | — |
| Suspend / reactivate store | ✘ | ✘ | ✘ | ✔ (audited) |
| Access other stores' data | ✘ | ✘ | ✘ | only under the restricted policy in the [support runbook](../06-living-docs/runbooks/store-support-and-suspension.md) |

## 4. Authorisation pipeline

```mermaid
flowchart TB
  R["Incoming dashboard request"] --> P{"proxy: Clerk session cookie present?"}
  P -- no --> SI["Redirect to sign-in or 401"]
  P -- yes --> V["Service: verify session with Clerk SDK"]
  V --> M{"Active membership found?"}
  M -- no --> OB["Pages: redirect to onboarding. APIs: 403 NO_ACTIVE_MEMBERSHIP"]
  M -- yes --> S{"Store suspended and action is store.update?"}
  S -- yes --> F1["403 STORE_SUSPENDED"]
  S -- no --> PERM{"Role has permission?"}
  PERM -- no --> F2["403 FORBIDDEN"]
  PERM -- yes --> Q["Query with store_id = ctx.storeId AND id = requested id"]
  Q --> E{"Row found?"}
  E -- no --> NF["404 NOT_FOUND - same response whether it exists elsewhere or not"]
  E -- yes --> OK["Perform action, write events or audit, respond"]
```

**Rules**

1. **Never trust a client-supplied `store_id`.** The store comes from `ctx.storeId`, resolved from the session. If a request body includes `store_id`, it is ignored (or rejected by the strict Zod schema).
2. **Resource lookups always include the tenant predicate.** For example: `where id = $orderId and store_id = $ctxStoreId`. A file lookup also checks `order_id` (`where id = $fileId and order_id = $orderId and store_id = $ctxStoreId`).
3. **404 for foreign resources.** "It belongs to another store" and "it doesn't exist" are indistinguishable (SEC-11, PRD §16).
4. **403 only for own-tenant permission gaps.** An example is an operator trying to edit the store profile.
5. **Hidden UI is not access control.** Buttons are hidden for UX, and the server enforces regardless (PRD §13.1).
6. **Multi-membership.** The data model allows a user to be in several stores (AUTH-05). The active store is chosen by an `active_store` cookie that is **validated against the user's memberships** on every request. The MVP UI assumes one store per user (DEC-026).

### 4.1 Anonymous (public) pipeline

1. Rate-limit by salted hash of the client IP (and by store for submissions).
2. Look up the slug (`stores.slug`, case-normalised). If unknown → 404 `STORE_NOT_FOUND`, with no hint about similar slugs.
3. Check the store status. `paused` → `STORE_PAUSED`; `suspended` → `STORE_UNAVAILABLE`, a neutral message.
4. All IDs the customer later uses (`submissionId`, upload paths) come from the server. Finalize matches `submissionId` **and** `idempotencyKey`, so a guessed ID alone does nothing.
5. Responses carry only public fields (PRD §11.1): never internal IDs, owner IDs, staff data or storage paths of other orders.

## 5. Defense in depth

| Layer | Control | Protects against |
| --- | --- | --- |
| 1. Service layer | Membership + permission + tenant-scoped queries | Primary enforcement |
| 2. Database functions | SQL functions take `p_store_id` and filter by it; mismatches raise `NOT_FOUND` | Bugs in service code that forget a predicate |
| 3. RLS | Enabled on **all** tables. `anon` has no policies and no grants. `authenticated` has only `SELECT` on `orders` for active members (realtime) | A leaked publishable key; direct PostgREST calls from browsers |
| 4. Function privileges | `EXECUTE` on all RPC functions revoked from `public`, `anon`, `authenticated`; granted only to `service_role` | Anonymous calls to `finalize_submission` etc. through PostgREST |
| 5. Storage | Private bucket; no `storage.objects` policies for `anon`/`authenticated` on `customer-documents` | Direct file listing/reads |
| 6. Signed URLs | Path-scoped; 60–300 s for reads; uploads are write-only with `upsert = false` | Link sharing, replay, overwrites |
| 7. Secrets | Secret key only in server env; build-output scan | Key leakage to browsers |
| 8. Tests | Tenant-isolation suite TC-ISO-01…11 blocks merges | Regressions |

## 6. Realtime scoping (the only browser → database path)

1. Clerk is configured as a **third-party auth provider** in Supabase. Clerk's Supabase integration adds the `role: authenticated` claim to session tokens.
2. The dashboard creates a supabase-js browser client with the publishable key and `accessToken: () => session.getToken()`.
3. It subscribes to `postgres_changes` on `public.orders` with filter `store_id=eq.{ctx.storeId}`.
4. Realtime evaluates the RLS policy `orders_select_active_members` for each change. Non-members receive nothing, **even if they change the filter** (TC-ISO-08).
5. The client uses the event only as a signal and refetches through `GET /api/dashboard/orders` (server-authorised) ([ADR-0006](adr/ADR-0006-realtime-signal-and-refetch.md)).

## 7. Membership lifecycle

| Event | Effect | Mechanism |
| --- | --- | --- |
| Owner completes onboarding | `stores` row + `store_members (role=owner, status=active)` in one transaction | `create_store_with_owner()` |
| Owner invites a staff member (P1) | `store_invitations` row (pending, 7-day expiry) + Clerk invitation email | `teamService.invite()` |
| Invitee signs in and accepts | Verified email must match the invitation → `store_members (role=operator, status=active)` | `teamService.acceptInvitation()` |
| Owner disables a member (P1) | `status=disabled`; takes effect on that member's next request, and their realtime is cut by RLS | `teamService.setMemberStatus()` |
| Clerk user deleted | All memberships of that user set `disabled`; audit event | Clerk webhook `user.deleted` |
| Store suspended by admin | New submissions blocked; profile edits blocked; existing orders still readable and processable (DEC-038) | `adminService.suspendStore()` |

The `invited` value of `store_members.status` (PRD §10.2) is kept for compatibility. In the MVP, invitations live in `store_invitations`, and a membership row is created only when an invitation is accepted.

## 8. Anti-patterns (rejected in code review)

| Anti-pattern | Why it is dangerous |
| --- | --- |
| `select * from orders where id = $1` without `store_id` | Cross-tenant read if the ID leaks |
| Accepting `storeId` in a request body or query string as authority | PRD §6.2 / §11.3 violation |
| Returning 403 for another store's order ID | Confirms the order exists |
| Creating signed URLs before checking membership | Leaks documents |
| Using the browser Supabase client for writes | Bypasses service-layer rules |
| `NEXT_PUBLIC_` prefix on any secret | Ships the secret to every visitor |
| Logging signed URLs or full phone numbers | PRIV-04 |

## 9. Verification

| Check | Test IDs |
| --- | --- |
| Cross-store list/detail/files/status | TC-ISO-01 … TC-ISO-05 |
| Client-state tampering on public submission | TC-ISO-06 |
| Anonymous key cannot read tables or storage | TC-ISO-07 |
| Realtime does not leak across stores | TC-ISO-08 |
| Role and membership-status enforcement (P1) | TC-ISO-09 |
| Admin endpoints closed to non-admins (P1) | TC-ISO-10 |
| File/order mismatch within a store | TC-ISO-11 |

The full test definitions are in [testing strategy](../02-system-design/17-testing-strategy.md).
