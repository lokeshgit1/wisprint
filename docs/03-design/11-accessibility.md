# Accessibility

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §8.1, §15 (Accessibility and usability) · **Related:** [Design system](04-design-system-and-tokens.md) · [Interaction states](09-interaction-states-and-feedback.md) · [Testing strategy §9](../02-system-design/17-testing-strategy.md#9-non-functional-checks)

## 1. Target

| Item | Decision |
| --- | --- |
| Standard | WCAG 2.2 level AA for all customer and dashboard pages; admin pages (P1) best effort |
| Requirements | NFR-07 (mobile-first, large targets), NFR-08 (keyboard, focus, labels), NFR-09 (status not by colour alone), NFR-10 (loading and disabled states) |
| Automated check | `@axe-core/playwright` in E2E: no serious or critical violations (P5-T17) |
| Manual check | Keyboard-only pass and screen-reader pass per §9 before the pilot |
| Out of our control | Clerk's hosted components, the browser PDF viewer and the system print dialog. They are tested but issues are reported upstream, not fixed by us |

## 2. Keyboard and focus

| Rule | Detail |
| --- | --- |
| Everything reachable | All actions work with Tab, Shift+Tab, Enter and Space. No mouse-only hover actions |
| Visible focus | 2 px `--ring` outline with 2 px offset on every focusable element (`focus-visible`). Never `outline: none` without a replacement |
| Skip link | "Skip to content" as the first focusable element on dashboard pages |
| Order | DOM order matches the visual order. Sticky *Send* bar comes after the form in the DOM |
| Dialogs | Focus moves into the dialog, is trapped, returns to the trigger on close; Esc closes. Default focus is the safe option ("Keep order") |
| Tables | Each row is a link to the order (a real `<a>` in the first cell); the whole-row click is extra, not the only way |
| Shortcuts | None in the MVP (avoids conflicts with screen readers). Revisit after the pilot |
| Route changes | On client navigation, focus moves to the page `h1` and the title updates |

## 3. Forms and errors

| Rule | Detail | Ref |
| --- | --- | --- |
| Labels | Every input has a visible `<label>`; placeholders are examples, never labels | NFR-08 |
| Required | Required fields are the default and are not starred; optional fields say "(optional)" | — |
| Help text | Linked with `aria-describedby` | — |
| Errors | Shown under the field with an icon and text; field gets `aria-invalid="true"`; message linked with `aria-describedby` | NFR-08 |
| On *Send* with errors | Error summary (`role="alert"`) at the top of the form listing each problem as a link to its field; focus moves to the summary | — |
| Enabled submit | *Send* stays enabled; pressing it explains what is missing (a disabled button gives no reason) | — |
| Autocomplete | `name`, `tel-national` for the customer; `organization`, `street-address` for store details | WCAG 1.3.5 |
| Input types | `inputmode="tel"` for phones; `type="email"` for invites | — |
| File picker | A real `<input type="file">` with a visible label button; the drop zone is optional. Each selected file is a list item with its name, type, size and status in text | — |
| Remove buttons | Accessible name includes the file name: "Remove Notes.pdf" | — |
| Consent | Checkbox with the notice as its description | PRIV-01 |
| Time limits | None that the user must beat; the 3-hour submission window is far longer than any real use | WCAG 2.2.1 |

## 4. Colour, contrast and status

| Rule | Detail | Ref |
| --- | --- | --- |
| Text contrast | ≥ 4.5:1 (normal text), ≥ 3:1 (large text) | WCAG 1.4.3 |
| UI contrast | Input borders, focus rings and icons that carry meaning ≥ 3:1 | WCAG 1.4.11 |
| Status | Label + icon + colour; tokens in the [design system §1.2](04-design-system-and-tokens.md#12-order-status-tokens) all pass | NFR-09 |
| Unviewed orders | Bold text + "New" pill + accent bar (three cues) | NFR-09 |
| Connection | Dot + words | NFR-09 |
| Errors | Icon + text + red; not red alone | — |
| Zoom | Usable at 200 % zoom and with 400 % reflow (320 px CSS width) without horizontal scrolling, except data tables, which scroll inside their own container | WCAG 1.4.4, 1.4.10 |
| Text spacing | Layouts survive increased line and letter spacing | WCAG 1.4.12 |

## 5. Dynamic updates

| Update | Announcement | Politeness |
| --- | --- | --- |
| New order toast | "New order XR-7K4P2M from Priya" | polite |
| Upload progress | At 25 %, 50 %, 75 % and done (not every tick) | polite |
| File rejected on selection | "{file}: Only PDF, JPG and PNG files can be sent." | polite |
| Upload failed / submission failed | Form alert text | assertive (`role="alert"`) |
| Status changed | Toast "Marked Printing" | polite |
| Connection state change | "Connection lost. Reconnecting." / "Live again." | polite |
| List updated by realtime | Nothing extra beyond the toast; focus is never moved by background updates | — |

Background updates never steal focus or scroll position (WCAG 3.2.1/3.2.2).

## 6. Touch and mobile

| Rule | Detail | Ref |
| --- | --- | --- |
| Target size | ≥ 44×44 px on customer pages and mobile dashboard; never below 24×24 px anywhere | NFR-07, WCAG 2.5.8 |
| Spacing | ≥ 8 px between adjacent targets (Remove buttons in the file list) | — |
| Orientation | Works in portrait and landscape | WCAG 1.3.4 |
| No gestures required | No swipe-only actions; drag-and-drop is never the only way | WCAG 2.5.1, 2.5.7 |
| Sticky bar | The sticky *Send* bar never covers the focused input (hidden while the on-screen keyboard is open) | WCAG 2.4.11 |

## 7. Media and documents

| Item | Rule |
| --- | --- |
| Store logo | Decorative (`alt=""`), because the store name is always shown in text next to it ([files §11](../02-system-design/07-file-storage-and-documents.md#11-store-logos-p1)) |
| QR image | `alt="QR code for {Store name}. Opens {URL}"`; the URL is also printed as text next to it |
| Image preview | `alt="{file name}"` (customer content; no further description is possible) |
| PDF preview iframe | `title="Preview of {file name}"`; a *Download* alternative is always next to it |
| Icons | Decorative icons `aria-hidden="true"`; icon-only buttons have `aria-label` |
| Sound | Never the only cue; it accompanies the visual new-order cues and is off by default |

## 8. Motion and timing

| Rule | Detail |
| --- | --- |
| Reduced motion | Honour `prefers-reduced-motion`: no fades, slides or progress animations |
| No flashing | Nothing flashes more than 3 times per second; no infinite pulsing |
| Toast timing | Toasts pause on hover and focus; nothing important exists only in a toast |
| Session expiry | Clerk handles re-authentication; the dashboard keeps the URL so the user returns to the same page |

## 9. Manual test matrix (P5-T17)

| Platform | Screen reader / mode | Flows |
| --- | --- | --- |
| Android Chrome | TalkBack | Upload page: fill, choose 2 files, remove one, send, success |
| iPhone Safari | VoiceOver | Same as above |
| Windows Chrome or Edge | NVDA | Dashboard: new order arrives, open, preview, download, mark completed, cancel with reason |
| Windows Chrome | Keyboard only | Every dashboard screen and dialog |
| Any | 200 % zoom, 320 px reflow | Upload page, orders list, order detail |
| Any | Windows high-contrast (forced colours) | Status badges and focus rings remain visible |

Results are recorded in the [Phase 5 tracker](../05-tracking/phase-5-realtime-and-hardening.md) with date, platform and issues (logged as `BUG-nnn`).

## 10. Page checklist

Copy this list into the task card for each screen.

- [ ] Single `h1`; logical heading order
- [ ] Landmarks: `header`, `nav`, `main`, `footer`
- [ ] All controls have accessible names
- [ ] Focus visible and in a logical order; dialogs trap and restore focus
- [ ] Errors described in text and linked to fields
- [ ] Status and connection shown in words
- [ ] Contrast checked for any new colour pair
- [ ] Targets ≥ 44 px on mobile
- [ ] Works at 320 px width and 200 % zoom
- [ ] Reduced-motion respected
- [ ] axe: no serious or critical issues
