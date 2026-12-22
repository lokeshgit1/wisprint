# Resources, Tools, and Budget

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Related:** [Deployment & environments](../01-architecture/08-deployment-and-environments.md) · [Open questions](../06-living-docs/open-questions.md) (`OQ-025`, `OQ-030`)

## Team & Capacity

- **1 full-time solo developer** (`DEC-015`), 5 working days/week.

## Vendor Plans & Environments (verify at Phase 0)

| Service | Staging | Production | Rationale |
| --- | --- | --- | --- |
| Vercel | Preview / Hobby or Pro | **Pro** (`bom1` Mumbai) | Commercial usage & hourly Cron (`DEC-032`) |
| Supabase | `qrx-staging` (`ap-south-1`, Free/Pro) | **Pro** (`ap-south-1` Mumbai) | Avoids idle pause; daily backups (`DEC-032`) |
| Clerk | Dev instance | **Production** instance | Email code + Google sign-in (`OQ-023`) |
| Sentry | Free Developer plan (`staging`) | Free Developer plan (`production`) | `OQ-025` |
| Domain Registrar | — | 1 `.in` / `.com` domain | Required before first QR print (`DEC-025`) |
| Test Devices | Mid-range Android phone, iOS device, Windows counter PC + printer | — | `TC-DEV-01`–`11` |
