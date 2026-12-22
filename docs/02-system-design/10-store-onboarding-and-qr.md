# Store Onboarding and QR

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §7.2 (STORE-01…STORE-06), §7.3 (QR-01…QR-07), §8.1 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §4–§7, §25 · **Related:** [ADR-0008](../01-architecture/adr/ADR-0008-public-identifiers-slug-and-order-reference.md) · [ADR-0012](../01-architecture/adr/ADR-0012-manual-printing-and-print-css-poster.md) · [QR poster design](../03-design/13-qr-poster-design.md) · [Dashboard screens](../03-design/07-screens-store-dashboard.md)

## 1. Onboarding flow (Workflow §4–§5)

```mermaid
flowchart TD
  A["Owner opens the site, Get started"] --> B["Clerk sign-up with email"]
  B --> C["Verify email with code"]
  C --> D{"Has an active membership?"}
  D -- yes --> DASH["/dashboard"]
  D -- no --> E["/onboarding form: store name, phone, address"]
  E --> F{"Valid?"}
  F -- no --> E
  F -- yes --> G["createStoreAction: create_store_with_owner"]
  G --> H{"Result"}
  H -- "STORE_ALREADY_EXISTS" --> DASH
  H -- ok --> I["Set xr_active_store cookie"]
  I --> J["/dashboard/qr?welcome=1: Your store is live"]
  J --> K["Download QR or print poster, then test-scan with own phone"]
```

| Step | Detail |
| --- | --- |
| Form fields | Store name (2–80), phone (Indian mobile or landline, 10 national digits), address (5–300). Helper text explains that the name appears on the customer page |
| Submission | A server action with `CreateStoreSchema`; the button is disabled while pending, and repeat clicks are harmless (the unique owner index) |
| Result | Store `active` immediately (DEC-033) |
| Welcome state | The QR page shows a 3-step checklist: 1. Download or print your QR. 2. Scan it with your phone and send a test file. 3. Keep this dashboard open at the counter |
| Test order | The owner's test submission is a real order. They can complete or cancel it (copy: "Cancel your test order when done") |

## 2. Slug generation (ADR-0008, DEC-030)

`slugifyStoreName(name)` in TypeScript (`src/lib/domain/slug.ts`, TC-UNIT-04). The random suffix is added in SQL (`create_store_with_owner`).

| Step | Rule |
| --- | --- |
| 1 | `name.normalize('NFKD')` and remove combining marks (`\p{M}`) |
| 2 | Lowercase; `&` → `and` |
| 3 | Replace every run of characters outside `[a-z0-9]` with `-` |
| 4 | Trim `-` from both ends |
| 5 | If longer than 40, cut at the last `-` before 40 (or hard-cut at 40), then trim `-` |
| 6 | If fewer than 3 characters remain → `store` |
| 7 | SQL appends `-` + 4 characters of `0123456789abcdefghjkmnpqrstvwxyz`; retries up to 5 times on collision |

| Store name | Slug (example suffix) |
| --- | --- |
| Lakshmi Xerox | `lakshmi-xerox-k4p2` |
| Sri Sai Prints & Stationery | `sri-sai-prints-and-stationery-9xq1` |
| Café Copy Centre | `cafe-copy-centre-m2td` |
| श्री गणेश ज़ेरॉक्स (Devanagari) | `store-h7d3` (R-027; a vanity slug is BL-033) |
| A1 | `store-w8ze` |

**Immutability.** The `stores_slug_immutable` trigger raises `SLUG_IMMUTABLE` on any change. Renaming the store never changes the QR (QR-06).

## 3. Slug resolution (QR-02, TC-UNIT-05)

