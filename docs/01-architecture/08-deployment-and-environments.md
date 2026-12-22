# Deployment and Environments

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §19 · **Related:** [Release & deployment plan](../04-plan/09-release-and-deployment-plan.md) · [Environments & secrets register](../06-living-docs/environments-and-secrets-register.md) · [Configuration](../02-system-design/15-configuration-and-feature-flags.md) · [ADR-0001](adr/ADR-0001-modular-monolith-nextjs-vercel.md)

## 1. Environment matrix

| Aspect | Local | Staging | Production |
| --- | --- | --- | --- |
| Purpose | Development, unit + integration tests | Integration, E2E, demos, pilot rehearsal | Real stores and customers |
| App host | `localhost:3000` (`next dev`) | Vercel **Preview** deployments (every PR) + a stable staging alias | Vercel **Production** (`main` branch) |
| URL | `http://localhost:3000` | `https://staging.<prod-domain>` (alias), plus per-PR preview URLs | `https://<prod-domain>` |
| Database + storage | Supabase CLI local stack (Docker) | Supabase project **qrx-staging** (Mumbai) | Supabase project **qrx-prod** (Mumbai) |
| Identity | Clerk **development** instance | Same Clerk development instance (separate test users) | Clerk **production** instance on the production domain |
| Cron | Manual: `curl` with `CRON_SECRET` | Manual or scripted trigger (Vercel Cron runs only on production deployments; verify at Phase 0) | Vercel Cron, hourly |
| Error monitoring | Off (console) | Sentry, environment `staging` | Sentry, environment `production` |
| Test data | Seed script (two stores, owners A/B) | Seeded test stores; no real customer data | Real data only |
| Who has access | Developer | Developer | Developer (production access logged, 2FA everywhere) |

PRD §19 rule: *"Use separate Clerk and Supabase projects or environments for staging and production."* Staging and production never share a database, a bucket or secrets.

## 2. Hosting topology

```mermaid
flowchart LR
  DNS["DNS - prod-domain, staging subdomain"] --> VE["Vercel edge network"]
  VE --> FN["Vercel functions - region bom1"]
  VE --> STATIC["Static assets on Vercel CDN"]
  FN -->|secret key| SPROD["Supabase qrx-prod - ap-south-1"]
  FN -->|session verification| CLERKP["Clerk production instance"]
  CRONP["Vercel Cron hourly"] --> FN
  FN --> SENTRY["Sentry"]
  UPT["Uptime monitor"] -->|GET api health| VE
```

| Setting | Value |
| --- | --- |
| Vercel plan | **Pro** for production (Hobby is limited to non-commercial use and daily cron). Verify at Phase 0 |
| Function region | `bom1` (set in `vercel.json` `regions`) |
| Supabase plan | **Pro** for production (Free projects pause after inactivity). Staging may run on Free if pausing is acceptable |
| Supabase region | `ap-south-1` (Mumbai) for both projects |
| Node.js version | Current LTS pinned in `package.json` `engines` and Vercel settings |
| Package manager | pnpm, lockfile committed |

## 3. Domains and DNS

| Record | Purpose |
| --- | --- |
| `<prod-domain>` → Vercel | Production app; **the domain encoded in every printed QR** ([DEC-025](../06-living-docs/decision-log.md)) |
| `www.<prod-domain>` → redirect to apex | Convenience |
| `staging.<prod-domain>` → Vercel staging alias | Staging |
| Clerk production DNS records (CNAMEs for Clerk frontend API and accounts) | Required by Clerk production instances; exact records come from the Clerk dashboard |

**Domain safety:** auto-renew on; registrar lock on; 2FA on the registrar account; renewal date in the [third-party register](../06-living-docs/third-party-services-and-accounts.md). Never print a QR that encodes a preview or `vercel.app` URL.

## 4. CI/CD pipeline

```mermaid
flowchart LR
  DEV["Feature branch"] --> PR["Pull request"]
  PR --> CI["GitHub Actions: install, lint, typecheck, unit tests, integration tests on local Supabase, tenant-isolation suite, build, secret scan, types-up-to-date check"]
  CI --> PREV["Vercel preview deploy - staging env vars"]
  PREV --> E2E["Playwright E2E against preview - smoke on PR, full nightly"]
  E2E --> MERGE["Merge to main - requires green checks"]
  MERGE --> MIGS["Workflow: apply migrations to staging"]
  MIGS --> PROD["Vercel production deploy from main"]
  PROD --> SMOKE["Post-deploy smoke: health endpoint + key page"]
  MIGP["Manual approval: apply migrations to production"] --> PROD
```

| Stage | Gate | Blocks merge or deploy? |
| --- | --- | --- |
| Lint + typecheck | Zero errors | Yes |
| Unit tests (Vitest) | All pass | Yes |
| Integration + tenant-isolation tests (local Supabase in CI) | All pass | **Yes**: TC-ISO suite is mandatory (PRD §18.3) |
| Build | Succeeds | Yes |
| Secret scan of build output | No secret key patterns in `.next/static` | Yes |
| Generated types up to date | `supabase gen types` diff is empty | Yes |
| E2E smoke on preview | Core flow passes | Yes for release PRs |
| Production migrations | Manual approval step (GitHub environment protection) | Yes |

## 5. Database migration flow

1. Write a migration with `supabase migration new <name>`. Write it as **expand-only** unless this is a planned contract step.
2. Test locally (`supabase db reset` runs all migrations + seed), then regenerate types.
3. CI applies migrations to an ephemeral local database and runs the integration tests.
4. After merge, apply the migration to **staging** (automated workflow).
5. Before the production deploy that needs it, apply it to **production** (manual approval, after a fresh backup check).
6. Contract steps (dropping columns) go in a **later** release, once no deployed code uses the old shape.

Details and the rollback rules are in the [release & deployment plan](../04-plan/09-release-and-deployment-plan.md).

## 6. Configuration per environment

- Every variable is listed in the [configuration doc](../02-system-design/15-configuration-and-feature-flags.md), and its presence per environment in the [secrets register](../06-living-docs/environments-and-secrets-register.md).
- Vercel environment scopes: **Development** (pulled locally with `vercel env pull`), **Preview** (staging values), **Production**.
- The app validates env at startup (`src/server/infra/env.ts`) and refuses to boot with a missing or malformed variable.
- `NEXT_PUBLIC_APP_URL` must equal the canonical origin of the environment. QR generation uses it, so on production it is the production domain.

## 7. Rollback

| What failed | Action | Time |
| --- | --- | --- |
| Bad app deploy | Vercel **Instant Rollback** to the previous production deployment | Minutes |
| Bad migration (expand-only) | Usually harmless to the old code. Fix forward with a new migration | Hours |
| Data corruption | Restore from a Supabase backup into a new project, verify, switch env vars (see runbook) | ≤ 4 h (pilot RTO) |
| Leaked secret | Rotate per the [secret rotation runbook](../06-living-docs/runbooks/secret-rotation.md); redeploy | < 1 h |

## 8. Environment parity rules

1. The same migrations run everywhere, in the same order.
2. Bucket settings (private, size limit, MIME allow-list) are created **by migration**, not by clicking in a dashboard, so all environments match.
3. RLS policies and function grants come only from migrations.
4. Feature flags default to **off** in production until their phase is complete.
5. Staging never holds real customer documents. Pilot rehearsals use test files.
