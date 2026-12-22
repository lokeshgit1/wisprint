# ADR-0003: Server-side authorisation with RLS as defense in depth

> **Status:** Accepted · **Version:** 1.0 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../../QR_Xerox_Store_Automation_PRD.md) §9.3, §13.1, §18.3 · **Related:** [Multi-tenancy & access control](../05-multi-tenancy-and-access-control.md) · [Functions & RLS](../../02-system-design/03-database-functions-and-rls.md)

## Context

- PRD §9.3 recommends a specific pattern:
  - authenticate with Clerk on the Next.js server
  - resolve membership from the database
  - authorise the action against it
  - perform privileged operations server-side
  - never send the Supabase service-role key to the browser
- PRD §9.3 also warns: *"Do not write RLS policies assuming `auth.uid()` represents a Clerk user unless Supabase JWT integration has been explicitly configured and tested."*
- The browser holds the publishable (anon) key for realtime, so anything that key can reach must be locked down.
- Dashboard realtime (RT-04) needs tenant-scoped delivery from the database to the browser.

## Options considered

| Option | Pros | Cons |
| --- | --- | --- |
| **A. Server-side authorisation + RLS enabled everywhere as a backstop; one narrow RLS policy for realtime** | Simple, testable primary enforcement in TypeScript; a leaked publishable key yields nothing; realtime still tenant-scoped | Two layers to keep consistent; the service key bypasses RLS, so service code must always scope queries |
| B. RLS-first: browser queries Supabase directly with the Clerk JWT for everything | Database enforces everything; less server code | Every table and operation needs perfect policies; file signing and validation still need a server; more attack surface; harder to test; contradicts the PRD's recommended MVP approach |
| C. Server-only with RLS disabled | Simplest | The publishable key in the browser could read every table via PostgREST: unacceptable |

## Decision

**Option A.**

1. **Primary enforcement in the service layer.**
   - Every protected operation calls `getAuthContext()`, which verifies the Clerk session and resolves the active membership.
   - It then checks a permission and runs **store-scoped** queries, or SQL functions that take `p_store_id` and filter by it.
2. **RLS enabled on every table** in `public`.
   - No policies and no grants for `anon`.
   - Default privileges for `anon`/`authenticated` revoked on tables, sequences and functions.
3. **One `authenticated` policy:** `SELECT` on `orders` where `private.is_active_store_member(store_id)`.
   - It exists only so Supabase Realtime can deliver tenant-scoped change events.
   - Identity comes from Clerk via Supabase third-party auth (`auth.jwt()->>'sub'`).
4. **`EXECUTE` on every RPC function** is revoked from `public`, `anon` and `authenticated` and granted to `service_role` only.
5. **Storage:** `customer-documents` is private with no `storage.objects` policies for `anon`/`authenticated`. Access goes only through server-issued signed URLs.
6. **Secret key** lives only in server env (`server-only` modules); a CI scan checks build output for leaks.

## Consequences

**Positive**

- Meets PRD §9.3 exactly while still providing realtime.
- RLS acts as a safety net against service-layer bugs and leaked browser keys.

**Negative**

- Service code bypasses RLS. A forgotten predicate would not be caught by RLS. Mitigations:
  - SQL functions take `p_store_id`
  - repository helpers require a `storeId` argument
  - code-review checklist
  - the tenant-isolation suite TC-ISO-01…11 runs on every PR
- The realtime policy depends on the Clerk ↔ Supabase third-party auth integration. It is tested in isolation (TC-ISO-08) and validated by spike P5-T03.

**Follow-ups**

- RLS and grants are written as migrations (P1-T05; realtime policy in P5-T02).
- The tests use SQL-level role simulation (`set local role authenticated` + JWT claims) ([testing strategy](../../02-system-design/17-testing-strategy.md)).
