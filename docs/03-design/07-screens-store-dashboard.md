# Screens: Store Dashboard

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §6.1, §6.3, §7.1–§7.3, §7.6–§7.7, §8.2, §12.3–§12.4, §17 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §4–§6, §10–§15, §23 · **Related:** [API](../02-system-design/04-api-specification.md) · [State machine](../02-system-design/06-order-lifecycle-state-machine.md) · [Files](../02-system-design/07-file-storage-and-documents.md) · [Realtime](../02-system-design/08-realtime-and-notifications.md) · [Store onboarding and QR](../02-system-design/10-store-onboarding-and-qr.md)

## 1. Shared rules

| Rule | Detail | Ref |
| --- | --- | --- |
| Primary device | Counter PC, 1366×768 and up; every screen also works at 360 px | Persona 2.4 |
| Data | Server Components render the first view; the orders list and stats refresh through TanStack Query when realtime signals | ADR-0006 |
| Roles | Owner sees everything. Operator: no profile, availability or team controls (hidden, and refused by the server) | AUTH-06 |
| Feedback | Toasts for action results; inline errors for forms; banners for store state | [Interaction states](09-interaction-states-and-feedback.md) |
| Times | Store timezone (default IST), formats in the [design system §8](04-design-system-and-tokens.md#8-writing-style-tokens) | — |
| No money | No prices, totals or revenue anywhere | D-10 |

## 2. Sign-up and sign-in

Clerk's `<SignUp />` and `<SignIn />` components on a centred card, with the product name above. Appearance: the [tokens](04-design-system-and-tokens.md) via Clerk's `appearance` variables (primary colour, radius, font).

| Item | Decision | Ref |
| --- | --- | --- |
| Methods | Email verification code + Google (proposed, OQ-023) | AUTH-01 |
| Sign-up fields | Email (and name if Clerk asks) | — |
| After sign-up | `/onboarding` | UF-01 |
| After sign-in | `/dashboard` (or the page that requested sign-in) | — |
| Copy above the card | Sign-up: "Create your store account". Sign-in: "Sign in to your store" | — |

## 3. Onboarding (`/onboarding`)

```text
+------------------------------------------------+
| Create your store                    Step 1 of 1|
| Customers will see these details when they     |
| scan your QR code.                             |
|                                                |
| Store name                                     |
| [ Lakshmi Xerox                              ] |
| Shown at the top of your upload page.          |
|                                                |
| Store phone                                    |
| [+91 | 020 2612 3456                         ] |
| Mobile or landline.                            |
|                                                |
| Address                                        |
| [ Shop 4, College Road, Pune                 ] |
| [                                            ] |
|                                                |
| [ Create store ]                               |
+------------------------------------------------+
```

| Element | Spec | Ref |
| --- | --- | --- |
| Fields | Name 2–80, phone (any Indian number), address 5–300 | STORE-02 |
| Button | Spinner + disabled while pending; repeat clicks harmless | STORE-01 |
| Errors | Inline per field; server errors as a form alert, data kept | NFR-06 |
| Success | Redirect to `/dashboard/qr?welcome=1` | UF-02 |
| Already has a store | Redirect to `/dashboard` | DEC-026 |

## 4. Shell, header and banners

Layout and navigation: [information architecture §4](02-information-architecture.md#4-dashboard-navigation).

| Banner | When | Content | Action |
| --- | --- | --- | --- |
| Paused (P1) | `status = paused` | "Uploads are paused. Customers see a 'not accepting uploads' message." | *Resume uploads* (owner) |
| Suspended (P1) | `status = suspended` | "This store has been suspended by the platform. You can finish existing orders. Contact support: {email}" | — |
| Reconnecting / offline | Connection indicator state | In the header only, not a banner | — |
| Clock skew | Never shown | — | — |

The banner sits under the header on every page and cannot be dismissed while the state lasts.

## 5. Overview (`/dashboard`)

```text
+--------------------------------------------------------------------+
| Overview                                   Thursday 14 Jan  ● Live |
+--------------------------------------------------------------------+
| +------------+ +------------+ +----------------+ +----------------+ |
| | New        | | Printing   | | Completed today| | Received today | |
| |  3         | |  2         | |  14            | |  18            | |
| | 1 unopened | |            | | 1 cancelled    | |                | |
| +------------+ +------------+ +----------------+ +----------------+ |
|                                                                    |
| Recent orders                                       View all ->    |
| XR-7K4P2M  Priya S   2 files   2:45 pm   (o) New                   |
| XR-Q2M9TA  Rahul     1 file    2:31 pm   [P] Printing              |
| ...                                                                |
|                                                                    |
| +------------------------------+ +-------------------------------+ |
| | Your QR code                 | | Uploads: Accepting            | |
| | [qr] Download or print it -> | | Pause uploads (P1)            | |
| +------------------------------+ +-------------------------------+ |
+--------------------------------------------------------------------+
```

| Element | Data | Ref |
| --- | --- | --- |
| Cards | `GET /api/dashboard/stats`: `new` (+ `newUnviewed`), `printing`, `completedToday` (+ `cancelledToday`), `receivedToday` | OBS-03, PRD §8.2 |
| Card click | Opens the orders list filtered to that status | — |
| Recent orders | 5 newest, any status; same row style as the list | PRD §8.2 |
| QR shortcut | Small QR thumbnail and link | Workflow §23.2 |
| Availability | Status and, for owners, the pause control (P1) | STORE-05 |
| Connection | Header indicator | RT-03 |
| Not shown | Revenue, earnings, charts | PRD §8.2, §17 |

## 6. Orders list (`/dashboard/orders`)

### 6.1 Desktop

```text
+-----------------------------------------------------------------------------------+
| Orders                                                                  ● Live    |
| [Active 5] [New 3] [Printing 2] [Completed] [Cancelled] [All]                     |
| [ Search order no., name or phone          ]  [ Date: Today v ] (P1)               |
+-----------------------------------------------------------------------------------+
| Order       | Customer   | Phone            | Files | Received  | Status     |      |
|-------------+------------+------------------+-------+-----------+------------+------|
|▌XR-7K4P2M New| Priya S   | +91 98765 43210  | 2     | 2 min ago | (o) New    | Open |
| XR-Q2M9TA   | Rahul      | +91 91234 56789  | 1     | 2:31 pm   | [P] Printing| Open|
| XR-H7K2DD   | Asha K     | +91 99887 76655  | 4     | 1:02 pm   | (o) New    | Open |
+-----------------------------------------------------------------------------------+
|                               [ Load more ]                                       |
+-----------------------------------------------------------------------------------+
```

| Column | Content | Ref |
| --- | --- | --- |
| Order | `XR-…` (mono); unviewed rows: bold + "New" pill + left accent bar | ORD-03, RT-02 |
| Customer | Name | Workflow §23.3 |
| Phone | Formatted; a `tel:` link on mobile | — |
| Files | Count; a small "Files expired" tag when `filesAvailable = false` | RET-05 |
| Received | Relative time under 1 h, then the time; full date in the tooltip | ORD-05 |
| Status | `StatusBadge` | NFR-09 |
| Action | *Open* (the whole row is also a link) | ORD-06 |

### 6.2 Mobile (cards, no horizontal scroll)

```text
+----------------------------------+
| XR-7K4P2M   New      (o) New     |
| Priya S · 2 files · 2 min ago    |
| +91 98765 43210        [ Open ]  |
+----------------------------------+
```

### 6.3 Controls and behaviour

| Control | Behaviour | Ref |
| --- | --- | --- |
| Status tabs | `Active` (NEW + PRINTING, default), `New`, `Printing`, `Completed`, `Cancelled`, `All`. Counts on Active, New and Printing from stats | ORD-13 (status) |
| Search (P1) | One box. `XR-…` → exact order; ≥ 4 digits → phone ending; ≥ 2 letters → name. 300 ms debounce; Enter searches at once | ORD-12 |
| Date (P1) | Today, Yesterday, Last 7 days, Custom range (store timezone) | ORD-13 |
| Paging | 25 per page; *Load more* appends (keyset cursor) | NFR-02 |
| URL | Filters reflected in the query string | IA §6 |
| Realtime | New orders appear at the top while on the first page with matching filters. On later pages a bar says "3 new orders · Show" | RT-01 |
| Empty | Active tab empty: "No orders waiting. New orders appear here automatically." Filtered empty: "No orders match these filters. [Clear filters]" | — |
| Error | `ErrorState` with *Try again*; the last loaded rows stay visible | NFR-06 |

## 7. Order detail (`/dashboard/orders/[orderId]`)

### 7.1 Layout

```text
Desktop (≥ 1024 px)
+-----------------------------------------------------------------------------------+
| <- Orders                                                                         |
| XR-7K4P2M   (o) New     Received today 2:45 pm                                    |
| [ Start printing ]  [ Mark completed ]                     [ Cancel order ]       |
+-------------------------------------+---------------------------------------------+
| Customer                            | Files (3) · 9.1 MB         [ Download all ] |
| Priya S                             | [PDF] Assignment-3.pdf  PDF · 2.4 MB         |
| +91 98765 43210  [Call] [Copy]      |       [Preview] [Download] [Print]           |
|                                     | [IMG] IMG_2041.jpg      JPG · 3.1 MB         |
| Print preferences                   |       [Preview] [Download] [Print]           |
| Colour: Black & white               | [PDF] Notes.pdf         PDF · 3.6 MB         |
| Sides: Double-sided                 |       [Preview] [Download] [Print]           |
| Copies: 2                           |---------------------------------------------|
|                                     | Preview: Assignment-3.pdf                    |
| Instructions                        | +-----------------------------------------+ |
| "Print pages 2-5 only, staple"      | |  (PDF viewer)                           | |
|                                     | |                                         | |
| History                             | +-----------------------------------------+ |
| 2:45 pm Order received              |                                             |
| 2:46 pm Opened by Anil              |                                             |
+-------------------------------------+---------------------------------------------+
```

Mobile: one column in this order: header and status actions → customer → preferences and instructions → files (preview opens a new tab for PDFs) → history. The status actions also appear in a sticky bottom bar.

Opening the page calls `POST …/viewed` once; the "New" highlight then clears on every staff screen (UF-07).

### 7.2 Customer, preferences and instructions

| Item | Display | Ref |
| --- | --- | --- |
| Name, phone | Name in `h2`; phone formatted with *Call* (`tel:`) on mobile and *Copy* on desktop | PRD §8.2 |
| Preferences (P1) | Three rows; "Not specified" when not given; "No print preferences given" when none | UP-11 |
| Instructions (P1) | Quoted block, line breaks kept, text never rendered as HTML | UP-10 |
| Submitted | Absolute date and time | Workflow §23.4 |

### 7.3 Files: preview and download

| Action | Behaviour | Ref |
| --- | --- | --- |
| File row | Type icon, name, type label, size | ORD-14 |
| *Preview* | PDF: inline iframe on desktop, new tab on mobile. Image: in the panel; click for full size. Failure: "Preview not available. Download the file instead." | ORD-09 |
| *Download* | Navigates to the download route (302 to a short-lived link). Saved with the sanitised, de-duplicated name | ORD-07 |
| *Download all* | Builds `XR-7K4P2M.zip` in the browser with progress "Preparing 2 of 3…". Fallback: "Download files one by one" | ORD-08 |
| Errors | Expired → §7.7. Network → toast "Download failed. Try again." | — |

### 7.4 Print flow

| File | What happens | Ref |
| --- | --- | --- |
| PDF | *Print* opens the PDF in a new tab. A one-time hint explains: "Use the printer icon in the PDF viewer, then choose copies, colour and sides." | ADR-0012 |
| Image | *Print* opens `/dashboard/orders/{id}/print/{fileId}`: the image fitted to an A4 page, then the print dialog opens | [Files §8](../02-system-design/07-file-storage-and-documents.md#8-preview-and-print) |
| Preferences | Shown next to every *Print* button as a compact line: "B&W · Double-sided · 2 copies" | PRD §12.4 |

The page never says "printed". Staff mark the status themselves (D-09).

### 7.5 Status actions

`StatusActions` ([component inventory §4.1](05-component-inventory.md#41-statusactions-detail)):

| From | Buttons | Ref |
| --- | --- | --- |
| New | *Start printing* (primary), *Mark completed*, *Cancel order* | ORD-10 |
| Printing | *Mark completed* (primary), *Cancel order* | ORD-10 |
| Completed / Cancelled | None; text "Completed at 3:10 pm by Anil" or "Cancelled at 3:10 pm by Anil: Customer did not come" | — |

```text
Cancel order dialog
+------------------------------------------+
| Cancel order XR-7K4P2M?                  |
| The customer is not notified. Files are  |
| deleted 24 hours after cancelling.       |
|                                          |
| Reason (optional)                        |
| [Customer did not come] [File problem]   |
| [Duplicate order] [Customer asked]       |
| [Other...]                               |
|                                          |
|            [ Keep order ] [ Cancel order ]|
+------------------------------------------+
```

Conflict handling: toast "Anil already changed this order to Printing", and the page refreshes (TC-EDGE-15).

### 7.6 History

A vertical list, oldest first, using the event wording in the [state machine §5](../02-system-design/06-order-lifecycle-state-machine.md#5-events-history): "Order received", "Opened by {name}", "New → Printing by {name}", "Files removed after the retention period". Each item shows the time (ORD-11).

### 7.7 Expired files

```text
| Files (3)                                                    |
| [FileX] Files no longer available                            |
| Files are deleted automatically 72 hours after an order is   |
| completed (24 hours after cancelling, 7 days at most).       |
| Assignment-3.pdf · Notes.pdf · IMG_2041.jpg (names only)     |
```

Status buttons keep working (Workflow §24). A download attempt from an old tab returns to this page with an inline notice (RET-05, TC-EDGE-14).

## 8. QR code (`/dashboard/qr`)

```text
+-----------------------------------------------------------------+
| Your QR code                                                    |
| Print this QR and place it at your counter.                     |
|                                                                 |
| +-----------+   Lakshmi Xerox                                   |
| |  [QR]     |   https://<domain>/s/lakshmi-xerox-k4p2  [Copy]   |
| |           |                                                   |
| +-----------+   [ Download PNG ]  [ Print poster ] (P1)         |
|                                                                 |
| Test your QR                                                    |
| 1. Scan it with your phone camera.                              |
| 2. Check that your store name appears.                          |
| 3. Send a test file, then cancel the test order.                |
|                                                                 |
| This QR never changes, even if you edit your store details.     |
+-----------------------------------------------------------------+
```

| Element | Spec | Ref |
| --- | --- | --- |
| Preview | SVG from `qrService.getQrSvg`, at least 200 px on screen | QR-03 |
| *Download PNG* | `qr.png?size=2048&download=1` → `{slug}-qr.png` | QR-04 |
| *Copy* link (P1) | Clipboard API; fallback: selectable text field | Workflow §6 |
| *Print poster* (P1) | `/dashboard/qr/poster` ([poster design](13-qr-poster-design.md)) | QR-05 |
| Welcome checklist | With `?welcome=1`: "Your store is live" and 3 steps (download or print the QR, test-scan and send a test file, keep this dashboard open at the counter). Steps tick off locally | UF-02 |
| Stability note | "This QR never changes…" | QR-06 |
| Operator view | Same page without edit links | — |

## 9. Store profile (`/dashboard/store-profile`)

```text
+--------------------------------------------------+
| Store profile                    View public page ->|
|                                                  |
| Store name      [ Lakshmi Xerox               ]  |
| Store phone     [+91 | 020 2612 3456          ]  |
|                 [x] Show phone on my upload page |
| Address         [ Shop 4, College Road, Pune  ]  |
| Logo (P1)       [img] [ Change ] [ Remove ]      |
|                 PNG or JPG, up to 1 MB           |
|                                                  |
| Your QR code does not change when you edit these.|
| [ Save changes ]                                 |
+--------------------------------------------------+
```

| Behaviour | Spec | Ref |
| --- | --- | --- |
| Save | Server action; button pending state; toast "Saved. Your QR code has not changed." | STORE-03, QR-06 |
| Validation | Inline errors from the shared schema | NFR-06 |
| Unsaved changes | Leaving with edits shows "Discard changes?" | — |
| Suspended store | Fields read-only; banner explains | DEC-038 |
| Operators | No access (403 page) | AUTH-06 |

## 10. Settings (`/dashboard/settings`)

| Section | Content | Who | Ref |
| --- | --- | --- | --- |
| Uploads (P1) | "Accepting uploads" switch → confirm dialog when pausing: "Customers will see that you are not accepting uploads. Orders already received are not affected." | Owner | STORE-05 |
| Notifications on this device (P1) | *Enable sound* (click unlocks audio) / mute; *Play test sound* | Everyone | RT-05, OQ-028 |
| File retention | Read-only text: "Files are deleted automatically 72 hours after an order is completed, 24 hours after it is cancelled, and 7 days after it was received at the latest. You can't change this." | Everyone | Workflow §23.7 |
| Account | Signed in as {email}; *Sign out* | Everyone | AUTH-04 |

## 11. Access and error pages

| Page | When | Content |
| --- | --- | --- |
| Not available | Unknown or foreign order ID, or any 404 in the dashboard | "This order is not available. It may belong to another store or the link may be wrong." [Back to orders] |
| Owner only | Operator opens an owner page | "Only the store owner can change this." [Back to overview] |
| No access | Membership disabled (P1) | "You no longer have access to {Store}. Ask the owner if this is a mistake." [Sign out] |
| Error | Unexpected 500 | "Something went wrong. Try again." + request ID in small text |

## 12. Team (`/dashboard/team`, P1)

```text
+------------------------------------------------------------------+
| Team                                          [ Invite staff ]  |
| Name        Email               Role      Status     Actions     |
| Ramesh      ramesh@…            Owner     Active     —           |
| Anil        anil@…              Operator  Active     [Disable]   |
| —           new.staff@…         Operator  Invited    [Copy link] [Revoke] |
+------------------------------------------------------------------+
```

| Element | Spec | Ref |
| --- | --- | --- |
| Invite | Dialog with email → result shows a copyable link valid for 7 days; Clerk email optional | TEAM-01 |
| Disable / enable | Confirm dialog; owner row has no actions (`CANNOT_MODIFY_OWNER`) | TEAM-03 |
| Limits | 20 invitations per day per store; error copy from the deck | — |
| Accept page `/invite/[token]` | Shows store name and role; *Join {Store}*; errors: wrong email, used/expired link | TEAM-02 |

## 13. Requirement coverage

| Requirement | Section |
| --- | --- |
| AUTH-01, AUTH-04 | §2, §10 |
| STORE-01…STORE-03, STORE-05 | §3, §9, §10, §4 |
| QR-03…QR-06 | §8 |
| ORD-03…ORD-14 | §6, §7 |
| RT-01…RT-03, RT-05 | §4, §6.3, §10 |
| OBS-03 | §5 |
| RET-05 | §6.1, §7.7 |
| TEAM-01…TEAM-05 (P1) | §12 |
