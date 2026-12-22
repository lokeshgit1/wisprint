# QR Xerox — Complete Workflow & Feature List

**Document type:** Product workflow and feature specification  
**Version:** 1.0  
**Date:** 17 December 2026  
**Product:** QR-based document submission and xerox store order management  
**Scope:** Multi-store web platform using Next.js, Clerk, and Supabase

---

## 1. Product in One Sentence

A xerox store creates and displays its own QR code; a customer scans it, enters their name and phone number, uploads documents, and submits them directly to that store's dashboard, where the operator downloads or opens the files, prints them using the shop's existing printer setup, and updates the order status.

## 2. Core Principles

1. **QR identifies the store.** Every store has a stable, unique QR destination.
2. **No customer account.** Customers submit as guests.
3. **Fast submission.** Name, phone number, files, optional instructions, submit.
4. **Direct routing.** The store associated with the QR receives the order.
5. **Simple store operations.** Operators see orders, access files, print manually, and update status.
6. **Private documents.** Customer files are never stored in a public bucket or exposed through permanent public URLs.
7. **Multi-store isolation.** One store must never see another store's orders or files.
8. **No payment in the MVP.** The platform does not collect money or calculate payable amounts.
9. **No automatic printer control in the MVP.** Printing is handled by the store operator on the shop's existing computer/printer.
10. **Browser-first.** Both customers and store staff use the website; no app installation is required.

---

# PART A — COMPLETE END-TO-END WORKFLOWS

## 3. Actors and Their Responsibilities

| Actor | Main responsibilities |
|---|---|
| Customer | Scan QR, enter name and phone, upload files, submit, collect printouts |
| Store owner | Register, create store profile, generate QR, manage staff/settings, oversee orders |
| Store operator | Monitor new orders, inspect files, download/print, update order status |
| Platform administrator | Manage stores, investigate abuse/support issues, suspend stores if necessary |
| System | Resolve QR destination, validate uploads, route orders, protect files, update dashboard, clean up expired files |

A store owner may also act as the operator. The MVP should work with a single owner account; the data model should allow staff accounts later.

---

## 4. Workflow 1 — Store Owner Registration and Sign-In

### Goal
Allow a shop owner to create an account and securely access the store dashboard.

### Steps
1. Owner visits the platform homepage.
2. Owner chooses **Create Store Account** or **Sign Up**.
3. Clerk displays the registration flow.
4. Owner registers and verifies their identity using the configured Clerk method.
5. Clerk redirects the authenticated owner to the onboarding flow.
6. The system checks whether the owner already has a store.
7. If no store exists, show store setup.
8. If a store already exists, open its dashboard.
9. Owner can sign out and sign back in later.

### Required fields
- Account identity managed by Clerk.
- Store owner name may be collected in the store setup if required.
- Store email/phone contact should be configured according to the chosen account and store-contact design.

### System behaviour
- Dashboard routes require authentication.
- Every protected request validates the Clerk session on the server.
- The server resolves the user's store membership.
- The browser must not be trusted to supply an owner ID or store ID as proof of access.

### Success state
Owner is authenticated and can begin store setup or access the existing store dashboard.

### Error states
- Sign-up or verification fails.
- Session expires.
- Owner account has no authorised store.
- Owner is disabled or the store is suspended.

---

## 5. Workflow 2 — Create and Configure a Store

### Goal
Create the shop's public identity and QR destination.

### Steps
1. Owner opens **Create Store**.
2. Owner enters the store name.
3. Owner enters the store phone number.
4. Owner enters the store address.
5. Owner optionally uploads a store logo.
6. Owner optionally adds a short public description.
7. Owner submits the form.
8. Server validates all fields.
9. Server creates the store record.
10. Server creates the owner membership for that store.
11. System assigns a unique, stable public slug or opaque public identifier.
12. System marks the store active, unless an approval workflow is required.
13. Owner is redirected to the dashboard.

### Required store fields
| Field | Required? | Purpose |
|---|---:|---|
| Store name | Yes | Shown on the customer upload page |
| Store phone | Yes | Public store contact and operational reference |
| Store address | Yes | Helps customers identify the correct shop |
| Public slug/identifier | System-generated | QR routing |
| Owner Clerk user ID | System | Account ownership |
| Store status | System | Active, paused, suspended |
| Logo | No | Store branding |
| Description | No | Optional customer-facing information |
| Opening hours | No, later | Store availability information |

