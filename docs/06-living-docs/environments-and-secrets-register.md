# Environments and Secrets Register

> **Status:** Active · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Related:** [Configuration](../02-system-design/15-configuration-and-feature-flags.md) · [Deployment & environments](../01-architecture/08-deployment-and-environments.md)

*Note: Secret values are NEVER stored in this file or committed to Git.*

## Environment Variable Matrix

| Variable | Local (`.env.local`) | Staging (Vercel Preview) | Production (Vercel Prod) |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` | `https://staging.<prod-domain>` | `https://<prod-domain>` |
| `APP_ENV` | `local` | `staging` | `production` |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk dev | Clerk dev | Clerk prod |
| `CLERK_SECRET_KEY` | Clerk dev | Clerk dev | Clerk prod |
| `CLERK_WEBHOOK_SIGNING_SECRET` | Optional locally | Set | Set |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | `/sign-in` | `/sign-in` | `/sign-in` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | `/sign-up` | `/sign-up` | `/sign-up` |
| `NEXT_PUBLIC_SUPABASE_URL` | Local Supabase URL | `qrx-staging` (`ap-south-1`) | `qrx-prod` (`ap-south-1`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Local publishable/anon | Staging publishable | Prod publishable |
| `SUPABASE_SECRET_KEY` | Local secret/service_role | Staging secret | Prod secret |
| `CRON_SECRET` | Local ≥32 chars | Staging ≥32 chars | Prod ≥32 chars |
| `IP_HASH_SALT` | Local ≥32 chars | Staging ≥32 chars | Prod ≥32 chars |
| `NEXT_PUBLIC_SENTRY_DSN` / `SENTRY_DSN` | Optional | Set (`staging`) | Set (`production`) |
| `RETENTION_JOBS_ENABLED` | `true` | `true` | `true` |
| `FEATURE_PRINT_PREFERENCES` | `true` | `true` | `true` (after P3) |
| `FEATURE_POSTER` | `true` | `true` | `true` (after P2) |
| `FEATURE_REALTIME` | `true` | `true` | `true` (after P5) |
| `FEATURE_TEAM` | `false` | `false` | `false` (until P6) |
| `FEATURE_ADMIN` | `false` | `false` | `false` (until P6) |
