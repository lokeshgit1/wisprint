# Privacy and Data Protection Record

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Related:** [Data architecture](../01-architecture/07-data-architecture.md) · [Audit & privacy controls](../02-system-design/14-audit-logging-and-privacy-controls.md) · [Open questions](open-questions.md) (`OQ-001`–`OQ-007`)

*Note: Pending legal review under India's DPDP Act/Rules (`OQ-006`) prior to public launch.*

## 1. Roles & Scope

- Customers submit as anonymous guests (`DEC-004`) to a specific named store resolved from the QR slug.
- Notice & required consent checkbox (`OQ-007`) recorded via `privacy_notice_version` (`2027-01`).

## 2. Personal Data Inventory

| Data Element | Stored Where | Purpose | Retention Default (`DEC-031`) |
| --- | --- | --- | --- |
| Customer name, mobile (`+91`), instructions | `orders` (snapshot, `DEC-028`) | Order fulfillment & counter handoff | Scrubbed 90 days after submission (`OQ-004`) |
| Uploaded PDFs / images | Private bucket `customer-documents` (`{store_id}/{order_id}/{file_id}.{ext}`) | Printing by the receiving store | 72 h after `COMPLETED`, 24 h after `CANCELLED`, max 7 days active (`OQ-001`–`OQ-003`), 3 h abandoned |
| Staff Clerk ID, name, email | `store_members`, `store_invitations` | Store access control | Updated/disabled via Clerk webhooks |
| Salted IP hash (`16` hex chars) | `rate_limit_counters`, `audit_events` | Abuse prevention & security audit | 24 h (rate limits) / 1 year (`audit_events`, `OQ-005`) |

## 3. `/privacy` Page Content Outline

Plain-language disclosure covering: who receives files (only the named store), what is collected, automatic deletion timelines (72 h / 24 h / 7 days max), and contact details for deletion requests ([data deletion runbook](runbooks/data-deletion-requests.md)).
