# Interaction States and Feedback

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §7.7, §14, §15, §16 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §8 (Upload UX), §10 · **Related:** [Error catalogue](../02-system-design/11-validation-and-error-handling.md#5-error-catalogue) · [Realtime](../02-system-design/08-realtime-and-notifications.md) · [Microcopy](10-content-and-microcopy.md) · [Accessibility](11-accessibility.md)

## 1. Feedback channels

| Channel | Use for | Never use for | Accessibility |
| --- | --- | --- | --- |
| Inline (under a field or file) | Validation, per-file problems | Outcomes of actions | Linked with `aria-describedby`; field gets `aria-invalid` |
| Form alert | Submission-wide failures: paused, expired, rate limited, server error | Field errors alone | `role="alert"`, focus moves to it |
| Toast (sonner) | Results of dashboard actions; new-order notices | Errors that need a decision; anything the user must read later | Polite live region; errors stay 8 s, others 4 s; never the only record of a failure the user must act on |
| Banner | Ongoing store state: paused, suspended | One-off events | `role="status"` |
| Full-page state | Not found, unavailable, no access, crash | Recoverable form errors | Heading + text + action |
| Button state | Pending requests | — | `aria-busy`, `disabled`, spinner with hidden text "Working…" |
| Header indicator | Realtime connection | — | Text always present |

## 2. State matrix by screen

| Screen | Loading | Empty | Error | Offline | Notes |
| --- | --- | --- | --- | --- | --- |
| `/s/[slug]` | Skeleton (`loading.tsx`) | — | "We couldn't load this page" + *Try again* | Same message; the form, if loaded, shows "You're offline" above *Send* | Not found / paused / unavailable are full-panel states |
| Upload in progress | Per-file progress | — | Per file + form alert | "Waiting for connection…", automatic resume | [Customer screens §5](06-screens-public-and-customer.md#5-files-progress-and-failures) |
| Success | — | No receipt: generic text | — | Works offline (local data) | — |
| Onboarding | Button spinner | — | Inline + form alert | Form alert "You're offline. Your details are kept." | — |
| Overview | Card skeletons | Cards show 0; recent orders: "No orders yet. Share your QR to get started." | Cards show "—" + *Retry* link | Indicator Offline; data kept | — |
| Orders list | 5 skeleton rows | Active: "No orders waiting…"; filtered: "No orders match…" | `ErrorState`, rows kept | Indicator Offline; polling resumes | — |
| Order detail | Skeleton blocks | — | `ErrorState`; 404 → "not available" page | Actions show "You're offline" toast | — |
| Preview pane | Spinner in the pane | — | "Preview not available. Download the file instead." | Same | — |
| Download all | "Preparing 2 of 3…" | — | Fallback to one-by-one | Toast "Download failed. Try again." | — |
| QR page | Placeholder square | — | "Couldn't load your QR. Try again." | — | — |
| Profile / settings | Button spinner | — | Inline + toast | Toast | Unsaved-changes guard |
| Admin tables (P1) | Skeleton | Specific empty text | `ErrorState` | — | — |

## 3. Buttons and pending actions

| Rule | Detail | Ref |
| --- | --- | --- |
| Pending | The pressed button shows a spinner and stays the same width; related buttons are disabled | NFR-10 |
| Double submit | Disabled while pending; the server is idempotent anyway | UP-12 |
| Optimistic updates | Not used for status changes: the server response decides. The list updates after the refetch | ADR-0006 |
| Timeouts | Requests over 15 s show "Still working…" under the button; they are not cancelled | — |
| Destructive | *Cancel order*, *Remove logo*, *Disable member*, *Suspend store*: confirmation dialog; the default focus is the safe option | — |

## 4. Realtime and new-order feedback

| Event | Feedback | Ref |
| --- | --- | --- |
| New order arrives (any page) | Toast "New order XR-7K4P2M from Priya" (one toast summarising several: "3 new orders"); tab title count; Orders nav badge | RT-02 |
| New order while on the list (first page) | Row inserted at the top with the unviewed style | RT-01 |
| New order while on a later page or filtered view | Bar above the table: "3 new orders · Show" | — |
| Order opened by anyone | Unviewed style removed everywhere after the refetch | Workflow §10 |
| Status changed by someone else while viewing the detail | Toast "Anil marked this order Printing"; page data refreshes | — |
| Sound enabled | One chime per refetch that reveals new unviewed orders | RT-05 |
| Connection lost | Indicator → Reconnecting (amber) or Offline (grey); polling every 30 s | RT-03 |
| Connection restored | Indicator → Live; one refetch; any missed orders appear with the new-order cues | RT-03 |

Toasts never contain phone numbers. They use the customer's first name only.

## 5. Customer upload feedback timeline

| Moment | Feedback |
| --- | --- |
| Files chosen | Each file listed with type and size, or with the reason it can't be sent |
| *Send* pressed with problems | Form alert "Please fix the highlighted items" + focus on the first problem |
| *Send* pressed, valid | Button spinner; "Preparing upload…" |
| Uploading | Overall bar + per-file status; percentage text; "Keep this page open" |
| Network drop | "Connection lost. Retrying…" → after retries, *Retry* per file |
| Finalizing | "Almost done. Checking your files…" |
| Done | Success page (only after the server confirms) |

## 6. Error-to-pattern map

Use the UI pattern column of the [error catalogue](../02-system-design/11-validation-and-error-handling.md#5-error-catalogue) with these specifics:

| Code group | Customer pages | Dashboard |
| --- | --- | --- |
| `VALIDATION_FAILED` | Inline on each field named in `details.fields` | Inline |
| File codes (`FILE_*`, `TOO_MANY_FILES`, `ORDER_TOO_LARGE`) | Inline on the file or the files summary | — |
| `STORE_PAUSED`, `STORE_UNAVAILABLE` | Full-panel state replaces the form | — |
| `SUBMISSION_EXPIRED` | Form alert with *Send again* | — |
| `RATE_LIMITED` | Form alert with the wait time | Toast with the wait time |
| `STATUS_CONFLICT`, `INVALID_TRANSITION` | — | Toast + refetch |
| `FILE_EXPIRED` | — | Inline expired notice in the files panel |
| `NOT_FOUND` | Store not found panel | "Not available" page or toast for an action |
| `UNAUTHENTICATED` | — | Redirect to sign-in |
| `FORBIDDEN`, `NO_ACTIVE_MEMBERSHIP` | — | Owner-only page or no-access page |
| `INTERNAL`, `SERVICE_UNAVAILABLE`, `NETWORK_ERROR` | Form alert with *Try again* ("Your files are safe" when finalizing) | Toast or `ErrorState` with *Try again* and the request ID |

## 7. Empty states

| Where | Title | Text | Action |
| --- | --- | --- | --- |
| Orders, Active tab | No orders waiting | New orders appear here automatically. | — |
| Orders, other tabs | No {status} orders | — | — |
| Orders, filtered | No orders match these filters | Try a different name, number or date. | *Clear filters* |
| Overview, first day | No orders yet | Print your QR code and place it at the counter. | *Go to QR code* |
| Team (P1) | Only you so far | Invite staff so they can see and print orders. | *Invite staff* |

## 8. Timing reference

| Item | Value | Source |
| --- | --- | --- |
| Toast duration | 4 s (success/info), 8 s (error) | This doc |
| Search debounce | 300 ms | This doc |
| Realtime refetch debounce | 500 ms | [Configuration §3](../02-system-design/15-configuration-and-feature-flags.md#3-canonical-values) |
| Polling when not live | 30 s | Configuration §3 |
| Seen-batch debounce | 1 s | Configuration §3 |
| Long-request notice | 15 s | This doc |
| Upload stall detection | 60 s | Configuration §3 |
