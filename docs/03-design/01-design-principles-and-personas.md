# Design Principles and Personas

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §1.1, §2, §4, §8, §15 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §2–§3, §22–§23 · **Related:** [Information architecture](02-information-architecture.md) · [User flows](03-user-flows.md) · [Accessibility](11-accessibility.md)

This document sets the design intent for every screen. When two design options both satisfy the requirements, the principles below decide.

## 1. Design principles

| ID | Principle | What it means in practice | Source |
| --- | --- | --- | --- |
| D-01 | **Scan to sent in about a minute** | Two required fields, one file picker, one button. No account, no OTP, no store search. Optional extras stay collapsed | PRD §1.1, §8.1 |
| D-02 | **Always show where the files go** | The store name sits at the top of the upload page, in the *Send* button label ("Send to Lakshmi Xerox") and on the success page. The QR decides the store; the customer can never pick another | DEC-007, SEC-03 |
| D-03 | **Never claim success early** | The success page appears only after the server confirms the order. Progress is real (bytes sent), not simulated. Failures say what to do next | PRD §15, UP-13 |
| D-04 | **Designed for the counter** | The dashboard is readable at arm's length, standing, between customers: large order numbers, clear status words, one primary action per order | Workflow §10–§11 |
| D-05 | **Status is words + icon + colour** | Every status shows its label and icon. Colour only reinforces | NFR-09 |
| D-06 | **Privacy you can see** | Customers are told who receives their files and when the files are deleted, before they send | PRIV-01 |
| D-07 | **Plain language, local formats** | Short sentences, no jargon ("upload failed", not "HTTP 500"). Indian phone format, 12-hour times in IST, dates as "4 Jan" | NFR-06, DEC-035 |
| D-08 | **Light pages for low-end phones** | System fonts, no heavy images, no third-party scripts on customer pages, JS budget ≤ 150 KB | NFR-01, DEC-023 |
| D-09 | **Honest about printing** | The app opens files and the browser's print dialog. It never suggests that it controls the printer or that a job is printed | PRD §12.4, ADR-0012 |
| D-10 | **No money talk** | No prices, payment buttons or revenue figures anywhere. The success page says payment happens at the store | DEC-011, PRD §17 |
| D-11 | **Recover, don't restart** | A failed upload keeps the form and the files; retries reuse the same submission. Nothing typed is lost to an error | NFR-04, UP-12 |
| D-12 | **Calm alerts** | New orders are announced by a highlight, a toast and the tab title. Sound is opt-in. Nothing flashes or pulses forever | RT-02, OQ-028 |

## 2. Personas

The names are illustrative. They stand for groups seen in the PRD (§4) and the Workflow (§3).

### 2.1 Customer: the student in a queue (primary)

| Aspect | Detail |
| --- | --- |
| Who | College student, 18–24. Prints notes, assignments, ID copies and forms several times a month |
| Device | Mid-range or low-end Android (₹8k–₹15k), Chrome, 3–4 GB RAM, a cracked screen protector. Often on patchy 4G inside the shop |
| Files | PDFs from WhatsApp and Google Drive; phone camera photos of documents |
| Goals | Hand over files without sending them on the shop's WhatsApp; get printing started quickly; not lose their place |
| Frustrations | Sharing a personal number in a shop's WhatsApp; slow pages; forms that reset; "upload failed" with no reason |
| Design implications | Large targets (≥ 44 px), a file picker that opens the phone's Files/Gallery, per-file progress, inline errors that name the file, a big order number to show at the counter |

### 2.2 Customer: the occasional adult customer

| Aspect | Detail |
| --- | --- |
| Who | Parent, office worker or job applicant, 30–60. Prints forms, certificates, ID copies a few times a year |
| Device | Android or iPhone. On iPhone, camera photos may be HEIC (DEC-036) |
| Goals | Get it done without help; be sure the right shop got it |
| Frustrations | Unfamiliar terms; small text; not knowing whether it worked |
| Design implications | Plain words ("Choose files"), visible store name, a clear HEIC message that explains what to do, readable 16 px+ text, success page wording "Show this number at the counter" |

### 2.3 Store owner

