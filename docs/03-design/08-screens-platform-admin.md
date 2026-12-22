# Screens: Platform Admin (P1)

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §4.4, §8.3, §13.5 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §20, §27 · **Related:** [Admin API](../02-system-design/04-api-specification.md#5-admin-endpoints-p1) · [Auth §9](../02-system-design/09-authentication-and-authorization.md#9-platform-admins-p1-adm-01) · [Audit](../02-system-design/14-audit-logging-and-privacy-controls.md) · [Support runbook](../06-living-docs/runbooks/store-support-and-suspension.md)

The admin area is built in optional Phase 6 behind `FEATURE_ADMIN`. The PRD allows a restricted internal process instead (§8.3); without Phase 6, the same tasks run as SQL queries from the [support runbook](../06-living-docs/runbooks/store-support-and-suspension.md) (OQ-022).

## 1. Principles

| Principle | Design consequence | Ref |
| --- | --- | --- |
| Separate from store access | Own route group `/admin`, own layout, no links to or from store dashboards. Non-admins get a plain 404 | ADM-01, SEC-14 |
| Metadata, not content | No customer names, phones, filenames or file access in any admin screen | ADM-04, PRIV-05 |
| Every view is logged | Each page load and action writes an `admin.*` audit event; the UI says so in the footer: "Admin activity is logged." | ADM-06 |
| Deliberate actions | Suspend needs a written reason and a confirmation; reactivate needs a confirmation | ADM-03 |
| Plain and dense | Tables, filters and text; no charts in the MVP | — |
| Desktop only | Designed for ≥ 1024 px; usable but not optimised on mobile | — |

Admins sign in through Clerk with two-factor authentication required (ADM-01).

## 2. Layout

```text
+------------------------------------------------------------------------+
| ADMIN   Stores   Lookup   Audit   Jobs                      [Avatar]   |
+------------------------------------------------------------------------+
| page content                                                           |
|                                                                        |
+------------------------------------------------------------------------+
| Admin activity is logged.                                              |
+------------------------------------------------------------------------+
```

The red "ADMIN" label makes the context obvious on a shared screen.

## 3. Stores (`/admin/stores`)

```text
+---------------------------------------------------------------------------------+
| Stores                                                                          |
| [ Search name or slug         ]  Status: [All v]                                |
| Name            Slug                    Status     Created   Orders 7d  Last order|
| Lakshmi Xerox   lakshmi-xerox-k4p2      Active     4 Jan     212        2:45 pm   |
| Bravo Prints    bravo-prints-q8m1       Paused     6 Jan     40         Yesterday |
| Shree Copy      shree-copy-7tq2         Suspended  9 Jan     3          10 Jan    |
|                                [ Load more ]                                     |
+---------------------------------------------------------------------------------+
```

| Column | Source | Ref |
| --- | --- | --- |
| Name, slug, status, created | `GET /api/admin/stores` | ADM-02, PRD §8.3 |
| Owner reference | Owner email in the detail page (not in the list, to limit exposure) | PRD §8.3 |
| Orders in 7 days, last order | Activity signal for support and abuse review | ADM-05 |

## 4. Store detail (`/admin/stores/[storeId]`)

```text
+---------------------------------------------------------------------+
| <- Stores                                                           |
| Lakshmi Xerox   (Active)                  [ Suspend store ]          |
| Slug: lakshmi-xerox-k4p2     Created: 4 Jan 2027                    |
| Owner: owner@example.com                                            |
| Public page: /s/lakshmi-xerox-k4p2                                  |
|                                                                     |
| Orders by status        New 3 · Printing 2 · Completed 812 · Cancelled 19 |
| Members                 Ramesh (Owner, Active) · Anil (Operator, Active)  |
| Rate-limit pressure     Normal                                      |
|                                                                     |
| Recent audit events (20)                                            |
| 14 Jan 2:10 pm  store.availability_changed  staff  {from: active…}  |
| ...                                    [ Open in audit viewer -> ]  |
+---------------------------------------------------------------------+
```

### 4.1 Suspend and reactivate

```text
Suspend Lakshmi Xerox?
+--------------------------------------------------+
| Customers will see "This store is not available" |
| and cannot send new files. The store can still   |
| finish its existing orders.                      |
|                                                  |
| Reason (required, shown in the audit log)        |
| [ Reports of fake store using another name     ] |
| 5-300 characters                                 |
|                                                  |
|              [ Keep active ]  [ Suspend store ]  |
+--------------------------------------------------+
```

| Action | Result | Ref |
| --- | --- | --- |
| Suspend | `POST …/suspend` with the reason → status Suspended; audit `admin.store_suspended` | ADM-03, DEC-038 |
| Reactivate | Confirm "Customers will be able to send files again." → status Active; audit `admin.store_reactivated` | ADM-03 |
| Errors | Toast with the copy-deck message; the status shown is refreshed | — |

The owner sees the suspended banner on their next page load ([dashboard §4](07-screens-store-dashboard.md#4-shell-header-and-banners)).

## 5. Order lookup (`/admin/lookup`)

```text
+---------------------------------------------------------------+
| Order lookup                                                  |
| Order number [ XR-7K4P2M ]  [ Look up ]                       |
|                                                               |
| XR-7K4P2M · Lakshmi Xerox (lakshmi-xerox-k4p2)                |
| Status: Completed      Received: 14 Jan, 2:45 pm              |
| Files: 3 (9.1 MB) · Files removed 17 Jan, 3:02 pm             |
| Events: received 2:45 pm · viewed 2:46 pm · completed 3:10 pm |
|                                                               |
| Customer details are not shown. If they are truly needed,     |
| follow the break-glass procedure in the support runbook.      |
+---------------------------------------------------------------+
```

| Rule | Detail | Ref |
| --- | --- | --- |
| Input | Exact `XR-` reference only; no partial or name search | SEC-10 |
| Output | Metadata only | ADM-04 |
| Not found | "No order with this number." | — |
| Limit | 60 lookups per hour per admin; a 429 shows the wait time | [Rate limits](../02-system-design/13-rate-limiting-and-abuse.md) |
| Break-glass | Text link to the runbook; never a button in the UI | ADM-08 |

## 6. Audit viewer (`/admin/audit`)

| Element | Spec | Ref |
| --- | --- | --- |
| Filters | Store, action (grouped: store, files, abuse/security, team, admin, privacy), actor type, date range | ADM-05 |
| Table | Time, action, actor type, store, metadata (compact JSON, expandable) | — |
| Abuse shortcuts | Preset filters: "Rejected submissions", "Rate-limit hits", "Cross-tenant attempts" (last 7 days) | OBS-04 |
| Paging | Keyset, 50 per page | — |

The audit catalogue is in [audit logging §2](../02-system-design/14-audit-logging-and-privacy-controls.md).

## 7. Jobs (`/admin/jobs`)

```text
+--------------------------------------------------------------------------+
| Jobs                                  Stuck files: 0   Pending uploads: 2 |
| Started        Job         Outcome      Duration  Deleted  Failed  Notes  |
| 14 Jan 3:00 pm retention   Success      12.4 s    41       0              |
| 14 Jan 2:00 pm retention   Partial      44.9 s    500      0     budget   |
| 14 Jan 1:00 pm retention   Interrupted  —         —        —     timeout  |
+--------------------------------------------------------------------------+
```

| Element | Spec | Ref |
| --- | --- | --- |
| Runs | Last 48 `job_runs` with outcome, duration and counts | ADM-07 |
| Interrupted | A `running` row older than 10 minutes is shown as "Interrupted" | [Jobs](../02-system-design/12-background-jobs-and-retention.md) |
| Stuck files | Files with 5 or more failed deletes; links to the [cleanup runbook](../06-living-docs/runbooks/retention-cleanup-failures.md) | RET-04 |
| Health summary | "Last successful run: 12 minutes ago" in green text, or a warning if more than 2 hours ago | AL-04 |

## 8. States

| State | Behaviour |
| --- | --- |
| Loading | Table skeletons |
| Empty | "No stores yet", "No events match these filters", "No job runs yet" |
| Error | `ErrorState` with the request ID |
| Not an admin | 404 page identical to any unknown route (TC-ISO-10) |

## 9. Requirement coverage

| Requirement | Section |
| --- | --- |
| ADM-01 | §1, §2 |
| ADM-02 | §3, §4 |
| ADM-03 | §4.1 |
| ADM-04 | §5 |
| ADM-05 | §3, §6 |
| ADM-06 | §1 |
| ADM-07 | §7 |
| ADM-08 | §5 |
