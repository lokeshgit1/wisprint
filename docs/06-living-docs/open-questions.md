# Open Questions

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §7.4, §10.9, §13, §16 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §5, §8, §14–§15 · **Related:** [Decision log](decision-log.md) · [Assumptions](assumptions-and-constraints.md) · [Risks](../04-plan/11-risk-management-plan.md)

## How to use

- Every unresolved product, legal or operational question gets an `OQ-nnn` entry here.
- Each entry carries a **proposed default** so work is never blocked: docs and code use the default until the question is answered.
- **Needed by** names the latest phase in which the answer is required without rework.
- When answered: set status `Answered`, write the answer and date, add or confirm the linked DEC entry, and update any doc that used the default.
- Review this list in the weekly status ritual ([tracking README](../05-tracking/README.md)).

Status values: `Open` · `Answered` · `Deferred` (explicitly postponed to post-MVP).

## Summary

| ID | Question (short) | Proposed default | Decider | Needed by | Status |
| --- | --- | --- | --- | --- | --- |
| OQ-001 | Retention after COMPLETED | 72 h | Product owner + pilot stores | Phase 5 | Open |
| OQ-002 | Retention after CANCELLED | 24 h | Product owner | Phase 5 | Open |
| OQ-003 | Cap for files of NEW/PRINTING orders | 7 days | Product owner + pilot stores | Phase 5 | Open |
| OQ-004 | Order metadata/PII retention | Scrub PII after 90 days | Product owner + legal | Phase 7 | Open |
| OQ-005 | Audit event retention | 1 year | Product owner + legal | Phase 7 | Open |
| OQ-006 | Legal review under India's DPDP Act/Rules | Review before pilot | Legal advisor | Phase 7 (before go-live) | Open |
| OQ-007 | Consent: checkbox or notice + button | Required checkbox | Legal advisor | Phase 3 | Open |
| OQ-008 | Show store phone publicly | Yes, owner can hide | Product owner | Phase 2 | Open |
| OQ-009 | One store per owner in MVP | Yes | Product owner | Phase 2 | Open |
| OQ-010 | Suspended store access to existing orders | Read + finish existing orders | Product owner | Phase 6 (or Phase 7 runbook) | Open |
| OQ-011 | Order reference format | `XR-7K4P2M` (random) | Product owner + pilot stores | Phase 3 | Open |
| OQ-012 | UI language(s) | English only, i18n-ready | Product owner | Phase 3 | Open |
| OQ-013 | HEIC images from iPhones | Reject with clear message | Product owner | Phase 3 | Open |
| OQ-014 | Final product name and production domain | Decide + buy domain in Phase 0 | Product owner | Phase 0 | Open |
| OQ-015 | Field limits (name, instructions, copies) | 2–60 / ≤ 500 / 1–99 | Product owner | Phase 3 | Open |
| OQ-016 | Upload limits (10 files / 20 MB / 50 MB) | Keep PRD defaults; tune in pilot | Product owner + pilot data | Phase 7 | Open |
| OQ-017 | Who may cancel; is a reason required | Owner + operator; reason optional | Product owner | Phase 4 | Open |
| OQ-018 | Support channel for pilot stores | WhatsApp group + phone | Product owner | Phase 7 | Open |
| OQ-019 | Pilot store list and recruitment | 3–5 stores near a college | Product owner | Phase 7 (recruit from W6) | Open |
| OQ-020 | Rate-limit thresholds | See config defaults | Developer | Phase 5 (tune in Phase 7) | Open |
| OQ-021 | Malware scanning before wider rollout | Not in pilot; decide at go/no-go | Product owner | Post-pilot | Deferred |
| OQ-022 | Admin UI needed for pilot? | Optional Phase 6; runbooks otherwise | Product owner | Phase 6 start | Open |
| OQ-023 | Owner sign-in methods | Email code + Google; phone OTP later | Product owner | Phase 1 | Open |
| OQ-024 | Store approval workflow | None; auto-active | Product owner | Phase 2 | Open |
| OQ-025 | Error-monitoring vendor/plan | Sentry free developer plan | Developer | Phase 0 | Open |
| OQ-026 | Success page after browser refresh | Generic confirmation, no server lookup | Product owner | Phase 3 | Open |
| OQ-027 | Store logos in a public bucket | Yes (logos are public by nature) | Developer | Phase 2 | Open |
| OQ-028 | Sound alert default | Off until enabled per device | Product owner | Phase 5 | Open |
| OQ-029 | Accept the proposed PRD refinements (DEC-018…DEC-028) | Accept | Product owner | Phase 1 | Open |
| OQ-030 | Hosting region and paid plans | Mumbai; Vercel Pro + Supabase Pro for prod | Product owner | Phase 0 | Open |