### Rules
- Store name and public slug must be unique according to product rules.
- The slug should be URL-safe.
- A store's public URL must remain stable after edits to its name or address.
- A suspended store cannot accept new customer submissions.
- The owner can update store details without generating a new QR.

### Success state
Store profile exists and the owner can open the QR management page.

---

## 6. Workflow 3 — Generate, Download, and Display Store QR

### Goal
Give each shop a QR code that customers can scan at the physical store.

### Steps
1. Owner opens **QR Code** or **My Store QR** in the dashboard.
2. System displays the store QR code.
3. System displays the public store URL.
4. Owner previews the QR.
5. Owner downloads the QR as a PNG image.
6. Optionally, owner downloads a printable PDF poster.
7. Owner prints the QR poster.
8. Owner places it at the counter, entrance, desk, or notice board.
9. Customer scans the code using the phone camera.
10. Phone opens the store-specific web page.

### QR destination example
`https://yourdomain.com/s/lakshmi-xerox`

### QR requirements
- One canonical QR destination per store in the MVP.
- QR must route to the correct store.
- QR must not expose sequential internal database IDs.
- QR must remain valid when the store edits its name, phone, address, or logo.
- QR download should be high enough resolution for printing.
- Provide a copy-link action as a convenience.

### QR poster content
- Store name.
- QR code.
- “Scan to Upload Your Documents”.
- “Enter Your Name and Phone Number”.
- “Upload PDF or Images”.
- “Submit — Your Documents Go Directly to This Store”.
- Optional store address/phone.

### Success state
The shop has a physical QR displayed and customers can reach the correct upload page.

---

## 7. Workflow 4 — Customer Scans QR and Opens Store Page

### Goal
Show the customer which store will receive the documents before they upload.

### Steps
1. Customer scans the QR.
2. Browser opens `/s/[slug]`.
3. Frontend requests the public store information from the server.
4. Server resolves the slug to a store.
5. Server returns only public information.
6. Page displays:
   - Store name.
   - Optional logo.
   - Store address.
   - Store phone, if configured for public display.
   - Availability status.
   - Document upload form.
7. Customer confirms this is the intended shop.

### Public page must not expose
- Internal store ID.
- Owner Clerk ID.
- Staff/member records.
- Private order records.
- Storage paths.
- Supabase service-role credentials.
- Internal store settings.

### Error states
- Unknown slug: show “Store not found”.
- Store paused: show that the store is not accepting uploads.
- Store suspended: do not accept new orders.
- Store lookup unavailable: show retry option.
- Network offline: explain that the page could not load.

---

## 8. Workflow 5 — Customer Enters Details and Uploads Documents

### Goal
Let the customer submit documents with minimum effort and no account creation.

### Customer form

#### Required
- Customer name.
- Customer phone number.
- At least one supported file.

#### Optional
- Printing instructions.
- Print mode preference (B&W / Colour / Not specified).
- Copies.
- Single-sided / double-sided preference.

Optional print preferences should not make the MVP upload journey complicated. They are instructions for the operator and do not trigger price calculation.

### Supported MVP file types
- PDF
- JPG
- JPEG
- PNG

### Suggested initial upload limits
- Up to 10 files per order.
- Up to 20 MB per file.
- Up to 50 MB total per order.

These are configurable starting values and should be adjusted based on pilot usage and hosting/storage limits.

### Steps
1. Customer enters their name.
2. Customer enters their phone number.
3. Customer taps **Upload Documents**.
4. Customer chooses one or more files from the phone or computer.
5. Frontend displays selected file names, types, and sizes.
6. Customer can remove a selected file before submitting.
7. Customer optionally adds printing instructions.
8. Customer reviews the files and details.
9. Customer taps **Submit Documents**.
10. Frontend shows upload and submission progress.
11. Server validates the request and store.
12. Files are uploaded to private Supabase Storage.
13. Order and file metadata are created.
14. System returns a unique order reference.
15. Customer sees the success page.

### Validation
- Name is required and length-limited.
- Phone number is required and validated.
- At least one file is required.
- Only allowed file types are accepted.
- File count and sizes are checked on the server.
- Actual file content should be checked where feasible; do not rely only on file extension or browser MIME type.
- Empty or corrupt files should be rejected or clearly reported.
- Instructions must have a character limit.
- Copies, if enabled, must be a positive integer within a sensible maximum.

