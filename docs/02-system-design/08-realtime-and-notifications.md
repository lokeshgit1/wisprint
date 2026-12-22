# Realtime and Notifications

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §7.7 (RT-01…RT-05), §9.3, §14 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §10 · **Related:** [ADR-0006](../01-architecture/adr/ADR-0006-realtime-signal-and-refetch.md) · [Functions & RLS §7.2](03-database-functions-and-rls.md#72-migration-0008-the-one-realtime-policy) · [Interaction states](../03-design/09-interaction-states-and-feedback.md)

## 1. Principle

Realtime is a **doorbell**, not a delivery: an event only means "something changed, ask the server". The list on screen always comes from `GET /api/dashboard/orders`, which is authorised and tenant-scoped. If the socket fails, polling takes over. Correctness never depends on the socket (PRD §7.7).

## 2. End-to-end sequence

```mermaid
sequenceDiagram
  autonumber
  participant DB as Postgres orders
  participant RT as Supabase Realtime
  participant D as Dashboard browser
  participant API as Next.js API
  Note over D: On mount - Clerk token to supabase-js, subscribe with filter store_id
  D->>RT: join store-orders channel, postgres_changes INSERT UPDATE
  RT-->>D: SUBSCRIBED
  D->>API: GET /api/dashboard/orders - initial and after every SUBSCRIBED
  DB->>RT: WAL change - INSERT order of this store
  RT->>RT: RLS check per subscriber via is_active_store_member
  RT-->>D: change event - id, status only
  D->>D: debounce 500 ms, single flight
  D->>API: GET /api/dashboard/orders - current filter and page
  API-->>D: authorised list
  D->>D: merge by id, highlight new rows, title badge, optional chime
  D->>API: POST /api/dashboard/orders/seen - first render of new ids
```

## 3. Configuration (per environment)

| Step | Where | Notes |
| --- | --- | --- |
| 1 | Clerk dashboard → Supabase integration | Activates the `role: "authenticated"` claim in session tokens |
| 2 | Supabase → Authentication → Third-party auth → add Clerk (instance domain) | Supabase then trusts Clerk-signed JWTs |
| 3 | Migration `0008` | Policy, column grant and publication ([functions & RLS](03-database-functions-and-rls.md#72-migration-0008-the-one-realtime-policy)) |
| 4 | Env | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (browser-safe) |
| 5 | CSP | `connect-src` includes `wss://<project-ref>.supabase.co` |

Steps 1–2 are repeated for staging and production. The [environments register](../06-living-docs/environments-and-secrets-register.md) tracks each environment's state.

## 4. Client design

### 4.1 Browser client

```ts
// src/client/supabaseBrowser.ts (client-only)
import { createClient } from '@supabase/supabase-js';

export function createRealtimeClient(getToken: () => Promise<string | null>) {
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    accessToken: getToken,                  // Clerk session.getToken()
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
```

This client is used **only** for realtime. It never queries tables; the ESLint rule `no-restricted-syntax` flags `.from(` in `src/client/**`.

### 4.2 `useLiveOrders` hook (outline)

```ts
// src/client/liveOrders.ts
export function useLiveOrders(storeId: string, refetch: () => Promise<void>) {
  // 1. channel = client.channel(`store-orders:${storeId}`)
  //      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders', filter: `store_id=eq.${storeId}` }, signal)
  //      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: `store_id=eq.${storeId}` }, signal)
  //      .subscribe(onStatus)
  // 2. signal(): debounce 500 ms → singleFlight(refetch)
  // 3. onStatus('SUBSCRIBED') → setConn('live'); stopPolling(); refetch()
  //    onStatus('CHANNEL_ERROR' | 'TIMED_OUT' | 'CLOSED') → setConn('reconnecting'); startPolling(30_000)
  // 4. document 'visibilitychange' → visible ? refetch() : noop
  //    window 'online' → refetch(); 'offline' → setConn('offline')
  // 5. Stale guard: if visible and no successful refetch for 5 min → refetch()
  // 6. Token: every 50 s → client.realtime.setAuth(await getToken())   (if P5-T03 shows it is needed)
  // 7. Cleanup on unmount: removeChannel, clear timers, remove listeners
}
```

| Concern | Rule |
| --- | --- |
| Debounce | 500 ms trailing; bursts of events cause one refetch |
| Single flight | At most one refetch in flight. A signal during a fetch schedules exactly one follow-up |
| Dedupe and merge | Results keyed by `id`. A row whose `version` is lower than the locally known version is ignored (stale response). New IDs not seen before → "new" highlight |
| Scope | The current filter and the first page only. If the user is on a later page or a different filter, show the banner "{n} new orders. Show" instead of jumping |
| Payload use | Event payloads are **never rendered**. Only `id` may be used, to decide whether the current view is affected |
| TanStack Query | `queryKey: ['orders', storeId, filter, cursor]`; refetch = `invalidateQueries(['orders', storeId])` + `['stats', storeId]` |

### 4.3 Connection indicator (P1, RT-03)

| State | Condition | UI |
| --- | --- | --- |
| Live | Channel `SUBSCRIBED` and `navigator.onLine` | Green dot + "Live" |
| Reconnecting | Channel not subscribed and online; polling every 30 s | Amber dot + "Reconnecting… (checking every 30 s)" |
| Offline | `navigator.onLine === false` | Grey dot + "Offline. Orders will appear when you're back online" |

The dot is never the only signal: text always accompanies it (NFR-09).

## 5. New-order cues (RT-02, RT-05)

| Cue | Rule | Priority |
| --- | --- | --- |
| Row highlight | Unviewed orders (`first_viewed_at is null`): bold row, "New" pill and a left accent bar. Cleared when anyone opens the order (realtime UPDATE → refetch) | P0 |
| Toast | "New order XR-7K4P2M from {first name}", one per refetch summarising the count. `aria-live="polite"` | P0 |
| Tab title | `({n}) New orders · {Store}`, where n = unviewed NEW orders from the stats endpoint. Reset to the store name at 0 | P0 |
| Favicon badge | Optional dot variant of the favicon while n > 0 | P2 |
| Sound | Off by default. *Enable sound on this device* (button: a user gesture unlocks audio) → preference in `localStorage`. A chime under 1 s plays once per refetch that reveals ≥ 1 new unviewed order. Mute is always reachable in the header | P1 |

Browser notifications, web push, SMS and WhatsApp are **not** in the MVP (BL-028, BL-003, BL-002).

## 6. Measuring visibility latency (OBS-06, PRD §3.3)

- When the list renders, the client collects order IDs **rendered for the first time** in that page session. It sends them to `POST /api/dashboard/orders/seen`, batched with a 1 s debounce.
- The server sets `first_listed_at` once per order (`mark_orders_listed`).
- Metric: `first_listed_at − submitted_at`. The pilot query counts only orders where a dashboard was plausibly open: latency < 10 minutes. It reports the share above 10 minutes separately ("dashboard closed").
- Targets: p50 ≤ 5 s; p95 ≤ 35 s, which covers the 30 s polling fallback.

## 7. Token lifetime (spike P5-T03)

Clerk session tokens live about 60 s, while dashboards stay open for a whole shop day.

**Spike protocol:**

| # | Scenario | Pass criterion |
| --- | --- | --- |
| 1 | Dashboard open ≥ 8 h on a Windows PC, orders submitted every 30–60 min | Every order appears within 5 s; no manual refresh |
| 2 | Laptop sleep for 20 min, then wake | Reconnects; refetch on `SUBSCRIBED`/`visibilitychange` shows missed orders within 35 s |
| 3 | Wi-Fi off for 2 min, then on | Indicator Offline → Reconnecting → Live; missed orders appear |
| 4 | Member disabled while subscribed | No further events after the next token refresh (≤ about 60 s) |
| 5 | Filter tampered to another store's ID in devtools | No events received (RLS) |

**Outcomes:**

- **Pass** → keep the design; document whether the explicit `setAuth` refresh was needed.
- **Fail** → switch the pilot to polling every 10 s (Option B in ADR-0006), keep the realtime code behind the `FEATURE_REALTIME` flag, and record a superseding ADR.

## 8. Failure modes

| Failure | Effect | Recovery |
| --- | --- | --- |
| Realtime service outage | No events | Polling every 30 s; indicator says Reconnecting |
| Clerk token refresh fails (signed out) | Channel errors | Dashboard API calls return 401 → redirect to sign-in |
| Event missed during a reconnect gap | — | Refetch on `SUBSCRIBED`, visibility and online, plus the 5-min stale guard |
| Membership disabled | Events stop | API calls return 403 `NO_ACTIVE_MEMBERSHIP` → redirect to a "No access" page |
| Many orders at once (exam rush) | Bursts of events | Debounce + single flight → about 1 refetch per 500 ms; list paginated at 25 |

## 9. Capacity

- **Pilot:** 5 stores × about 2 open dashboards ≈ 10 concurrent connections, a tiny message rate.
- **Supabase Pro quotas** (concurrent connections, messages per second) are far above this. Verify current figures at Phase 0 ([performance & limits](../01-architecture/10-performance-scalability-and-limits.md)).
- **Scale path:** beyond about 200 concurrent dashboards, or if `postgres_changes` RLS checks become costly, move to Broadcast from the server (BL-030).

## 10. Tests

| Test | Covers |
| --- | --- |
| TC-UNIT-16 | Debounce, single-flight, merge and dedupe logic with fake timers |
| TC-INT-11 | A subscribed client receives INSERT/UPDATE for its store and refetches after reconnect (local Supabase) |
| TC-ISO-08 | A client with Store B's token receives no Store A events, even with a tampered filter |
| TC-E2E-04 | An order submitted on a phone appears on the dashboard without refresh |
| P5-T03 spike | Long-running token refresh (§7) |
