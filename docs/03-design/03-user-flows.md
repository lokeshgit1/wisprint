# User Flows

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §6, §16 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §4–§15 · **Related:** [Information architecture](02-information-architecture.md) · [Submission flow (technical)](../02-system-design/05-customer-submission-flow.md) · [State machine](../02-system-design/06-order-lifecycle-state-machine.md)

One flow per workflow in the Workflow document (UF-01…UF-12), plus the P1 team and admin flows. Each flow shows the main path and its error branches. Technical sequences live in [system design](../02-system-design/README.md).

## Flow index

| ID | Flow | Actor | Workflow § | Screens |
| --- | --- | --- | --- | --- |
| UF-01 | Owner registration and sign-in | Owner | §4 | Landing, sign-up, sign-in |
| UF-02 | Create and configure a store | Owner | §5 | Onboarding, QR (welcome) |
| UF-03 | Generate, download and display the QR | Owner | §6 | QR, poster |
| UF-04 | Scan the QR and open the store page | Customer | §7 | Upload page states |
| UF-05 | Enter details and upload documents | Customer | §8 | Upload page, success |
| UF-06 | Order creation and store routing | System | §9 | — |
| UF-07 | Receive and review a new order | Operator | §10 | Overview, orders list |
| UF-08 | Open, download and print documents | Operator | §11 | Order detail, print page |
| UF-09 | Update order status | Operator | §12 | Order detail, cancel dialog |
| UF-10 | Search and manage previous orders | Operator | §13 | Orders list |
| UF-11 | Store profile and availability | Owner | §14 | Profile, settings |
| UF-12 | File retention and automatic deletion | System, operator | §15 | Order detail (expired state) |
| UF-13 | Invite staff and accept (P1) | Owner, staff | §17, §27 | Team, invite page |
| UF-14 | Admin support and suspension (P1) | Admin | §20 | Admin screens |

## UF-01 Owner registration and sign-in

```mermaid
flowchart TD
  A["Landing page"] --> B{"Has an account?"}
  B -->|no| C["Create store account"]
  B -->|yes| D["Sign in"]
  C --> E["Clerk sign-up: email or Google"]
  E --> F["Enter the emailed code"]
  F -->|wrong or expired code| F2["Clerk error, resend code"] --> F
  F --> G{"Has a store?"}
  D --> D2["Clerk sign-in: email code or Google"]
  D2 -->|unknown account| D3["Clerk offers sign-up"] --> E
  D2 --> G
  G -->|no| H["/onboarding"]
  G -->|yes| I["/dashboard"]
```

Sign-out is always in the user menu (AUTH-04). Sign-in methods: email code + Google (proposed, OQ-023).

## UF-02 Create and configure a store

```mermaid
flowchart TD
  A["/onboarding"] --> B["Enter store name, phone, address"]
  B --> C{"Valid?"}
  C -->|no| B2["Inline field errors"] --> B
  C -->|yes| D["Create store - button shows spinner"]
  D --> E{"Result"}
  E -->|already has a store| F["/dashboard"]
  E -->|server error| G["Form-level error, data kept"] --> D
  E -->|created| H["/dashboard/qr with welcome checklist"]
  H --> I["Owner downloads QR or prints poster"]
  I --> J["Owner test-scans with own phone and sends a test file"]
  J --> K["Test order appears, owner cancels or completes it"]
```

## UF-03 Generate, download and display the QR

```mermaid
flowchart TD
  A["/dashboard/qr"] --> B["QR preview, store name, public URL"]
  B --> C{"Choose"}
  C -->|Download PNG| D["2048 px PNG saved"]
  C -->|Copy link - P1| E["Link copied toast"]
  C -->|Print poster - P1| F["/dashboard/qr/poster"]
  F --> G["Choose A4 or A5"] --> H["Print or Save as PDF"]
  D --> I["Print at the shop"]
  H --> I
  I --> J["Place at the counter or entrance"]
  J --> K["Scan test with two phones"]
  K -->|does not scan| L["Reprint larger or fix glare, see poster test protocol"] --> I
  K -->|opens the right store| M["Done"]
```