---

## Details

### OQ-001 — Retention period after COMPLETED
- **Why it matters:** Drives the retention job, privacy notice text and the privacy page. PRD §10.9 proposes 72 h "to validate with pilot stores".
- **Options:** 24 h · **72 h** · 7 days.
- **Impacted docs:** [config](../02-system-design/15-configuration-and-feature-flags.md), [jobs & retention](../02-system-design/12-background-jobs-and-retention.md), [microcopy](../03-design/10-content-and-microcopy.md), [privacy record](privacy-and-data-protection-record.md).

### OQ-002 — Retention after CANCELLED
- **Why:** Cancelled jobs rarely need files again; shorter retention reduces exposure.
- **Options:** delete immediately · **24 h** · 72 h. Linked: DEC-031.

### OQ-003 — Cap for files of unfinished orders
- **Why:** Without a cap, files of forgotten NEW/PRINTING orders are kept forever, contrary to PRD §13.4 data-minimisation intent.
- **Options:** none (PRD literal) · **7 days** · 14 days. Linked: DEC-021.

### OQ-004 — Order metadata retention
- **Why:** PRD §10.9: "Retain minimal order metadata only as long as operationally and legally justified."
- **Proposed:** After 90 days, overwrite `customer_name`, `customer_phone`, `instructions`, `cancel_reason` with scrub markers; keep order number, store, status, timestamps and file counts for statistics. Needs legal input.

### OQ-005 — Audit event retention
- **Why:** Audit records (who downloaded what) are themselves personal data about staff and customers.
- **Proposed:** 1 year, then delete. Needs legal input.

### OQ-006 — Legal review (DPDP)
- **Why:** PRD §13.5: "Review applicable Indian privacy and data-protection requirements before public launch." These docs deliberately make no legal assertions.
- **Questions for the advisor:** roles of platform vs store with respect to customer data; required notice content and consent mechanism; children's data (students may be minors); breach notification duties; data-principal request handling; cross-border transfer implications of the chosen vendors; record-keeping.
- **Needed by:** before pilot go-live (Phase 7 readiness review).

### OQ-007 — Consent mechanism
- **Proposed default:** Notice block above the submit button + a required checkbox "I agree to share these files with *{Store name}* for printing" (unchecked by default). The button reads "Send to *{Store name}*".
- **Alternative:** Notice only ("By sending, you agree…"). Final wording after OQ-006.

### OQ-008 — Public store phone
- Workflow §7 shows the phone "if configured for public display". **Proposed:** visible by default, owner toggle `public_phone_visible`. Linked: DEC-034.

### OQ-009 — Stores per owner
- **Proposed:** one store per owner account in MVP; multi-branch later. Linked: DEC-026.

### OQ-010 — Suspended store behaviour
- Workflow §14 defines suspension's effect on new orders but not on existing ones. **Proposed:** members can still view and finish existing orders; banner with support contact. Linked: DEC-038.

### OQ-011 — Order reference format
- **Options:** `XR-20261217-0042` (date + sequence, longer, reveals volume) · **`XR-7K4P2M`** (random, short) · `XR7K4P2` (no hyphen). Linked: DEC-029.

