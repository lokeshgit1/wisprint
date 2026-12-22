# Information Architecture

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §8 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §22–§23, §27 · **Related:** [Project structure](../02-system-design/16-project-structure-and-coding-standards.md) · [Auth design](../02-system-design/09-authentication-and-authorization.md) · [User flows](03-user-flows.md)

## 1. Sitemap

```mermaid
flowchart TD
  subgraph PUBLIC["Public - no sign-in, no Clerk JS"]
    HOME["/ Landing"]
    PRIV["/privacy"]
    STORE["/s/slug Upload page"]
    SUCC["/s/slug/success"]
  end
  subgraph AUTH["Auth - Clerk"]
    SIN["/sign-in"]
    SUP["/sign-up"]
    ONB["/onboarding"]
    INV["/invite/token - P1"]
  end
  subgraph DASH["Store dashboard - member of a store"]
    OV["/dashboard Overview"]
    ORD["/dashboard/orders"]
    DET["/dashboard/orders/orderId"]
    PRN["/dashboard/orders/orderId/print/fileId"]
    QR["/dashboard/qr"]
    POS["/dashboard/qr/poster - P1"]
    PRO["/dashboard/store-profile"]
    SET["/dashboard/settings"]
    TEAM["/dashboard/team - P1"]
  end
  subgraph ADMIN["Platform admin - P1"]
    AST["/admin/stores"]
    ASD["/admin/stores/storeId"]
    ALK["/admin/lookup"]
    AAU["/admin/audit"]
    AJB["/admin/jobs"]
  end
  HOME --> SUP
  HOME --> SIN
  HOME --> PRIV
  STORE --> SUCC
  STORE --> PRIV
  SUP --> ONB
  SIN --> OV
  ONB --> QR
  OV --> ORD --> DET --> PRN
  OV --> QR --> POS
  INV --> OV
  AST --> ASD
```

The QR is the only way into `/s/[slug]`. There is no store directory, search or listing (Workflow §22.1, SEC-10).

## 2. Route inventory

