# ADR-0004: Direct-to-storage uploads with signed upload URLs

> **Status:** Accepted · **Version:** 1.0 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../../QR_Xerox_Store_Automation_PRD.md) §7.4 (UP-04, UP-07, UP-08), §10.8, §11.2, §12.2, §13.2 · **Related:** [ADR-0005](ADR-0005-two-phase-idempotent-submission.md) · [File storage design](../../02-system-design/07-file-storage-and-documents.md) · [Submission flow](../../02-system-design/05-customer-submission-flow.md)

## Context

- **Upload limits:** customers upload up to **10 files, 20 MB each, 50 MB per order** (PRD §7.4), often on weak mobile networks.
- **Payload cap:** Vercel function request bodies are capped at **4.5 MB** (constraint C-003). A 20 MB PDF cannot pass through a route handler.
- **Server-controlled paths:** PRD §11.2 requires uploads to private storage "using server-controlled paths or tightly scoped upload permissions".
- **Progress:** upload progress must be shown (UP-08).
- **Content checks:** file content must be validated server-side (PRD §12.2). The browser's MIME type cannot be trusted.

## Options considered

| Option | Pros | Cons |
| --- | --- | --- |
| **A. Server issues one signed upload URL per file for a server-chosen path; browser PUTs bytes directly to Supabase Storage** | No payload limits; no file bytes through functions; per-file progress through XHR; tightly scoped (one path, write-only, `upsert=false`) | The client declares the content type, so content must be verified afterwards; the upload token is valid 2 h (Supabase-defined) |
| B. Multipart upload through a Next.js route handler | Server sees the bytes; simple mental model | **Impossible** above 4.5 MB on Vercel; doubles bandwidth; function time spent on I/O |
| C. Chunked upload through functions (custom protocol) | Works within limits | Complex to build and test; reassembly server-side; still double bandwidth |
| D. Resumable (TUS) uploads directly to Supabase Storage | Survives flaky networks; resumes after interruption | More client complexity; compatibility with signed-upload tokens to be confirmed. **Evaluated in spike P5-T14** as an enhancement on top of A |

## Decision

**Option A**, with bucket-level guards and server verification.

| Element | Specification |
| --- | --- |
| Bucket | `customer-documents`, **private**, `file_size_limit = 20 MB`, `allowed_mime_types = [application/pdf, image/jpeg, image/png]`, created by migration |
| Object key | `{store_id}/{order_id}/{file_id}.{ext}`. All IDs are server-generated UUIDs; `ext ∈ {pdf, jpg, png}` (`.jpeg` normalised to `jpg`). **No customer text in keys** ([DEC-018](../../06-living-docs/decision-log.md)) |
| Issuance | During the intent call ([ADR-0005](ADR-0005-two-phase-idempotent-submission.md)), the server calls `createSignedUploadUrl(path, { upsert: false })` for each manifest entry and returns `{ fileId, signedUrl, token }`. It is re-issued if the intent is replayed |
| Client upload | `XMLHttpRequest` PUT (for `upload.onprogress`), `Content-Type` set to the declared MIME type, 2 files in parallel, 3 retries with 1 s/3 s/9 s backoff. A `409`/"already exists" response is treated as uploaded (finalize verifies) |
| Verification | At finalize: object exists, stored size equals declared size and is ≤ 20 MB, total ≤ 50 MB, magic bytes match the declared type, PDFs contain `%%EOF` in their last 1 KB. Failures delete the object and are reported per file |
| Exposure | The customer sees only write-only, path-scoped tokens for their own files. They **never** receive read URLs (PRD §6.2: "must not see private file URLs") |

## Consequences

**Positive**

- Meets the PRD limits on serverless hosting.
- Real progress bars.
- Lower function cost.
- Bucket limits enforce size and type even if application code has a bug.

**Negative**

- Verification needs extra storage calls at finalize: `info` plus two small ranged reads per file. This is bounded and parallel.
- The object path (UUIDs only) is visible to the uploading customer. It gives no read access.
- If the customer abandons mid-way, objects exist without an order. These are cleaned up after 3 h by the retention job ([ADR-0010](ADR-0010-scheduled-jobs-vercel-cron.md)).

**Follow-ups**

- Confirm that Supabase Storage CORS accepts PUT from the app origins (P3-T06).
- Spike on resumable uploads (P5-T14). Adopt it if it measurably improves the success rate on 3G (TC-DEV-05).
