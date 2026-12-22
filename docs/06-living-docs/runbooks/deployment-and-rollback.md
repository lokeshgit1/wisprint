# Runbook: Deployment and Rollback

> **Related:** [Release & deployment plan](../../04-plan/09-release-and-deployment-plan.md) · [Deployment & environments](../../01-architecture/08-deployment-and-environments.md)

## Application Rollback

1. Open Vercel Dashboard → Production Deployments.
2. Select the last known good deployment and click **Instant Rollback**.
3. Verify `GET /api/health` returns `200` and test `/s/[slug]` + `/dashboard`.

## Database Backup Restore (Severe Corruption)

1. Pause new writes or enable maintenance/incident handling.
2. Restore the latest clean Supabase backup into a new Supabase project (`ap-south-1`).
3. Verify row counts and migrations, update Vercel production env vars (`NEXT_PUBLIC_SUPABASE_URL`, keys), and redeploy.
