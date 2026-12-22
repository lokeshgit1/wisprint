# ADR-0009: Rate limiting with Postgres counters (no Redis)

> **Status:** Accepted · **Version:** 1.0 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../../QR_Xerox_Store_Automation_PRD.md) §9.2, §13.3, §13.5 · **Related:** [Rate limiting & abuse design](../../02-system-design/13-rate-limiting-and-abuse.md) · [ADR-0001](ADR-0001-modular-monolith-nextjs-vercel.md)

## Context

- PRD §13.3: "Rate-limit public upload endpoints" (SEC-08) and "avoid allowing anonymous users to enumerate orders or stores".
- PRD §9.2: "Do not add Redis unless a measured need appears."
- Serverless instances share no memory, so in-process counters do not work.
- Many students can sit behind **one college Wi-Fi IP**. Limits must not block a busy counter ([OQ-020](../../06-living-docs/open-questions.md)).

## Options considered

| Option | Pros | Cons |
| --- | --- | --- |
| **A. Fixed-window counters in Postgres via an atomic SQL function** | No new vendor; transactional; simple to inspect and test | One extra DB write per public request; burst at window edges |
| B. Managed Redis (e.g. Upstash) with sliding windows | Precise, fast | New vendor and secret; contradicts the PRD principle without a measured need |
| C. Vercel Firewall rules only | No code; stops traffic at the edge | Plan-dependent; coarse (no per-store keys); not testable locally |
| D. In-memory per instance | Zero cost | Ineffective across instances; resets on cold start |

## Decision

**Option A**, with C as an optional outer layer for production if abuse appears.

- **Table:** `rate_limit_counters (key text, window_start timestamptz, count int, primary key (key, window_start))`.
- **Function:** `rate_limit_hit(p_key text, p_window_seconds int, p_max int) returns (r_allowed boolean, r_count int, r_retry_after_seconds int)`. It computes `window_start = to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds)`, then `insert … on conflict (key, window_start) do update set count = rate_limit_counters.count + 1 returning count`. Only `service_role` may execute it. Full SQL: [functions & RLS](../../02-system-design/03-database-functions-and-rls.md#61-rate_limit_hit-fixed-window).
- **Keys:** `{scope}:{subject}` where the subject is a salted SHA-256 of the client IP (truncated to 16 hex characters) or a store ID. Examples: `lookup:ip:3f9a…`, `intent:ip:3f9a…`, `intent:store:<uuid>`, `finalize:ip:3f9a…`.
- **Limits** (proposed defaults; [config](../../02-system-design/15-configuration-and-feature-flags.md)):
  - store lookup: 60/min per IP
  - intent: 10 per 10 min per IP **and** 300 per hour per store
  - finalize: 20 per 10 min per IP
- **Response when exceeded:** `429 RATE_LIMITED` with a `Retry-After` header and friendly copy.
- **Failure mode:** if the rate-limit call itself errors, **fail open** (log a warning). Size and count limits still apply, and availability matters more for the MVP.
- **Housekeeping:** hourly GC deletes windows older than 24 h ([ADR-0010](ADR-0010-scheduled-jobs-vercel-cron.md)).
- **Abuse signal:** when a key exceeds 5× its limit within an hour, emit a Sentry warning (alert AL-05).

## Consequences

**Positive**

- Meets SEC-08 with no new infrastructure.
- Per-store limits protect a single shop from floods even across many IPs.

**Negative**

- Adds about 1 write per public request (negligible at pilot scale).
- Fixed windows allow up to 2× bursts at window boundaries (acceptable).
- The shared-IP risk is mitigated by generous per-IP limits plus the per-store cap.

**Revisit when**

- the table becomes a hotspot (sustained > 50 writes/s), or
- abuse needs edge blocking.

In either case, move to Vercel Firewall rules or a managed Redis with a superseding ADR.
