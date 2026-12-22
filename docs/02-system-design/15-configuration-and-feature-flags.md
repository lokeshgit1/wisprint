# Configuration and Feature Flags

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §7, §10.9, §12, §14, §19 · **Related:** [Deployment & environments](../01-architecture/08-deployment-and-environments.md) · [Environments & secrets register](../06-living-docs/environments-and-secrets-register.md) · [Decision log](../06-living-docs/decision-log.md) · [Open questions](../06-living-docs/open-questions.md)

This document is the **single home of canonical values**. Every other document links here instead of restating a number. When a value changes:
- update this table and `src/lib/constants.ts` (or the environment)
- record a DEC entry if the change is product-facing

## 1. Principles

1. **Code constants for product rules** (limits, TTLs, retention, page size) in `src/lib/constants.ts`. They are typed, reviewed and visible in diffs.
2. **Environment variables for secrets, endpoints and operational switches.** They are validated at startup by `src/server/infra/env.ts`; the app refuses to boot when one is invalid.
3. **Database data never holds configuration** in the MVP. Per-store settings such as limits are BL-031.
4. **Retention durations are passed into SQL functions as parameters** from the constants, so SQL holds no copies ([functions & RLS](03-database-functions-and-rls.md#1-rules-for-every-function)).
5. **Labels:** "PRD" = from the source documents; "proposed (OQ-nnn)" = default awaiting confirmation; "verify" = vendor-defined, check at Phase 0.

## 2. Sources of configuration

| Kind | Lives in | Changed by | Example |
| --- | --- | --- | --- |
| Product constants | `src/lib/constants.ts` | PR + deploy | `MAX_FILES_PER_ORDER = 10` |
| Secrets and endpoints | Vercel env (per scope), `.env.local` (local) | Vercel dashboard or CLI + redeploy | `SUPABASE_SECRET_KEY` |
| Operational switches | Vercel env | Dashboard + redeploy | `RETENTION_JOBS_ENABLED` |
| Feature flags | Vercel env | Dashboard + redeploy | `FEATURE_TEAM` |
| Platform settings | Vendor dashboards and migrations | Checklist (§7) | Clerk session lifetime, bucket limits |

## 3. Canonical values

### 3.1 Submission and files

| Constant | Value | Source | Enforced in |
| --- | --- | --- | --- |
| `MAX_FILES_PER_ORDER` | 10 | PRD §7.4 (OQ-016) | Client, intent, finalize, DB check |
| `MAX_FILE_BYTES` | 20 MB = 20,971,520 | PRD §7.4 (OQ-016) | Client, intent, bucket, finalize, DB check |
| `MAX_ORDER_BYTES` | 50 MB = 52,428,800 | PRD §7.4 (OQ-016) | Client, intent, finalize, DB check |
| `ALLOWED_FILE_TYPES` | `application/pdf` (`.pdf`), `image/jpeg` (`.jpg`, `.jpeg`), `image/png` (`.png`) | PRD §12.1 | All layers + magic bytes |
| HEIC/HEIF | Rejected with a specific message | proposed (OQ-013, DEC-036) | Client, intent, verification |
| `CUSTOMER_NAME_LENGTH` | 2–60 characters | proposed (OQ-015) | Schemas, DB check |
| `INSTRUCTIONS_MAX` | 500 characters | proposed (OQ-015) | Schemas, DB check |
| `COPIES_RANGE` | 1–99, default 1 | proposed (OQ-015) | Schemas, DB check |
| Print mode / sides | `bw` \| `colour` \| `unspecified`; `single` \| `double` \| `unspecified` | PRD §7.5 | Schemas, DB check |
| `CANCEL_REASON_MAX` | 200 characters | proposed (OQ-017) | Schemas, DB check |
| Store name / address | 2–80 / 5–300 characters | proposed | Schemas, DB check |
| Phone | Indian; stored E.164 `+91XXXXXXXXXX`; customer = mobile (6–9 start) | PRD §7.4 | [Phone rules](11-validation-and-error-handling.md#3-phone-normalisation) |
| `PRIVACY_NOTICE_VERSION` | `2027-01` (bump when the notice text changes) | proposed (OQ-007) | Intent schema |
| `UPLOAD_CONCURRENCY` | 2 files | design | Upload manager |
| `UPLOAD_RETRY_DELAYS_MS` | 1,000 / 3,000 / 9,000 (±20 % jitter) | design | Upload manager |
| `UPLOAD_STALL_TIMEOUT_MS` | 60,000 | design | Upload manager |
| `VERIFY_CONCURRENCY` | 4 files | design | Finalize |
| Signed upload URL validity | 2 h | Supabase (verify) | Storage |
| `SUBMISSION_EXPIRES_HOURS` | 2 | design (ADR-0005) | Intent |
| `SUBMISSION_ABANDON_MINUTES` | 180 (finalize allowed until then) | design | Finalize, cron |
| `PREVIEW_URL_TTL_S` | 300 | design (ADR-0007) | Files service |
| `DOWNLOAD_URL_TTL_S` | 60 | design (ADR-0007) | Files service |
| `DOWNLOAD_ALL_URL_TTL_S` | 300 | design (ADR-0007) | Files service |

### 3.2 Identifiers

| Item | Value | Source |
| --- | --- | --- |
| Order reference | `XR-` + 6 characters of `0123456789ABCDEFGHJKMNPQRSTVWXYZ`; regex `^XR-[0-9A-HJKMNP-TV-Z]{6}$`; ≤ 5 retries | proposed (OQ-011, DEC-029) |
| Store slug | `slugifyStoreName(name)` (ASCII, ≤ 40, `store` if < 3) + `-` + 4 characters of `0123456789abcdefghjkmnpqrstvwxyz`; immutable | DEC-030 |
| Slug lookup pattern | `^[a-z0-9-]{3,60}$` | design |
| Invitation token | 32 random bytes, base64url; SHA-256 stored; 7-day expiry | design (P1) |

### 3.3 Retention and jobs

| Constant | Value | Source |
| --- | --- | --- |
| `RETENTION_COMPLETED_HOURS` | 72 | PRD §10.9 (OQ-001) |
| `RETENTION_CANCELLED_HOURS` | 24 | proposed (OQ-002) |
| `RETENTION_ACTIVE_CAP_HOURS` | 168 (7 days) | proposed (OQ-003, DEC-021) |
| Abandoned submission cleanup | 3 h after intent | design |
| Submission rows kept | 7 days | design |
| `PII_SCRUB_DAYS` | 90 | proposed (OQ-004) |
| `AUDIT_RETENTION_DAYS` | 365 | proposed (OQ-005) |
| Job-run rows kept | 90 days | design |
| Rate-limit rows kept | 24 h | design |
| `DELETE_MAX_ATTEMPTS` | 5 | design (ADR-0010) |
| `CLAIM_LEASE_S` | 600 | design |
| Claim batch / storage chunk | 500 / 100 | design (ADR-0010) |
| Cron schedule / time budget / `maxDuration` | Hourly `0 * * * *` / 45 s / 60 s | design (verify plan limits) |

### 3.4 Rate limits (proposed, OQ-020)

| Scope | Window | Max | Env override |
| --- | --- | --- | --- |
| Store lookup per IP | 60 s | 60 | `RATE_LIMIT_LOOKUP_PER_IP` |
| New submissions per IP | 600 s | 10 | `RATE_LIMIT_INTENT_PER_IP` |
| New submissions per store | 3,600 s | 300 | `RATE_LIMIT_INTENT_PER_STORE` |
| Finalize per IP | 600 s | 20 | `RATE_LIMIT_FINALIZE_PER_IP` |
| Invitations per store (P1) | 86,400 s | 20 | — |
| Admin lookups per admin (P1) | 3,600 s | 60 | — |
| Abuse warning threshold | 5× max within 1 h | — | — |

### 3.5 Dashboard and realtime

| Constant | Value | Source |
| --- | --- | --- |
| `ORDERS_PAGE_SIZE` | 25 (max 50), keyset on `(submitted_at desc, id desc)` | design |
| Default store timezone | `Asia/Kolkata` | design |
| `REALTIME_DEBOUNCE_MS` | 500 | ADR-0006 |
| `POLL_FALLBACK_MS` | 30,000 (10,000 if spike P5-T03 fails) | ADR-0006 |
| `STALE_REFETCH_MS` | 300,000 | design |
| `TOKEN_REFRESH_MS` | 50,000 (only if P5-T03 shows it is needed) | design |
| `SEEN_BATCH_MS` / max IDs | 1,000 / 50 | design |
| Sound default | Off until enabled per device | proposed (OQ-028) |

### 3.6 QR and poster

| Item | Value |
| --- | --- |
| QR content | `${NEXT_PUBLIC_APP_URL}/s/{slug}` (production domain only) |
| Error correction / quiet zone | Q / 4 modules |
| PNG sizes | 512, 1,024, 2,048 px (default 2,048) |
| Poster sizes | A4 (QR ≥ 9 cm), A5 (QR ≥ 6 cm) |

### 3.7 Targets and budgets

| Item | Value | Source |
| --- | --- | --- |
| Successful submissions | ≥ 95 % | PRD §3.3 |
| New order visible on dashboard | p50 ≤ 5 s; p95 ≤ 35 s | PRD §3.3 + polling fallback |
| `/s/[slug]` LCP (mid-range Android, 4G) | ≤ 2.5 s | NFR-01 |
| `/s/[slug]` JS (gzip) | ≤ 150 KB | NFR-01 |
| Server TTFB (public pages) | ≤ 600 ms | NFR-01 |
| Pilot size | 3–5 stores | PRD §20 |
| Hosting | Vercel `bom1`; Supabase `ap-south-1`; Pro plans in production | proposed (OQ-030) |

## 4. Environment variables

Values are **never** written in documentation or committed. The [secrets register](../06-living-docs/environments-and-secrets-register.md) tracks where each one is set.

| Variable | Scope | Required in | Purpose | PRD name |
| --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | public | all | Canonical origin, e.g. `https://<prod-domain>`; QR content | same |
| `APP_ENV` | server | all | `local` \| `staging` \| `production` | — |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | public | all | Clerk frontend | same |
| `CLERK_SECRET_KEY` | server | all | Clerk backend | same |
| `CLERK_WEBHOOK_SIGNING_SECRET` | server | staging, prod | Webhook verification | `CLERK_WEBHOOK_SECRET` |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` / `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | public | all | `/sign-in`, `/sign-up` | — |
| `NEXT_PUBLIC_SUPABASE_URL` | public | all | Supabase project URL | same |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | public | all | Realtime client (safe only with RLS) | `NEXT_PUBLIC_SUPABASE_ANON_KEY` (DEC-027) |
| `SUPABASE_SECRET_KEY` | **server** | all | Service layer | `SUPABASE_SERVICE_ROLE_KEY` (DEC-027) |
| `CRON_SECRET` | **server** | all (≥ 32 characters) | Cron route bearer | — |
| `IP_HASH_SALT` | **server** | all (≥ 32 characters) | IP hashing | — |
| `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` | server / public | staging, prod | Error monitoring | `ERROR_MONITORING_DSN` |
| `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | build (CI) | staging, prod | Source-map upload | — |
| `RATE_LIMIT_*` (four overrides, §3.4) | server | optional | Tuning without code change | — |
| `RETENTION_JOBS_ENABLED` | server | optional (default `true`) | Incident switch for the cron job | — |
| `FEATURE_*` (§5) | server | optional | Feature flags | — |

`NEXT_PUBLIC_*` variables are inlined into browser bundles at build time. Only the variables marked public above may carry the prefix (SEC-06). Supabase's legacy key names are accepted as aliases only if the project lacks the new keys (verify at P0-T07).

## 5. Feature flags

Flags are plain server-side booleans, read in server components and route handlers and passed to client components as props. They are **not** a runtime experimentation system.

| Flag | Gates | Default local / staging | Default production | Turn on when |
| --- | --- | --- | --- | --- |
| `FEATURE_PRINT_PREFERENCES` | Preferences + instructions on the upload form (UP-10, UP-11) | on | on after Phase 3 sign-off | P3-T04 done |
| `FEATURE_POSTER` | Poster page and link (QR-05) | on | on after Phase 2 sign-off | P2-T11 done |
| `FEATURE_REALTIME` | Realtime subscription; off = polling every 10 s | on | on (off only if spike P5-T03 fails) | P5-T04 done |
| `FEATURE_TEAM` | Team page, invitations (TEAM-*) | on after P6-T05 | off until the Phase 6 exit | Phase 6 done |
| `FEATURE_ADMIN` | `/admin` and `/api/admin` (ADM-*) | on after P6-T06 | off until the Phase 6 exit | Phase 6 done |

When a flag is off:
- its pages return 404
- its APIs return 404
- its navigation items are hidden

Tests run with every flag on, plus one smoke run with production defaults.

## 6. Startup validation

`src/server/infra/env.ts` parses `process.env` with Zod at module load:

| Rule | Failure |
| --- | --- |
| Required variables present and non-empty | Throw: the build or boot fails with the variable **name** (never the value) |
| `NEXT_PUBLIC_APP_URL` is a valid URL; in production it is `https`, and its host is neither `localhost` nor `*.vercel.app` | Throw (DEC-025) |
| `CRON_SECRET`, `IP_HASH_SALT` ≥ 32 characters | Throw |
| `SUPABASE_SECRET_KEY` does not appear in any `NEXT_PUBLIC_*` variable | Throw |
| `APP_ENV=production` while `NEXT_PUBLIC_SUPABASE_URL` points to the staging project (compared with a known staging ref) | Throw |
| Feature flag values in `{true, false}` | Throw |

## 7. Platform settings outside the code

These settings cannot live in the repository. Each environment's state is tracked in the [environments register](../06-living-docs/environments-and-secrets-register.md).

| Platform | Settings to apply and verify |
| --- | --- |
| Clerk | Instance per environment; email-code and Google sign-in; session lifetime and inactivity timeout; paths; Supabase integration (role claim); webhook endpoint + `user.updated`/`user.deleted`; production domain DNS records; bot protection |
| Supabase | Region `ap-south-1`; plan; third-party auth → Clerk; publishable and secret keys; Realtime enabled; daily backups (PITR optional); network restrictions off (serverless); email auth **disabled** (we do not use Supabase Auth) |
| Vercel | Region `bom1` (`vercel.json`); env vars per scope; cron (`vercel.json`); domains; Node.js LTS; preview deployment protection with an automation bypass for E2E |
| Sentry | Projects (frontend and backend, or one); server-side data scrubbing on; IP collection off; cron monitor `retention-hourly`; alert rules AL-02/AL-03/AL-04 |
| Uptime monitor | `GET /api/health` every 5 min from at least 2 regions; alert contacts (AL-01) |
| Registrar | Auto-renew, transfer lock, 2FA (AL-08) |

## 8. Changing a value

1. Product-facing change (limits, retention, IDs): add or update a DEC entry, answer the related OQ, and update §3 and `constants.ts` in the same PR.
2. Copy that mentions the value (for example "up to 10 files") comes from the constant through interpolation, never a hard-coded string ([microcopy](../03-design/10-content-and-microcopy.md)).
3. Database checks that mirror a constant need a migration. Example: the `file_count between 1 and 10` checks.
4. Note the change in `CHANGELOG.md`.
