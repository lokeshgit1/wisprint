# ADR-0011: Data access with supabase-js and transactional SQL functions

> **Status:** Accepted · **Version:** 1.0 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../../QR_Xerox_Store_Automation_PRD.md) §6.3, §9.1, §11.2 (step 7), §11.7, §15 (Maintainability) · **Related:** [Database schema](../../02-system-design/02-database-schema.md) · [Functions & RLS](../../02-system-design/03-database-functions-and-rls.md) · [ADR-0003](ADR-0003-server-side-authorization-with-rls-defense-in-depth.md)

## Context

- PRD §15 asks for "typed database access".
- Writes must be atomic:
  - order + files + event created "transactionally where possible" (§11.2)
  - a status update and its event written together, with concurrent updates never silently overwriting (§6.3, §11.7)
  - store + owner membership created together (§10.2)
- Serverless functions open many short-lived connections. Direct Postgres connections need a pooler and careful client reuse.
- One developer maintains the code. One schema source of truth is preferable.

## Options considered

| Option | Pros | Cons |
| --- | --- | --- |
| **A. supabase-js (PostgREST) with generated types for reads and simple writes; SQL functions called via `.rpc()` for every multi-row or concurrency-sensitive write** | No connection pooling to manage; schema defined once in SQL migrations; transactions inside functions; works on serverless | Some business logic lives in SQL; PostgREST query builder is less expressive than SQL for complex reads |
| B. ORM (Drizzle/Prisma) over a pooled direct connection | Rich TypeScript queries and transactions | Pooler configuration on serverless; second schema definition to keep in sync; heavier cold starts (Prisma) |
| C. Raw `pg` client | Full SQL power | Manual typing; connection management |

## Decision

**Option A.**

- **Client:** a single server-side `supabaseAdmin` client (secret key), typed with `Database` from `supabase gen types typescript`, created in `src/server/infra/supabaseAdmin.ts` (`server-only`).
- **Reads:** explicit column lists; every tenant query includes `.eq('store_id', ctx.storeId)`; keyset pagination via `.lt()` on `(submitted_at, id)` (see the [API spec](../../02-system-design/04-api-specification.md)). Complex reads (dashboard stats) are SQL functions returning typed rows.
- **Writes:** SQL functions own every write that touches more than one row or depends on current state:

| Function | Purpose |
| --- | --- |
| `create_store_with_owner` | Store + owner membership, slug retry |
| `finalize_submission` | Order + files + event + submission state, order-number retry |
| `transition_order_status` | Expected-status check, update, event, retention expiry |
| `mark_order_viewed` / `mark_orders_listed` | Idempotent first-view / first-listed timestamps |
| `rate_limit_hit` | Atomic counter |
| `claim_expired_files` | `SKIP LOCKED` batch claim |
| `store_dashboard_stats` | Timezone-aware counts |
| `accept_store_invitation` (P1) | Invitation → membership |

- **Function hygiene:**
  - `SECURITY INVOKER` (called by `service_role`)
  - `SET search_path = ''` with fully qualified names
  - each function takes `p_store_id` where tenant data is involved and filters by it
  - raises typed errors using `RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = '<APP_ERROR_CODE>'`, mapped to `AppError` in TypeScript
- **Privileges:** `REVOKE EXECUTE … FROM public, anon, authenticated; GRANT EXECUTE … TO service_role` for every function. Default privileges are altered so new functions start closed.
- **Types:** regenerated after each migration and committed. CI fails on a stale diff.

## Consequences

**Positive**

- Atomicity and concurrency control where it matters, with no pooler.
- One schema source.
- Typed results end-to-end.

**Negative**

- SQL functions need integration tests (they cannot be unit-tested in TypeScript). They are covered by TC-INT-02, 04, 06, 09, 10, 12, 14.
- Errors cross the PostgREST boundary as strings. They are mapped centrally ([error handling](../../02-system-design/11-validation-and-error-handling.md)).

**Revisit when**

- reporting needs complex SQL that PostgREST cannot express (add read-only SQL functions or views first), or
- a team grows and prefers an ORM.
