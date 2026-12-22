# Decision Log (Product & Process Decisions)

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §22 · **Related:** [ADR index](../01-architecture/adr/README.md) · [Open questions](open-questions.md) · [Governance](../04-plan/12-governance-and-change-control.md)

## How this log works

- **DEC entries** record *product, scope and process* decisions. *Technical* decisions live in [ADRs](../01-architecture/adr/README.md); a DEC entry links to the ADR when a product decision has a technical consequence.
- **Status values:** `Confirmed` (agreed; binding) · `Proposed` (default used by these docs; awaiting confirmation through the linked OQ) · `Superseded` (replaced; link to successor) · `Rejected`.
- A **Confirmed** DEC may override a statement in the source documents (see [precedence](../README.md#3-source-of-truth-and-precedence)).
- **Never edit history.** To change a decision, add a new DEC that supersedes the old one, and update the old entry's status.
- New entries use the [ADR-style template](templates/adr-template.md) fields in short form: context → decision → consequences.

## Index

| ID | Decision | Status | Date | Source / link |
| --- | --- | --- | --- | --- |
| DEC-001 | Multi-store platform: many independent shops on one platform | Confirmed | 2026-12-17 | PRD §22.1 |
| DEC-002 | Each store generates and downloads its own unique QR | Confirmed | 2026-12-17 | PRD §22.2 |
| DEC-003 | QR is displayed physically at the store (counter/entrance/notice board) | Confirmed | 2026-12-17 | PRD §22.3 |
| DEC-004 | No customer login; customers submit as guests | Confirmed | 2026-12-17 | PRD §22.4 |
| DEC-005 | Customer name and phone number are required | Confirmed | 2026-12-17 | PRD §22.5 |
| DEC-006 | Multiple PDFs and images per submission | Confirmed | 2026-12-17 | PRD §22.6 |
| DEC-007 | The QR destination determines the receiving store | Confirmed | 2026-12-17 | PRD §22.7 |
| DEC-008 | Incoming orders appear in the correct store's dashboard | Confirmed | 2026-12-17 | PRD §22.8 |
| DEC-009 | Manual printing using the shop's existing equipment | Confirmed | 2026-12-17 | PRD §22.9, [ADR-0012](../01-architecture/adr/ADR-0012-manual-printing-and-print-css-poster.md) |
| DEC-010 | Order statuses New, Printing, Completed, Cancelled | Confirmed | 2026-12-17 | PRD §22.10 |
| DEC-011 | No online payment, checkout or payment processing in MVP | Confirmed | 2026-12-17 | PRD §22.11 |
| DEC-012 | No native apps; browser-based for customers and stores | Confirmed | 2026-12-17 | PRD §22.12 |
| DEC-013 | Stack: Next.js, TypeScript, Clerk, Supabase PostgreSQL / Storage / Realtime | Confirmed | 2026-12-17 | PRD §22.13, [ADR-0001](../01-architecture/adr/ADR-0001-modular-monolith-nextjs-vercel.md) |
| DEC-014 | Customer files are private and deleted per a defined retention policy | Confirmed | 2026-12-17 | PRD §22.14 |
| DEC-015 | Plan for one full-time developer; calendar starts Mon 2027-01-04 | Confirmed | 2026-12-18 | Planning session |
| DEC-016 | P1 items ride in their natural phases; Team + Admin form optional Phase 6; exit criteria are P0-only | Confirmed | 2026-12-18 | Planning session |
| DEC-017 | Documentation lives under `docs/` in numbered folders; source docs stay untouched at root | Confirmed | 2026-12-18 | Planning session |
| DEC-018 | Storage object key excludes the customer filename | Proposed | 2026-12-18 | [OQ-029](open-questions.md) |
| DEC-019 | Print preferences stored as typed columns on `orders` | Proposed | 2026-12-18 | [OQ-029](open-questions.md) |
| DEC-020 | Additional tables/columns beyond PRD §10 | Proposed | 2026-12-18 | [OQ-029](open-questions.md) |
| DEC-021 | Files of NEW/PRINTING orders expire after 7 days | Proposed | 2026-12-18 | [OQ-003](open-questions.md) |
| DEC-022 | QR poster produced by a print-CSS web page, not a server PDF | Proposed | 2026-12-18 | [ADR-0012](../01-architecture/adr/ADR-0012-manual-printing-and-print-css-poster.md) |
| DEC-023 | Clerk's browser SDK loads only on auth/dashboard/admin pages | Proposed | 2026-12-18 | [OQ-029](open-questions.md) |
| DEC-024 | Add a public `/privacy` page (P0) | Proposed | 2026-12-18 | [OQ-029](open-questions.md) |
| DEC-025 | Production domain fixed before the first poster print; QR never encodes a `vercel.app` URL | Proposed | 2026-12-18 | [OQ-014](open-questions.md) |
| DEC-026 | One store per owner account in MVP | Proposed | 2026-12-18 | [OQ-009](open-questions.md) |
| DEC-027 | Prefer Supabase publishable/secret API keys; map to PRD env names | Proposed | 2026-12-18 | [OQ-029](open-questions.md) |
| DEC-028 | No `customers` table in MVP; customer snapshot stored on the order | Proposed | 2026-12-18 | PRD §10.3, [OQ-029](open-questions.md) |
| DEC-029 | Order reference format `XR-` + 6 Crockford Base32 characters | Proposed | 2026-12-18 | [OQ-011](open-questions.md), [ADR-0008](../01-architecture/adr/ADR-0008-public-identifiers-slug-and-order-reference.md) |
| DEC-030 | Store slug `name-xxxx`, immutable after creation | Proposed | 2026-12-18 | [ADR-0008](../01-architecture/adr/ADR-0008-public-identifiers-slug-and-order-reference.md) |
| DEC-031 | Retention defaults (72 h / 24 h / 3 h / 90 d / 1 y) | Proposed | 2026-12-18 | [OQ-001](open-questions.md), [OQ-002](open-questions.md), [OQ-004](open-questions.md), [OQ-005](open-questions.md) |
| DEC-032 | Host in Mumbai region on paid plans for production | Proposed | 2026-12-18 | [OQ-030](open-questions.md) |
| DEC-033 | New stores are active immediately (no approval workflow) | Proposed | 2026-12-18 | [OQ-024](open-questions.md) |
| DEC-034 | Store phone shown on the public page, owner can hide it | Proposed | 2026-12-18 | [OQ-008](open-questions.md) |
| DEC-035 | English-only UI for MVP; strings kept i18n-ready | Proposed | 2026-12-18 | [OQ-012](open-questions.md) |
| DEC-036 | HEIC/HEIF images not accepted in MVP | Proposed | 2026-12-18 | [OQ-013](open-questions.md) |
| DEC-037 | Owners and operators may cancel orders; reason optional | Proposed | 2026-12-18 | [OQ-017](open-questions.md) |
| DEC-038 | Suspended store keeps access to existing orders; no new submissions | Proposed | 2026-12-18 | [OQ-010](open-questions.md) |

---

## Entries

### DEC-001 … DEC-014 — Confirmed MVP product decisions (PRD §22)

Recorded verbatim from [PRD §22](../../QR_Xerox_Store_Automation_PRD.md). They define the MVP and can only be changed by a new superseding DEC. Each is the root of several requirements in the [traceability matrix](../04-plan/02-requirements-traceability-matrix.md).

### DEC-015 — One full-time developer; start Mon 2027-01-04

- **Context:** The PRD's milestones (§20) have no dates; timeline "depends on developer availability".
- **Decision:** Estimates are in working days for one full-time developer (5 days/week), optionally AI-assisted. The calendar baseline starts **Mon 2027-01-04**, set once in the [master tracker](../05-tracking/00-master-tracker.md).
- **Consequences:** ~48 effort days + 15 % buffer → pilot go-live target **Mon 2027-03-22**. Bus-factor risk recorded as [R-012](../04-plan/11-risk-management-plan.md).

### DEC-016 — P1 placement and optional Phase 6

- **Decision:** Small P1 items (logo, poster, copy link, availability toggle, print preferences, instructions, search, date filter, connection indicator, sound alert) live in the phase where they naturally fit. Staff management (Team) and the admin console form **Phase 6, optional**, before the pilot. **Phase exit criteria only use P0 tasks.**
- **Consequences:** Phase 6 can be skipped (pilot ~1.5 weeks earlier) and replaced by runbook procedures ([store support runbook](runbooks/store-support-and-suspension.md)).

### DEC-017 — Documentation layout

- **Decision:** All engineering docs under `docs/01-architecture` … `docs/06-living-docs`; root holds `README.md`, `CLAUDE.md`, `CHANGELOG.md` and the two untouched source documents.

### DEC-018 — Storage key excludes filename (refines PRD §10.8)

- **Context:** PRD suggests `{store_id}/{order_id}/{random_file_id}_{safe_filename}`. Filenames often contain personal data ("Rahul_Aadhaar.pdf") and object keys appear in logs, signed URLs and storage dashboards.
- **Decision:** Object key = `{store_id}/{order_id}/{file_id}.{ext}`. The sanitised original filename lives only in `order_files.original_filename` and is applied as the download name when a signed URL is created.
- **Consequences:** No PII in object keys; collisions impossible (UUID file IDs); download names still friendly. See [file storage design](../02-system-design/07-file-storage-and-documents.md).

### DEC-019 — Print preferences as typed columns

- **Decision:** `orders.print_mode`, `orders.copies`, `orders.sides` with CHECK constraints instead of a separate `order_preferences` table (PRD §10.6 allows either).
- **Consequences:** Simple, typed, filterable. Per-file preferences (P2) will need a new `order_file_preferences` table later.

### DEC-020 — Additional tables and columns

- **Decision:** Add `submissions` (two-phase idempotent upload), `audit_events` (sensitive access log), `rate_limit_counters`, `job_runs`, `platform_admins`, `store_invitations` (P1); columns `orders.first_viewed_at` (unread indicator, Workflow §10), `orders.first_listed_at` (measures submission-to-dashboard latency, PRD §3.2), `orders.version` (concurrency), `orders.cancel_reason`, `submissions.client_fill_ms` (measures customer completion time, PRD §3.2), `stores.timezone` ("today" counts), `stores.public_phone_visible`, `submissions.privacy_notice_version` / `orders.privacy_notice_version` (the notice version the customer accepted, OQ-007).
- **Consequences:** See [database schema](../02-system-design/02-database-schema.md).

### DEC-021 — 7-day cap for files of unfinished orders

- **Context:** PRD keeps files "while an order is active". Stores may never complete some orders, which would keep sensitive documents indefinitely.
- **Decision (proposed):** Files of orders still NEW or PRINTING expire **7 days after submission**. The order stays visible, marked "files no longer available"; status is not changed (Workflow §24 invariant).
- **Confirm via:** [OQ-003](open-questions.md) with pilot stores.

### DEC-022 — QR poster via print-CSS page

- **Decision:** `/dashboard/qr/poster` renders an A4/A5 poster with print CSS; the owner prints it or chooses "Save as PDF". No server-side PDF library.
- **Why:** Browser text shaping renders store names in Indian scripts correctly; zero server cost. Details in [ADR-0012](../01-architecture/adr/ADR-0012-manual-printing-and-print-css-poster.md).

### DEC-023 — Clerk SDK only where needed

- **Decision:** `ClerkProvider` wraps only the `(auth)`, `(dashboard)` and `(admin)` route groups. Public customer pages (`/s/[slug]`, success, privacy, home) ship no Clerk JavaScript.
- **Why:** Smaller bundles on low-end phones (NFR-01) and no third-party identity scripts on anonymous customer pages.

### DEC-024 — Public privacy page

- **Decision:** Add `/privacy` (P0, static) explaining sharing with the named store, retention periods, and contact for deletion requests. Linked from the upload page notice and the success page.
- **Why:** PRD §8.1 and §13.4 require a plain-language retention explanation; it needs a stable home.

### DEC-025 — Domain permanence

- **Decision:** Buy the production domain in Phase 0. Printed QR codes only ever encode `https://<prod-domain>/s/<slug>`; never a preview or `vercel.app` URL. Changing the domain later requires a permanent redirect for `/s/*`.
- **Confirm via:** [OQ-014](open-questions.md) (product name and domain).

### DEC-026 — One store per owner account (MVP)

- **Decision:** An owner account can create one store; the data model still supports many memberships per user. Multi-branch management is a later release (PRD §5.3).
- **Confirm via:** [OQ-009](open-questions.md).

### DEC-027 — Supabase API keys

- **Decision:** Use Supabase's publishable and secret API keys when the project offers them (successors to the legacy anon / service-role keys). Env names: `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (maps to PRD `NEXT_PUBLIC_SUPABASE_ANON_KEY`) and `SUPABASE_SECRET_KEY` (maps to PRD `SUPABASE_SERVICE_ROLE_KEY`). Verify at Phase 0.
- **Details:** [Configuration](../02-system-design/15-configuration-and-feature-flags.md).

### DEC-028 — No `customers` table in MVP

- **Decision:** Customer name and normalised phone are stored on each order as a snapshot (PRD §10.3 permits). No persistent customer directory.
- **Why:** Data minimisation (PRD §13.4); nothing in MVP needs cross-order customer identity.

### DEC-029 — Order reference format

- **Decision (proposed):** `XR-` + 6 random Crockford Base32 characters (e.g. `XR-7K4P2M`), unique platform-wide, generated in the database with collision retry.
- **Why:** Short to read aloud, not sequential or guessable as a sequence, unambiguous characters. [ADR-0008](../01-architecture/adr/ADR-0008-public-identifiers-slug-and-order-reference.md); confirm via [OQ-011](open-questions.md).

### DEC-030 — Store slug format

- **Decision:** `slugify(name)` (ASCII, ≤ 40 chars; `store` if fewer than 3 characters remain) + `-` + 4 random lowercase Base32 chars, e.g. `lakshmi-xerox-k4p2`. Immutable after creation, so renaming the store never breaks a printed QR (QR-06).

### DEC-031 — Retention defaults

| Data | Default | Basis |
| --- | --- | --- |
| Files of COMPLETED orders | 72 h after completion | PRD §10.9 (proposed default) |
| Files of CANCELLED orders | 24 h after cancellation | proposed — [OQ-002](open-questions.md) |
| Files of NEW/PRINTING orders | 7 days after submission | proposed — [OQ-003](open-questions.md) |
| Objects of abandoned submissions | 3 h after intent creation | proposed |
| Order PII (name, phone, instructions) | scrubbed 90 days after submission | proposed — [OQ-004](open-questions.md) |
| Audit events | 1 year | proposed — [OQ-005](open-questions.md) |
| Rate-limit counters | 24 h | operational |

### DEC-032 — Region and plans

- **Decision (proposed):** Supabase project in **Mumbai (`ap-south-1`)** and Vercel functions in **Mumbai (`bom1`)** for latency to Indian users and co-location. Production on **Vercel Pro** (Hobby is for non-commercial use) and **Supabase Pro** (Free projects pause when idle). Verify at Phase 0. Confirm via [OQ-030](open-questions.md).

### DEC-033 — Auto-active stores

- **Decision (proposed):** A new store is `active` immediately after onboarding (Workflow §5 step 12). Platform admins can suspend. An approval workflow can be added later. Confirm via [OQ-024](open-questions.md).

### DEC-034 — Public store phone

- **Decision (proposed):** The store phone is shown on `/s/[slug]` by default (`public_phone_visible = true`); the owner can hide it in Store Profile. Confirm via [OQ-008](open-questions.md).

### DEC-035 — English UI first

- **Decision (proposed):** MVP copy is in simple English. All strings live in one message catalogue so Hindi/regional languages can be added later. Confirm via [OQ-012](open-questions.md).

### DEC-036 — No HEIC in MVP

- **Decision (proposed):** Only PDF/JPG/JPEG/PNG are accepted (PRD §12.1). If an iPhone sends HEIC, the customer sees a clear "please choose JPG, PNG or PDF" message. Conversion is a P2 item. Confirm via [OQ-013](open-questions.md).

### DEC-037 — Who can cancel

- **Decision (proposed):** Owners and operators can cancel (PRD: operators update statuses). Cancellation reason is optional: preset choices plus free text (≤ 200 chars). Confirm via [OQ-017](open-questions.md).

### DEC-038 — Suspended store behaviour

- **Decision (proposed):** While suspended, the public page shows a neutral "not available" message and accepts nothing; store members still see existing orders and can finish them (status updates, downloads) until files expire; the dashboard shows a suspension banner with support guidance. Confirm via [OQ-010](open-questions.md).