### Upload UX
- Show upload progress per file or overall.
- Show which file failed.
- Let customer remove a failed file and retry.
- Prevent repeated taps from creating duplicate orders.
- Do not show a success state until the server confirms the order.
- If the network fails, explain whether the submission completed or needs to be retried.

### Customer privacy notice
Before submission, state that:
- The selected files will be sent to the named store.
- Store staff will access them to fulfil the printing request.
- Files will be deleted according to the platform's published retention policy.
- Customer should avoid uploading documents they do not intend to share with that shop.

---

## 9. Workflow 6 — Order Creation and Store Routing

### Goal
Create a reliable order and ensure it reaches only the store identified by the QR.

### System sequence
1. Customer is on a public store page associated with a slug.
2. Customer submits form and files.
3. Server validates the slug and retrieves the store record.
4. Server confirms the store is active and accepting submissions.
5. Server validates customer details and file metadata/content.
6. Server creates a submission/idempotency record or validates the submitted idempotency key.
7. Server uploads files to a private storage path controlled by the server.
8. Server inserts the order with the resolved `store_id`.
9. Server inserts file metadata linked to the order and store.
10. Server records an initial order event.
11. Server commits the order creation.
12. Server returns the order reference.
13. Supabase Realtime notifies the store dashboard, or the dashboard discovers it during refetch.
14. Customer sees confirmation.

### Routing rule
**The server must derive the `store_id` from the validated QR route. It must never trust an arbitrary `store_id` submitted by the browser.**

### Failure handling
- If upload fails before order creation, do not create a false successful order.
- If database creation fails after some files uploaded, remove those files or mark them for cleanup.
- If the order is created but the response is lost, idempotency prevents a duplicate when the customer retries.
- If realtime notification fails, the order remains stored and the dashboard must recover by refetching.

---

## 10. Workflow 7 — Store Receives and Reviews New Order

### Goal
Let the shop operator see new customer submissions in one place.

### Steps
1. Operator signs in using Clerk.
2. Operator opens the store dashboard.
3. Dashboard loads orders belonging to the operator's authorised store.
4. Dashboard subscribes to relevant new-order updates.
5. New order arrives.
6. Dashboard places it at the top of the list.
7. Dashboard shows a New status badge.
8. Optional sound or browser notification alerts the operator.
9. Operator opens the order.
10. Operator reviews customer details, submitted files, and instructions.

### Dashboard order card/row
- Order number.
- Customer name.
- Customer phone.
- Number of files.
- Submission time.
- Status.
- View order action.

### New order notification behaviour
- Realtime event triggers an update.
- Avoid adding the same order twice if a refetch and realtime event overlap.
- Show unread/new indicator until the order is opened or acknowledged.
- If connection drops, show connection state.
- On reconnection, refetch the latest order list.
- Realtime must be store-scoped and authorised.

---

## 11. Workflow 8 — Operator Opens, Downloads, and Prints Documents

### Goal
Allow the store to use its existing computer and printer without buying new hardware or installing a printer agent.

### Order detail information
- Order reference.
- Customer name.
- Customer phone.
- Submission date/time.
- Order status.
- File names.
- File sizes.
- File types.
- Optional print preferences.
- Customer instructions.
- Status history.

### Operator actions
1. Open a single file preview.
2. Download one file.
3. Download all files belonging to the order.
4. Open a PDF in a browser or PDF viewer.
5. Use the browser's print dialog or a local PDF application.
6. Choose printer, copies, colour, paper size, and other printer settings on the shop computer.
7. Print the job.
8. Update order status.

### Important printing limitation
A normal browser website cannot reliably and silently control a shop's local printer. The MVP must use a manual print workflow. A future Windows print agent can automate job dispatch, but that is not part of this release.

### Download all behaviour
- Provide a ZIP download or a safe multi-file download experience.
- Ensure duplicate filenames do not overwrite one another in the archive.
- Sanitize filenames.
- Enforce authorisation before generating the download.
- Do not generate public permanent file URLs.
- Clean temporary ZIP files after use.

---

## 12. Workflow 9 — Update Order Status

### MVP statuses