| Route | Screen | Audience | Access rule | Layout | Priority | Spec |
| --- | --- | --- | --- | --- | --- | --- |
| `/` | Landing | Shop owners | Public | `(public)` | P0 | [Customer screens §2](06-screens-public-and-customer.md#2-landing-page-) |
| `/privacy` | Privacy and retention notice | Everyone | Public | `(public)` | P0 (DEC-024) | [§7](06-screens-public-and-customer.md#7-privacy-page-privacy) |
| `/s/[slug]` | Store upload page | Customers | Public; store must exist | `(public)` | P0 | [§3](06-screens-public-and-customer.md#3-store-upload-page-sslug) |
| `/s/[slug]/success` | Submission receipt | Customers | Public; reads the local receipt only | `(public)` | P0 | [§6](06-screens-public-and-customer.md#6-success-page-sslugsuccess) |
| `/sign-in`, `/sign-up` | Clerk components | Owners, staff | Public | `(auth)` | P0 | [Dashboard screens §2](07-screens-store-dashboard.md#2-sign-up-and-sign-in) |
| `/onboarding` | Create your store | New owners | Signed in, **no** membership | `(auth)` | P0 | [§3](07-screens-store-dashboard.md#3-onboarding-onboarding) |
| `/invite/[token]` | Accept invitation | Invited staff | Signed in (sign-in prompted) | `(auth)` | P1 | [§12](07-screens-store-dashboard.md#12-team-dashboardteam-p1) |
| `/dashboard` | Overview | Owner, operator | Active membership | `(dashboard)` | P0 | [§5](07-screens-store-dashboard.md#5-overview-dashboard) |
| `/dashboard/orders` | Orders list | Owner, operator | Active membership | `(dashboard)` | P0 | [§6](07-screens-store-dashboard.md#6-orders-list-dashboardorders) |
| `/dashboard/orders/[orderId]` | Order detail | Owner, operator | Membership of the order's store, else 404 | `(dashboard)` | P0 | [§7](07-screens-store-dashboard.md#7-order-detail-dashboardordersorderid) |
| `/dashboard/orders/[orderId]/print/[fileId]` | Image print page | Owner, operator | Same | Bare (no shell) | P0 | [§7.4](07-screens-store-dashboard.md#74-print-flow) |
| `/dashboard/qr` | QR code | Owner (operator read-only) | Active membership | `(dashboard)` | P0 | [§8](07-screens-store-dashboard.md#8-qr-code-dashboardqr) |
| `/dashboard/qr/poster` | Printable poster | Owner, operator | Active membership | Bare, print CSS | P1 | [QR poster design](13-qr-poster-design.md) |
| `/dashboard/store-profile` | Store profile | Owner | `store.update` | `(dashboard)` | P0 | [§9](07-screens-store-dashboard.md#9-store-profile-dashboardstore-profile) |
| `/dashboard/settings` | Settings | Owner (operator: own device settings only) | Active membership | `(dashboard)` | P0 | [§10](07-screens-store-dashboard.md#10-settings-dashboardsettings) |
| `/dashboard/team` | Team | Owner | `team.manage` + `FEATURE_TEAM` | `(dashboard)` | P1 | [§12](07-screens-store-dashboard.md#12-team-dashboardteam-p1) |
| `/admin/*` | Admin area | Platform admins | `platform_admins` row + `FEATURE_ADMIN`; others get 404 | `(admin)` | P1 | [Admin screens](08-screens-platform-admin.md) |

Unknown routes render the app's `not-found` page. Foreign or unknown order IDs render the same "not available" page (SEC-11).

## 3. Redirect rules

| Situation | Result |
| --- | --- |
| Signed out, opens any `/dashboard/*` or `/admin/*` route | Clerk sign-in, then back to the requested URL |
| Signed in, no membership, opens `/dashboard/*` | `/onboarding` |
| Signed in with a membership, opens `/onboarding` | `/dashboard` |
| Sign-in completed with no `redirect_url` | `/dashboard` (which forwards to `/onboarding` when needed) |
| Store created | `/dashboard/qr?welcome=1` |
| Membership disabled while signed in (P1) | Next request → "You no longer have access to this store" page with *Sign out* |
| Operator opens an owner-only page | 403 page "Only the store owner can change this" with a link back to Overview |
| Non-admin opens `/admin/*` | 404 page (no hint that it exists) |
| Download of an expired file (browser navigation) | Back to the order with `?fileError=FILE_EXPIRED` → inline notice |

## 4. Dashboard navigation

### 4.1 Items and visibility

| Item | Icon (lucide) | Owner | Operator | Notes |
| --- | --- | --- | --- | --- |
| Overview | `LayoutDashboard` | ✔ | ✔ | Default landing |
| Orders | `Inbox` | ✔ | ✔ | Badge with the unviewed NEW count |
| QR code | `QrCode` | ✔ | ✔ (no edit links) | |
| Store profile | `Store` | ✔ | — | Hidden for operators |
| Settings | `Settings` | ✔ | ✔ (sound and sign-out only) | |
| Team (P1) | `Users` | ✔ | — | Shown only when `FEATURE_TEAM` is on |

The order is fixed: it follows the Workflow §23.1 list.

### 4.2 Layout of the shell

```text
Desktop ≥ 1024 px                                   Mobile < 1024 px
+-----------+---------------------------------+     +-----------------------------+
| [logo]    | Lakshmi Xerox  (Paused)  ● Live |     | ☰  Lakshmi Xerox    ● Live  |
| Overview  |                    🔈  [Avatar] |     +-----------------------------+
| Orders  3 |---------------------------------|     | page content                |
| QR code   | page content                    |     |                             |
| Profile   |                                 |     |                             |
| Settings  |                                 |     |                             |
| Team      |                                 |     |                             |
+-----------+---------------------------------+     +-----------------------------+
```

| Header element | Behaviour |
| --- | --- |
| Store name | Plain text. One store per owner in the MVP (DEC-026), so there is no store switcher |
| Availability pill (P1) | Shown only when the store is *Paused* or *Suspended* |
| Connection indicator | Live / Reconnecting / Offline ([realtime §4.3](../02-system-design/08-realtime-and-notifications.md#43-connection-indicator-p1-rt-03)) |
| Sound toggle (P1) | Speaker icon with a text tooltip; state per device |
| User menu | Clerk `UserButton`: name, email, *Sign out* (AUTH-04) |

On mobile, the menu button opens a left `Sheet` with the same items. The connection indicator stays visible in the top bar.

## 5. Admin navigation (P1)

Top bar with text links: **Stores · Lookup · Audit · Jobs**, plus a red "Admin" label and the user menu. There is no link from the store dashboard to the admin area, and no link back.

## 6. URL conventions

| Pattern | Example | Rule |
| --- | --- | --- |
| Public store | `/s/lakshmi-xerox-k4p2` | Slug only; never an internal ID (QR-07) |
| Order detail | `/dashboard/orders/7f3c…` (UUID) | Staff-only. The order reference is shown on the page, not used in the URL |
| List filters | `/dashboard/orders?status=NEW&q=98765&from=2027-01-10&to=2027-01-12` | Filters live in the URL so a refresh or a shared link keeps them. `cursor` is added for later pages |
| Welcome | `/dashboard/qr?welcome=1` | Shows the welcome checklist once |
| Poster | `/dashboard/qr/poster?size=a4` | `a4` (default) or `a5` |
| Download error | `/dashboard/orders/{id}?fileError=FILE_EXPIRED` | Shows an inline notice, then removes the parameter |

## 7. Page titles

| Page | `<title>` |
| --- | --- |
| Upload page | `{Store name} · Send files to print` |
| Success | `Sent · {Store name}` |
| Dashboard pages | `{Page} · {Store name}`; with unviewed orders: `({n}) New orders · {Store name}` (RT-02) |
| Admin | `Admin · {Page}` |

Titles never contain customer names or phone numbers (a shared PC shows them in the taskbar).

## 8. Object model as users see it

| Concept | Users call it | Shown as |
| --- | --- | --- |
| Store | "shop" in help text, "store" in UI labels | Name, address, QR |
| Order | "order" | `XR-7K4P2M` (ORD-03), customer first name, file count, status |
| Order file | "file" | Name, type, size (ORD-14) |
| Submission | — (never shown) | Internal only |
| Membership | "team member" (P1) | Name, email, role, status |
