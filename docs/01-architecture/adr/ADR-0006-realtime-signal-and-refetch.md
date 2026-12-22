# ADR-0006: Realtime as a signal; refetch from the server; polling fallback

> **Status:** Accepted (pending spike P5-T03) · **Version:** 1.0 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../../QR_Xerox_Store_Automation_PRD.md) §7.7 (RT-01…05), §9.2–§9.3, §14 · [Workflow](../../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §10 · **Related:** [Realtime design](../../02-system-design/08-realtime-and-notifications.md) · [ADR-0003](ADR-0003-server-side-authorization-with-rls-defense-in-depth.md)

## Context

What the PRD requires:

- An active dashboard receives new orders without a manual refresh (RT-01) and shows a visible indicator (RT-02).
- It reconnects or refetches after an interruption (RT-03).
- Subscriptions are scoped to the authorised store (RT-04).
- An optional sound alert (RT-05, P1).
- *"Realtime is a convenience, not the source of truth … On reconnect, the dashboard must refetch orders"* (PRD §7.7).

The identity constraint:

- Clerk identities are not Supabase Auth users. Without an integration, Realtime cannot tell which store a browser belongs to.
- Clerk session tokens are short-lived (~60 s) and refreshed by the Clerk SDK.
- Shop dashboards stay open for hours.

## Options considered

| Option | Pros | Cons |
| --- | --- | --- |
| **A. Postgres Changes on `orders`, scoped by RLS using Clerk tokens via Supabase third-party auth; events trigger a server refetch; 30 s polling while disconnected** | Near-instant; tenant scoping enforced by the database; the server stays authoritative; works through outages via polling | Depends on token refresh on long-lived sockets; one RLS policy to maintain |
| B. Polling only (e.g. every 10 s) | No integration work; simple | Up to 10 s delay; constant load from every open dashboard; less "live" |
| C. Server-sent Broadcast after finalize to private channels | Decoupled from table changes; scales better | Still needs channel authorisation (RLS on `realtime.messages`, same JWT integration); more moving parts for the MVP |
| D. Server-Sent Events from Next.js | No extra service | Long-lived serverless connections are costly and time-limited |

## Decision

**Option A.**

1. **Identity bridge.**
   - Enable **Clerk as a third-party auth provider** in Supabase, and Clerk's Supabase integration, so session tokens carry `role: authenticated`.
   - The browser creates a supabase-js client with the publishable key and `accessToken: async () => await session.getToken()`.
2. **RLS.** Policy `orders_select_active_members` lets `authenticated` select orders where `private.is_active_store_member(store_id)`, which matches `auth.jwt()->>'sub'` to an active membership.
3. **Subscription.**
   - Each open dashboard has one channel `store-orders:{storeId}`.
   - It listens for `postgres_changes` (`INSERT`, `UPDATE`) on `public.orders` with filter `store_id=eq.{storeId}`.
4. **Signal, not data.**
   - On any event, debounce for 500 ms, then refetch the current list page through `GET /api/dashboard/orders`, which is authorised by the server.
   - Merge by order ID (dedupe).
   - The event payload is never rendered directly.
5. **Recovery.**
   - Refetch on channel `SUBSCRIBED` (after every reconnect), on `visibilitychange` to visible, and on `online`.
   - While the channel is not `SUBSCRIBED`, poll every **30 s**.
6. **Indicators.**
   - New orders are highlighted until opened, using `first_viewed_at`.
   - The tab title shows the count, e.g. "(2) New orders".
   - A connection indicator shows *Live / Reconnecting / Offline* (P1).
   - An optional chime plays after the user enables sound on that device (P1).
7. **Spike P5-T03.** Confirm that a dashboard open for ≥ 8 hours keeps receiving events as Clerk tokens rotate. If the library does not refresh realtime auth automatically, refresh it explicitly (`realtime.setAuth(token)` on a timer shorter than the token lifetime). If the spike fails, fall back to **Option B with a 10 s interval** for the pilot, and record a superseding ADR.

## Consequences

**Positive**

- Meets RT-01…05.
- Tenant scoping is enforced by the database even if the client filter is tampered with (TC-ISO-08).
- Correctness never depends on the socket: the list always comes from the server.

**Negative**

- A third-party auth configuration has to be kept in sync per environment (staging, production).
- RLS policy changes need dedicated tests.

**Follow-ups**

- Scale path to Broadcast (backlog BL-030) beyond roughly 200 concurrent dashboards.
