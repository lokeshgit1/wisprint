# Runbook: Incident Response

> **Related:** [Observability](../../01-architecture/09-observability.md) · [Secret rotation](secret-rotation.md)

1. **Detect & Triage:** Check Sentry, `/api/health`, Vercel logs, and `job_runs`. Classify severity (SEV-1: outage/data leak; SEV-2: degraded uploads/realtime; SEV-3: non-critical).
2. **Contain:** Disable retention (`RETENTION_JOBS_ENABLED=false`) if deleting wrongly, roll back Vercel deployment if caused by recent release, or suspend an abusive store.
3. **Communicate:** Notify affected pilot stores via WhatsApp/phone (`OQ-018`).
4. **Recover & Postmortem:** Verify `/api/health` and core upload/dashboard flows, then document root cause and regression tests (`BUG-nnn`).
