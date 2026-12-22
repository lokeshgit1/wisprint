# ADR-0012: Manual printing; QR poster as a print-CSS page

> **Status:** Accepted · **Version:** 1.0 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../../QR_Xerox_Store_Automation_PRD.md) §1.2, §7.3 (QR-04, QR-05), §8.2, §12.4 · [Workflow](../../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §6, §11 · **Related:** [QR poster design](../../03-design/13-qr-poster-design.md) · [Store onboarding & QR design](../../02-system-design/10-store-onboarding-and-qr.md) · [DEC-022](../../06-living-docs/decision-log.md)

## Context

**Printing**

- "A web page cannot reliably send jobs silently to a local printer" (PRD §12.4). The MVP uses the operator's normal print dialog.
- The "Print" action must open a browser print flow or a printable view. The system "must not claim to silently control the shop's physical printer" (§8.2).

**Poster**

- QR-05 (P1) asks for a printable poster with the store name, the QR and simple scan instructions (Workflow §6).
- Store names may be written in Indian scripts (Devanagari, Telugu, Tamil, …). Rendering these correctly needs complex text shaping.

## Options considered

**Order printing**

| Option | Verdict |
| --- | --- |
| **Open PDF in the browser's viewer (print button) / image print-view page with print CSS** | ✔ Works everywhere; the operator picks printer, copies and colour |
| Local print agent / silent printing | ✘ Out of MVP scope (Release 4) |
| Server-side print preparation (merge, N-up) | ✘ Not needed for the MVP |

**QR poster**

| Option | Pros | Cons |
| --- | --- | --- |
| **HTML page with print CSS (`@page size: A4`), QR as inline SVG; owner prints or saves as PDF** | Browser shapes every script correctly; crisp vector QR; zero server cost; easy to restyle | Output varies slightly with browser print settings (margins/scale) |
| Server PDF with pdf-lib | Deterministic file | Needs embedded fonts per script, and pdf-lib does no complex shaping, so Indic names render incorrectly |
| `@react-pdf/renderer` | Component model | Same font/shaping problems; heavy |
| Headless Chrome PDF service | Exact output | Heavy infrastructure for one feature |

## Decision

- **Order print flow**
  - **PDF:** "Print" opens the preview signed URL in a new tab. The operator uses the viewer's print icon or Ctrl+P.
  - **Image:** "Print" opens `/dashboard/orders/{orderId}/print/{fileId}`, a minimal page that renders the image fit-to-page with `@media print` rules and calls `window.print()` after load.
  - Copy on the screen sets expectations: "Choose your printer, copies and colour in the print window."
- **QR PNG (QR-04, P0)**
  - `GET /api/dashboard/qr.png?size=2048` renders a PNG of the store URL with the `qrcode` library: error-correction level **Q**, 4-module quiet zone, black on white.
  - The file downloads as `qr-<slug>.png`.
- **Poster (QR-05, P1)**
  - `/dashboard/qr/poster?size=a4|a5` renders the poster layout from the [QR poster design](../../03-design/13-qr-poster-design.md) with the QR as inline SVG.
  - The toolbar (hidden when printing) offers "Print poster" and tips: "Choose 'Save as PDF' to keep a copy. Use 100 % scale."
  - Rendering happens client-side from server-provided props (store name, address, URL).

## Consequences

**Positive**

- Correct rendering of every store name.
- No PDF library or fonts to ship.
- Printing works with whatever printer the shop already has.

**Negative**

- Poster appearance depends on browser print settings. Mitigated by:
  - defaults that fill the page at 100 % scale
  - on-page instructions
  - the print-and-scan test protocol in the [poster design](../../03-design/13-qr-poster-design.md#5-print-and-scan-test-protocol)
- No downloadable PDF file is produced by the server ("Save as PDF" covers that need).

**Follow-ups**

- Poster print test with each pilot store (P7-T09).
- Local print agent (Release 4, backlog BL-013).
