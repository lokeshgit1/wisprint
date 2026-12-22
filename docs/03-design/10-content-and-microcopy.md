# Content and Microcopy

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §6.5, §8, §13.4, §15, §16 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §7–§8, §22 · **Related:** [Error catalogue](../02-system-design/11-validation-and-error-handling.md#5-error-catalogue) · [Customer screens](06-screens-public-and-customer.md) · [Dashboard screens](07-screens-store-dashboard.md) · [Privacy record](../06-living-docs/privacy-and-data-protection-record.md)

This deck is the **single home for user-facing wording**. The code keeps every string in `src/lib/copy/messages.en.ts` under the keys below (DEC-035). If a screen spec or a system-design doc quotes different wording, this deck wins.

## 1. Voice and tone

| Principle | Do | Don't |
| --- | --- | --- |
| Plain | "Choose files" | "Select documents for upload" |
| Short | One idea per sentence; ≤ 15 words where possible | Paragraphs in forms |
| Specific | "Notes.pdf is larger than 20 MB" | "Invalid file" |
| Helpful | Say what to do next | Blame ("You entered an invalid…") |
| Calm | "Something went wrong. Try again." | "Error!", "Oops!", exclamation marks |
| Honest | "Sent to Lakshmi Xerox" | "Your order is accepted" or "being printed" |
| Indian English | "mobile number", "shop", "xerox" in help text | US-only idioms |

Numbers are digits ("2 files"). Times follow the [design system §8](04-design-system-and-tokens.md#8-writing-style-tokens). Store names are shown exactly as the owner typed them.

## 2. Terminology

| Use | Avoid | Notes |
| --- | --- | --- |
| store (labels), shop (help text) | merchant, vendor, tenant | — |
| order, order number | submission, ticket, job ID | "Submission" is internal only |
| files | documents (except in the landing page headline), attachments | — |
| send (customer) | submit, upload (as the main verb) | The Workflow's "Upload Documents" button is our *Choose files*; its "Submit Documents" is *Send to {Store}* |
| print | process | — |
| Completed, Cancelled, Printing, New | Done, Closed, Rejected | Status labels are fixed |
| paused | closed, offline | "Paused" refers to the store's uploads |
| team member, staff | user, operator (in UI) | "Operator" appears only as a role label |

## 3. Customer and public copy

### 3.1 Upload page

| Key | Text |
| --- | --- |
| `upload.title` | Send your files to print |
| `upload.name.label` | Your name |
| `upload.phone.label` | Phone number |
| `upload.phone.help` | The shop may call you about this order. |
| `upload.files.label` | Files |
| `upload.files.help` | PDF, JPG or PNG. Up to 10 files, 20 MB each. |
| `upload.files.choose` | Choose files |
| `upload.files.addMore` | Add more files |
| `upload.files.drop` | Drop files here or choose files |
| `upload.files.max` | Maximum 10 files |
| `upload.files.duplicate` | Already added |
| `upload.files.summary` | {count} files ready · {size} of 50 MB |
| `upload.files.remove` | Remove {fileName} |
| `upload.optional.toggle` | Add instructions or print preferences (optional) |
| `upload.pref.colour` | Colour: Not specified / Black & white / Colour |
| `upload.pref.sides` | Sides: Not specified / Single-sided / Double-sided |
| `upload.pref.copies` | Copies |
| `upload.instructions.label` | Instructions |
| `upload.instructions.placeholder` | For example: print pages 2–5 only, staple |
| `upload.send` | Send to {storeName} |
| `upload.preparing` | Preparing upload… |
| `upload.progress` | Sending to {storeName}… {percent}% |
| `upload.progress.files` | {done} of {total} files · Keep this page open |
| `upload.file.uploaded` | Uploaded |
| `upload.file.waiting` | Waiting |
| `upload.offline` | Waiting for connection… |
| `upload.retrying` | Connection lost. Retrying… |
| `upload.finalizing` | Almost done. Checking your files… |
| `upload.fixErrors` | Please fix the highlighted items. |
| `upload.interrupted` | Your previous upload was interrupted. Choose the same files again to continue. |
| `upload.leaveWarning` | Your files are still uploading. Leave this page? |

### 3.2 Store states

| Key | Title | Body |
| --- | --- | --- |
| `store.notFound` | We couldn't find this store | Please scan the QR code at the shop again, or ask the staff for help. |
| `store.paused` | {storeName} is not accepting uploads right now | Please ask at the counter. |
| `store.unavailable` | This store is not available | Please ask at the counter. |
| `store.loadError` | We couldn't load this page | Check your internet connection and try again. *Try again* |

### 3.3 Success page

| Key | Text |
| --- | --- |
| `success.title` | Sent to {storeName} |
| `success.numberLabel` | Your order number |
| `success.collect` | Show this number at the counter to collect your prints. |
| `success.meta` | {count} files · {time} |
| `success.payment` | Pay at the shop when you collect. |
| `success.retention` | Files are deleted automatically after printing. Privacy details |
| `success.again` | Send more files |
| `success.noReceipt` | Your files have been sent. If you need help, ask at the counter. |
| `common.copied` | Copied |

### 3.4 Landing page

| Key | Text |
| --- | --- |
| `landing.headline` | Get print files from customers by QR code, not WhatsApp. |
| `landing.sub` | Customers scan your shop's QR, upload their files and you print them from your counter screen. |
| `landing.cta` | Create store account |
| `landing.signIn` | Store owner? Sign in |
| `landing.steps` | 1. Print your QR and stick it at the counter. 2. Customers scan and upload PDFs or photos. 3. Files appear on your screen. Print them. |
| `landing.benefits` | No customer numbers in your WhatsApp · Every order has a name, phone and order number · Files are deleted automatically after printing · Works on any phone browser. No app to install |
| `landing.customerHint` | Sending files to a shop? Scan the QR code at the counter. |

| FAQ question | Answer |
| --- | --- |
| Do customers need an app or an account? | No. They scan the QR with their phone camera and send files from the browser. |
| Which files can customers send? | PDF, JPG and PNG. Up to 10 files per order, 20 MB each, 50 MB in total. |
| Does it print automatically? | No. You open the file and print it from your computer as usual. |
| How long are files kept? | Files are deleted automatically 72 hours after an order is completed, 24 hours after it is cancelled, and after 7 days at the latest. |

## 4. Error messages by code

Codes come from the [error catalogue](../02-system-design/11-validation-and-error-handling.md#5-error-catalogue). Key pattern: `error.{CODE}` with optional `.customer` / `.dashboard` variants. Unknown codes use `error.INTERNAL`.

| Code | Customer pages | Dashboard |
| --- | --- | --- |
| `VALIDATION_FAILED` | Field messages, see §4.1 | Field messages, see §4.1 |
| `WEBHOOK_SIGNATURE_INVALID` | — (not user-facing) | — |
| `UNAUTHENTICATED` | — | Your session has ended. Please sign in again. |
| `NO_ACTIVE_MEMBERSHIP` | — | You don't have access to a store. Create one or ask the owner for an invite. |
| `FORBIDDEN` | — | Only the store owner can change this. |
| `STORE_SUSPENDED` | — | This store has been suspended by the platform. You can finish existing orders. Contact support: {supportEmail} |
| `INVITATION_EMAIL_MISMATCH` (P1) | — | This invite was sent to {maskedEmail}. Sign in with that email to join. |
| `NOT_FOUND` | We couldn't find your upload. Please send again. | This order is not available. It may belong to another store or the link may be wrong. |
| `STORE_NOT_FOUND` | We couldn't find this store. Please scan the QR code at the shop again, or ask the staff for help. | — |
| `STORE_PAUSED` | {storeName} is not accepting uploads right now. Please ask at the counter. | — |
| `STORE_UNAVAILABLE` | This store is not available. Please ask at the counter. | — |
| `IDEMPOTENCY_CONFLICT` | (Handled silently by a retry.) If shown: Something changed. Please press Send again. | — |
| `STATUS_CONFLICT` | — | {staffName} already changed this order to {status}. Fallback: This order was already changed to {status}. |
| `STORE_ALREADY_EXISTS` | — | You already have a store. Taking you to your dashboard. |
| `INVITATION_EXISTS` (P1) | — | This person already has a pending invite. Copy the link or revoke it first. |
| `SUBMISSION_EXPIRED` | This upload took too long. Please send again. | — |
| `FILE_EXPIRED` | — | Files no longer available. They are deleted automatically after the retention period. |
| `INVITATION_INVALID` (P1) | — | This invite link is no longer valid. Ask the store owner for a new one. |
| `TOO_MANY_FILES` | You can send up to 10 files at a time. Remove {extra} or send them in another order. | — |
| `FILE_TOO_LARGE` | {fileName} is larger than 20 MB. Try compressing it or splitting it into parts. | — |
| `ORDER_TOO_LARGE` | These files add up to more than 50 MB. Send some of them in a second order. | — |
| `FILE_TYPE_NOT_ALLOWED` | Only PDF, JPG and PNG files can be sent. | — |
| `FILE_TYPE_NOT_ALLOWED` with `reason = 'heic'` | iPhone HEIC photos can't be sent. Pick the photo from Photos instead of Files, or send a screenshot of it. | — |
| `FILE_EMPTY` | {fileName} is empty. Choose the file again. | — |
| `UPLOAD_INCOMPLETE` | (Re-uploaded automatically.) If it persists: Some files didn't finish uploading. Retrying… | — |
| `FILE_SIZE_MISMATCH` | {fileName} changed while uploading. Choose it again. | — |
| `FILE_CONTENT_MISMATCH` | {fileName} doesn't look like a real {fileType} file. Choose a different file. | — |
| `FILE_CORRUPT` | {fileName} could not be read. It may be damaged. Choose a different file. | — |
| `INVALID_TRANSITION` | — | This change isn't possible for the order's current status. The page has been refreshed. |
| `CANNOT_MODIFY_OWNER` (P1) | — | The store owner can't be disabled or changed here. |
| `RATE_LIMITED` | Too many attempts. Please wait {minutes} min and try again. | Too many requests. Try again in {seconds} seconds. |
| `INTERNAL` | Something went wrong. Try again. | Something went wrong. Try again. (Ref: {requestId}) |
| `SERVICE_UNAVAILABLE` | Something went wrong. Your files are safe. Try again. (finalize); otherwise as `INTERNAL` | We're having trouble right now. Try again in a moment. |
| `NETWORK_ERROR` (client only) | No internet connection. Check your connection and try again. | You're offline. Changes will work again when you're back online. |

When finalize rejects files, a form-level alert summarises: "One of your files could not be read. Please choose a different file." The file rows carry the specific messages above.

The HEIC wording assumes that iOS converts photos picked from the Photos library to JPEG for this upload field; TC-DEV-02 verifies this before the copy is final (OQ-013).

### 4.1 Field messages (`VALIDATION_FAILED`)

| Key | Text |
| --- | --- |
| `field.name.required` | Enter your name |
| `field.name.min` | Name must be at least 2 characters |
| `field.name.max` | Name can be up to 60 characters |
| `field.phone.invalid` | Enter a 10-digit mobile number |
| `field.phone.store` | Enter a 10-digit phone number with area code |
| `field.files.required` | Choose at least one file |
| `field.consent.required` | Tick the box to agree before sending |
| `field.instructions.max` | Instructions can be up to 500 characters |
| `field.copies.range` | Copies must be between 1 and 99 |
| `field.storeName.range` | Store name must be 2–80 characters |
| `field.address.range` | Address must be 5–300 characters |
| `field.cancelReason.max` | Reason can be up to 200 characters |
| `field.email.invalid` | Enter a valid email address |
| `field.suspendReason.range` | Reason must be 5–300 characters |

## 5. Dashboard copy

| Key | Text |
| --- | --- |
| `onboarding.title` | Create your store |
| `onboarding.sub` | Customers will see these details when they scan your QR code. |
| `onboarding.submit` | Create store |
| `welcome.title` | Your store is live |
| `welcome.steps` | 1. Download or print your QR code. 2. Scan it with your phone and send a test file. 3. Keep this dashboard open at the counter. |
| `welcome.testOrder` | Cancel your test order when done. |
| `qr.title` | Your QR code |
| `qr.instruction` | Print this QR and place it at your counter. |
| `qr.stable` | This QR never changes, even if you edit your store details. |
| `qr.download` | Download PNG |
| `qr.copy` | Copy link |
| `qr.poster` | Print poster |
| `profile.saved` | Saved. Your QR code has not changed. |
| `profile.discard` | Discard changes? |
| `orders.empty.active` | No orders waiting. New orders appear here automatically. |
| `orders.empty.filtered` | No orders match these filters. |
| `orders.newBar` | {count} new orders · Show |
| `orders.toast.new` | New order {orderNumber} from {firstName} |
| `orders.toast.newMany` | {count} new orders |
| `order.action.start` | Start printing |
| `order.action.complete` | Mark completed |
| `order.action.cancel` | Cancel order |
| `order.cancel.title` | Cancel order {orderNumber}? |
| `order.cancel.body` | The customer is not notified. Files are deleted 24 hours after cancelling. |
| `order.cancel.keep` | Keep order |
| `order.cancel.reasons` | Customer did not come · File problem · Duplicate order · Customer asked to cancel · Other… |
| `order.terminal.completed` | Completed at {time} by {staffName} |
| `order.terminal.cancelled` | Cancelled at {time} by {staffName}: {reason} |
| `order.prefs.none` | No print preferences given |
| `order.print.pdfHint` | Use the printer icon in the PDF viewer, then choose copies, colour and sides. |
| `order.preview.failed` | Preview not available. Download the file instead. |
| `order.downloadAll.preparing` | Preparing {done} of {total}… |
| `order.downloadAll.fallback` | Download files one by one |
| `order.download.failed` | Download failed. Try again. |
| `order.statusChangedBy` | {staffName} marked this order {status} |
| `conn.live` | Live |
| `conn.reconnecting` | Reconnecting… (checking every 30 s) |
| `conn.offline` | Offline. Orders will appear when you're back online |
| `sound.enable` | Enable sound on this device |
| `sound.test` | Play test sound |
| `availability.pauseConfirm` | Customers will see that you are not accepting uploads. Orders already received are not affected. |
| `availability.pausedBanner` | Uploads are paused. Customers see a "not accepting uploads" message. |
| `availability.resume` | Resume uploads |
| `access.notAvailable` | This order is not available. It may belong to another store or the link may be wrong. |
| `access.ownerOnly` | Only the store owner can change this. |
| `access.removed` | You no longer have access to {storeName}. Ask the owner if this is a mistake. |
| `team.invite.result` | Invite link created. Share it with {email}. It works for 7 days. |
| `admin.footer` | Admin activity is logged. |

## 6. Privacy and retention notices

| Key | Where | Text |
| --- | --- | --- |
| `privacy.notice` | Upload page, above the checkbox | Your name, phone number and files go only to {storeName} so they can print your order. Files are deleted automatically after printing (within 7 days at most). Don't upload anything you don't want this shop to see. Privacy details |
| `privacy.consent` | Checkbox label | I agree to send these files to {storeName}. |
| `success.retention` | Success page | Files are deleted automatically after printing. Privacy details |
| `settings.retention` | Dashboard settings | Files are deleted automatically 72 hours after an order is completed, 24 hours after it is cancelled, and 7 days after it was received at the latest. You can't change this. |
| `poster.retention` | QR poster | Files deleted automatically after printing |
| `privacy.page.*` | `/privacy` | Drafted in the [privacy record](../06-living-docs/privacy-and-data-protection-record.md); outline in [customer screens §7](06-screens-public-and-customer.md#7-privacy-page-privacy) |

These texts cover the four points in Workflow §8 (recipient store, staff access for fulfilment, deletion, think before uploading). Any change to them bumps `PRIVACY_NOTICE_VERSION` ([configuration](../02-system-design/15-configuration-and-feature-flags.md#3-canonical-values)) and is reviewed with the legal checklist (OQ-006, OQ-007).

## 7. Implementation notes

| Rule | Detail |
| --- | --- |
| File | `src/lib/copy/messages.en.ts` exports a nested object; keys as in this deck |
| Interpolation | `{name}` placeholders through a tiny `t(key, vars)` helper; values are escaped by React |
| Plurals | `Intl.PluralRules('en-IN')` for "1 file" / "2 files" |
| i18n readiness | No string concatenation in components; whole sentences per key, so Hindi or other languages can be added later (OQ-012) |
| Tests | A unit test checks that every error code in `ERROR_CODES` has an `error.{CODE}` entry |
| Changes | Wording changes go through this deck first, then the code, in the same PR |
