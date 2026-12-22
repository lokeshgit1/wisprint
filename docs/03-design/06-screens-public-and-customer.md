# Screens: Public and Customer

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §6.2, §6.5, §7.4–§7.5, §8.1, §13.4, §16 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §7–§8, §22 · **Related:** [Submission flow](../02-system-design/05-customer-submission-flow.md) · [Microcopy](10-content-and-microcopy.md) · [Interaction states](09-interaction-states-and-feedback.md) · [Responsive guidelines](12-responsive-and-device-guidelines.md)

Wireframes are low fidelity: they fix content, order and behaviour, not visual style. Copy shown here is final unless the [microcopy deck](10-content-and-microcopy.md) says otherwise; the deck wins on wording.

## 1. Rules for every customer page

| Rule | Detail | Ref |
| --- | --- | --- |
| No sign-in, no Clerk JS, no analytics scripts | Customers stay anonymous; pages stay light | DEC-004, DEC-023 |
| Single column, max 560 px | Works one-handed at 360 px with no horizontal scroll | NFR-07 |
| Store identity always visible | Store name at the top and in the *Send* button | D-02, UP-01 |
| Never show internal data | No store IDs, owner details, staff, other orders, storage paths, settings | Workflow §7, QR-07 |
| Budgets | LCP ≤ 2.5 s on a mid-range Android over 4G; JS ≤ 150 KB gzip | NFR-01 |
| Language | English (DEC-035); store names may be in any script | OQ-012 |

## 2. Landing page (`/`)

Audience: shop owners. Customers who type the domain get one line telling them to scan the shop's QR. Not a marketplace (Workflow §22.1).

```text
+--------------------------------------------------------------+
| QR Xerox                              [Sign in] [Create store]|
+--------------------------------------------------------------+
| Get print files from customers by QR code,                   |
| not WhatsApp.                                                |
| Customers scan your shop's QR, upload their files and you    |
| print them from your counter screen.                         |
| [ Create store account ]   Store owner? Sign in              |
|                                                              |
| How it works                                                 |
|  1 Print your QR      2 Customers scan      3 Files appear   |
|    and stick it at       and upload PDFs       on your screen |
|    the counter           or photos             - print them   |
|                                                              |
| Why shops use it                                             |
|  - No customer numbers in your WhatsApp                      |
|  - Every order has a name, phone and order number            |
|  - Files are deleted automatically after printing            |
|  - Works on any phone browser. No app to install             |
|                                                              |
| Questions                                                    |
|  > Do customers need an app or an account?                   |
|  > Which files can customers send?                           |
|  > Does it print automatically?                              |
|  > How long are files kept?                                  |
|                                                              |
| Sending files to a shop? Scan the QR code at the counter.    |
| Contact: support email · Privacy                             |
+--------------------------------------------------------------+
```

