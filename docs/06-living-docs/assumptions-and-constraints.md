# Assumptions and Constraints

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Related:** [Architecture overview §3.3](../01-architecture/01-architecture-overview.md) · [Open questions](open-questions.md)

## Constraints (`C-nnn`)

- **C-001:** Fixed stack — Next.js, TypeScript, Clerk, Supabase, Vercel (`DEC-013`).
- **C-002:** MVP exclusions — no customer login, no payments, no delivery, no silent printing (`DEC-004`, `DEC-009`, `DEC-011`).
- **C-003:** Vercel serverless request/response payload cap is 4.5 MB (drives direct-to-storage signed uploads, `ADR-0004`).
- **C-005:** Supabase signed upload URL validity is 2 h.
- **C-006:** Solo full-time developer (`DEC-015`).
- **C-009:** Clerk user IDs are strings, not Supabase `auth.uid()` UUIDs (`ADR-0002`, `ADR-0003`).

## Assumptions (`A-nnn`)

- **A-001:** Pilot stores have Windows/desktop browsers with existing printers and reliable broadband/4G.
- **A-002:** Customers scan QR codes using modern mobile browsers (Android Chrome / iOS Safari).
- **A-003:** Paid Vercel Pro + Supabase Pro plans will be provisioned for production (`OQ-030`, `DEC-032`).
