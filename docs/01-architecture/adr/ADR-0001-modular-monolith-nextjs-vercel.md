# ADR-0001: Modular monolith — one Next.js application on Vercel

> **Status:** Accepted · **Version:** 1.0 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../../QR_Xerox_Store_Automation_PRD.md) §9.1–§9.2, §19 · **Related:** [Container view](../03-container-view.md) · [Deployment & environments](../08-deployment-and-environments.md)

## Context

- The PRD fixes the stack: Next.js (App Router), TypeScript, Tailwind, shadcn/ui, Clerk, Supabase. It also mandates *"Start with one modular Next.js application. Do not introduce microservices for the MVP. Do not add Redis unless a measured need appears."* (PRD §9.2).
- One full-time developer builds and operates the system ([DEC-015](../../06-living-docs/decision-log.md)).
- The workload is small: a pilot of 3–5 stores and a few hundred orders a day. It is spiky (college rush hours) and I/O-bound (uploads go to storage).
- Hosting must be HTTPS, low-ops and have preview environments.

## Options considered

| Option | Pros | Cons |
| --- | --- | --- |
| **A. One Next.js app (route groups + service layer) on Vercel** | One repo, one deploy, shared types and Zod schemas end-to-end; preview deploys per PR; managed TLS and CDN; built-in cron | Serverless limits (4.5 MB payloads, duration caps); vendor coupling |
| B. Next.js frontend + separate API service (Express/NestJS) on a VM/container | No serverless payload limits; long-running processes possible | Two deploys, two codebases, server maintenance and patching for a solo developer; CORS/auth between tiers |
| C. Serverless microservices (separate functions per domain) | Independent scaling | Explicitly rejected by the PRD; distributed debugging; overkill |

## Decision

**Option A.** Build a single Next.js App Router application, organised as a modular monolith:

- **Route groups by audience:** `(marketing)`, `(public)`, `(auth)`, `(dashboard)`, `(admin)`, plus `api/*`.
- **Layers:** a `server-only` **service layer** holds all business logic and authorisation; route handlers, server actions and server components are thin adapters ([component view](../04-component-view.md)).
- **Hosting:** Vercel **Pro** in production (commercial use, hourly cron), functions pinned to region **`bom1`**, Node.js runtime.
- **Managed services:** Supabase (Postgres, Storage, Realtime) in `ap-south-1`; Clerk; Sentry.
- **No** separate API server, microservices, Redis, message queues or worker fleet in the MVP.

## Consequences

**Positive**

- The smallest possible operational surface for one person. No servers to patch.
- Type-safe contracts from database types to UI, with no API client generation.
- Preview deployments give a staging environment per PR.

**Negative / constraints accepted**

- The 4.5 MB function payload cap means file bytes must never pass through functions. This drives [ADR-0004](ADR-0004-direct-to-storage-signed-uploads.md) and [ADR-0007](ADR-0007-downloads-preview-and-client-side-zip.md).
- Function duration limits force time-boxed batch work in jobs ([ADR-0010](ADR-0010-scheduled-jobs-vercel-cron.md)).
- Coupling to Vercel. Mitigation: standard Next.js with no proprietary APIs beyond cron configuration and `@vercel/functions` helpers, so the app can be self-hosted on Node if needed.
- The paid plan is required for production (cost in the [budget](../../04-plan/07-resources-tools-and-budget.md)).

**Follow-ups**

- Pin versions in Phase 0 (P0-T02) and record them in the [tech stack register](../../06-living-docs/tech-stack-register.md).
- Revisit when a measured need appears; see the [scale path](../10-performance-scalability-and-limits.md#5-scale-path-when-then-what).
