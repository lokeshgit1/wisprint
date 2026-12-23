# API Specification

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §6, §7, §11, §12, §13 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §4–§17 · **Related:** [Validation & errors](11-validation-and-error-handling.md) · [Auth design](09-authentication-and-authorization.md) · [Functions & RLS](03-database-functions-and-rls.md) · [ADR-0004](../01-architecture/adr/ADR-0004-direct-to-storage-signed-uploads.md) · [ADR-0005](../01-architecture/adr/ADR-0005-two-phase-idempotent-submission.md) · [ADR-0007](../01-architecture/adr/ADR-0007-downloads-preview-and-client-side-zip.md)

## 1. Conventions

| Topic | Rule |
| --- | --- |
| Transport | HTTPS only; JSON bodies `application/json; charset=utf-8`; field names in `camelCase` |
| Runtime | Next.js route handlers on the Node.js runtime, region `bom1`; `dynamic = 'force-dynamic'` for every `/api/*` route |
| Identity | Dashboard/admin: Clerk session cookie, verified on the server on **every** request. Public: anonymous. System: signature or bearer secret |
| Tenant | Never taken from the client. Dashboard routes use `ctx.storeId` from the [auth context](09-authentication-and-authorization.md#4-auth-context); public routes resolve the store from the slug |
| Validation | Shared Zod schemas in `src/lib/validation/*`; unknown keys rejected (`.strict()`) |
| Errors | `{"error":{"code":"…","message":"…","details":{…},"requestId":"…"}}`. Codes and HTTP statuses: [error catalogue](11-validation-and-error-handling.md#5-error-catalogue) |
| Success | Plain JSON object (no `data` wrapper). Timestamps are ISO-8601 UTC strings |
| Request ID | `x-request-id` response header on every response; the same value appears in logs and Sentry |
| Caching | `Cache-Control: no-store` on all dashboard, admin and submission responses; public store lookup is cached briefly (§3.1) |
| IDs | UUIDs internally. The public surface exposes only `slug`, `orderNumber`, and the caller's own `submissionId`/`fileId`s (QR-07) |
| Versioning | Unversioned paths: client and server deploy together. Breaking changes follow expand → migrate → contract ([release plan](../04-plan/09-release-and-deployment-plan.md)) |

### 1.1 Auth levels used below

| Level | Meaning |
| --- | --- |
| `public` | No identity; rate limited |
| `member:<permission>` | Valid Clerk session + active membership + the role grants `<permission>` |
| `admin:<permission>` | Valid Clerk session + `platform_admins` row (P1) |
| `system:<mechanism>` | Webhook signature or cron bearer secret |

## 2. Endpoint index

| # | Method | Path | Auth | Rate limit | PRD | Task |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | GET | `/api/public/stores/{slug}` | public | lookup 60/min/IP | UP-01, QR-02 | P2-T04 |
| 2 | POST | `/api/public/stores/{slug}/submissions` | public | intent 10/10 min/IP + 300/h/store | UP-02…UP-12 | P3-T07 |
| 3 | POST | `/api/public/submissions/{submissionId}/finalize` | public | finalize 20/10 min/IP | ORD-01, UP-12, UP-13 | P3-T09 |
| 4 | GET | `/api/dashboard/orders` | member:`orders.read` | — | ORD-04, ORD-05, ORD-12, ORD-13 | P4-T01 |
| 5 | GET | `/api/dashboard/orders/{orderId}` | member:`orders.read` | — | ORD-06, ORD-11, ORD-14 | P4-T05 |
| 6 | POST | `/api/dashboard/orders/{orderId}/viewed` | member:`orders.update_status` | — | RT-02 | P4-T05 |
| 7 | POST | `/api/dashboard/orders/seen` | member:`orders.read` | — | OBS-06 | P4-T01 |
| 8 | PATCH | `/api/dashboard/orders/{orderId}/status` | member:`orders.update_status` | — | ORD-10, ORD-11 | P4-T10 |
| 9 | GET | `/api/dashboard/orders/{orderId}/files/{fileId}/preview` | member:`files.read` | — | ORD-09 | P4-T06 |
| 10 | GET | `/api/dashboard/orders/{orderId}/files/{fileId}/download` | member:`files.read` | — | ORD-07 | P4-T07 |
| 11 | GET | `/api/dashboard/orders/{orderId}/download-all` | member:`files.read` | — | ORD-08 | P4-T08 |
| 12 | GET | `/api/dashboard/stats` | member:`orders.read` | — | OBS-03 | P4-T13 |
| 13 | GET | `/api/dashboard/qr.png` | member:`qr.read` | — | QR-03, QR-04 | P2-T06 |
| 14 | GET | `/api/dashboard/team` (P1) | member:`team.manage` | — | TEAM-05 | P6-T04 |
| 15 | POST | `/api/dashboard/team/invitations` (P1) | member:`team.manage` | 20/day/store | TEAM-01 | P6-T02 |
| 16 | DELETE | `/api/dashboard/team/invitations/{invitationId}` (P1) | member:`team.manage` | — | TEAM-01 | P6-T02 |
| 17 | PATCH | `/api/dashboard/team/members/{memberId}` (P1) | member:`team.manage` | — | TEAM-03 | P6-T04 |
| 18 | GET | `/api/admin/stores` (P1) | admin:`admin.stores.read` | — | ADM-02 | P6-T07 |
| 19 | GET | `/api/admin/stores/{storeId}` (P1) | admin:`admin.stores.read` | — | ADM-02 | P6-T07 |
| 20 | POST | `/api/admin/stores/{storeId}/suspend` (P1) | admin:`admin.stores.suspend` | — | ADM-03 | P6-T08 |
| 21 | POST | `/api/admin/stores/{storeId}/reactivate` (P1) | admin:`admin.stores.suspend` | — | ADM-03 | P6-T08 |
| 22 | GET | `/api/admin/orders/lookup` (P1) | admin:`admin.orders.lookup` | 60/h/admin | ADM-04 | P6-T09 |
| 23 | GET | `/api/admin/audit` (P1) | admin:`admin.audit.read` | — | ADM-05, ADM-06 | P6-T10 |
| 24 | GET | `/api/admin/jobs` (P1) | admin:`admin.jobs.read` | — | ADM-07 | P6-T11 |
| 25 | POST | `/api/webhooks/clerk` | system:Svix signature | — | AUTH-01 | P1-T14 |
| 26 | GET | `/api/cron/retention` | system:`CRON_SECRET` | — | RET-02…RET-04 | P5-T09 |
| 27 | GET | `/api/health` | public | — | OBS-01 | P1-T13 |

Server actions (§6) cover store creation, profile, availability, logo and invitation acceptance.

## 3. Public endpoints

### 3.1 `GET /api/public/stores/{slug}`

Returns public store information and current limits for the upload page. The `/s/[slug]` page uses the same service function on the server; this endpoint lets an open page re-check availability before submitting.

| Item | Specification |
| --- | --- |
| Path param | `slug`: lowercased, must match `^[a-z0-9-]{3,60}$`. Anything else → `404 STORE_NOT_FOUND`, the same response as an unknown slug |
| Cache | `Cache-Control: public, s-maxage=30, stale-while-revalidate=30`. Profile and availability changes invalidate the store's cache tag |
| Rate limit | `lookup:ip:{ipHash}` 60/min |

**200**

```json
{
  "store": {
    "slug": "lakshmi-xerox-k4p2",
    "name": "Lakshmi Xerox",
    "address": "Shop 4, College Road, Pune",
    "phone": "+919876543210",
    "logoUrl": null,
    "availability": "accepting"
  },
  "limits": {
    "maxFiles": 10,
    "maxFileBytes": 20971520,
    "maxOrderBytes": 52428800,
    "allowedTypes": ["application/pdf", "image/jpeg", "image/png"],
    "allowedExtensions": ["pdf", "jpg", "jpeg", "png"]
  }
}
```

| Store status | `availability` | Fields returned |
| --- | --- | --- |
| `active` | `accepting` | All of the above |
| `paused` | `paused` | Name, address, phone (if visible), logo |
| `suspended` | `unavailable` | Slug only. The page shows a neutral message (DEC-038) |

`phone` is `null` when `public_phone_visible = false` (DEC-034). Store IDs, owner data and status reasons are never returned (QR-07).

### 3.2 `POST /api/public/stores/{slug}/submissions` (intent)

Creates or replays a submission, and returns one signed upload target per file ([ADR-0005](../01-architecture/adr/ADR-0005-two-phase-idempotent-submission.md)).

**Request** (`SubmissionIntentSchema`)

```json
{
  "idempotencyKey": "0b6f6d1e-3c55-4c4e-9a43-0f3f0c9d2a10",
  "customer": { "name": "Asha K", "phone": "98765 43210" },
  "preferences": { "printMode": "bw", "copies": 2, "sides": "double" },
  "instructions": "Please staple",
  "consent": { "accepted": true, "noticeVersion": "2027-01" },
  "files": [
    { "clientFileId": "c1", "name": "Assignment 3.pdf", "size": 2483021, "type": "application/pdf" },
    { "clientFileId": "c2", "name": "photo.JPG", "size": 1830221, "type": "image/jpeg" }
  ]
}
```

| Field | Rule |
| --- | --- |
| `idempotencyKey` | UUID v4, generated by the browser once per submission attempt |
| `customer.name` | Trimmed, 2–60 characters, letters in any script plus spaces and `.'-` ([validation](11-validation-and-error-handling.md)) |
| `customer.phone` | Indian mobile; normalised to `+91XXXXXXXXXX` ([phone rules](11-validation-and-error-handling.md#3-phone-normalisation)) |
| `preferences` (P1) | Optional; defaults `unspecified` / 1 / `unspecified` |
| `instructions` (P1) | Optional, ≤ 500 characters, control characters stripped |
| `consent` | `accepted` must be `true`; `noticeVersion` must equal the current `PRIVACY_NOTICE_VERSION`. A stale version → 400 and the client reloads the notice (PRIV-01, OQ-007). Stored as `privacy_notice_version` |
| `files` | 1–10 entries; `size` 1 B–20 MB each, total ≤ 50 MB; extension and type must both be allowed and consistent |

**Server steps**

1. Rate limit (IP, then store).
2. Resolve the store from the slug; it must be `active`.
3. Validate.
4. Compute `manifestHash` = SHA-256 of the canonical JSON: normalised phone, trimmed name, preferences, instructions, and files sorted by `clientFileId`.
5. Look up `(store_id, idempotency_key)`:

| Found | Same hash? | Response |
| --- | --- | --- |
| No | — | Insert the submission (pre-allocated `order_id`, `file_id`s, `expires_at = now + 2 h`), sign uploads → **201** |
| `pending` | yes | Re-sign uploads for the same paths → **200** |
| `pending` | no | **409 `IDEMPOTENCY_CONFLICT`** |
| `finalized` | any | **200** `{ "status": "finalized", "receipt": {…} }` |
| `abandoned` / `failed` or expired | any | **410 `SUBMISSION_EXPIRED`** (the client creates a new key) |

**201 / 200**

```json
{
  "submissionId": "9a1c…",
  "status": "pending",
  "expiresAt": "2027-01-27T08:15:00Z",
  "uploads": [
    {
      "clientFileId": "c1",
      "fileId": "6f1c…",
      "signedUrl": "https://<project>.supabase.co/storage/v1/object/upload/sign/customer-documents/…?token=…",
      "token": "…",
      "contentType": "application/pdf"
    }
  ]
}
```

| Errors | When |
| --- | --- |
| 400 `VALIDATION_FAILED` | Schema failure; `details.fields` maps each field to a message key |
| 404 `STORE_NOT_FOUND` | Unknown or invalid slug |
| 409 `STORE_PAUSED` / `STORE_UNAVAILABLE` | Store not accepting orders |
| 409 `IDEMPOTENCY_CONFLICT` | Same key, different content |
| 410 `SUBMISSION_EXPIRED` | Key belongs to an abandoned or expired submission |
| 422 `TOO_MANY_FILES` / `FILE_TOO_LARGE` / `ORDER_TOO_LARGE` / `FILE_TYPE_NOT_ALLOWED` / `FILE_EMPTY` | Limit checks; `details.files[]` names the offending `clientFileId`s |
| 429 `RATE_LIMITED` | With a `Retry-After` header |
| 503 `SERVICE_UNAVAILABLE` | Storage or database unavailable; safe to retry with the same key |

### 3.3 `POST /api/public/submissions/{submissionId}/finalize`

**Request** (`FinalizeSchema`): `{ "idempotencyKey": "<uuid>", "clientFillMs": 48210 }`. `clientFillMs` is optional, 0–3,600,000. It is the time from page load to the first Send press (OBS-06).

**Server steps**

1. Rate limit.
2. Load the submission by `id`. It must exist **and** its key must equal `idempotencyKey`, otherwise `404 NOT_FOUND`.
3. If it is already `finalized`, return the receipt (**200**).
4. Verify every manifest object in parallel (≤ 4 at a time):
   - existence and size (`info`)
   - the first 8 bytes (magic number)
   - for PDFs, the last 1 KB (must contain `%%EOF`)

   Details: [file storage](07-file-storage-and-documents.md#5-content-verification).
5. If verification fails, delete the offending objects. Then respond **422** with per-file results, and keep the submission `pending`. If any object is missing, respond **422 `UPLOAD_INCOMPLETE`**; the client re-uploads just those files and finalizes again.
6. Call `finalize_submission(...)`. Map its errors.
7. Log `submission.finalized` (no PII) and return **201**.

**201 / 200**

```json
{
  "receipt": {
    "orderNumber": "XR-7K4P2M",
    "submittedAt": "2027-01-27T06:16:41Z",
    "fileCount": 2,
    "store": { "name": "Lakshmi Xerox", "slug": "lakshmi-xerox-k4p2" }
  }
}
```

**422 (verification)**

```json
{
  "error": {
    "code": "FILE_CONTENT_MISMATCH",
    "message": "One of your files could not be accepted.",
    "details": {
      "files": [
        { "clientFileId": "c2", "fileId": "8d2e…", "code": "FILE_CONTENT_MISMATCH" }
      ]
    },
    "requestId": "req_…"
  }
}
```

Top-level code precedence: `UPLOAD_INCOMPLETE` > `FILE_CONTENT_MISMATCH` > `FILE_CORRUPT` > `FILE_SIZE_MISMATCH`. Other errors:

- 404 `NOT_FOUND`
- 409 `STORE_PAUSED` / `STORE_UNAVAILABLE`
- 410 `SUBMISSION_EXPIRED`
- 429 `RATE_LIMITED`
- 503 `SERVICE_UNAVAILABLE`

## 4. Dashboard endpoints

Common to all dashboard endpoints:

- `getAuthContext()` → permission check → tenant-scoped query.
- Foreign or unknown IDs return **404 `NOT_FOUND`**, never 403 (SEC-11).
- Every response carries `Cache-Control: no-store`.

### 4.1 `GET /api/dashboard/orders`

| Query param | Values | Default |
| --- | --- | --- |
| `status` | `active` (NEW + PRINTING), `NEW`, `PRINTING`, `COMPLETED`, `CANCELLED`, `all` | `active` |
| `cursor` | Opaque base64url of `submittedAt\|id` from the previous page | — |
| `limit` | 1–50 | 25 |
| `q` (P1) | `XR-` reference (exact match), phone digits (≥ 4: suffix match on the normalised phone), or name (≥ 2 characters, case-insensitive prefix match on any word) | — |
| `from`, `to` (P1) | `YYYY-MM-DD`, interpreted in the store's timezone; `to` is inclusive | — |

Ordering: `submitted_at desc, id desc` (ORD-05). Keyset: `(submitted_at, id) < (cursorTs, cursorId)`.

**200**

```json
{
  "orders": [
    {
      "id": "3c0e…",
      "orderNumber": "XR-7K4P2M",
      "customerName": "Asha K",
      "customerPhone": "+919876543210",
      "status": "NEW",
      "submittedAt": "2027-01-27T06:16:41Z",
      "fileCount": 2,
      "totalSizeBytes": 4313242,
      "preferences": { "printMode": "bw", "copies": 2, "sides": "double" },
      "hasInstructions": true,
      "isUnviewed": true,
      "filesAvailable": true,
      "version": 1
    }
  ],
  "nextCursor": null,
  "serverTime": "2027-01-27T06:16:45Z"
}
```

`filesAvailable` is `false` once `files_purged_at` is set (RET-05).

### 4.2 `GET /api/dashboard/orders/{orderId}`

**200**

```json
{
  "order": {
    "id": "3c0e…", "orderNumber": "XR-7K4P2M", "status": "PRINTING", "version": 2,
    "customerName": "Asha K", "customerPhone": "+919876543210",
    "preferences": { "printMode": "bw", "copies": 2, "sides": "double" },
    "instructions": "Please staple", "cancelReason": null,
    "submittedAt": "…", "firstViewedAt": "…", "printingAt": "…",
    "completedAt": null, "cancelledAt": null, "filesPurgedAt": null
  },
  "files": [
    { "id": "6f1c…", "name": "Assignment 3.pdf", "mimeType": "application/pdf",
      "sizeBytes": 2483021, "sortIndex": 0, "available": true, "expiresAt": "…" }
  ],
  "history": [
    { "type": "submitted", "newStatus": "NEW", "actor": { "type": "customer" }, "at": "…" },
    { "type": "viewed", "actor": { "type": "staff", "name": "Ravi" }, "at": "…" },
    { "type": "status_changed", "oldStatus": "NEW", "newStatus": "PRINTING",
      "actor": { "type": "staff", "name": "Ravi" }, "at": "…" }
  ],
  "allowedTransitions": ["COMPLETED", "CANCELLED"]
}
```

Staff names come from `store_members.display_name` in the same store. Unknown or removed staff are shown as "Staff member".

### 4.3 `POST /api/dashboard/orders/{orderId}/viewed`

No body. Calls `mark_order_viewed`. **200** `{ "firstView": true|false }`. The order page calls it once when it loads.

### 4.4 `POST /api/dashboard/orders/seen`

Body `{ "orderIds": ["…"] }` (1–50 UUIDs). Calls `mark_orders_listed`. **200** `{ "updated": 2 }`.

The client sends the IDs of orders rendered for the first time on this page view, batched with a 1 s debounce. This records `first_listed_at`, which feeds the submission-to-dashboard latency metric (OBS-06).

### 4.5 `PATCH /api/dashboard/orders/{orderId}/status`

**Request** (`StatusChangeSchema`): `{ "expectedStatus": "NEW", "status": "PRINTING", "cancelReason": "Customer did not come" }`. `cancelReason` is allowed only with `CANCELLED`, ≤ 200 characters.

**Steps**

1. Validate the transition with the shared table (fast 422).
2. Call `transition_order_status(...)` with the configured terminal TTL (72 h or 24 h).
3. Log `order.status_changed`.

**200** `{ "order": { "id": "…", "status": "PRINTING", "version": 2, "updatedAt": "…" } }`

| Error | Client behaviour |
| --- | --- |
| 409 `STATUS_CONFLICT` `{ currentStatus }` | If `currentStatus` equals the requested status, treat as success (double click). Otherwise show "Already changed to {status} by someone else" and refresh |
| 422 `INVALID_TRANSITION` | Refresh; should not happen from the UI |
| 404 `NOT_FOUND` | "This order is not available" |

### 4.6 `GET …/orders/{orderId}/files/{fileId}/preview`

1. Look up the file with `id = fileId and order_id = orderId and store_id = ctx.storeId` (TC-ISO-11).
2. Deleted → **410 `FILE_EXPIRED`**.
3. Write audit `file.preview`.
4. Create a 300 s signed URL (inline).

**200** `{ "url": "…", "expiresAt": "…", "mimeType": "application/pdf", "name": "Assignment 3.pdf" }`

### 4.7 `GET …/orders/{orderId}/files/{fileId}/download`

The same lookup, then audit `file.download`. Responds **302** to a 60 s signed URL created with `download: <safe name>` (`Content-Disposition: attachment`). Headers: `Cache-Control: no-store`, `Referrer-Policy: no-referrer`.

This endpoint is used as a plain link, so errors on navigation requests (`Accept: text/html`) redirect to `/dashboard/orders/{orderId}?fileError=<CODE>`, which shows a toast. Other requests get the JSON envelope.

### 4.8 `GET …/orders/{orderId}/download-all`

Authorises the order, then writes audit `order.download_all` with the file count. **200**

```json
{
  "zipName": "XR-7K4P2M.zip",
  "expiresAt": "…",
  "files": [
    { "fileId": "6f1c…", "name": "Assignment 3.pdf", "url": "…", "size": 2483021 },
    { "fileId": "8d2e…", "name": "photo.jpg", "url": "…", "size": 1830221 }
  ],
  "skipped": []
}
```

Rules:

- Names are sanitised and unique within the order (`name (2).pdf`) ([filenames](07-file-storage-and-documents.md#6-filenames)).
- Expired files are listed in `skipped`.
- If every file is expired → **410 `FILE_EXPIRED`**.
- URLs are valid for 300 s.

### 4.9 `GET /api/dashboard/stats`

**200** `{ "new": 3, "newUnviewed": 1, "printing": 2, "completedToday": 14, "cancelledToday": 1, "receivedToday": 18, "dayStart": "2027-01-26T18:30:00Z", "timezone": "Asia/Kolkata" }`

### 4.10 `GET /api/dashboard/qr.png`

| Param | Values |
| --- | --- |
| `size` | `512`, `1024`, `2048` (default `2048`) |
| `download` | `1` adds `Content-Disposition: attachment; filename="<slug>-qr.png"` |

- Returns `image/png`. The QR encodes `${NEXT_PUBLIC_APP_URL}/s/{slug}` with error correction Q and a 4-module quiet zone ([ADR-0012](../01-architecture/adr/ADR-0012-manual-printing-and-print-css-poster.md)).
- `Cache-Control: private, max-age=86400`. The slug is immutable, so the image never changes for a store.
- With `download=1`, writes the audit event `qr.downloaded` (best effort: a failed audit write does not block the download). The poster page writes `qr.poster_viewed` when it renders. Both feed the pilot metric "stores that generated a QR" ([observability §6](../01-architecture/09-observability.md#6-pilot-metrics-prd-32-and-how-each-is-measured)).

### 4.10a Store Logo Signed Upload (`POST /api/dashboard/store-profile/logo/*`)

- `POST /api/dashboard/store-profile/logo/intent`: Body `{ name, size, type }` (`LogoUploadIntentSchema`, `size <= 1 MB`, `PNG/JPEG/WebP`). Requires `store.update`. Returns **201** `{ fileId, ext, signedUrl, token, contentType }` scoped to `store-logos/{storeId}/{fileId}.{ext}`.
- Browser uploads directly via `PUT` to `signedUrl` (immune to Clerk's 60 s session JWT expiry on slow connections).
- `POST /api/dashboard/store-profile/logo/finalize`: Body `{ fileId, ext }` (`LogoUploadFinalizeSchema`). Requires `store.update`. Verifies object size (`<= 1 MB`) and magic bytes (`PNG/JPEG/WebP`), deletes offending objects on failure, sets `stores.logo_storage_path`, removes any previous logo object, logs `store.logo_updated`, and invalidates `store:{slug}` via `revalidateTag(tag, { expire: 0 })`. Returns **200** `{ logoUrl }`.

### 4.11 Team (P1)

| Endpoint | Request | Response / rules |
| --- | --- | --- |
| `GET /api/dashboard/team` | — | `{ members: [{ id, displayName, email, role, status, joinedAt }], invitations: [{ id, email, status, expiresAt, createdAt }] }`. A `pending` invitation past `expiresAt` is reported as `expired` |
| `POST /api/dashboard/team/invitations` | `{ "email": "staff@example.com" }` | Creates a `store_invitations` row (7-day expiry, token hash) and sends a Clerk invitation email that links to `/invite/{token}`. **201** `{ invitation }`. Errors: 409 `INVITATION_EXISTS` (pending already), 400 |
| `DELETE /api/dashboard/team/invitations/{id}` | — | Sets status `revoked`. **204** |
| `PATCH /api/dashboard/team/members/{memberId}` | `{ "status": "disabled" \| "active" }` | Cannot target the owner (422 `CANNOT_MODIFY_OWNER`). Writes audit `member.disabled` / `member.enabled`. **200** |

## 5. Admin endpoints (P1)

Rules for all admin endpoints:

- Require a `platform_admins` row.
- Live under `/api/admin/*`, separate from store routes.
- Write an `admin.*` audit event on every call, reads included (ADM-06).
- Never return customer name, phone or filenames, except through the break-glass procedure in the [support runbook](../06-living-docs/runbooks/store-support-and-suspension.md) (ADM-08).

| Endpoint | Request | Response |
| --- | --- | --- |
| `GET /api/admin/stores` | `q` (name or slug), `status`, `cursor` | `{ stores: [{ id, slug, name, status, createdAt, ordersLast7d, lastOrderAt }], nextCursor }` |
| `GET /api/admin/stores/{storeId}` | — | Store profile, members (name, role, status), counts by status, last 20 audit events for the store, current rate-limit pressure |
| `POST /api/admin/stores/{storeId}/suspend` | `{ "reason": "…" }` (5–300 characters) | Calls `admin_set_store_status('suspend')`. **200** `{ status: "suspended" }` |
| `POST /api/admin/stores/{storeId}/reactivate` | `{}` | **200** `{ status: "active" }` |
| `GET /api/admin/orders/lookup` | `orderNumber=XR-XXXXXX` | `{ order: { orderNumber, store: { slug, name }, status, submittedAt, fileCount, totalSizeBytes, filesPurgedAt, events: [{ type, at, actorType }] } }`. No customer fields |
| `GET /api/admin/audit` | `storeId`, `action`, `actorType`, `from`, `to`, `cursor` | `{ events: [...], nextCursor }`. Metadata is shown as stored (it never contains PII) |
| `GET /api/admin/jobs` | — | `{ runs: [last 48 job_runs], stuckFiles: count where delete_attempts ≥ 5, pendingSubmissions, abandonedUncleaned }` |

## 6. Server actions

Server actions are POST endpoints under the hood. They perform the same `getAuthContext()` + permission checks as route handlers; hidden UI is not protection. Each returns `{ ok: true, … } | { ok: false, error: { code, message, fields? } }`.

| Action | Input schema | Permission | Effects | Task |
| --- | --- | --- | --- | --- |
| `createStoreAction` | `CreateStoreSchema` `{ name, phone, address }` | Signed in; must not already own a store | `create_store_with_owner(...)`; sets the `xr_active_store` cookie; redirects to `/dashboard/qr?welcome=1` | P2-T02 |
| `updateStoreProfileAction` | `UpdateStoreProfileSchema` `{ name, phone, address, publicPhoneVisible }` | `store.update` | Updates `stores`; audit `store.profile_updated` (changed field names only); invalidates the public cache tag | P2-T03 |
| `setStoreAvailabilityAction` (P1) | `{ status: "active" \| "paused" }` | `store.update` | `set_store_availability(...)`; invalidates the cache tag | P2-T09 |
| `removeStoreLogoAction` (P1) | — | `store.update` | Removes the object; `logo_storage_path = null` | P2-T10 |
| `acceptInvitationAction` (P1) | `{ token }` | Signed in with a verified email | `accept_store_invitation(sha256(token), …)`; sets `xr_active_store`; redirects to `/dashboard` | P6-T03 |

`next.config` sets `serverActions.bodySizeLimit = '2mb'`. Next.js checks the `Origin` header of server actions against the host (CSRF protection); keep `serverActions.allowedOrigins` empty. Store logo uploads use the direct-to-storage signed upload endpoints (`POST /api/dashboard/store-profile/logo/intent` and `/finalize`) so binary transfers on slow connections are not bounded by short-lived session JWTs.

## 7. System endpoints

### 7.1 `POST /api/webhooks/clerk`

| Item | Specification |
| --- | --- |
| Verification | Svix signature with `CLERK_WEBHOOK_SIGNING_SECRET`, using Clerk's `verifyWebhook` helper. Failure → **400 `WEBHOOK_SIGNATURE_INVALID`** (logged; no details echoed) |
| `user.updated` | Refresh the `store_members.email` / `display_name` snapshots for that user |
| `user.deleted` | Set all of the user's memberships to `disabled`; audit `member.disabled` (actor `system`). A deleted owner leaves the store ownerless; the [support runbook](../06-living-docs/runbooks/store-support-and-suspension.md) covers it |
| Other events | **200** and ignore |
| Idempotency | Handlers are naturally idempotent (they set state); duplicate deliveries are harmless |

### 7.2 `GET /api/cron/retention`

| Item | Specification |
| --- | --- |
| Auth | `Authorization: Bearer ${CRON_SECRET}`, constant-time compare. Otherwise **401** with no body detail |
| Schedule | `0 * * * *` in `vercel.json` (production only; staging is triggered manually) |
| Behaviour | Runs the sub-jobs within a ~45 s budget; `maxDuration = 60` (verify the plan limit at Phase 0) ([jobs](12-background-jobs-and-retention.md)) |
| Response | **200** `{ "runId": "…", "subJobs": [{ "name": "expire-files", "status": "succeeded", "stats": { "claimed": 120, "deleted": 120, "failed": 0 } }] }`, or **500** when any sub-job failed (makes the Sentry check-in fail) |

### 7.3 `GET /api/health`

- **200** `{ "status": "ok", "version": "<short git sha>", "time": "…", "checks": { "db": "ok" } }`.
- **503** when the database check fails.
- `Cache-Control: no-store`.
- Returns no configuration or secrets. Used by the uptime monitor every 5 minutes (alert AL-01).

## 8. Response headers

| Header | Where | Value |
| --- | --- | --- |
| `x-request-id` | All | Request correlation ID |
| `Cache-Control` | Dashboard, admin, submissions, health | `no-store` |
| `Retry-After` | 429 responses | Seconds until the window resets |
| `Referrer-Policy` | Download redirects | `no-referrer` |
| Security headers | All pages and APIs | See [security architecture](../01-architecture/06-security-architecture.md) (CSP, HSTS, `X-Content-Type-Options`, frame-ancestors) |

## 9. Contract tests

Integration tests call each route handler directly with a fake auth context and assert:

- status codes and the JSON shape, using a Zod response schema shared with the client
- the error code for each documented failure
- the absence of internal fields (`store_id`, `storage_path`, `owner_clerk_user_id`) in public responses (TC-INT-03, TC-ISO-06)

The cases are in the [testing strategy](17-testing-strategy.md).
