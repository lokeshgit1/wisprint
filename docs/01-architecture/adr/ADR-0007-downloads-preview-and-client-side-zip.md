# ADR-0007: Signed-URL preview and download; download-all ZIP built in the browser

> **Status:** Accepted · **Version:** 1.0 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../../QR_Xerox_Store_Automation_PRD.md) §6.3, §7.6 (ORD-07, ORD-08, ORD-09), §11.5–§11.6, §12.3–§12.5, §13.2 · [Workflow](../../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §11 · **Related:** [File storage design](../../02-system-design/07-file-storage-and-documents.md) · [API spec](../../02-system-design/04-api-specification.md)

## Context

Requirements:

- Operators preview PDFs and images (ORD-09), download single files (ORD-07) and download all files of an order (ORD-08).
- "Download links are short-lived and generated only after authorisation" (PRD §6.3).
- Avoid "exposing a permanent public storage URL" (§7.6).
- If ZIP generation is used: enforce a size limit, safe entry names, no path traversal, and clean up temporary archives (§11.6). Duplicate names must not overwrite each other (§12.5).

Platform limits:

- Function responses are capped at 4.5 MB, so a 50 MB order cannot be returned by a function.
- Shop PCs are ordinary Windows desktops running Chrome or Edge.

## Options considered

| Option | Pros | Cons |
| --- | --- | --- |
| **A. Per-file signed URLs; download-all = authorised manifest of signed URLs + streaming ZIP in the browser (`client-zip`)** | No bytes through functions; no temporary archives; one click for the operator; names deduplicated client-side from server-sanitised names | Uses browser memory (≤ 50 MB per order: fine on desktops); needs CORS on storage GETs |
| B. Server-side streaming ZIP through a route handler | Familiar | Payload/duration limits on serverless; doubles bandwidth |
| C. Server builds the ZIP into storage, then returns a signed URL | Single download | Temporary archives to track and delete; double storage; slow for large orders |
| D. Sequential individual downloads only | Simplest | Many save prompts; poor counter experience |

## Decision

**Option A**, with D as the automatic fallback.

| Action | Endpoint | Behaviour |
| --- | --- | --- |
| Preview | `GET /api/dashboard/orders/{orderId}/files/{fileId}/preview` | Authorise (`files.read`), check that the file belongs to the order **and** the store and is not deleted, write audit `file.preview`, return `{ url, expiresAt, mimeType }` with a **300 s** inline signed URL. The UI shows PDFs in an `<iframe>` (desktop) or opens a new tab (mobile), and images in a constrained `<img>`. Any failure → "Download instead" |
| Download | `GET …/files/{fileId}/download` | Same checks, audit `file.download`, **302** redirect to a **60 s** signed URL created with `download: <sanitised original filename>` (sets `Content-Disposition: attachment`) |
| Download all | `GET /api/dashboard/orders/{orderId}/download-all` | Same checks for every non-deleted file, audit `order.download_all`. Returns `{ zipName: "XR-7K4P2M.zip", files: [{ name, url, size }] }` with 300 s URLs. `name` is unique within the order (suffix ` (2)` etc.) and sanitised. Total ≤ 50 MB by construction |
| Print | (client) | PDF: open the preview URL in a new tab and use the browser viewer's print button. Image: `/dashboard/orders/{id}/print/{fileId}` print-view page (fit-to-page CSS), which calls `window.print()` |

Client ZIP algorithm (`src/client/zipBuilder.ts`):

1. Fetch each URL sequentially as a stream.
2. Pipe the files into `downloadZip()` (store mode; PDFs/JPEGs are already compressed).
3. Save the result via an object URL named `zipName`.

If any fetch fails or the browser cannot stream, the client offers "Download files one by one" instead.

## Consequences

**Positive**

- No server bandwidth or time limits, and no archive is ever stored (nothing to clean up).
- Every access is authorised and audited.
- Links expire quickly (SEC-05).

**Negative**

- Depends on browser memory and stream support. The fallback covers older browsers and iOS.
- Storage must allow cross-origin GET from the app origin for `fetch()`. Verify in P4-T08.

**Follow-ups**

- Image thumbnails or resized previews are a possible later optimisation for egress.
- PDF.js remains an option only if browser viewers prove inadequate (see the [tech stack](../01-architecture-overview.md#5-technology-stack)).