| Status | Meaning |
|---|---|
| New | Order has been submitted and is awaiting store action |
| Printing | Operator has started processing/printing |
| Completed | Store has finished the job and it is ready/handed over according to store practice |
| Cancelled | Store will not fulfil the order |

### Suggested status transitions
- New → Printing
- New → Completed
- New → Cancelled
- Printing → Completed
- Printing → Cancelled

Invalid transitions should be rejected by the server.

### Steps
1. Operator opens the order.
2. Operator chooses the next valid status.
3. Server verifies the operator's store membership and role.
4. Server verifies the current status and transition.
5. Server updates the order.
6. Server inserts an order event with actor and timestamp.
7. Dashboard displays the updated status.

### Customer-facing behaviour
In the MVP, customer only sees the immediate submission confirmation. Live customer tracking and notifications are later features. Do not promise that the customer will receive a status message unless that feature is implemented.

---

## 13. Workflow 10 — Store Searches and Manages Previous Orders

### Goal
Help operators find previous submissions during the store's retention window.

### Search fields
- Order reference.
- Customer name.
- Customer phone.

### Filters
- New.
- Printing.
- Completed.
- Cancelled.
- Date range, if included.

### List behaviour
- Newest first by default.
- Paginate results.
- Do not load every historical order at once.
- Show a clear empty state.
- Clearly indicate when the stored files have expired or been deleted.

---

## 14. Workflow 11 — Store Profile and Availability Management

### Store profile editing
Owner can update:
- Store name.
- Store phone.
- Store address.
- Logo.
- Short description.

Updating these fields must not break the existing QR link.

### Availability
Recommended statuses:
- Active / Accepting orders.
- Paused / Not accepting orders.
- Suspended by platform administrator.

When paused:
- Public page still identifies the store.
- Upload form is disabled.
- Customer sees a clear unavailable message.
- Existing orders remain accessible to authorised store staff.

When suspended:
- Store cannot receive new orders.
- Owner sees a suspension message and support guidance.
- Platform administrator can reactivate it.

---

## 15. Workflow 12 — File Retention and Automatic Deletion

### Goal
Avoid storing customers' sensitive documents indefinitely.

### Proposed initial policy
- Active orders: retain files while the job is being processed.
- Completed orders: proposed 72-hour retention after completion.
- Cancelled orders: proposed short retention period, configurable.
- Abandoned/partial uploads: expire and clean up.
- Expired objects: delete from Supabase Storage via a scheduled cleanup process.
- Minimal order metadata: retain only for the period needed for support, operations, and applicable legal obligations.

The exact retention period must be displayed to customers and confirmed with pilot stores. The 72-hour suggestion is a product default to validate, not a legal rule.

### Cleanup sequence
1. Scheduled task finds expired file records.
2. Task deletes storage objects.
3. Task marks or removes file metadata according to the retention design.
4. Task logs successful and failed deletions.
5. Failed deletions are retried safely.
6. Admin can inspect cleanup failures.

---

# PART B — COMPLETE FEATURE INVENTORY

## 16. Feature Priority Definitions

| Priority | Meaning |
|---|---|
| P0 — MVP required | Must work before real stores can pilot the product |
| P1 — MVP desirable | Add if time permits; core workflow can still launch without it |
| P2 — Later release | Valuable enhancement after validating the core product |
| Out of scope | Explicitly excluded from the current MVP |

---

## 17. Store Owner Features

| Feature | Description | Priority |
|---|---|---|
| Owner sign up | Register with Clerk | P0 |
| Owner sign in/out | Secure access to dashboard | P0 |
| Store onboarding | Create store profile | P0 |
| Store name | Configure public shop name | P0 |
| Store phone | Configure shop contact number | P0 |
| Store address | Show shop location to customers | P0 |
| Store logo | Upload optional logo | P1 |
| Store description | Optional short public introduction | P2 |
| Edit store profile | Update public details | P0 |
| Stable store URL | Maintain store's QR destination | P0 |
| Store availability | Pause/accept uploads | P1 |
| Opening hours | Display hours | P2 |
| Store dashboard | View operational summary | P0 |
| QR preview | See generated store QR | P0 |
| QR download PNG | Save QR image | P0 |
| QR printable poster | Download branded PDF | P1 |
| Copy store link | Copy public URL | P1 |
| Staff management | Invite, disable, and manage staff | P1 |
| Owner/operator permissions | Separate settings permissions from order processing | P1 |

