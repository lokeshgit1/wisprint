# Runbook: Secret Rotation

> **Related:** [Environments & secrets register](../environments-and-secrets-register.md) · [Security architecture](../../01-architecture/06-security-architecture.md)

1. **Generate new secret** in the target provider (Supabase secret key, Clerk secret/webhook key, `CRON_SECRET`, or `IP_HASH_SALT`).
2. **Update Vercel** environment variables for the affected scope (Preview or Production) and trigger a fresh deployment.
3. **Revoke old secret** in the provider dashboard once the new deployment is live and verified via `/api/health`.
4. **Incident check:** If a secret leaked to `.next/static` or logs, audit access logs and inspect `scripts/secret-scan.mjs`.
