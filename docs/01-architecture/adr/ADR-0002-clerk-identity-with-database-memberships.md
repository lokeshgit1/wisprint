# ADR-0002: Clerk for identity; database tables for memberships and roles

> **Status:** Accepted · **Version:** 1.0 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../../QR_Xerox_Store_Automation_PRD.md) §4, §7.1 (AUTH-01…06), §9.3, §10.2 · **Related:** [Multi-tenancy & access control](../05-multi-tenancy-and-access-control.md) · [Auth design](../../02-system-design/09-authentication-and-authorization.md)

## Context

- Clerk is mandated for store-owner and staff authentication (AUTH-01, DEC-013).
- AUTH-03 requires associating "a Clerk user ID with a store membership record".
- AUTH-05 and AUTH-06 (P1) require multiple members per store and distinct owner/operator roles.
- Platform admins must be "separate from ordinary store-owner permissions and logged" (PRD §8.3).
- Every order/file query must be filtered by the caller's store. Ideally the authorisation data can be joined to the data it protects, in SQL.

## Options considered

| Option | Pros | Cons |
| --- | --- | --- |
| **A. Clerk users + `store_members` / `platform_admins` tables in Postgres** | Authorisation next to the data; SQL joins in services, SQL functions and RLS; auditable; vendor-neutral | Invitation flow is ours to build (P1); a webhook is needed to react to deleted users |
| B. Clerk Organizations (organisation = store, built-in roles and invitations) | Ready-made invitation and org-switcher UI | Tenancy lives outside our DB, so it must be synced or read from JWT claims for every check; harder RLS; extra billing dimension; ties the data model to Clerk's org model |
| C. Roles in Clerk `publicMetadata` | Quick for a single store | Not relational; no multi-store; easy to drift; still needs a DB link to stores |

## Decision

**Option A.**

- **Clerk** authenticates owners, operators and admins (sign-up, sign-in, sessions, sign-out). Customers never use Clerk (DEC-004).
- **`store_members (store_id, clerk_user_id, role ∈ {owner, operator}, status ∈ {active, invited, disabled})`**, unique on `(store_id, clerk_user_id)`, is the only source of store authorisation.
- The **owner membership** is created atomically with the store by `create_store_with_owner()`.
- **`platform_admins (clerk_user_id)`** marks platform administrators. It is managed by SQL migration/runbook, never through the UI.
- **Invitations (P1):** a `store_invitations` row (hashed token, email, role, expiry), plus a Clerk invitation email whose redirect lands on `/invite/[token]`. Acceptance requires the signed-in user's **verified email** to match.
- **Webhooks:** `user.deleted` disables all memberships of that user; `user.updated` refreshes the cached email/display name in `store_members`. Signatures are verified.

## Consequences

**Positive**

- Every authorisation check is a SQL lookup on our own data, tested by the tenant-isolation suite.
- The schema already supports multi-member and multi-store (AUTH-05) even though the MVP UI assumes one store per owner (DEC-026).

**Negative**

- The invitation UI and flow must be built (Phase 6, optional).
- Email/name snapshots in `store_members` can lag behind Clerk until the webhook arrives. They are display-only, never used for authorisation.

**Follow-ups**

- Configure the Clerk development instance in P0-T08 and the production instance in P7-T02.
- Sign-in methods are decided in [OQ-023](../../06-living-docs/open-questions.md).