---

## 18. Customer Features

| Feature | Description | Priority |
|---|---|---|
| Scan QR | Open store-specific upload page | P0 |
| Store identity | See the target store before upload | P0 |
| Guest submission | No customer account required | P0 |
| Name field | Required customer name | P0 |
| Phone field | Required phone number | P0 |
| Multiple uploads | Select multiple files | P0 |
| PDF support | Upload PDF documents | P0 |
| Image support | Upload JPG/JPEG/PNG | P0 |
| File list | View selected files before submit | P0 |
| Remove file | Remove selected file before submit | P0 |
| Upload progress | Display uploading state | P0 |
| File validation | Enforce type, size, and count limits | P0 |
| Instructions | Optional message to store | P1 |
| B&W preference | Optional print preference | P1 |
| Colour preference | Optional print preference | P1 |
| Copies | Optional number of copies | P1 |
| Single/double-sided | Optional printing preference | P1 |
| Submission review | Confirm details and files | P0 |
| Submit documents | Send order to store | P0 |
| Success confirmation | Show order reference and store name | P0 |
| Customer account | Login and profile | Out of scope |
| Customer order history | View earlier orders | P2 |
| Customer live tracking | Track store progress | P2 |
| WhatsApp confirmation | Message after submission | P2 |
| Online payment | Pay online | Out of scope for MVP |
| Delivery request | Request delivery | Out of scope for MVP |

---

## 19. Store Operator Features

| Feature | Description | Priority |
|---|---|---|
| Secure dashboard login | Clerk authentication | P0 |
| Store-scoped order list | Only authorised store orders | P0 |
| New-order indicator | Highlight incoming orders | P0 |
| Realtime updates | Show orders without manual refresh | P0 |
| Connection indicator | Show realtime connection state | P1 |
| Sound alert | Optional sound for new orders | P1 |
| Order reference | Unique readable ID | P0 |
| Customer name | Display customer name | P0 |
| Customer phone | Display customer phone | P0 |
| Submission time | Show received date/time | P0 |
| File list | Show all files in order | P0 |
| File metadata | Show type and size | P0 |
| PDF preview | Preview PDF | P0 |
| Image preview | Preview images | P0 |
| Download one file | Download individual file | P0 |
| Download all | Download all files in order | P0 |
| Browser print | Open printable document/browser dialog | P0 |
| Mark Printing | Update order status | P0 |
| Mark Completed | Complete order | P0 |
| Cancel order | Cancel with optional reason | P0 |
| Search orders | Search by name, phone, reference | P1 |
| Filter orders | Filter by status | P1 |
| Date filters | Search by date range | P1 |
| Order event history | View status changes | P0 |
| Pagination | Efficiently browse orders | P0 |
| Bulk status updates | Update multiple orders | P2 |
| Print queue batching | Group similar print jobs | P2 |
| Automatic print dispatch | Send job to printer agent | P2 |
| Printer health | Detect printer state | P2 |

---

## 20. Platform Administrator Features

| Feature | Description | Priority |
|---|---|---|
| Admin authentication | Restricted platform access | P1 |
| Store list | View registered stores | P1 |
| Store details | Inspect store profile and status | P1 |
| Suspend store | Prevent new submissions | P1 |
| Reactivate store | Restore store access | P1 |
| Support lookup | Search by store/order reference | P1 |
| Abuse review | Investigate unusual upload activity | P1 |
| Platform metrics | Store and order counts | P2 |
| Storage usage | Monitor file storage | P2 |
| Audit log | Record sensitive admin actions | P1 |
| Admin access to document contents | Exceptional, restricted support action only | Not default |

---

## 21. System and Backend Features