### OQ-012 — Languages
- Many customers may prefer Hindi or a regional language. **Proposed:** English MVP with a message catalogue; add languages post-pilot based on feedback. Linked: DEC-035.

### OQ-013 — HEIC images
- iPhones may produce HEIC photos; browsers may convert them to JPEG on upload, but this is not guaranteed. **Proposed:** reject with a clear message in MVP; test during device testing; conversion is backlog item BL-016. Linked: DEC-036.

### OQ-014 — Product name and domain
- The QR encodes the domain permanently (DEC-025). **Needed by:** Phase 0 (buy domain), definitely before the first poster print in Phase 2/7.

### OQ-015 — Field limits
- Proposed: name 2–60 characters; instructions ≤ 500 characters; copies 1–99 (default 1); cancel reason ≤ 200 characters.

### OQ-016 — Upload limits
- PRD §7.4 defaults 10 files / 20 MB per file / 50 MB per order "should be adjusted after testing with real shop networks". Collect file-size distribution during pilot (see [observability](../01-architecture/09-observability.md)).

### OQ-017 — Cancellation rights
- **Proposed:** owner and operator can cancel; reason optional with presets ("Customer did not come", "Files unreadable", "Duplicate order", "Other"). Linked: DEC-037.

### OQ-018 — Pilot support channel
- **Proposed:** a WhatsApp group with pilot store owners plus a phone number; incidents per [incident runbook](runbooks/incident-response.md).

### OQ-019 — Pilot stores
- **Proposed:** 3–5 shops, at least 2 near a college, 1 in a commercial area; recruitment starts week 6. See [pilot plan](../04-plan/10-pilot-plan.md).

### OQ-020 — Rate-limit thresholds
- Defaults in [rate limiting design](../02-system-design/13-rate-limiting-and-abuse.md). Must not block a crowded counter where many students share one Wi-Fi (same IP). Tune with pilot data.

### OQ-021 — Malware scanning
- PRD §13.3: "Consider malware scanning before wider rollout." **Deferred:** decide at the pilot go/no-go review; backlog item BL-014.

### OQ-022 — Admin console for the pilot
- PRD §8.3 allows "a restricted internal process" instead of a full admin UI. **Proposed:** build in optional Phase 6 if time permits; otherwise use [store support runbook](runbooks/store-support-and-suspension.md) procedures (SQL with audit entry).

### OQ-023 — Sign-in methods
- **Proposed:** Clerk email verification code + Google sign-in for owners/operators. Phone (SMS) OTP is common in India but has per-message cost; evaluate post-pilot.

### OQ-024 — Store approval
- **Proposed:** none (auto-active). Admin suspension handles abuse. Linked: DEC-033.

### OQ-025 — Error monitoring
- **Proposed:** Sentry (PRD env `ERROR_MONITORING_DSN`) on its free developer plan for pilot volume. Verify at Phase 0.

### OQ-026 — Success page after refresh
- The success page reads the receipt from the browser session (no server lookup by reference, to prevent order enumeration). After a refresh in a new session it shows a generic "documents sent" message without details. **Proposed:** accept.

### OQ-027 — Logo bucket
- **Proposed:** `store-logos` is a public bucket (logos are shown on public pages anyway); size ≤ 1 MB; PNG/JPEG/WebP.

### OQ-028 — Sound alert default
- Browsers block audio until the user interacts. **Proposed:** off by default; an "Enable sound" switch per device plays a test chime (which also unlocks audio).

### OQ-029 — Accept proposed PRD refinements
- Covers DEC-018 (storage key), DEC-019 (typed preferences), DEC-020 (extra tables/columns), DEC-023 (Clerk scope), DEC-024 (privacy page), DEC-027 (Supabase keys), DEC-028 (no customers table). **Proposed:** accept all; confirm by the end of Phase 1 (before migrations freeze).

### OQ-030 — Region and plans
- **Proposed:** Mumbai region for both Supabase and Vercel functions; paid plans for production. Linked: DEC-032. Verify current plan limits and prices at Phase 0.