| Aspect | Detail |
| --- | --- |
| Who | Runs a 1–3 machine xerox shop near a college, office cluster or court. Comfortable with WhatsApp and UPI apps; not with admin tools |
| Device | Android phone for set-up; the counter Windows PC for daily use |
| Goals | Register in minutes; print a QR poster; stop WhatsApp clutter; see the day's work at a glance |
| Frustrations | Long sign-ups, English-heavy settings pages, anything that might "break" the shop's flow |
| Design implications | A three-field onboarding, a welcome checklist on the QR page, a printable poster, an overview with four counts and no revenue charts |

### 2.4 Counter operator (owner or staff)

| Aspect | Detail |
| --- | --- |
| Who | The person at the counter: the owner or an assistant. Busy, standing, often with a queue |
| Device | Shared Windows 10/11 PC with Chrome or Edge, connected to the printer; 1366×768 or 1920×1080 screen; sometimes a phone |
| Goals | Notice new orders without refreshing; find "the order for Priya"; open, print and mark done in a few clicks |
| Frustrations | Missing orders; tiny click targets; pages that lose state; files saved with meaningless names |
| Design implications | Realtime list with highlights and a tab-title count, search by order number, name or phone digits, *Print* next to the print preferences, readable download names, keyboard-friendly status buttons |

### 2.5 Platform administrator (P1)

| Aspect | Detail |
| --- | --- |
| Who | The developer/operator of the platform during the pilot |
| Device | Laptop |
| Goals | Support stores, suspend abusive stores, check that cleanup jobs ran |
| Design implications | A plain, dense admin area separate from store dashboards, no customer data by default, every action logged (ADM-06) |

## 3. Contexts of use

| Context | Conditions | Design response |
| --- | --- | --- |
| Shop counter | Noise, a queue, glare on screens, the PC shared by several people, the dashboard open all day | Big type for order numbers, high-contrast status badges, no auto-logout surprises, sound optional, clear signed-in store name in the header |
| Customer in the shop | Standing, one hand, weak signal, in a hurry | Single-column form, thumb-reachable *Send*, upload continues if the screen dims (wake lock, P1), retry without retyping |
| Customer at home or college | Better network; may send files before walking to the shop | Same flow; the success page says to collect from the store |
| Unlocked shared PC | Anyone at the counter can use the session (R-028) | Sign-out in the user menu; Clerk session lifetime set per [auth design](../02-system-design/09-authentication-and-authorization.md); no customer data in page titles beyond first names |

## 4. Top tasks and design targets

| Task | Persona | Target (design goal, measured in the pilot) |
| --- | --- | --- |
| Open the store page from the QR and send 2 files | Customer | Form filled in ≤ 60 s at the median (`client_fill_ms`, OBS-06); success on ≥ 95 % of attempts (PRD §3.3) |
| See a new order on the dashboard | Operator | Visible ≤ 5 s at p50 without refreshing (PRD §3.3) |
| Find a specific order | Operator | ≤ 10 s via search by order number, name or phone digits (P1) |
| Open, print and mark an order completed | Operator | ≤ 5 clicks for a single PDF |
| Register and get a printable QR | Owner | ≤ 5 minutes from the landing page |

## 5. Anti-goals for the MVP

| Not doing | Why |
| --- | --- |
| Store discovery, maps or a marketplace on the home page | The QR decides the store (Workflow §22.1) |
| Customer accounts, order tracking pages, notifications to customers | PRD §1.2; BL-001, BL-002, BL-003 |
| Prices, payments, page counts or revenue dashboards | DEC-011; BL-005 |
| Automatic printing or printer status | ADR-0012 |
| Dark mode, theming per store | Not needed for the pilot; adds testing cost |

## 6. Design review checklist

Use this before marking any UI task done.

- [ ] The screen follows the matching spec in [customer screens](06-screens-public-and-customer.md), [dashboard screens](07-screens-store-dashboard.md) or [admin screens](08-screens-platform-admin.md)
- [ ] Every state from the [state matrix](09-interaction-states-and-feedback.md) is designed: loading, empty, error, offline, disabled
- [ ] All copy comes from `src/lib/copy/messages.en.ts` and matches the [microcopy deck](10-content-and-microcopy.md)
- [ ] The [accessibility checklist](11-accessibility.md) passes, including keyboard-only use
- [ ] Works at 360 px wide and at 1366×768 without horizontal scrolling ([responsive guidelines](12-responsive-and-device-guidelines.md))
- [ ] Status shown with label + icon (D-05); no money wording (D-10)