| Feature | Description | Priority |
|---|---|---|
| Multi-tenant data model | Associate each order with a store | P0 |
| QR slug resolution | Resolve public store route | P0 |
| Server-side store routing | Derive store ID server-side | P0 |
| Clerk session validation | Protect dashboard operations | P0 |
| Store membership checks | Enforce tenant access | P0 |
| Private storage bucket | Keep uploaded files private | P0 |
| Secure upload path | Generate server-controlled object path | P0 |
| File type validation | Validate allowed types | P0 |
| File size validation | Enforce limits on server | P0 |
| File count validation | Enforce number of files | P0 |
| File signature checks | Check actual content where feasible | P1 |
| Order number generation | Unique human-readable order reference | P0 |
| Idempotent submission | Avoid duplicate orders on retry | P0 |
| Transaction-safe creation | Keep order and file metadata consistent | P0 |
| Realtime subscription | Notify correct store dashboard | P0 |
| Reconnect/refetch | Recover after connection loss | P0 |
| Status transition validation | Reject invalid status updates | P0 |
| Order event history | Audit order changes | P0 |
| Short-lived signed downloads | Secure file access | P0 |
| ZIP generation | Download all files together | P1 |
| Rate limiting | Reduce abuse | P0 |
| Upload cleanup | Delete abandoned partial uploads | P0 |
| Retention cleanup | Delete expired documents | P0 |
| Error logging | Track application failures | P0 |
| Monitoring | Track uptime and critical failures | P1 |
| Database backups | Protect application data | P0 |
| Malware scanning | Scan uploaded files | P2 |
| CAPTCHA/bot defence | Add if abuse is observed | P2 |

---

# PART C — SCREEN-BY-SCREEN FEATURE REQUIREMENTS

## 22. Public Website

### 22.1 Homepage
Purpose: explain the service to shop owners and provide owner sign-up/sign-in.

Features:
- Product headline and short explanation.
- How it works in three steps.
- Benefits for xerox shops.
- Create store account CTA.
- Store owner sign-in CTA.
- Basic FAQ.
- Contact/support information.

Do not make the homepage a public store marketplace in the MVP.

### 22.2 Store Upload Page — `/s/[slug]`

Sections in order:
1. Store name/logo/address.
2. Availability label.
3. Customer name input.
4. Customer phone input.
5. File upload control.
6. Selected file list.
7. Optional instructions.
8. Optional print preferences.
9. Privacy/retention notice.
10. Submit button.

States:
- Initial.
- Loading store.
- Store not found.
- Store paused.
- Ready for upload.
- File selected.
- Uploading.
- Submission processing.
- Submission successful.
- Upload/submission failed.

### 22.3 Submission Success Page

Show:
- Success confirmation.
- Store name.
- Order reference.
- File names submitted.
- Submission timestamp.
- Instruction to collect from the store.
- Notice that charges/payment are handled directly with the store.

Do not show a payment button or imply the store has accepted or completed the job.

---

## 23. Store Dashboard

### 23.1 Navigation

Recommended main navigation:
- Overview
- Orders
- QR Code
- Store Profile
- Settings
- Team (if staff management is enabled)

### 23.2 Overview

Cards:
- New orders.
- Printing.
- Completed today.
- Total orders today.

Other areas:
- Recent orders.
- Store availability.
- QR code shortcut.
- Realtime connection state.

Do not display revenue or payment metrics in the MVP.

### 23.3 Orders List

Columns on desktop:
- Order reference.
- Customer.
- Phone.
- File count.
- Received time.
- Status.
- Action.

Mobile:
- Render each order as a readable card.
- Keep status and open action visible.
- Do not require horizontal scrolling.

Controls:
- Search.
- Status filter.
- Date filter (P1).
- Pagination.
- Refresh/reconnect state.

### 23.4 Order Detail

Sections:
1. Order reference and status.
2. Customer information.
3. Submitted timestamp.
4. Uploaded files.
5. File preview.
6. Optional print preferences.
7. Customer instructions.
8. Download actions.
9. Print/open action.
10. Status update action.
11. Event history.

### 23.5 QR Code Page

Features:
- QR preview.
- Store name and public URL.
- Download PNG.
- Copy link.
- Download printable PDF poster (P1).
- Guidance to display QR at counter/entrance.
- QR must remain stable after store profile edits.

### 23.6 Store Profile Page

Features:
- Edit store name.
- Edit phone.
- Edit address.
- Upload/change logo.
- View public page.
- Save changes.
- Show validation errors.

### 23.7 Settings Page

MVP settings:
- Store accepting uploads / paused.
- File retention policy display (owner cannot change unless platform explicitly supports it).
- Optional sound notification preference.
- Account sign-out.

Future settings:
- Opening hours.
- Upload size configuration.
- Staff permissions.
- Print preferences.
- Store-specific pricing.

---

# PART D — ORDER AND DATA RULES