| Element | Spec |
| --- | --- |
| Primary CTA | *Create store account* → `/sign-up` |
| Secondary | *Sign in* → `/sign-in` |
| FAQ | `<details>` elements, answers from the [microcopy deck](10-content-and-microcopy.md#3-customer-and-public-copy) |
| Footer | Support email (chosen in P0-T10), link to `/privacy` |
| Excluded | Store directory, prices, testimonials, payment talk |

## 3. Store upload page (`/s/[slug]`)

Sections in this order (Workflow §22.2, PRD §8.1):

1. Store identity: name, logo (P1), address, phone if shown (DEC-034)
2. Availability (only when not accepting)
3. Name
4. Phone
5. File picker
6. Selected file list
7. Instructions (P1, collapsed)
8. Print preferences (P1, collapsed)
9. Privacy notice and consent
10. *Send* button

### 3.1 Ready (mobile, 360 px)

```text
+------------------------------------+
| [logo] Lakshmi Xerox               |
| Shop 4, College Road, Pune         |
| +91 98765 43210                    |
+------------------------------------+
| Send your files to print           |
|                                    |
| Your name                          |
| [ Priya                          ] |
|                                    |
| Phone number                       |
| [+91 | 98765 43210               ] |
| The shop may call you about this   |
| order.                             |
|                                    |
| Files                              |
| PDF, JPG or PNG. Up to 10 files,   |
| 20 MB each.                        |
| [   Choose files                 ] |
|                                    |
| [+] Add instructions or print      |
|     preferences (optional)         |
|                                    |
| Your name, phone and files go only |
| to Lakshmi Xerox so they can print |
| your order. Files are deleted      |
| automatically. Privacy details     |
| [ ] I agree to send these files to |
|     Lakshmi Xerox                  |
+------------------------------------+
| [    Send to Lakshmi Xerox       ] |  <- sticky bar
+------------------------------------+
```

| Field | Control | Validation (client and server) | Ref |
| --- | --- | --- | --- |
| Your name | `Input`, `autocomplete="name"`, 2–60 characters | Required; trimmed | UP-02 |
| Phone number | `PhoneField`, fixed `+91` prefix, `inputmode="tel"` | Indian mobile, 10 digits starting 6–9 ([rules](../02-system-design/11-validation-and-error-handling.md#3-phone-normalisation)) | UP-03 |
| Files | `FilePicker` (`accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"`, `multiple`) | ≥ 1 file, ≤ 10 files, ≤ 20 MB each, ≤ 50 MB total, allowed types only | UP-04…UP-07 |
| Consent | `ConsentField` checkbox | Required (proposed, OQ-007) | PRIV-01 |
| *Send* | `SendBar` | Disabled while a request is pending; enabled otherwise (pressing it with errors shows them) | UP-12 |

*Send* is not disabled just because the form is incomplete: pressing it shows what is missing and moves focus to the first problem. This is clearer for first-time users than a greyed-out button (see [accessibility](11-accessibility.md#3-forms-and-errors)).

### 3.2 Desktop (≥ 768 px)

Same single column, centred, max 560 px. The file picker gains a drop zone ("Drop files here or choose files"). The *Send* button is inline at the end of the form, not sticky.

### 3.3 Optional section open (P1)

```text
| [-] Instructions and print preferences |
|                                        |
| Colour          (•) Not specified      |
|                 ( ) Black & white      |
|                 ( ) Colour             |
| Sides           (•) Not specified      |
|                 ( ) Single-sided       |
|                 ( ) Double-sided       |
| Copies          [ - ]  1  [ + ]        |
| Instructions                           |
| [ Print pages 2-5 only, staple      ]  |
| 34 / 500                               |
```

Preferences apply to the whole order (UP-10, UP-11). Copies 1–99. No prices are shown or calculated (PRD §7.5).

## 4. Upload page states

The PRD lists ten states (Workflow §22.2). The client states come from the [submission state machine](../02-system-design/05-customer-submission-flow.md#3-client-state-machine).

| Workflow state | Client state | What the customer sees | Spec |
| --- | --- | --- | --- |
| Initial | — | Server-rendered page; form visible at once | §3.1 |
| Loading store | — | `loading.tsx` skeleton: header block and three grey fields | — |
| Store not found | — | `StatePanel not-found` | §4.1 |
| Store paused | Blocked | `StatePanel paused`; no form | §4.1 |
| Ready for upload | Editing | Form | §3.1 |
| File selected | Editing | File list with type and size | §5.1 |
| Uploading | Preparing → Uploading | Progress per file and overall | §5.2 |
| Submission processing | Finalizing | "Sending to {Store}…" | §5.2 |
| Submission successful | Success | Success page | §6 |
| Upload/submission failed | PartialFailure, RetryableError, Expired | Specific message and next step | §5.3 |

The suspended state (`StatePanel unavailable`) and the "could not load" state are additional (Workflow §7 error states).

### 4.1 Full-panel states

```text
Store not found                     Paused
+--------------------------------+  +--------------------------------+
| We couldn't find this store    |  | Lakshmi Xerox                  |
|                                |  | Shop 4, College Road, Pune     |
| Please scan the QR code at the |  |                                |
| shop again, or ask the staff   |  | [!] Not accepting uploads      |
| for help.                      |  |     right now                  |
+--------------------------------+  | Please ask at the counter.     |
                                    +--------------------------------+
Unavailable (suspended)             Could not load (lookup error or offline)
+--------------------------------+  +--------------------------------+
| This store is not available    |  | We couldn't load this page     |
|                                |  |                                |
| Please ask at the counter.     |  | Check your internet connection |
+--------------------------------+  | and try again.                 |
                                    | [ Try again ]                  |
                                    +--------------------------------+
```

The suspended message is neutral: it does not say why (Workflow §7). The not-found page returns HTTP 404 and has no form.

## 5. Files, progress and failures

### 5.1 File list (File selected)

```text
| Files                                  |
| [PDF] Assignment-3.pdf           [x]   |
|       PDF · 2.4 MB                     |
| [IMG] IMG_2041.jpg               [x]   |
|       JPG · 3.1 MB                     |
| [!]   IMG_5520.heic              [x]   |
|       iPhone HEIC photos can't be      |
|       sent. Pick the photo from Photos |
|       instead of Files, or send a      |
|       screenshot of it.                |
| [!]   Project.docx               [x]   |
|       Only PDF, JPG and PNG files can  |
|       be sent.                         |
|                                        |
| 2 files ready · 5.5 MB of 50 MB        |
| [   Add more files                 ]   |
```

| Rule | Detail | Ref |
| --- | --- | --- |
| Shown per file | Icon by type, name (middle-truncated), type label, size | Workflow §8 step 5 |
| Remove | `[x]` with `aria-label="Remove Assignment-3.pdf"`; works until the file finishes uploading | UP-09 |
| Invalid files | Stay in the list with the reason until removed; *Send* reports them | UP-06 |
| Limits summary | "{n} files ready · {size} of 50 MB"; turns into an error when over | UP-07 |
| 10 files reached | Picker disabled with "Maximum 10 files" | — |
| Duplicates | The same file picked twice (name + size + lastModified) is ignored with a toast "Already added" | — |

### 5.2 Uploading and finalizing

```text
| Sending to Lakshmi Xerox...            |
| [###########---------]  58%            |
| 2 of 3 files · Keep this page open     |
|                                        |
| [PDF] Assignment-3.pdf      Uploaded   |
| [IMG] IMG_2041.jpg          71%        |
| [PDF] Notes.pdf             Waiting    |
|                                        |
| [ Send to Lakshmi Xerox ] (spinner,    |
|   disabled)                            |
```

| Phase | Message | Notes |
| --- | --- | --- |
| Preparing | "Preparing upload…" | Form locked |
| Uploading | "Sending to {Store}… {pct}%" and "Keep this page open" | 2 files at a time; progress from real bytes |
| Offline | "Waiting for connection…" | Resumes by itself when back online |
| Retrying | "Connection lost. Retrying…" | Automatic retries before showing *Retry* |
| Finalizing | "Almost done. Checking your files…" | Server verification |

Leaving the page during upload triggers the browser's "Leave site?" prompt.

### 5.3 Failure states

```text
Partial failure                          Retryable error (finalize 5xx)
| [!] Notes.pdf      Couldn't upload  |   | [!] Something went wrong.          |
|     [ Retry ]  [ Remove ]           |   |     Your files are safe.           |
| [PDF] Assignment-3.pdf  Uploaded    |   |     [ Try again ]                  |
| [ Retry failed files ]              |
```

| Situation | Message | Action | Ref |
| --- | --- | --- | --- |
| One file failed after retries | "Couldn't upload {file}" | *Retry* / *Remove* | TC-EDGE-09 |
| Bad file found at finalize | "One of your files could not be read. Please choose a different file." (file marked) | Remove or replace, then send again | TC-DEV-08 |
| Server or database error | "Something went wrong. Your files are safe. Try again." | *Try again* (same submission) | TC-EDGE-11 |
| Rate limited | "Too many attempts. Please wait a minute and try again." | Button re-enables after `Retry-After` | TC-INT-14 |
| Expired (over 3 h) | "This upload took too long. Please send again." | *Send again* with details kept | — |
| Store paused meanwhile | Paused panel replaces the form | — | TC-INT-16 |
| Refresh during upload | Banner: "Your previous upload was interrupted. Choose the same files again to continue." | Re-pick files; uploaded ones are skipped | TC-DEV-10 |

No failure ever leads to the success page (D-03).

## 6. Success page (`/s/[slug]/success`)

```text
+------------------------------------+
| (✓) Sent to Lakshmi Xerox          |
|                                    |
| Your order number                  |
|     XR-7K4P2M         [Copy]       |
| Show this number at the counter    |
| to collect your prints.            |
|                                    |
| 3 files · Today, 2:45 pm           |
|  - Assignment-3.pdf                |
|  - IMG_2041.jpg                    |
|  - Notes.pdf                       |
|                                    |
| Pay at the shop when you collect.  |
| Files are deleted automatically    |
| after printing. Privacy details    |
|                                    |
| [ Send more files ]                |
+------------------------------------+
```

| Element | Source | Ref |
| --- | --- | --- |
| Store name, order number, time, file names | The local receipt in `sessionStorage` (no server call) | UP-13, PRD §8.1 |
| "Show this number at the counter…" | Copy deck | PRD §6.5 |
| Payment reminder | "Pay at the shop when you collect." No payment button | PRD §8.1, D-10 |
| No receipt (new tab or refresh in another tab) | "Your files have been sent. If you need help, ask at the counter." | OQ-026 |
| *Send more files* | Back to `/s/[slug]` with an empty form | — |

The page never says the order is accepted, printing or ready (Workflow §22.3). It shows no download links (PRD §8.1).

## 7. Privacy page (`/privacy`)

A plain-language page, linked from the upload form, success page, landing footer and poster. The text is drafted in the [privacy record](../06-living-docs/privacy-and-data-protection-record.md) and finalised after the legal review (PRIV-07, OQ-006).

| Section | Content |
| --- | --- |
| Who runs this service | Platform operator name and contact (from P0-T10) |
| What we collect | Name, phone, files, optional instructions and preferences; a hashed network address for abuse prevention. No account, no location |
| Who sees it | Only the store you sent it to. Platform staff only for support, and every access is logged |
| How long we keep it | Files: 72 h after completion, 24 h after cancellation, 7 days at most. Name and phone on the order: removed after 90 days |
| What we never do | Sell data, use it for marketing, or share it with other stores |
| Questions or deletion requests | Contact address; handled per the [deletion runbook](../06-living-docs/runbooks/data-deletion-requests.md) |
| Version | "Version 2027-01" (matches `PRIVACY_NOTICE_VERSION`) |

## 8. Requirement coverage

| Requirement | Where |
| --- | --- |
| UP-01 correct store name | §3.1 header, *Send* label |
| UP-02, UP-03 | §3.1 fields |
| UP-04…UP-07, UP-09 | §3.1, §5.1 |
| UP-08 | §5.2 |
| UP-10, UP-11 (P1) | §3.3 |
| UP-12 | §3.1 *Send* rule, §5.2 |
| UP-13 | §6 |
| QR-02, QR-07 | §1, §4.1 |
| PRIV-01 | §3.1 notice and consent, §7 |
| NFR-01, NFR-07 | §1 |
