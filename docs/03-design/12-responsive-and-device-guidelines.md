# Responsive and Device Guidelines

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §8.1, §15 (Performance, Compatibility), §18.5 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §23.3 · **Related:** [Performance and limits](../01-architecture/10-performance-scalability-and-limits.md) · [Testing strategy §7](../02-system-design/17-testing-strategy.md#7-device-and-network-tests-tc-dev) · [Accessibility](11-accessibility.md)

## 1. Supported browsers

| Browser | Customer pages | Dashboard | Notes |
| --- | --- | --- | --- |
| Chrome on Android (current and previous major) | **Primary** | Supported | Most customers (persona 2.1) |
| Safari on iOS (current and previous major) | **Primary** | Supported | HEIC and memory quirks, §4 |
| Chrome on Windows 10/11 | Supported | **Primary** | Counter PCs |
| Edge on Windows 10/11 | Supported | **Primary** | Counter PCs |
| Firefox (desktop) | Supported where practical | Supported where practical | Checked in TC-DEV-11 |
| Samsung Internet | Best effort | — | Common on Samsung phones; smoke-tested in the pilot |
| In-app browsers (Google Lens, scanner apps) | Best effort | — | Some QR apps open links in their own browser view; the upload flow is smoke-tested there |

Unsupported: Internet Explorer and browsers without `fetch`, `crypto.randomUUID` or `ReadableStream`. On those, the customer page still renders and shows "Please open this page in Chrome or Safari" if the upload APIs are missing.

## 2. Breakpoints and layouts

| Breakpoint | Width | Customer pages | Dashboard |
| --- | --- | --- | --- |
| Base | < 640 px | Single column, sticky *Send* bar | Top bar + menu sheet; order cards; detail in one column; sticky status bar |
| `sm` | ≥ 640 px | Same, centred | Same |
| `md` | ≥ 768 px | Max width 560 px; drop zone appears; *Send* inline | Cards in 2 columns on the overview |
| `lg` | ≥ 1024 px | Same | Side navigation; orders table; detail in two columns (info + files/preview) |
| `xl` | ≥ 1280 px | Same | Content max width 1280 px; wider preview pane |

Designs are tested at **360×640** (common Android), **390×844** (iPhone), **1366×768** (counter PC) and **1920×1080**.

## 3. Low-end Android budget

| Budget | Target | How we meet it | Ref |
| --- | --- | --- | --- |
| LCP on `/s/[slug]` | ≤ 2.5 s on a mid-range phone over 4G | Server-rendered form; no web fonts; no images except an optional 64 px logo | NFR-01 |
| JavaScript | ≤ 150 KB gzip for `/s/[slug]` | No Clerk, no TanStack Query, no date library on customer pages; `qrcode` and `client-zip` load only in the dashboard | NFR-01 |
| Memory | Upload a 19 MB PDF without the tab being killed | Files are streamed by XHR from the `File` object, never read into memory; no previews or thumbnails on the customer page. With `navigator.deviceMemory ≤ 2`, uploads run one at a time | [Performance doc](../01-architecture/10-performance-scalability-and-limits.md) |
| Data use | Page under 200 KB transferred before files | Inline critical CSS from Tailwind; no third-party requests | — |
| Screen | Usable at 360 px, 16 px text | Single column; no tables | NFR-07 |

## 4. Platform quirks and responses

| Platform | Quirk | Design response | Test |
| --- | --- | --- | --- |
| iOS Safari | Photos may be HEIC | HEIC rejected with clear advice (DEC-036). Picking from the Photos library is expected to convert to JPEG automatically | TC-DEV-02 |
| iOS Safari | `navigator.wakeLock` only on recent versions; the screen may lock during long uploads | Wake lock where supported (P1); "Keep this page open" text; uploads resume when the page wakes | TC-DEV-05 |
| iOS Safari | Inputs under 16 px trigger zoom on focus | All inputs 16 px | — |
| iOS Safari | Sticky elements jump when the keyboard opens | Hide the sticky *Send* bar while an input has focus | — |
| Android Chrome | Picking from Google Drive downloads the file first (slow) | Progress starts only once the file is available; no spinner is shown on the picker itself | TC-DEV-01 |
| Android | The system can kill a background tab during upload | `sessionStorage` keeps the key; the page shows the "interrupted" banner on return | TC-DEV-10 |
| Android | File names from some apps are generic (`document.pdf`) | Names are de-duplicated on the dashboard; order number is the main identifier | — |
| All mobile | Camera-app QR scanning may open an in-app browser | The flow avoids pop-ups and new windows | — |
| Windows Chrome/Edge | "Ask where to save each file" may be on | Download names are meaningful; download-all uses one ZIP | TC-DEV-03 |
| Windows Chrome/Edge | Multiple downloads prompt | Shown once for the one-by-one fallback; the copy deck explains it | — |
| Windows Edge | The built-in PDF viewer prints well; some shops use Adobe Reader | We open PDFs in the browser viewer only (R-016) | TC-DEV-04 |
| Counter PCs | Browser zoom at 110–125 % on small screens | Layout tested at 125 % zoom on 1366×768 | — |

## 5. Network conditions

| Condition | Behaviour | Test |
| --- | --- | --- |
| Slow 4G / 3G | Real byte progress; per-file retries with backoff | TC-DEV-05 |
| Drop mid-upload | Queue pauses on `offline`, resumes on `online`; stall detection at 60 s | TC-EDGE-08 |
| Captive or flaky shop Wi-Fi | Customer can switch to mobile data mid-upload; retries continue with the same submission | — |
| Dashboard offline | Indicator Offline; data kept; refetch on reconnect | TC-EDGE-12 |

## 6. Print

| Surface | Rule |
| --- | --- |
| Image print page | `@page { margin: 10mm }`; the image is fitted with `object-fit: contain`; nothing else on the page |
| Poster | `@page { size: A4; margin: 12mm }` (or A5); black on white; QR as SVG at ≥ 9 cm on A4 ([poster design](13-qr-poster-design.md)) |
| Dashboard pages | `@media print` hides navigation, buttons and toasts; prints the visible order details if a shop wants a paper copy |
| PDFs | Printed from the browser's PDF viewer; the app does not restyle them |

## 7. Device lab for the project

| Device | Owner | Use |
| --- | --- | --- |
| A budget Android phone (≤ ₹12k class, 3–4 GB RAM) | Developer (buy if needed; see the [budget](../04-plan/07-resources-tools-and-budget.md)) | TC-DEV-01, 05, 06, 07, 08, 09, 10 |
| An iPhone (current iOS − 1) | Borrowed | TC-DEV-02 |
| Windows 10/11 laptop with Chrome and Edge | Developer | TC-DEV-03, 04, 11 |
| A real printer (shop or home) | Pilot shop or developer | TC-DEV-04, poster scan test |
| Chrome DevTools device emulation and throttling | — | Daily development; never a substitute for the real devices above |