Profile edits never change the QR (QR-06); the page says so after every save.

## UF-04 Scan the QR and open the store page

```mermaid
flowchart TD
  A["Customer scans the QR with the camera app"] --> B["/s/slug loads"]
  B --> C{"Store lookup"}
  C -->|unknown slug| D["Store not found state: scan again or ask at the counter"]
  C -->|paused| E["Paused state: not accepting uploads right now"]
  C -->|suspended| F["Unavailable state, neutral wording"]
  C -->|server or network error| G["Could not load, Try again button"] --> B
  C -->|active| H["Upload form with store name, address, logo"]
```

## UF-05 Enter details and upload documents

```mermaid
flowchart TD
  A["Upload form"] --> B["Enter name and phone"]
  B --> C["Choose files"]
  C --> D{"Each file valid?"}
  D -->|wrong type, HEIC, empty or too big| E["File marked with the reason, Remove"] --> C
  D -->|valid| F["File listed with type and size"]
  F --> G["Optional: instructions and preferences - P1"]
  G --> H["Tick the privacy notice"]
  H --> I["Send to Store"]
  I --> J{"Form valid?"}
  J -->|no| K["Inline errors, focus the first"] --> B
  J -->|yes| L["Preparing upload"]
  L -->|paused or unavailable| M["Blocked message replaces the form"]
  L -->|rate limited| N["Please wait a minute"] --> I
  L --> O["Uploading with per-file progress"]
  O -->|connection lost| P["Waiting for connection, resumes automatically"] --> O
  O -->|a file fails after retries| Q["Retry or remove that file"]
  Q -->|retry| O
  Q -->|remove| I
  O --> R["Sending to the store"]
  R -->|file unreadable| S["That file marked, choose another"] --> C
  R -->|took longer than 3 hours| T["Expired: send again, details kept"] --> I
  R -->|server error| U["Files are safe, Try again"] --> R
  R --> V["Success page with order number"]
```

Double taps on *Send* never create two orders (UP-12): the button disables at once and retries reuse the same submission.

## UF-06 Order creation and store routing (system)

```mermaid
flowchart LR
  A["Slug from the QR URL"] --> B["Server resolves the store"]
  B --> C["Intent: validated details and file list"]
  C --> D["Signed upload targets under that store"]
  D --> E["Browser uploads to private storage"]
  E --> F["Finalize: verify every file"]
  F --> G["One transaction creates the order, files and first event"]
  G --> H["Order appears only in that store's dashboard"]
```

The customer never sends a store ID; the store comes only from the slug (DEC-007, SEC-03). Details: [submission flow](../02-system-design/05-customer-submission-flow.md).

## UF-07 Receive and review a new order

```mermaid
flowchart TD
  A["Dashboard open at the counter"] --> B{"Connection"}
  B -->|live| C["New order arrives within seconds"]
  B -->|reconnecting or offline| D["Indicator shows state, list polls every 30 s"] --> C
  C --> E["Row highlighted with a New pill"]
  E --> F["Toast: New order XR-7K4P2M from Priya"]
  F --> G["Tab title shows the count"]
  G --> H{"Sound enabled on this device?"}
  H -->|yes| I["Short chime"]
  H -->|no| J["Silent"]
  I --> K["Operator opens the order"]
  J --> K
  K --> L["Highlight clears for every staff screen"]
```

## UF-08 Open, download and print documents

```mermaid
flowchart TD
  A["Order detail"] --> B["Read name, phone, preferences, instructions"]
  B --> C{"Action per file"}
  C -->|Preview| D["PDF in the viewer, image in the panel"]
  D -->|preview fails| D2["Preview not available, Download instead"]
  C -->|Download| E["File saved with a readable name"]
  C -->|Download all| F["ZIP built in the browser"]
  F -->|ZIP not supported or fails| F2["Files downloaded one by one"]
  C -->|Print PDF| G["PDF opens in a new tab, use the viewer's print button"]
  C -->|Print image| H["Print page opens the print dialog"]
  G --> I["Operator sets copies, colour, sides in the dialog"]
  H --> I
  I --> J["Paper printed by the shop"]
  C -->|file expired| K["Files no longer available notice"]
```

