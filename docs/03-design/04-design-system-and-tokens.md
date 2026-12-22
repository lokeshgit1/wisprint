# Design System and Tokens

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §8, §15 (Accessibility, Maintainability) · **Related:** [Component inventory](05-component-inventory.md) · [Accessibility](11-accessibility.md) · [State machine §7](../02-system-design/06-order-lifecycle-state-machine.md#7-status-presentation)

The UI uses **Tailwind CSS v4 + shadcn/ui** (Radix primitives). Tokens are CSS variables in `src/app/globals.css`, exposed to Tailwind through `@theme inline`. Components use semantic tokens only; raw palette values never appear in component code.

## 1. Colour

### 1.1 Semantic tokens (light theme only)

| Token | Value | Use | Contrast on white |
| --- | --- | --- | --- |
| `--background` | `#FFFFFF` | Page background | — |
| `--foreground` | `#0F172A` | Body text | 17.9:1 |
| `--muted` | `#F1F5F9` | Subtle panels, table header | — |
| `--muted-foreground` | `#475569` | Secondary text, helper text | 7.6:1 |
| `--card` | `#FFFFFF` | Cards | — |
| `--border` | `#E2E8F0` | Dividers, card borders | Decorative |
| `--input` | `#64748B` | Input and checkbox borders (UI components need ≥ 3:1) | 4.8:1 |
| `--primary` | `#1D4ED8` | Primary buttons, links, focus accents | 6.7:1 |
| `--primary-foreground` | `#FFFFFF` | Text on primary | 6.7:1 on primary |
| `--destructive` | `#B91C1C` | Cancel order, remove, errors | 6.5:1 |
| `--destructive-foreground` | `#FFFFFF` | Text on destructive | 6.5:1 |
| `--ring` | `#1D4ED8` | Focus ring (2 px + 2 px offset) | 6.7:1 |
| `--warning` | `#92400E` on `#FEF3C7` | Paused banners, reconnecting | 6.4:1 |
| `--success` | `#166534` on `#DCFCE7` | Saved, sent | 6.5:1 |

Contrast values are computed from the hex values (WCAG 2.x formula). Re-check them with a contrast checker when the tokens are implemented in P0-T03.

### 1.2 Order status tokens

| Status | Token pair (text / background) | Values | Contrast | Icon | Label |
| --- | --- | --- | --- | --- | --- |
| `NEW` | `--status-new-fg` / `--status-new-bg` | `#1E40AF` / `#DBEAFE` | 7.2:1 | `CircleDot` | New |
| `PRINTING` | `--status-printing-fg` / `--status-printing-bg` | `#92400E` / `#FEF3C7` | 6.4:1 | `Printer` | Printing |
| `COMPLETED` | `--status-completed-fg` / `--status-completed-bg` | `#166534` / `#DCFCE7` | 6.5:1 | `CircleCheck` | Completed |
| `CANCELLED` | `--status-cancelled-fg` / `--status-cancelled-bg` | `#334155` / `#F1F5F9` | 9.5:1 | `CircleX` | Cancelled |

The [state machine](../02-system-design/06-order-lifecycle-state-machine.md#7-status-presentation) references these token pairs.

Rules (NFR-09):

- A status is always label + icon + colour. Colour alone never carries meaning.
- Unviewed orders add a bold row, a "New" pill and a 4 px `--primary` left bar. "Unviewed" is not a status.
- Badge text is at least 14 px and medium weight.

### 1.3 Connection and availability tokens

| State | Dot | Text colour | Label |
| --- | --- | --- | --- |
| Live | `#15803D` | `--foreground` | "Live" |
| Reconnecting | `#B45309` | `--foreground` | "Reconnecting…" |
| Offline | `#64748B` | `--foreground` | "Offline" |
| Store paused (pill) | — | `--warning` pair | "Paused" |
| Store suspended (banner) | — | `--destructive` text on `#FEE2E2` | "Suspended" |

The dot is decoration; the words carry the meaning.

## 2. Typography

| Token | Value | Notes |
| --- | --- | --- |
| Font family (sans) | `system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", "Helvetica Neue", Arial, sans-serif` | No web fonts: zero font download on customer phones (NFR-01). Indian scripts in store names render with the device's Noto fonts |
| Font family (mono) | `ui-monospace, "SFMono-Regular", Consolas, "Liberation Mono", monospace` | Order numbers only |
| Base size | 16 px | Inputs are never below 16 px (prevents iOS zoom on focus) |

| Style | Size / line height | Weight | Use |
| --- | --- | --- | --- |
| `display-order` | 40/48 (mobile 32/40) | 700, mono, letter-spacing 0.05em | Order number on the success page and the order detail header |
| `h1` | 24/32 (desktop 30/36) | 700 | Page titles, store name on the upload page |
| `h2` | 20/28 | 600 | Section titles |
| `h3` | 18/28 | 600 | Card titles |
| `body` | 16/24 | 400 | Default |
| `body-sm` | 14/20 | 400 | Table cells, helper text |
| `caption` | 12/16 | 500 | Timestamps, file meta; never for essential information |
| `stat` | 30/36 | 700 | Overview count cards |

## 3. Space, size and shape

| Token | Value | Use |
| --- | --- | --- |
| Spacing scale | Tailwind default (4 px steps) | Use 2, 3, 4, 6, 8 (×4 px) for most layouts |
| `--radius` | `0.5rem` (8 px) | Buttons, inputs, cards; badges use full rounding |
| Touch target | ≥ 44×44 px on customer pages and mobile; ≥ 36 px height on desktop dashboard controls (≥ 24×24 px minimum, WCAG 2.5.8) | |
| Input height | 44 px mobile / 40 px desktop | |
| Page max width | Customer pages 560 px; dashboard content 1280 px | |
| Shadows | `shadow-sm` on cards and the sticky *Send* bar only | |
| Breakpoints | Tailwind defaults: `sm` 640, `md` 768, `lg` 1024, `xl` 1280 | See [responsive guidelines](12-responsive-and-device-guidelines.md) |

## 4. Iconography

**lucide-react**, 20 px in buttons, 16 px inline, 1.75 stroke. Icons sit next to text; an icon-only button needs an `aria-label` and a tooltip.

| Meaning | Icon |
| --- | --- |
| Choose files / upload | `Upload` |
| PDF file | `FileText` |
| Image file | `Image` |
| Remove file | `X` |
| Retry | `RotateCw` |
| Preview | `Eye` |
| Download / download all | `Download` / `FolderDown` |
| Print | `Printer` |
| Copy link | `Copy` → `Check` after copying |
| QR | `QrCode` |
| Statuses | `CircleDot`, `Printer`, `CircleCheck`, `CircleX` |
| Live / offline | `Wifi` / `WifiOff` |
| Sound on / off | `Volume2` / `VolumeX` |
| Warning / info / error | `TriangleAlert` / `Info` / `CircleAlert` |
| Store, team, settings, overview, orders | `Store`, `Users`, `Settings`, `LayoutDashboard`, `Inbox` |
| Expired files | `FileX` |

## 5. Motion

| Pattern | Spec |
| --- | --- |
| New row highlight | Background `--status-new-bg` fades to transparent over 2 s **after** the order is opened; the bold row and pill stay until then. No pulsing |
| Toasts | sonner defaults; slide in 200 ms |
| Progress bars | Width transitions 150 ms linear |
| Dialogs and sheets | Radix defaults (150–200 ms) |
| Reduced motion | `@media (prefers-reduced-motion: reduce)`: no transitions or fades; highlights switch instantly |

## 6. Elevation and layers

| Layer | z-index | Examples |
| --- | --- | --- |
| Base | 0 | Page |
| Sticky | 10 | *Send* bar on mobile, table header |
| Header | 20 | Dashboard top bar |
| Overlay | 50 | Dialog, sheet, dropdown (Radix portal) |
| Toast | 100 | sonner |

## 7. Implementation

```css
/* src/app/globals.css (excerpt) */
@import "tailwindcss";

:root {
  --background: #ffffff;
  --foreground: #0f172a;
  --primary: #1d4ed8;
  --primary-foreground: #ffffff;
  --destructive: #b91c1c;
  --radius: 0.5rem;
  --status-new-fg: #1e40af;        --status-new-bg: #dbeafe;
  --status-printing-fg: #92400e;   --status-printing-bg: #fef3c7;
  --status-completed-fg: #166534;  --status-completed-bg: #dcfce7;
  --status-cancelled-fg: #334155;  --status-cancelled-bg: #f1f5f9;
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-destructive: var(--destructive);
  --color-status-new: var(--status-new-fg);
  --color-status-new-bg: var(--status-new-bg);
  /* … one pair per status … */
  --radius-lg: var(--radius);
}
```

| Rule | Detail |
| --- | --- |
| shadcn/ui | Generated with `pnpm dlx shadcn@latest add <component>`. Generated files in `src/components/ui/` may be edited; record notable changes in the component's header comment |
| Variants | Use `class-variance-authority` variants for `Button` (`default`, `secondary`, `outline`, `ghost`, `destructive`, `link`) and `StatusBadge` (one per status) |
| Class merging | `cn()` helper (`clsx` + `tailwind-merge`), as generated by shadcn |
| Dark mode | Not in the MVP. Tokens are structured so a `.dark` block can be added later |
| Print | `@media print` hides navigation, toasts and buttons; black text on white. Poster styles in [QR poster design](13-qr-poster-design.md) |

## 8. Writing style tokens

Copy rules live in the [microcopy deck](10-content-and-microcopy.md). Formatting:

| Item | Format | Example |
| --- | --- | --- |
| Time today | 12-hour, IST | 2:45 pm |
| Older dates | Day month, time | 4 Jan, 2:45 pm |
| Relative time (lists) | Under 1 h: "5 min ago"; otherwise the time | "Just now", "12 min ago", "2:45 pm" |
| File size | One decimal for MB, none for KB | 18.4 MB, 320 KB |
| Phone | `+91 98765 43210` | |
| Order number | `XR-7K4P2M`, mono, never split across lines | |