## 24. Order Data Rules

Each order must include:
- Internal UUID.
- Unique order reference.
- Store ID.
- Customer name.
- Normalised customer phone.
- Submission timestamp.
- Status.
- Optional instructions.
- Created/updated timestamps.

Each uploaded file must include:
- Internal file UUID.
- Order ID.
- Store ID.
- Original safe display filename.
- Private storage path.
- MIME type.
- File size.
- Upload timestamp.
- Expiry timestamp.
- Deletion timestamp/status if tracked.

### Important invariants
- An order belongs to exactly one store.
- An order may contain multiple files.
- Every file belongs to exactly one order.
- An order cannot be created with zero valid files.
- Customer cannot choose an arbitrary store ID.
- Store staff cannot access files without membership authorisation.
- File expiry must not silently change the order status.
- A completed order may remain visible after its files expire, but the UI must say that files are no longer available.

## 25. Suggested Order Number Format

Example:
- `XR-20261217-0042`
- Or a random short reference such as `XR7K4P2`

Requirements:
- Unique across the platform.
- Not based only on a predictable database sequence.
- Easy to read and communicate at the counter.
- Never used as an authorisation secret.

The order reference identifies an order; it does not grant access to its private files.

## 26. Suggested Storage Path

```text
customer-documents/
  {store_uuid}/
    {order_uuid}/
      {random_file_uuid}_{sanitised_filename}
```

Use a private Supabase Storage bucket. Generate a short-lived signed URL only after the server checks the authenticated operator's store membership and verifies that the file belongs to the order.

---

# PART E — PERMISSIONS AND SECURITY MATRIX

## 27. Permission Matrix

| Action | Guest customer | Store operator | Store owner | Platform admin |
|---|---:|---:|---:|---:|
| View public store page | Yes | Yes | Yes | Yes |
| Submit order to active store | Yes | No special need | No special need | Support only |
| View own submission confirmation | Yes, immediately after submit | N/A | N/A | Support only |
| View store orders | No | Own store only | Own store only | Restricted support access |
| View order details | No | Own store only | Own store only | Restricted support access |
| Download order files | No | Own store only | Own store only | Exceptional, audited access |
| Update order status | No | If permitted | Yes | Support/administrative policy |
| Edit store profile | No | No | Own store only | Administrative policy |
| Generate/download store QR | No | Optional read-only | Own store only | Support only |
| Manage staff | No | No | Own store only | Administrative policy |
| Suspend store | No | No | No | Yes |
| View other stores' data | No | No | No | Only under restricted platform policy |

### Security implementation rules
- All protected actions must be checked on the server.
- Store membership must be checked for every order and file operation.
- Never rely on client-side route hiding.
- Never trust a client-supplied `store_id`.
- Never expose service-role secrets in browser code.
- Use private storage and expiring signed URLs.
- Rate-limit anonymous upload endpoints.
- Keep customer documents out of application logs.
- Audit privileged access and status changes.

---

# PART F — ACCEPTANCE CRITERIA

## 28. Critical Acceptance Criteria

### Store setup
- [ ] Owner can sign up and sign in.
- [ ] Owner can create a store with required fields.
- [ ] Store receives a unique, stable public URL.
- [ ] Owner can generate and download the QR.
- [ ] Editing store profile does not invalidate existing QR.

### Customer submission
- [ ] Customer can open the store page by scanning/opening its QR URL.
- [ ] Correct store name is visible.
- [ ] Customer does not need to register.
- [ ] Name and phone are required.
- [ ] Customer can upload multiple PDF/image files.
- [ ] Unsupported and oversized files are rejected.
- [ ] Customer can remove selected files before submission.
- [ ] Customer can submit an optional instruction.
- [ ] Customer sees a success page with order reference.
- [ ] Duplicate taps/retries do not create duplicate orders.

### Store processing
- [ ] New order appears in the correct store dashboard.
- [ ] Dashboard updates without a manual refresh under normal realtime conditions.
- [ ] Operator sees customer information and all files.
- [ ] Operator can preview supported files or download them.
- [ ] Operator can download all files.
- [ ] Operator can use the manual print workflow.
- [ ] Operator can update order status.
- [ ] Status changes have an event record.

