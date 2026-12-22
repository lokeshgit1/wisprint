# Project Charter

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §1–§4, §22 · **Related:** [Roadmap](03-roadmap-and-milestones.md) · [Decision log](../06-living-docs/decision-log.md)

## 1. Purpose

Eliminate friction at walk-in xerox and print shops by letting customers scan a shop-specific QR code, upload PDFs/images from their phone browser with no login, and route orders directly to the shop's live dashboard.

## 2. MVP Scope (In)

- Multi-tenant store onboarding, immutable store slug, QR PNG + A4/A5 print poster.
- Anonymous guest customer upload (`/s/[slug]`) with name, mobile number, print preferences (`P1`), instructions (`P1`), consent, and two-phase direct-to-storage upload.
- Store dashboard with live order intake, status lifecycle (`NEW` → `PRINTING` → `COMPLETED` / `CANCELLED`), file preview/download/client-side ZIP, and manual printing.
- Automated retention cleanup and PII scrubbing via scheduled jobs.
- Optional Phase 6 (`DEC-016`): Store operator invitations and Platform Admin console.

## 3. Non-Goals (Out of MVP)

- Customer accounts or login (`DEC-004`), online payments/pricing (`DEC-011`), delivery, silent/automated printing (`DEC-009`), native mobile apps (`DEC-012`), public shop marketplace.

## 4. Constraints & Team

- Solo full-time developer (`DEC-015`); fixed modular monolith stack (`DEC-013`, [ADR-0001](../01-architecture/adr/ADR-0001-modular-monolith-nextjs-vercel.md)).
