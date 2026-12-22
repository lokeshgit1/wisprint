# ADR-0005: Two-phase, idempotent submission (intent → upload → finalize)

> **Status:** Accepted · **Version:** 1.0 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../../QR_Xerox_Store_Automation_PRD.md) §6.2, §7.4 (UP-12, UP-13), §7.6 (ORD-01), §11.2, §11.8, §15 (Reliability), §16 · [Workflow](../../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §9 · **Related:** [ADR-0004](ADR-0004-direct-to-storage-signed-uploads.md) · [Submission flow](../../02-system-design/05-customer-submission-flow.md) · [Functions & RLS](../../02-system-design/03-database-functions-and-rls.md)

## Context

The submission must satisfy all of these at once:

- **No misleading success.** "A failed upload must not create a misleading successful order" (PRD §6.2).
- **No duplicates.** "A submission must not be duplicated by accidental double-clicks or retry behaviour" (UP-12). On a repeated valid submission "the server must return the original result" (§11.8).
- **No lasting orphans.** "Database insert fails after upload → clean up orphaned uploaded objects or mark them for cleanup" (§16).
- **Server-side routing.** The store comes from the QR route on the server, never from the browser (§6.2, Workflow §9).
- **Direct uploads.** File bytes go directly to storage ([ADR-0004](ADR-0004-direct-to-storage-signed-uploads.md)), so the server only sees them *after* upload.
- **Clean dashboards.** Store dashboards must never show an order whose files are not all present and verified.

## Options considered

| Option | Pros | Cons |
| --- | --- | --- |
| **A. Intent → direct upload → finalize, keyed by a client idempotency key; order created only at finalize in one DB transaction** | Order exists only when every file is verified; retries are safe at every step; abandoned uploads are cleanable | Three round trips; a `submissions` state table to maintain |
| B. Single multipart request creating the order | One round trip | Blocked by the 4.5 MB payload cap |
| C. Create the order first, then upload, then flip a flag | Fewer tables | The order is visible (and realtime-notified) before its files exist; partial orders need hiding and cleanup; confusing for stores |
| D. Rely on the client (disable button) to prevent duplicates | Trivial | Cannot handle a lost response or a refresh; violates UP-12 |

## Decision

**Option A.**

1. **Idempotency key.**
   - When the customer first presses *Send*, the browser creates `idempotencyKey = crypto.randomUUID()`.
   - It is stored in `sessionStorage` together with a hash of the manifest (name, phone, files' names/sizes/types, preferences).
   - The same key is reused for every retry of that exact submission. If the customer changes anything, a new key is created.
2. **Intent:** `POST /api/public/stores/{slug}/submissions`. The server:
   - applies the rate limit
   - resolves the store from the slug (it must be `active`)
   - validates input with the shared Zod schema and enforces the limits
   - upserts `submissions` on `UNIQUE (store_id, idempotency_key)`

   Replays of the same key:
   - **Pending, same manifest:** return the same `submissionId`, `fileId`s and freshly signed upload URLs.
   - **Already finalized:** return `{ status: "finalized", receipt }`.
   - **Different manifest:** `409 IDEMPOTENCY_CONFLICT`.

   For a new submission, the server pre-allocates `order_id` and the `file_id`s, records the manifest and `expires_at = now() + 2 h`, and returns the upload targets.
3. **Upload:** the browser uploads each file directly to its signed URL.
4. **Finalize:** `POST /api/public/submissions/{submissionId}/finalize` with `{ idempotencyKey, clientFillMs }`. The server:
   - loads the submission (it must match the key, be `pending` and not expired)
   - verifies every object (existence, size, magic bytes, PDF trailer)
   - then calls `finalize_submission(p_submission_id)`. In **one transaction** this function:
     - re-checks that the store is active
     - generates the order reference
     - inserts `orders`, `order_files` and an `order_events` row (`submitted`)
     - sets `submissions.status = 'finalized'`, `order_id`, `finalized_at`, and scrubs the PII copy from the submission

   Replays return the stored receipt. Verification failures mark the offending files. The submission stays `pending` so the customer can remove those files and retry with a new key.
5. **Cleanup:** submissions still `pending` 3 h after creation become `abandoned`; their objects are deleted by the retention job.

## Consequences

**Positive**

- An order appears on the dashboard only when it is complete and verified.
- Double taps, refreshes and lost responses never duplicate an order (TC-INT-06, TC-EDGE-10).
- Partial failures leave no permanent orphans (NFR-05).
- The store routing is fixed at intent time from server data (TC-ISO-06).

**Negative**

- Three network round trips (intent, uploads, finalize). Acceptable: intent and finalize are small JSON calls.
- More states to test. The state machine is documented in the [submission flow](../../02-system-design/05-customer-submission-flow.md).

**Follow-ups**

- Error codes for each failure are in the [error catalogue](../../02-system-design/11-validation-and-error-handling.md).
- Customer-facing messages are in the [microcopy deck](../../03-design/10-content-and-microcopy.md).
