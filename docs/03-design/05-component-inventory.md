# Component Inventory

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §8, §15 (Reusable UI components) · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §22–§23 · **Related:** [Design system](04-design-system-and-tokens.md) · [Project structure](../02-system-design/16-project-structure-and-coding-standards.md) · [Interaction states](09-interaction-states-and-feedback.md)

Every UI element on the screen specs maps to a component below. Folder names match `src/components/` in the [project structure](../02-system-design/16-project-structure-and-coding-standards.md#1-repository-layout).

## 1. shadcn/ui primitives used

| Primitive | Used for | Notes |
| --- | --- | --- |
| `Button` | All actions | Variants: default, secondary, outline, ghost, destructive, link. Loading state = spinner + disabled + `aria-busy` |
| `Input`, `Textarea`, `Label` | Forms | Always a visible `Label`; helper and error text linked via `aria-describedby` |
| `Checkbox` | Privacy consent, filters | |
| `RadioGroup` | Print mode, sides (P1) | Rendered as segmented buttons |
| `Select` | Page size on admin tables (P1) | |
| `Form` | React Hook Form + Zod wiring | Error messages from the copy deck |
| `Card` | Stat cards, order cards, panels | |
| `Badge` | "New" pill, file type | Status uses `StatusBadge` |
| `Table` | Orders list (desktop), admin tables | |
| `Tabs` | Status filter on the orders list | Each tab shows a count where known |
| `Dialog`, `AlertDialog` | Cancel order, pause store, suspend store (P1) | Focus trapped; Esc closes |
| `Sheet` | Mobile navigation | |
| `DropdownMenu` | Row overflow actions, user menu extras | |
| `Tooltip` | Icon-only buttons | Never the only place important information appears |
| `Progress` | Upload progress | Has `aria-valuenow` and a text percentage next to it |
| `Skeleton` | Loading lists and cards | |
| `Alert` | Form-level errors, banners | `role="alert"` for errors, `role="status"` for information |
| `Separator`, `ScrollArea` | Layout | |
| `Switch` | Sound on this device (P1), show phone publicly | |
| `Popover` + `Calendar` | Date filter (P1) | |
| `Sonner` (`Toaster`) | Toasts | One `Toaster` in the dashboard layout; `aria-live` handled by sonner |

## 2. Customer components (`src/components/customer/`)

| Component | Purpose | Key props | States | Accessibility |
| --- | --- | --- | --- | --- |
| `StoreHeader` | Store name, optional logo, address, availability | `store: PublicStore` | active, paused, unavailable | Store name is the page `h1` |
| `UploadForm` | The whole form and the client state machine | `store`, `noticeVersion` | Editing, Preparing, Uploading, PartialFailure, Finalizing, Blocked, Expired, RetryableError | Errors summarised at the top with links to fields when *Send* fails validation |
| `PhoneField` | Phone input with `+91` prefix | RHF field props | empty, valid, invalid | `inputmode="tel"`, `autocomplete="tel-national"` |
| `FilePicker` | Choose files (and drag-and-drop on desktop) | `accept`, `onFiles`, `disabled`, `remaining` | idle, drag-over, disabled (10 files reached) | Real `<input type="file" multiple>` behind a visible button; drop zone is optional sugar |
| `FileList` | Selected files with type, size, status and actions | `files: FileItem[]`, `onRemove`, `onRetry` | per file: ready, invalid, queued, uploading, uploaded, failed, rejected | `ul` list; each item announces errors; *Remove* has the file name in its label |
| `UploadProgress` | Overall progress and message | `loaded`, `total`, `phase` | preparing, uploading, waiting for connection, finalizing | `Progress` + text "45% · 2 of 3 files"; `aria-live="polite"` at 25 % steps only |
| `PreferencesFields` (P1) | Print mode, copies, sides, instructions | RHF field props | collapsed, open | Collapsible with a real button; character counter announced politely |
| `ConsentField` | Privacy notice and required checkbox (OQ-007) | `storeName`, `noticeVersion` | unchecked, checked, error | Notice text is the checkbox's description |
| `SendBar` | Sticky *Send to {Store}* button on mobile | `storeName`, `state` | enabled, disabled, loading | Not sticky when the keyboard is open (avoids covering inputs) |
| `StatePanel` | Full-panel states | `variant: 'not-found' \| 'paused' \| 'unavailable' \| 'load-error' \| 'expired' \| 'interrupted'` | — | Heading + text + optional action |
| `ReceiptCard` | Success page content | `receipt: LocalReceipt \| null` | receipt, no receipt | Order number in an `h1`-level element; copy button for the number |

## 3. Dashboard components (`src/components/dashboard/`)

| Component | Purpose | Key props | States |
| --- | --- | --- | --- |
| `AppShell` | Layout: side nav, top bar, content, `Toaster` | `store`, `role`, `children` | — |
| `SideNav` / `MobileNav` | Navigation items by role and flags | `role`, `flags`, `newCount` | active item |
| `StoreStatusBanner` | Paused/suspended banner | `status` | hidden, paused, suspended |
| `ConnectionIndicator` (P1) | Live / Reconnecting / Offline | from `useLiveOrders` | 3 states |
| `SoundToggle` (P1) | Enable/mute sound on this device | — | locked (needs a click), on, muted |
| `StatsCards` | New, Printing, Completed today, Total today (OBS-03) | `stats` | loading, ready, error (shows "—") |
| `RecentOrders` | Last 5 orders on the overview | `orders` | loading, empty, ready |
| `WelcomeChecklist` | 3 steps after onboarding | `steps` | each step done / not done (stored locally) |
| `AvailabilityControl` (P1) | Pause/resume uploads | `status`, `canEdit` | active, paused, pending, suspended (disabled) |

## 4. Order components (`src/components/orders/`)

| Component | Purpose | Key props | States |
| --- | --- | --- | --- |
| `OrdersFilters` | Status tabs, search (P1), date range (P1) | `value`, `onChange` (synced to the URL) | — |
| `OrdersTable` | Desktop list (≥ 1024 px) | `orders`, `onOpen` | loading, empty, filtered-empty, error, ready |
| `OrderCard` | Mobile list item | `order` | unviewed, viewed |
| `StatusBadge` | Label + icon + colour | `status` | 4 variants |
| `StatusActions` | Allowed next statuses as buttons | `order`, `onChanged` | idle, pending (clicked button spins, others disabled), conflict (toast + refetch), terminal (shows "Completed at 2:45 pm by Anil") |
| `CancelDialog` | Reason chips + optional text | `onConfirm` | — |
| `FileRow` | One file: icon, name, type, size, actions | `file`, `orderId` | available, previewing, downloading, expired |
| `PreviewPane` | PDF iframe or image | `fileId`, `kind` | loading, ready, failed ("Preview not available"), expired |
| `DownloadAllButton` | Client ZIP with fallback | `orderId`, `fileCount` | idle, preparing, zipping (x of n), fallback (one by one), done, failed |
| `PrintPreferences` | Print mode, copies, sides, instructions next to *Print* | `order` | none given ("No preferences"), given |
| `HistoryList` | Order events | `events` | — |
| `ExpiredFilesNotice` | "Files no longer available" (RET-05) | `purgedAt` | — |

### 4.1 `StatusActions` detail

| Current status | Primary | Secondary | Destructive |
| --- | --- | --- | --- |
| `NEW` | *Start printing* | *Mark completed* | *Cancel order* (opens `CancelDialog`) |
| `PRINTING` | *Mark completed* | — | *Cancel order* |
| `COMPLETED` / `CANCELLED` | — (text: "Completed at {time} by {name}") | — | — |

- The buttons come from `allowedNext(status)` in `src/lib/domain/orderStatus.ts`. The component never hard-codes transitions.
- A request sends `expectedStatus`. On `STATUS_CONFLICT`, the component shows the toast "{Name} already changed this order to {Status}" and refetches. A conflict whose `currentStatus` equals the target counts as success.
- Keyboard: buttons are in DOM order primary → secondary → destructive; the destructive button is visually separated.

## 5. QR components (`src/components/qr/`)

| Component | Purpose | Key props |
| --- | --- | --- |
| `QrPreview` | Inline SVG QR, store name, URL text | `svg`, `url`, `storeName` |
| `PosterSheet` (P1) | Print layout for A4/A5 | `size`, `svg`, `storeName`, `url` |

## 6. Team and admin components (P1)

| Component | Folder | Purpose |
| --- | --- | --- |
| `MembersTable` | `team/` | Members and pending invitations with actions |
| `InviteDialog` | `team/` | Email input, result with the copyable link |
| `AdminStoresTable` | `admin/` | Store list with status, owner reference, created date |
| `SuspendDialog` | `admin/` | Reason (required) and confirmation |
| `LookupForm` | `admin/` | Order reference search, metadata result |
| `AuditTable` | `admin/` | Filterable audit events |
| `JobsTable` | `admin/` | Job runs with outcome and counts |

## 7. Common components (`src/components/common/`)

| Component | Purpose |
| --- | --- |
| `PageHeader` | Title, description, actions slot, optional breadcrumb |
| `EmptyState` | Icon, title, text, optional action |
| `ErrorState` | Title, text from the copy deck, *Try again*, request ID in small text |
| `CopyButton` | Copy to clipboard with a fallback selectable field; announces "Copied" |
| `OrderNumber` | Mono, non-breaking `XR-7K4P2M` with an optional copy action |
| `RelativeTime` | "Just now", "12 min ago", "2:45 pm" with the full date in `title` and `<time dateTime>` |
| `FileSize` | Formats bytes as KB/MB |

## 8. Rules for all components

| Rule | Detail |
| --- | --- |
| Copy | No hard-coded strings; use keys from `src/lib/copy/messages.en.ts` (DEC-035) |
| Server vs client | Server Components by default. `"use client"` only for interactive leaves: `UploadForm` and children, `StatusActions`, `OrdersFilters`, `DownloadAllButton`, `ConnectionIndicator`, `SoundToggle`, `CopyButton`, dialogs |
| Customer bundle | Customer components must not import Clerk, TanStack Query or dashboard code (NFR-01) |
| Tests | Interactive components get Testing Library tests for their states; `StatusActions` and `FileList` are covered by TC-UNIT-06 data and TC-E2E flows |
| New component | Add it to this inventory in the same PR |
