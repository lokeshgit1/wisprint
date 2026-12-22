# QR Poster Design

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §6.1, §7.3 (QR-01…QR-07) · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §6 · **Related:** [ADR-0012](../01-architecture/adr/ADR-0012-manual-printing-and-print-css-poster.md) · [Store onboarding and QR §7–§9](../02-system-design/10-store-onboarding-and-qr.md#7-qr-generation-qr-01qr-04-qr-07) · [Dashboard QR page](07-screens-store-dashboard.md#8-qr-code-dashboardqr)

The poster is the store's front door: if it does not scan, no orders arrive. It is a print-optimised web page (`/dashboard/qr/poster`), printed or saved as PDF from the browser (DEC-022). The plain QR PNG download (QR-04) is the P0 fallback; the poster is P1 (QR-05).

## 1. QR code specification

| Property | Value | Why |
| --- | --- | --- |
| Content | `${NEXT_PUBLIC_APP_URL}/s/{slug}` (production domain only, never `vercel.app`) | QR-01, QR-02, DEC-025 |
| Error correction | Level Q (~25 % recovery) | Survives smudges, folds and tape |
| Quiet zone | 4 modules on every side, white | Scanners need it |
| Colours | Black modules on white; never inverted, never coloured | Highest contrast on cheap laser printers |
| Logo overlay | None inside the QR | Keeps the error-correction budget for real-world damage |
| Format on the poster | Inline SVG (sharp at any size) | ADR-0012 |
| PNG download | 2048 px (512/1024 on request) | QR-04 |
| Stability | Slug never changes, so the code never changes | QR-06 |

## 2. Size and scanning distance

Rule of thumb: a phone scans reliably from about **10 times the QR's width**.

| Paper | QR size (min) | Reliable distance | Use |
| --- | --- | --- | --- |
| A4 | 9 cm | ~90 cm | Counter front, wall, entrance |
| A5 | 6 cm | ~60 cm | Counter top, stand |
| PNG at shop's choice | ≥ 4 cm | ~40 cm | Visiting cards, stickers (not recommended for the main display) |

## 3. Layout

### 3.1 A4 portrait

```text
+--------------------------------------------------+
|                                                  |
|              LAKSHMI XEROX                       |  store name, 40-56 pt, bold
|      Send your files to print. No WhatsApp.      |  18 pt
|                                                  |
|              +------------------+                |
|              |                  |                |
|              |    [ QR CODE ]   |                |  >= 9 cm square
|              |                  |                |
|              +------------------+                |
|                                                  |
|   1 Scan          2 Upload           3 Show      |  three steps with icons
|   with your       PDF, JPG or PNG    your order  |  16-18 pt
|   phone camera    files              number      |
|                                                  |
|   Or open: yourdomain.in/s/lakshmi-xerox-k4p2    |  14 pt, mono for the path
|                                                  |
|   Files deleted automatically after printing     |  12 pt
|   Powered by QR Xerox                            |  10 pt
+--------------------------------------------------+
```

### 3.2 A5 portrait

Same order. Store name 28–36 pt, QR ≥ 6 cm, steps in one line ("Scan → Upload → Show your number"), URL and retention line at 10–11 pt.

## 4. Content rules

| Element | Rule | Ref |
| --- | --- | --- |
| Store name | Exactly as in the profile; may be in any script (system fonts render Devanagari, Tamil, etc.). Long names wrap to two lines; the size shrinks to fit two lines | ADR-0012 |
| Headline | "Send your files to print. No WhatsApp." | [Microcopy](10-content-and-microcopy.md) |
| Steps | Scan → Upload → Show your number | Workflow §6 |
| URL fallback | Full public URL in text, for phones that cannot scan | — |
| Retention | "Files deleted automatically after printing" (`poster.retention`) | PRIV-01 |
| Not allowed | Prices, payment QR codes (UPI) next to ours, phone numbers of the customer | D-10 |
| Logo (P1) | Optional, top-left, ≤ 2 cm, never inside the QR | — |
| Ink | Black only; prints well in B&W. No background fills | — |

A shop's UPI payment QR sitting next to ours can confuse customers. The pilot guide asks shops to keep at least 15 cm between them and to label ours "Send files" (see [pilot plan](../04-plan/10-pilot-plan.md)).

## 5. Print-and-scan test protocol

Run on the **first** poster for each store (P7-T09) and whenever the domain, slug or poster layout changes. Record the results in the [Phase 7 tracker](../05-tracking/phase-7-pilot-launch.md).

### 5.1 Setup

| Item | Value |
| --- | --- |
| Printer | The shop's own printer (usually a B&W laser) on plain A4 |
| Phones | At least 3: a budget Android with its default camera app, an Android with Google Lens, an iPhone with the Camera app |
| Light | Normal shop lighting; repeat once with the counter light or sunlight on the poster |
| Mounting | As it will be displayed: taped flat, in a plastic sleeve or laminated |

### 5.2 Steps

| # | Test | Pass criterion |
| --- | --- | --- |
| 1 | Check the printed URL text | Matches the store's public URL on the production domain |
| 2 | Scan from 30 cm, straight on, with each phone | Opens `/s/{slug}` with the right store name within 3 s |
| 3 | Scan from 1 m (A4) or 60 cm (A5) | Same |
| 4 | Scan at a 30–45° angle | Same |
| 5 | Scan through the sleeve or lamination, with glare | Same, or move the poster to avoid glare |
| 6 | Send a test file from one phone | The test order appears on the dashboard; cancel it afterwards |
| 7 | Measure the printed QR | ≥ 9 cm (A4) / ≥ 6 cm (A5); the printer did not scale it down ("Fit to page" may shrink it) |
| 8 | After one week on display (pilot) | Rescan; check for fading, tears or tape over the code |

### 5.3 If a test fails

| Symptom | Fix |
| --- | --- |
| Not detected at distance | Print A4 instead of A5; move closer to eye level |
| Detected but wrong or broken URL | Stop: the domain or slug is wrong. Check `NEXT_PUBLIC_APP_URL` and reprint |
| Fails only with glare | Matte sleeve or a different spot |
| Faint print | Darker print setting, or print the PNG from another printer |
| Scaled-down QR | Print at 100 % scale ("Actual size") |

## 6. Placement guidance for shops

Included in the onboarding guide of the [pilot plan](../04-plan/10-pilot-plan.md):

- At eye level on the counter front or the wall behind the counter, where the queue stands.
- A second copy at the entrance or notice board if the shop has space.
- Away from the UPI payment QR, or clearly labelled "Send files".
- Replace when it fades or tears. The QR never changes, so reprinting is always safe.

## 7. Implementation notes

| Item | Detail |
| --- | --- |
| Route | `/dashboard/qr/poster?size=a4\|a5` (default `a4`); bare layout without the dashboard shell |
| Print CSS | `@page { size: A4; margin: 12mm }` (A5 variant via a class); `@media print` hides the toolbar |
| Toolbar (screen only) | Size switch (A4/A5), *Print / Save as PDF* (`window.print()`), *Back to QR page* |
| Units | Sizes in `mm`/`cm` in print CSS so the QR prints at the specified physical size |
| QR source | `qrService.getQrSvg()` rendered on the server; no client QR library on this page |
| Tests | Visual check in Chrome and Edge print preview; the print-and-scan protocol above |
