# Customer Submission Flow

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §6.2, §7.4, §8, §11.1–§11.2, §11.8, §16 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §8–§9 · **Related:** [ADR-0004](../01-architecture/adr/ADR-0004-direct-to-storage-signed-uploads.md) · [ADR-0005](../01-architecture/adr/ADR-0005-two-phase-idempotent-submission.md) · [API spec](04-api-specification.md#3-public-endpoints) · [Customer screens](../03-design/06-screens-public-and-customer.md)

## 1. Goals

| Goal | Mechanism |
| --- | --- |
| An order appears **only** when all its files are stored and verified | Order created at finalize, inside one transaction |
| A double tap, refresh or lost response never creates a duplicate | Idempotency key per attempt; `UNIQUE (store_id, idempotency_key)` |
| Large files on weak networks | Direct-to-storage PUT with progress, 2 in parallel, 3 retries per file |
| The customer never chooses the store | Store resolved from the slug on the server at intent time |
| Nothing permanent is left behind by failed attempts | Pending submissions abandoned after 3 h; their objects deleted |

## 2. Happy path

```mermaid
sequenceDiagram
  autonumber
  actor C as Customer browser
  participant N as Next.js API
  participant DB as Postgres
  participant S as Supabase Storage
  C->>N: GET /s/slug - page HTML
  N->>DB: store by slug - status active
  N-->>C: Store name, address, form, limits
  Note over C: Customer fills form and picks files. Client validation runs.
  C->>C: idempotencyKey = randomUUID, saved in sessionStorage with manifest hash
  C->>N: POST /api/public/stores/slug/submissions
  N->>DB: rate_limit_hit x2, store lookup, insert submission
  N->>S: createSignedUploadUrl per file, upsert false
  N-->>C: 201 submissionId and signed upload targets
  par Up to 2 files at a time
    C->>S: PUT file 1 to signed URL with progress
    C->>S: PUT file 2 to signed URL with progress
  end
  S-->>C: 200 per file
  C->>N: POST /api/public/submissions/id/finalize
  N->>S: info + first 8 bytes + last 1 KB per file
  N->>DB: finalize_submission - order, files, event in one transaction
  DB-->>N: orderNumber XR-7K4P2M
  N-->>C: 201 receipt
  C->>C: Save receipt in sessionStorage, clear key, go to success page
  Note over DB: Realtime emits INSERT on orders to the store dashboard
```

## 3. Client state machine

```mermaid
stateDiagram-v2
  [*] --> Editing
  Editing --> Editing: add or remove file, edit fields
  Editing --> Preparing: Send pressed and client validation passes
  Preparing --> Uploading: intent 201 or 200 pending
  Preparing --> Success: intent 200 already finalized
  Preparing --> Blocked: STORE_PAUSED or STORE_UNAVAILABLE
  Preparing --> Editing: VALIDATION_FAILED or limit error - fields highlighted
  Preparing --> RetryableError: network error or 5xx or 429
  Uploading --> Finalizing: all files uploaded
  Uploading --> PartialFailure: a file failed after 3 retries
  PartialFailure --> Uploading: Retry failed files
  PartialFailure --> Editing: Remove failed files - new key
  Finalizing --> Success: 201 or 200 receipt
  Finalizing --> Uploading: UPLOAD_INCOMPLETE - re-upload missing files
  Finalizing --> Editing: file content errors - bad files marked, new key
  Finalizing --> Blocked: STORE_PAUSED or STORE_UNAVAILABLE
  Finalizing --> Expired: SUBMISSION_EXPIRED
  Finalizing --> RetryableError: network error or 5xx
  RetryableError --> Preparing: Try again - same key
  Expired --> Editing: Start again - new key, same form data
  Blocked --> [*]
  Success --> [*]
```

| State | UI (details in [customer screens](../03-design/06-screens-public-and-customer.md)) |
| --- | --- |
| Editing | Form enabled; *Send* enabled only when valid; inline errors |
| Preparing | *Send* shows a spinner; form locked; "Preparing upload…" |
| Uploading | Per-file progress bars plus an overall bar; "Keep this page open"; a cancel control per file before it completes |
| PartialFailure | The failed files are marked, with *Retry* and *Remove* |
| Finalizing | "Sending to {store}…" |
| Success | Navigate to `/s/[slug]/success` |
| Blocked | Paused or unavailable message replaces the form |
| Expired | "This upload took too long. Please send again." (form data kept, files re-attached if still in memory) |
| RetryableError | Message plus *Try again*; the same key is reused |

## 4. Idempotency key lifecycle

| Event | Key action |
| --- | --- |
| First *Send* press | `key = crypto.randomUUID()`; store `{ key, manifestHash, submissionId? }` in `sessionStorage['xr:submission:{slug}']` |
| Retry after a network error, 5xx, 429 or upload failure | **Reuse** the key. The server replays the same submission |
| Customer edits anything (fields, files, preferences) | Drop the key; a new one is created on the next *Send* |
| Finalize content error (bad file) | Drop the key. The customer removes or replaces the file and sends again |
| `SUBMISSION_EXPIRED` | Drop the key |
| Success | Drop the key. Store the receipt in `sessionStorage['xr:receipt:{slug}']` |

The manifest hash is computed on the client from the same canonical fields as on the server. The client detects edits by comparing hashes; the server only uses its hash to reject mismatches.

### 4.1 Refresh during upload (TC-DEV-10)

Browsers cannot keep `File` objects across a reload, so the files list is empty afterwards. The page reads the saved state and shows: "Your previous upload was interrupted. Choose the same files again to continue."

If the customer re-selects the same files with the same details, the manifest hash matches and the stored key is reused:

1. The intent replays and returns fresh URLs for the same paths.
2. Files that were already uploaded return `409`/"already exists" from storage, which the client treats as done.
3. Only the missing files are sent again.

If anything differs, a new key starts a clean submission. The old one is abandoned after 3 h.

## 5. Upload manager

`src/client/uploadManager.ts` (unit-tested: TC-UNIT-15). The key and receipt helpers live in `src/client/submissionSession.ts`.

| Concern | Behaviour |
| --- | --- |
| Concurrency | 2 files in flight; queue order = order selected |
| Transport | `XMLHttpRequest` `PUT signedUrl` with the file as body and `Content-Type` = declared type. Progress from `xhr.upload.onprogress` |
| Retry | Up to 3 retries per file on network error, timeout or 5xx, backed off at 1 s, 3 s and 9 s with ±20 % jitter |
| No retry | 4xx other than 408, 409 and 429. Example: 400 from a bucket type or size rejection → file error `FILE_TYPE_NOT_ALLOWED` or `FILE_TOO_LARGE` |
| 409 / "already exists" | Counted as uploaded; finalize verifies |
| Timeout | No hard total timeout. Stall detection: no progress for 60 s → abort and retry |
| Progress | Per file: `loaded / total`. Overall: sum of loaded / sum of sizes. Updates throttled to about 10 per second |
| Cancel | Removing a file before upload completes aborts its XHR. The manifest changes, so the next *Send* uses a new key |
| Page leave | `beforeunload` prompt while state is Uploading or Finalizing |
| Wake lock (P1) | `navigator.wakeLock.request('screen')` while uploading, where supported; released afterwards |
| Offline | `online`/`offline` events pause and resume the queue; the UI shows "Waiting for connection…" |

## 6. Finalize verification (server)

```mermaid
sequenceDiagram
  autonumber
  participant C as Customer browser
  participant N as finalize route
  participant DB as Postgres
  participant S as Storage
  C->>N: POST finalize with idempotencyKey
  N->>DB: select submission by id
  alt not found or key mismatch
    N-->>C: 404 NOT_FOUND
  else already finalized
    N-->>C: 200 stored receipt
  else pending
    loop each manifest file, 4 at a time
      N->>S: info path - exists and size
      N->>S: download range bytes 0-7
      N->>S: download last 1024 bytes for PDF
    end
    alt any object missing
      N-->>C: 422 UPLOAD_INCOMPLETE with file list
    else content or size problem
      N->>S: remove offending objects
      N-->>C: 422 FILE_CONTENT_MISMATCH or FILE_CORRUPT or FILE_SIZE_MISMATCH
    else all good
      N->>DB: rpc finalize_submission
      DB-->>N: receipt or error code
      N-->>C: 201 receipt
    end
  end
```

Verification rules are in [file storage](07-file-storage-and-documents.md#5-content-verification). Ranged reads use signed URLs with an HTTP `Range` header (verify support in P3-T09). If ranged reads are unavailable, the server downloads the object in full, which is bounded by the 20 MB limit.

## 7. Failure handling (PRD §16 and Workflow §9)

| Case | Detected by | Customer sees | System state | Test |
| --- | --- | --- | --- | --- |
| Unknown store slug | Page render or intent | "We couldn't find this store. Please scan the QR code again." | Nothing created | TC-EDGE-01 |
| Store paused | Page render, intent or finalize | "{Store} is not accepting uploads right now." | Nothing, or a pending submission that will be abandoned | TC-EDGE-02, TC-INT-16 |
| Store suspended | Same | Neutral "This store is not available." | Same | TC-EDGE-03 |
| Missing name or phone | Client (and server) validation | Inline field errors | Nothing | TC-EDGE-04 |
| Invalid phone | Same | "Enter a 10-digit mobile number" | Nothing | TC-EDGE-05 |
| Unsupported file (incl. HEIC) | Client on select; server on intent; bucket MIME list; magic bytes | "Only PDF, JPG and PNG files can be sent." | File rejected before upload | TC-EDGE-06 |
| Over limits | Client on select; server on intent; bucket size limit | Which limit was hit, in plain words | Nothing | TC-EDGE-07 |
| Network drops mid-upload | XHR error or stall | "Connection lost. Retrying…", then *Retry* | Pending submission | TC-EDGE-08 |
| One file fails after retries | Upload manager | That file marked: *Retry* / *Remove* | Pending; other files uploaded | TC-EDGE-09 |
| Double click on *Send* | Button disabled plus same key | Nothing extra | One submission, one order | TC-EDGE-10, TC-INT-06 |
| Database fails after upload | Finalize returns 503 | "Something went wrong. Your files are safe. Try again." | Pending; retrying finalize with the same key succeeds | TC-EDGE-11 |
| Very large PDF (~19 MB) | — | Progress bar | Normal | TC-EDGE-16, TC-DEV-06 |
| Corrupt or renamed file | Finalize verification | "One of your files could not be read. Please choose a different file." | Object removed; pending | TC-DEV-08 |
| Rate limited | Intent or finalize 429 | "Too many attempts. Please wait a minute and try again." | Nothing | TC-INT-14 |

The texts above are summaries. The exact wording lives in the [microcopy deck](../03-design/10-content-and-microcopy.md#4-error-messages-by-code).

## 8. Success page

`/s/[slug]/success` is rendered on the client from `sessionStorage['xr:receipt:{slug}']`:

- order number in large type
- store name
- file count and file names (held only in this browser tab)
- time
- "Show this number at the counter"
- "Pay at the shop when you collect." (no payment button, PRD §8.1)
- a link to `/privacy` (copy in the [microcopy deck](../03-design/10-content-and-microcopy.md))
- *Send more files*

It makes **no server call** that could reveal order data. The URL carries no order number, so it cannot be bookmarked or shared to look orders up; status lookup is BL-001. If the receipt is missing (new tab), the page shows "Your files have been sent. If you need help, ask at the counter." Layout: [customer screens §6](../03-design/06-screens-public-and-customer.md#6-success-page-sslugsuccess).

## 9. Measurements (OBS-06)

| Metric | How |
| --- | --- |
| Time to fill (`client_fill_ms`) | `performance.now()` at first interaction → first *Send* press; sent with finalize |
| Upload duration | `finalized_at − submissions.created_at` |
| Success rate | `finalized / (finalized + abandoned + failed)` per week, from `submissions` (rows are kept 7 days, so the query runs weekly) |
| Retry counts | Sentry breadcrumbs on the client only (no PII); not stored in the database |
| Submission to dashboard | `orders.first_listed_at − orders.submitted_at` ([realtime](08-realtime-and-notifications.md)) |

The pilot queries are in [observability](../01-architecture/09-observability.md) and `supabase/queries/pilot_metrics.sql` (P7-T11).
