# Validation and Error Handling

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §7.4, §12, §15 (Usability, Maintainability), §16 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §8–§9, §26 · **Related:** [API spec](04-api-specification.md) · [Microcopy deck](../03-design/10-content-and-microcopy.md) · [Configuration](15-configuration-and-feature-flags.md)

## 1. Principles

1. **One schema, two sides.** Zod schemas in `src/lib/validation/` run in the browser for instant feedback and on the server as the authority (NFR-12).
2. **Strict input.** `.strict()` objects. Unknown keys, including any `storeId`, are rejected with `VALIDATION_FAILED` (TC-ISO-05).
3. **Normalise, then validate.** Trim, apply Unicode NFC and collapse whitespace before length checks. Store the normalised value.
4. **Errors are codes, not prose.** The server returns a stable `code`; the UI maps it to copy in the [microcopy deck](../03-design/10-content-and-microcopy.md). The `message` field is plain developer English.
5. **Fail closed, explain kindly.** Security failures reveal nothing (404 for foreign resources). User mistakes get a specific, fixable message (NFR-06).

## 2. Schema catalogue

| Schema | File | Used by | Key rules |
| --- | --- | --- | --- |
| `SlugParamSchema` | `common.ts` | Public routes, `/s/[slug]` | Lowercased; `^[a-z0-9-]{3,60}$` |
| `UuidParamSchema` | `common.ts` | All ID params | UUID; invalid → treated as not found (404) |
| `CustomerNameSchema` | `customer.ts` | Intent | §4.1 |
| `IndianMobileSchema` | `phone.ts` | Intent | §3 (mobile) |
| `StorePhoneSchema` | `phone.ts` | Onboarding, profile | §3 (mobile or landline) |
| `PrintPreferencesSchema` | `order.ts` | Intent | `printMode ∈ {bw, colour, unspecified}`; `copies` integer 1–99; `sides ∈ {single, double, unspecified}`; all optional with defaults |
| `InstructionsSchema` | `order.ts` | Intent | §4.2 |
| `FileDescriptorSchema` | `files.ts` | Intent, client picker | `clientFileId` 1–40 characters `[A-Za-z0-9_-]`; `name` 1–255; `size` 1…20,971,520; `type` + extension consistent ([file storage §3.1](07-file-storage-and-documents.md#31-accepted-extensions-and-types)) |
| `SubmissionIntentSchema` | `submission.ts` | `POST …/submissions` | `idempotencyKey` UUID; `customer`; `preferences?`; `instructions?`; `consent` (`accepted: true`, `noticeVersion` = current `PRIVACY_NOTICE_VERSION`); `files` 1–10 with total ≤ 52,428,800 and unique `clientFileId` |
| `FinalizeSchema` | `submission.ts` | `POST …/finalize` | `idempotencyKey` UUID; `clientFillMs?` integer 0–3,600,000 |
| `OrdersQuerySchema` | `dashboard.ts` | `GET /api/dashboard/orders` | `status` enum; `cursor` base64url ≤ 200; `limit` 1–50; `q` ≤ 60; `from`/`to` `YYYY-MM-DD`, with `from ≤ to` and a span ≤ 366 days |
| `StatusChangeSchema` | `dashboard.ts` | `PATCH …/status` | `expectedStatus`, `status` ∈ statuses; `cancelReason` ≤ 200, only with `CANCELLED` |
| `SeenSchema` | `dashboard.ts` | `POST …/orders/seen` | `orderIds` 1–50 unique UUIDs |
| `CreateStoreSchema` | `store.ts` | Onboarding | `name` 2–80 (§4.3); `phone` StorePhone; `address` 5–300 |
| `UpdateStoreProfileSchema` | `store.ts` | Profile | Same fields + `publicPhoneVisible` boolean |
| `AvailabilitySchema` (P1) | `store.ts` | Availability action | `status ∈ {active, paused}` |
| `InvitationCreateSchema` (P1) | `team.ts` | Invite | `email`: trimmed, lowercased, ≤ 254, valid email syntax |
| `MemberStatusSchema` (P1) | `team.ts` | Disable / enable | `status ∈ {active, disabled}` |
| `AdminSuspendSchema` (P1) | `admin.ts` | Suspend | `reason` 5–300 |
| `AdminLookupSchema` (P1) | `admin.ts` | Lookup | `orderNumber` uppercased, `^XR-[0-9A-HJKMNP-TV-Z]{6}$` |

Limits come from `src/lib/constants.ts`, the single source for [canonical values](15-configuration-and-feature-flags.md#3-canonical-values).

## 3. Phone normalisation

Code: `normalizeIndianPhone(input, kind: 'mobile' | 'any')` in `src/lib/validation/phone.ts` (TC-UNIT-01).

| Step | Rule |
| --- | --- |
| 1 | Remove spaces, `-`, `.`, `(`, `)` |
| 2 | Strip a leading `+91` or `0091`. Else strip a leading `91` **only if** 12 digits remain. Else strip a leading `0` **only if** 11 digits remain |
| 3 | The remainder must be exactly 10 digits `[0-9]` |
| 4 | `mobile`: the first digit must be 6–9. `any` (store phone): the first digit must be 1–9 |
| 5 | Result: `+91` + 10 digits (E.164) |

| Input | `mobile` result | `any` result |
| --- | --- | --- |
| `98765 43210` | `+919876543210` | `+919876543210` |
| `+91-98765-43210` | `+919876543210` | `+919876543210` |
| `09876543210` | `+919876543210` | `+919876543210` |
| `919876543210` | `+919876543210` | `+919876543210` |
| `020 2612 3456` (Pune landline) | ✘ "Enter a 10-digit mobile number" | `+912026123456` |
| `12345` | ✘ | ✘ |
| `5876543210` | ✘ (starts with 5) | `+915876543210` |

| Use | Format |
| --- | --- |
| Display | `+91 98765 43210` |
| `tel:` links | E.164 |
| Logs and Sentry | Masked `+91******3210` (PRIV-04) |

## 4. Text fields

### 4.1 Customer name

- NFC, trim, collapse internal whitespace.
- 2–60 characters (code points).
- Allowed: letters and marks in any script (`\p{L}\p{M}`), spaces, `.`, `'` and `-`. Anything else → "Use letters only".
- Rendered as text everywhere; never interpreted as HTML.

### 4.2 Instructions (P1)

- Optional; at most 500 characters after normalisation.
- Control characters removed except newlines; 3 or more consecutive newlines collapse to 2.
- Rendered as plain text with `white-space: pre-wrap`. No Markdown and no links.
- The UI hint says: "For example: staple, print on one side. Don't share passwords or personal details here."

### 4.3 Store name and address

- **Store name:** 2–80 characters. Allowed: `\p{L}\p{M}\p{N}`, spaces and `& . , ' - ( ) / #`.
- **Address:** 5–300 characters. Same character set plus newlines, which are rendered as line breaks.

## 5. Error catalogue

| Code | HTTP | When | Retry? | Log level | UI pattern |
| --- | --- | --- | --- | --- | --- |
| `VALIDATION_FAILED` | 400 | Schema failure; `details.fields: { path: messageKey }` | Fix input | info | Inline field errors |
| `WEBHOOK_SIGNATURE_INVALID` | 400 | Bad Svix signature | — | warn | — |
| `UNAUTHENTICATED` | 401 | No or expired session | Sign in | info | Redirect to sign-in |
| `NO_ACTIVE_MEMBERSHIP` | 403 | Signed in, no active membership | — | info | Redirect to `/onboarding` or "No access" |
| `FORBIDDEN` | 403 | Own-tenant permission missing; Origin mismatch | — | warn | 403 page or toast |
| `STORE_SUSPENDED` | 403 | Owner action on a suspended store | — | info | Banner |
| `INVITATION_EMAIL_MISMATCH` (P1) | 403 | Invitation for another email | Switch account | info | Acceptance page message |
| `NOT_FOUND` | 404 | Unknown or foreign resource (identical response) | — | info (warn on a cross-tenant hit) | "Not available" page or toast |
| `STORE_NOT_FOUND` | 404 | Unknown slug | Rescan | info | Store-not-found page |
| `STORE_PAUSED` | 409 | Store paused | Later | info | Paused state |
| `STORE_UNAVAILABLE` | 409 | Store suspended (public) | — | info | Unavailable state |
| `IDEMPOTENCY_CONFLICT` | 409 | Same key, different manifest | New key | warn | Client recreates the key silently and retries once |
| `STATUS_CONFLICT` | 409 | Expected status is stale; `details.currentStatus` | Refresh | info | Toast + refresh |
| `STORE_ALREADY_EXISTS` | 409 | Owner already has a store | — | info | Redirect to dashboard |
| `INVITATION_EXISTS` (P1) | 409 | Pending invite for that email | — | info | Inline |
| `SUBMISSION_EXPIRED` | 410 | Abandoned or past the finalize window | Send again | info | Expired state |
| `FILE_EXPIRED` | 410 | File deleted by retention | — | info | "Files no longer available" |
| `INVITATION_INVALID` (P1) | 410 | Unknown, used, revoked or expired token | Ask for a new invite | info | Acceptance page message |
| `TOO_MANY_FILES` | 422 | > 10 files | Remove files | info | Inline (file list) |
| `FILE_TOO_LARGE` | 422 | > 20 MB | Compress or split | info | Inline per file |
| `LOGO_TOO_LARGE` | 422 | Logo > 1 MB | Choose smaller image | info | Inline + toast |
| `LOGO_TYPE_NOT_ALLOWED` | 422 | Logo not PNG/JPG/WebP | Choose PNG/JPG/WebP | info | Inline + toast |
| `ORDER_TOO_LARGE` | 422 | Total > 50 MB | Send in two orders | info | Inline (summary) |
| `FILE_TYPE_NOT_ALLOWED` | 422 | Type or extension not allowed; `details.reason = 'heic'` for HEIC | Choose PDF/JPG/PNG | info | Inline per file |
| `FILE_EMPTY` | 422 | 0-byte file | Choose again | info | Inline per file |
| `UPLOAD_INCOMPLETE` | 422 | Object missing at finalize | Automatic re-upload | warn | Progress resumes |
| `FILE_SIZE_MISMATCH` | 422 | Stored size ≠ declared | Choose again | warn | Inline per file |
| `FILE_CONTENT_MISMATCH` | 422 | Magic bytes ≠ declared type | Choose another file | warn | Inline per file |
| `FILE_CORRUPT` | 422 | PDF trailer missing or undecodable image | Choose another file | warn | Inline per file |
| `INVALID_TRANSITION` | 422 | Not in the transition table | — | warn | Toast + refresh |
| `CANNOT_MODIFY_OWNER` (P1) | 422 | Disable or modify the owner | — | warn | Inline |
| `RATE_LIMITED` | 429 | Limit exceeded; `Retry-After` header | After the wait | warn (first per window) | Friendly wait message |
| `INTERNAL` | 500 | Unexpected error | Try again | **error** + Sentry | "Something went wrong. Try again." |
| `SERVICE_UNAVAILABLE` | 503 | Database or storage unreachable | Try again | **error** + Sentry | Same, with "Your files are safe" when finalizing |

The full user-facing copy for each code is in the [microcopy deck](../03-design/10-content-and-microcopy.md#4-error-messages-by-code).

## 6. Implementation

```ts
// src/lib/domain/errors.ts (shared: no server imports)
export const ERROR_CODES = { VALIDATION_FAILED: 400, UNAUTHENTICATED: 401, /* … table above … */ } as const;
export type ErrorCode = keyof typeof ERROR_CODES;

export class AppError extends Error {
  constructor(public code: ErrorCode, public details?: Record<string, unknown>, message?: string) {
    super(message ?? code);
  }
  get httpStatus() { return ERROR_CODES[this.code]; }
}
```

| Layer | Responsibility |
| --- | --- |
| Services | Throw `AppError`; never build HTTP responses |
| `dbErrors.ts` | Map PostgREST/RPC errors (`code = 'P0001'`, `message = <CODE>`, `details`) to `AppError`. Unknown → `INTERNAL`, keeping the original error for logs only ([functions §8](03-database-functions-and-rls.md#8-error-mapping)) |
| `withApi()` wrapper | Catch → envelope `{ error: { code, message, details, requestId } }` + status + log. 5xx → Sentry with the request ID |
| Server actions | Return `{ ok: false, error }` with the same codes |
| Client `apiFetch()` | Parse the envelope into a typed `ApiError`; a network failure becomes the local code `NETWORK_ERROR` (never sent by the server) |
| UI | `errorMessage(code, details)` → copy key → text. Unknown codes fall back to the `INTERNAL` copy |

**Never** put stack traces, SQL, storage paths, signed URLs or other tenants' data in responses (SEC-11). TC-UNIT-12 covers the mapping table, and integration tests assert the codes.

## 7. Where each error is shown

| Pattern | Use for |
| --- | --- |
| Inline under the field or file | Validation and per-file errors: the user can fix them in place |
| Form-level alert (`role="alert"`) | Submission-wide failures (paused, expired, rate limited) |
| Toast | Outcomes of dashboard actions (conflict, saved, failed) |
| Full-page state | Store not found, unavailable, no access, 404 |

Details per screen: [interaction states](../03-design/09-interaction-states-and-feedback.md).