The app never reports that a job was printed (D-09).

## UF-09 Update order status

```mermaid
flowchart TD
  A["Order in NEW"] --> B{"Operator action"}
  B -->|Start printing| C["PRINTING"]
  B -->|Mark completed| D["COMPLETED"]
  B -->|Cancel order| E["Cancel dialog: reason chips or text, optional"]
  E -->|confirm| F["CANCELLED"]
  E -->|keep order| A
  C -->|Mark completed| D
  C -->|Cancel order| E
  B -->|someone else changed it first| G["Toast: Anil already marked this Printing, page refreshes"]
  D --> H["Files deleted 72 h later"]
  F --> I["Files deleted 24 h later"]
```

There is no undo in the MVP. The confirmation step exists only for *Cancel*.

## UF-10 Search and manage previous orders

```mermaid
flowchart TD
  A["/dashboard/orders: Active tab, newest first"] --> B{"Need"}
  B -->|status| C["Status tabs: Active, New, Printing, Completed, Cancelled, All"]
  B -->|a person or number - P1| D["Search: XR code, name or last 4+ phone digits"]
  B -->|a day - P1| E["Date range: Today, Yesterday, custom"]
  C --> F["Filtered list, URL updated"]
  D --> F
  E --> F
  F -->|no results| G["Empty state with Clear filters"]
  F --> H["Load more - 25 per page"]
  F --> I["Open an order"]
```

## UF-11 Store profile and availability

```mermaid
flowchart TD
  A["/dashboard/store-profile"] --> B["Edit name, phone, address, phone visibility"]
  B --> C{"Valid?"}
  C -->|no| D["Inline errors"] --> B
  C -->|yes| E["Saved. Your QR code has not changed."]
  A --> F["Logo - P1: upload or remove"]
  G["/dashboard/settings - P1"] --> H{"Accepting uploads?"}
  H -->|Pause| I["Confirm: customers will see a paused message"]
  I --> J["Store paused, header pill shows Paused"]
  J -->|Resume| K["Store accepting uploads again"]
  L["Suspended by the platform"] --> M["Banner with support contact, profile locked, orders still workable"]
```

## UF-12 File retention and automatic deletion

```mermaid
flowchart LR
  A["Order completed or cancelled, or 7 days pass"] --> B["Files reach their expiry time"]
  B --> C["Hourly cleanup deletes the files"]
  C --> D["Order keeps its status and history"]
  D --> E["Detail shows Files no longer available"]
  E --> F["Download or preview attempts show the same notice"]
```

Customers are told about deletion before sending (PRIV-01) and on the success page.

## UF-13 Invite staff and accept (P1)

```mermaid
flowchart TD
  A["Owner: /dashboard/team"] --> B["Invite by email"]
  B -->|pending invite exists| B2["Inline: already invited, resend or revoke"]
  B --> C["Copyable invite link, optional Clerk email"]
  C --> D["Staff opens /invite/token"]
  D --> E{"Signed in?"}
  E -->|no| F["Sign in or sign up"] --> G
  E -->|yes| G{"Email matches the invite?"}
  G -->|no| H["This invite is for another email, switch account"]
  G -->|yes| I{"Invite still valid?"}
  I -->|used, revoked or expired| J["Ask the owner for a new invite"]
  I -->|valid| K["Joined as operator, open the dashboard"]
  A --> L["Disable a member"] --> M["Access removed on their next request"]
```

## UF-14 Admin support and suspension (P1)

```mermaid
flowchart TD
  A["Admin signs in with 2FA"] --> B["/admin/stores"]
  B --> C["Store detail: status, owner reference, created date, order counts"]
  C --> D{"Action"}
  D -->|Suspend| E["Reason required, confirm"] --> F["Store suspended, audit written"]
  D -->|Reactivate| G["Confirm"] --> H["Store active, audit written"]
  I["Support call with an order number"] --> J["/admin/lookup"]
  J --> K["Order metadata only: store, status, times, file count"]
  K -->|customer data really needed| L["Break-glass procedure in the runbook"]
```