1. Read the path segment, `trim()` it and lowercase it.
2. Must match `^[a-z0-9-]{3,60}$`; otherwise → not found. No DB query.
3. Exact match on `stores.slug` (unique index). No fuzzy or prefix matching, so there is nothing to enumerate (SEC-10).
4. Found → availability by status ([API §3.1](04-api-specification.md#31-get-apipublicstoresslug)). Not found → the "Store not found" page with HTTP **404**.

## 4. Store profile (STORE-03)

| Field | Editable by | Validation | Effect |
| --- | --- | --- | --- |
| Name | Owner | 2–80 characters | Shown on the public page and poster; slug unchanged |
| Phone | Owner | Indian number, normalised to E.164 | Shown publicly if `public_phone_visible` |
| Show phone on public page | Owner | Boolean | DEC-034 |
| Address | Owner | 5–300 characters | Shown publicly |
| Logo (P1) | Owner | ≤ 1 MB PNG/JPEG/WebP | [File storage §11](07-file-storage-and-documents.md#11-store-logos-p1) |
| Opening hours | — | — | P2 (STORE-06, BL-018) |

Saving does three things:

- invalidates the public store cache tag (`store:{slug}`)
- writes audit `store.profile_updated` with the **names** of the changed fields only
- shows the toast "Saved. Your QR code has not changed."

## 5. Store availability (STORE-05)

| Status | Set by | Public page | Intent / finalize | Dashboard |
| --- | --- | --- | --- | --- |
| `active` | Default; owner resumes; admin reactivates | Form | Accepted | Normal |
| `paused` (P1 toggle) | Owner (`set_store_availability`) | "{Store} is not accepting uploads right now. Please ask at the counter." | `409 STORE_PAUSED` | Header pill "Paused" + *Resume* button |
| `suspended` (P1 admin) | Platform admin | "This store is not available." | `409 STORE_UNAVAILABLE` | Banner with support contact; profile and availability locked; orders still workable (DEC-038) |

Pausing takes effect immediately for new intents. In-flight submissions fail at finalize with `STORE_PAUSED` (TC-INT-16). The public lookup cache is invalidated on change, and the `/s/[slug]` page re-checks via the API before submitting.

## 6. Public store page data

`publicStoreService.getPublicStore(slug)` returns only the public fields ([API §3.1](04-api-specification.md#31-get-apipublicstoresslug)). Caching:

| Layer | Rule |
| --- | --- |
| Server data cache | Tagged `store:{slug}`, revalidated after ≤ 30 s or on tag invalidation. Use the Next.js caching API of the installed version (verify in P2-T04) |
| CDN | The `/s/[slug]` HTML is dynamic (`no-store`), because the submission state is client-side. The API GET carries `s-maxage=30` |
| Unknown slugs | Not cached in the data cache (prevents cache pollution through random slugs); rate limited instead |

## 7. QR generation (QR-01…QR-04, QR-07)

| Property | Value | Reason |
| --- | --- | --- |
| Content | `${NEXT_PUBLIC_APP_URL}/s/{slug}`, e.g. `https://<prod-domain>/s/lakshmi-xerox-k4p2` | Public slug only; no internal IDs (QR-07) |
| Library | `qrcode` (server-side, Node.js) | PNG buffer + SVG string |
| Error correction | **Q** (about 25 %) | Survives smudges and lamination glare |
| Quiet zone | 4 modules (`margin: 4`) | QR spec minimum |
| Colours | Pure black on white | Maximum scan contrast on cheap printers |
| PNG sizes | 512, 1024, 2048 px (default 2048) | Print-ready at A4 |
| SVG | Inline on the QR page and the poster | Sharp at any print size |

```ts
// src/server/services/qrService.ts (server-only)
const url = `${env.NEXT_PUBLIC_APP_URL}/s/${ctx.storeSlug}`;
const png = await QRCode.toBuffer(url, { errorCorrectionLevel: 'Q', margin: 4, width: size, type: 'png' });
const svg = await QRCode.toString(url, { errorCorrectionLevel: 'Q', margin: 4, type: 'svg' });
```

**Domain guard (DEC-025).**

- In `APP_ENV=production`, the QR service refuses to generate a code (`500`, alert) if `NEXT_PUBLIC_APP_URL` is not `https`, or if its host is `localhost` or ends with `.vercel.app`.
- In other environments, the QR page shows the banner "Test QR. Do not print for customers" and the PNG file name gets a `-TEST` suffix.

## 8. QR page (`/dashboard/qr`)

| Element | Priority |
| --- | --- |
| QR preview (SVG) with the store name and the URL in text | P0 (QR-03) |
| *Download PNG* (2048 px, `{slug}-qr.png`) | P0 (QR-04) |
| *Copy link* (Clipboard API, with a fallback text field) | P1 (Workflow §6) |
| *Print poster* → `/dashboard/qr/poster?size=a4` (A5 option) | P1 (QR-05) |
| "Test your QR" instructions | P0 |
| Operator view: the same page, read-only (no profile links) | P0 |

## 9. Poster (P1, QR-05, ADR-0012)

`/dashboard/qr/poster?size=a4|a5` is a print-optimised page:

- `@page { size: A4; margin: 12mm }`
- store name in large type
- the QR as SVG at ≥ 9 cm on A4 (≥ 6 cm on A5)
- three numbered steps: "Scan → Upload → Show your number"
- the short URL as a fallback
- "Files deleted automatically after printing"

The page shows a toolbar (hidden in print) with *Print / Save as PDF* (`window.print()`). Layout, typography and the print-and-scan test protocol are in [QR poster design](../03-design/13-qr-poster-design.md#5-print-and-scan-test-protocol).

## 10. Tests

| Test | Covers |
| --- | --- |
| TC-UNIT-04 | Slugify cases in §2, including Unicode and length limits |
| TC-UNIT-05 | Resolution: normalisation, regex rejection, no fuzzy match |
| TC-INT-02 | `create_store_with_owner`: atomicity, a second store refused, slug retry |
| TC-INT-16 | Paused and suspended stores block intent and finalize |
| TC-E2E-01 | Register → create store → land on the QR page |
| TC-E2E-02 | Downloaded QR decodes to the production-form URL and opens the right store |
| TC-E2E-10 | Paused store page shows the paused message |
| P7-T09 | Physical poster print-and-scan test at pilot stores |
