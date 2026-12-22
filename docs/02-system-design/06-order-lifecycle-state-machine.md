# Order Lifecycle State Machine

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §6.3, §7.6 (ORD-10, ORD-11), §10.4, §10.7, §10.9, §11.7 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §12–§13, §24 · **Related:** [Functions & RLS](03-database-functions-and-rls.md#44-transition_order_status) · [Retention](12-background-jobs-and-retention.md) · [Design tokens](../03-design/04-design-system-and-tokens.md)

## 1. States

| Status | Meaning | Entered when | Dashboard group |
| --- | --- | --- | --- |
| `NEW` | Received and verified; nobody has started it | `finalize_submission` creates the order | Active |
| `PRINTING` | Staff are working on it | Staff press *Start printing* | Active |
| `COMPLETED` | Printed and handed over (or ready) | Staff press *Mark completed* | Done |
| `CANCELLED` | Will not be printed | Staff press *Cancel order* | Done |

`COMPLETED` and `CANCELLED` are terminal. "Unread" is **not** a status: it is derived from `first_viewed_at is null` (Workflow §10).

## 2. Diagram

```mermaid
stateDiagram-v2
  [*] --> NEW: finalize_submission
  NEW --> PRINTING: Start printing
  NEW --> COMPLETED: Mark completed
  NEW --> CANCELLED: Cancel
  PRINTING --> COMPLETED: Mark completed
  PRINTING --> CANCELLED: Cancel
  COMPLETED --> [*]
  CANCELLED --> [*]
```

## 3. Transition table

| From → To | Button label | Permission | Guards | Side effects (same transaction) |
| --- | --- | --- | --- | --- |
| — → `NEW` | — (customer submits) | public | All files verified; store `active` | `order_events: submitted`; file `expires_at = submitted_at + 7 d` |
| `NEW` → `PRINTING` | Start printing | `orders.update_status` | `expectedStatus = NEW` | `printing_at`; `version + 1`; event `status_changed` |
| `NEW` → `COMPLETED` | Mark completed | `orders.update_status` | `expectedStatus = NEW` | `completed_at`; files `expires_at = now + 72 h`; event |
| `NEW` → `CANCELLED` | Cancel order | `orders.update_status` | `expectedStatus = NEW`; reason ≤ 200 characters (optional) | `cancelled_at`, `cancel_reason`; files `expires_at = now + 24 h`; event with the reason as note |
| `PRINTING` → `COMPLETED` | Mark completed | `orders.update_status` | `expectedStatus = PRINTING` | As above |
| `PRINTING` → `CANCELLED` | Cancel order | `orders.update_status` | `expectedStatus = PRINTING` | As above |
| anything else | — | — | — | `422 INVALID_TRANSITION` |

Not allowed in the MVP (PRD §6.3):

- going back (`PRINTING → NEW`)
- reopening (`COMPLETED → PRINTING`)
- un-cancelling

If an operator marks an order completed by mistake, its files stay downloadable for 72 h, so the work can still be done. Pilot feedback decides whether a "reopen" action is needed.

### 3.1 Cancellation reasons (DEC-037)

Preset chips plus optional free text. The stored value is the chip label or the free text (≤ 200 characters):

- "Customer did not come"
- "File problem"
- "Duplicate order"
- "Customer asked to cancel"
- "Other…" (free text)

The reason is visible in history. It is scrubbed with the order's personal data after 90 days.

## 4. Concurrency

| Mechanism | Detail |
| --- | --- |
| Expected status | Every change sends `expectedStatus`. The SQL function locks the row (`for update`) and compares |
| Conflict | Mismatch → `409 STATUS_CONFLICT` with `currentStatus`. The client refetches the order and shows "{Name} already changed this order to {status}", taken from the latest history event (TC-INT-10, TC-EDGE-15) |
| Double click | The second identical request conflicts with `currentStatus` = target. The client treats this as success, and the button is disabled while the request is pending |
| `version` | Incremented on each status change. Returned to clients and used to ignore stale realtime refetch results (a list response older than local state never overwrites it) |

## 5. Events (history)

| `event_type` | Actor | Written by | Shown in history as |
| --- | --- | --- | --- |
| `submitted` | customer | `finalize_submission` | "Order received" |
| `viewed` | staff | `mark_order_viewed` (first view only) | "Opened by {name}" |
| `status_changed` | staff | `transition_order_status` | "{Old} → {New} by {name}" (+ reason) |
| `files_expired` | system | Retention job, when the last file of an order is deleted | "Files removed after the retention period" |
| `pii_scrubbed` | system | PII scrub job | "Customer details removed after 90 days" |

The history (ORD-11) is append-only. The PII scrub only clears notes.

## 6. Retention hooks

| Status | File `expires_at` | Set by |
| --- | --- | --- |
| `NEW`, `PRINTING` | `submitted_at + 7 days` (DEC-021, proposed) | `finalize_submission` |
| `COMPLETED` | `completed_at + 72 h` (PRD §10.9) | `transition_order_status` |
| `CANCELLED` | `cancelled_at + 24 h` (DEC-031, proposed) | `transition_order_status` |

**Invariant (Workflow §24):** file expiry **never changes the order status**. An order whose files are gone shows a "Files no longer available" badge (RET-05). Download and preview return `410 FILE_EXPIRED`, and status buttons keep working. A `NEW` order whose files expired can still be cancelled or completed.

## 7. Status presentation

| Status | Label | Icon (lucide) | Token | Never colour-only (NFR-09) |
| --- | --- | --- | --- | --- |
| `NEW` | New | `CircleDot` | `--status-new-fg` / `-bg` | Label always shown; unread orders also get a bold row and a "New" pill |
| `PRINTING` | Printing | `Printer` | `--status-printing-fg` / `-bg` | ✔ |
| `COMPLETED` | Completed | `CircleCheck` | `--status-completed-fg` / `-bg` | ✔ |
| `CANCELLED` | Cancelled | `CircleX` | `--status-cancelled-fg` / `-bg` | ✔ |

Colours: [design tokens](../03-design/04-design-system-and-tokens.md).

## 8. Implementation map

| Piece | Location |
| --- | --- |
| Transition table (TypeScript) | `src/lib/domain/orderStatus.ts`: `ALLOWED_TRANSITIONS`, `canTransition()`, `allowedNext()` |
| Transition table (SQL) | `private.is_allowed_transition()` |
| Service | `src/server/services/ordersService.ts`: `transitionStatus(ctx, { orderId, expectedStatus, status, cancelReason })` |
| Route | `src/app/api/dashboard/orders/[orderId]/status/route.ts` |
| UI | `StatusActions` component ([component inventory](../03-design/05-component-inventory.md)) |

## 9. Tests

| Test | Covers |
| --- | --- |
| TC-UNIT-06 | Every pair of statuses against the allowed table; the TypeScript and SQL tables are identical |
| TC-INT-09 | Each allowed transition writes the event and timestamps and updates file expiry |
| TC-INT-10 | Two concurrent changes: one succeeds, one gets `STATUS_CONFLICT` |
| TC-ISO-04 | Store B cannot change Store A's order status (404) |
| TC-E2E-07 | Printing → Completed through the UI |
| TC-EDGE-14 | Expired files: status still changes; download shows expired |
