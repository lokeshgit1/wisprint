# 03 — UI/UX Design

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §4, §6, §8, §15 · [Workflow](../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §3–§15, §22–§23 · **Related:** [System design](../02-system-design/README.md) · [Docs hub](../README.md)

This folder describes what users see and do: principles, flows, the visual system, components, every screen, wording, accessibility and print. The technical behaviour behind each screen is in [02-system-design](../02-system-design/README.md).

## Contents

| # | Document | What it covers |
| --- | --- | --- |
| 01 | [Design principles and personas](01-design-principles-and-personas.md) | Principles D-01…D-12, personas, contexts of use, top tasks and targets, anti-goals, review checklist |
| 02 | [Information architecture](02-information-architecture.md) | Sitemap, route inventory with access rules, redirects, navigation by role, URL conventions, page titles |
| 03 | [User flows](03-user-flows.md) | UF-01…UF-14: one Mermaid flow per workflow, with error branches |
| 04 | [Design system and tokens](04-design-system-and-tokens.md) | Colour (with contrast), status tokens, typography, spacing, icons, motion, Tailwind/shadcn setup, formats |
| 05 | [Component inventory](05-component-inventory.md) | shadcn primitives, custom components by folder, `StatusActions` rules, component conventions |
| 06 | [Screens: public and customer](06-screens-public-and-customer.md) | Landing, upload page (all states), files and progress, failures, success, privacy page |
| 07 | [Screens: store dashboard](07-screens-store-dashboard.md) | Sign-in, onboarding, shell, overview, orders list, order detail, print flow, QR, profile, settings, team |
| 08 | [Screens: platform admin (P1)](08-screens-platform-admin.md) | Stores, store detail, suspend/reactivate, lookup, audit viewer, jobs |
| 09 | [Interaction states and feedback](09-interaction-states-and-feedback.md) | Feedback channels, state matrix per screen, pending actions, realtime cues, error-to-pattern map, empty states |
| 10 | [Content and microcopy](10-content-and-microcopy.md) | Voice, terminology, the full copy deck, **error messages by code**, privacy and retention notices |
| 11 | [Accessibility](11-accessibility.md) | WCAG 2.2 AA rules, forms, contrast, live regions, touch, manual test matrix, page checklist |
| 12 | [Responsive and device guidelines](12-responsive-and-device-guidelines.md) | Browser support, breakpoints, low-end Android budget, platform quirks, network, print, device lab |
| 13 | [QR poster design](13-qr-poster-design.md) | QR specification, sizes, A4/A5 layout, **print-and-scan test protocol**, placement |

## How to use these docs when building

1. Before a UI task, read the screen spec and the matching flow.
2. Build with the tokens and components listed; add any new component to the inventory in the same PR.
3. Take every string from the [copy deck](10-content-and-microcopy.md).
4. Before marking the task done, run the [design review checklist](01-design-principles-and-personas.md#6-design-review-checklist) and the [accessibility page checklist](11-accessibility.md#10-page-checklist).

## Single homes

| Fact | Home |
| --- | --- |
| User-facing wording, including error messages | [10 Content and microcopy](10-content-and-microcopy.md) |
| Colours, type, spacing, status presentation | [04 Design system](04-design-system-and-tokens.md) |
| Routes and access per page | [02 Information architecture](02-information-architecture.md) |
| Poster and QR physical specs | [13 QR poster design](13-qr-poster-design.md) |

## Maintenance

| Trigger | Update |
| --- | --- |
| A new screen or route | 02 (route inventory), the screen spec, 03 if the flow changes |
| A wording change | 10 first, then the code |
| Pilot feedback on usability | The affected screen spec; log the change in the [decision log](../06-living-docs/decision-log.md) if it changes behaviour |
| A new status, state or error code | 04 (tokens), 09 (state matrix), 10 (copy) |