### Security
- [ ] Store A cannot list Store B orders.
- [ ] Store A cannot open Store B order details.
- [ ] Store A cannot download Store B files.
- [ ] Store A cannot update Store B order status.
- [ ] Public customer cannot enumerate orders.
- [ ] No uploaded file is publicly accessible.
- [ ] Expired files are removed according to the retention process.

---

# PART G — RELEASE PLAN

## 29. MVP Release Checklist

### Release 1A — Foundation
- [ ] Next.js app and TypeScript setup.
- [ ] Tailwind and UI components.
- [ ] Clerk setup.
- [ ] Supabase project setup.
- [ ] Database schema and migrations.
- [ ] Protected dashboard layout.
- [ ] Store membership and server-side authorisation.

### Release 1B — Store and QR
- [ ] Store onboarding form.
- [ ] Store profile.
- [ ] Unique stable slug.
- [ ] QR generation.
- [ ] QR preview and PNG download.
- [ ] Public store lookup route.

### Release 1C — Customer upload
- [ ] Mobile-first upload page.
- [ ] Name and phone validation.
- [ ] Multi-file picker.
- [ ] PDF/JPG/JPEG/PNG validation.
- [ ] Private Storage upload.
- [ ] Order creation.
- [ ] File metadata creation.
- [ ] Idempotency.
- [ ] Success page.

### Release 1D — Store operations
- [ ] Orders list.
- [ ] Order detail.
- [ ] Realtime new-order update.
- [ ] PDF/image preview.
- [ ] Individual file download.
- [ ] Download all.
- [ ] Manual browser print workflow.
- [ ] Status update.
- [ ] Order event history.

### Release 1E — Hardening and pilot
- [ ] Store isolation/security tests.
- [ ] Rate limiting.
- [ ] Upload failure handling.
- [ ] Realtime reconnect/refetch.
- [ ] File retention cleanup.
- [ ] Error monitoring.
- [ ] Mobile device tests.
- [ ] QR poster test print.
- [ ] Pilot with 3–5 stores.

## 30. Explicitly Do Not Build in the MVP

To prevent scope creep, do not add:
- Customer account registration/login.
- Online payment or payment gateway.
- Wallet, credit, or store balance.
- Customer marketplace or nearby shop search.
- Delivery management.
- Subscription plans.
- Platform commission.
- Revenue reports.
- Automatic printer control.
- Printer driver management.
- AI-based document reading.
- Complex automatic page pricing.
- Coupons or loyalty points.
- Mobile applications.

These features can be evaluated after the QR-to-store workflow is validated in real shops.

---

## 31. Final Workflow Summary

```text
STORE OWNER
    |
    v
Sign up / Sign in with Clerk
    |
    v
Create Store Profile
    |
    v
Generate Unique Store QR
    |
    v
Download and Print QR Poster
    |
    v
Display QR at Store
    |
    +--------------------------------------+
                                           |
CUSTOMER                                   |
    |                                      |
    v                                      |
Scan Store QR                              |
    |                                      |
    v                                      |
Open Correct Store Upload Page             |
    |                                      |
    v                                      |
Enter Name + Phone                         |
    |                                      |
    v                                      |
Upload PDF / JPG / PNG                     |
    |                                      |
    v                                      |
Optional Instructions / Print Preferences |
    |                                      |
    v                                      |
Submit Documents                           |
    |                                      |
    v                                      |
SERVER VALIDATES STORE + CUSTOMER + FILES  |
    |                                      |
    v                                      |
Save Files to Private Supabase Storage     |
    |                                      |
    v                                      |
Create Order Linked to Store               |
    |                                      |
    v                                      |
Supabase Realtime / Dashboard Refetch      |
    |                                      |
    +---------------------> STORE DASHBOARD
                                 |
                                 v
                           New Order Appears
                                 |
                                 v
                           Operator Opens Order
                                 |
                                 v
                           Preview / Download Files
                                 |
                                 v
                           Print Manually
                                 |
                                 v
                           Mark Printing
                                 |
                                 v
                           Mark Completed
                                 |
                                 v
                           Customer Collects Prints
```

## 32. Product Definition

The MVP is successful when a store owner can create a store, generate a QR code, display it physically, and reliably receive customer document submissions in the store dashboard—and when the operator can access and print those documents without using a separate messaging app.

**The product's core experience is: Scan → Upload → Submit → Store receives → Download / Print.**
