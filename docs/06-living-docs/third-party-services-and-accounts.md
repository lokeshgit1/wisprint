# Third-Party Services and Accounts

> **Status:** Active · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Related:** [Environments & secrets register](environments-and-secrets-register.md) · [Resources & budget](../04-plan/07-resources-tools-and-budget.md)

| Service | Purpose | Environments | Security / Renewal Notes |
| --- | --- | --- | --- |
| Vercel | App hosting (`bom1`), preview deploys, hourly cron | Staging, Prod | Pro plan for prod; 2FA enabled |
| Supabase | Postgres, Storage, Realtime (`ap-south-1`) | Local, `qrx-staging`, `qrx-prod` | Pro plan for prod; daily backups |
| Clerk | Staff & admin authentication + webhooks | Dev (local/staging), Prod | Email code + Google (`OQ-023`); 2FA for admins |
| Sentry | Error monitoring & cron check-in alerts | Staging, Prod | `sendDefaultPii: false`; IP collection off |
| Domain Registrar | Production domain (`<prod-domain>`) | Prod | Auto-renew, transfer lock, 2FA (`DEC-025`) |
| Uptime Monitor | External `GET /api/health` check every 5 min | Prod | Alerts on 2+ failed checks (`AL-01`) |
