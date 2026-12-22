# Governance and Change Control

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Related:** [Docs hub §3](../README.md#3-source-of-truth-and-precedence) · [Decision log](../06-living-docs/decision-log.md) · [ADR index](../01-architecture/adr/README.md)

## Change Rules

1. **Product / Scope / Policy change:** Record a `DEC-nnn` entry in [decision-log.md](../06-living-docs/decision-log.md), resolve any linked `OQ-nnn`, and update impacted specs and `CHANGELOG.md`.
2. **Architectural change:** Add an ADR in [docs/01-architecture/adr/](../01-architecture/adr/README.md) using [adr-template.md](../06-living-docs/templates/adr-template.md) and mark superseded ADRs.
3. **Constants / Limits / TTLs:** Update [15-configuration-and-feature-flags.md](../02-system-design/15-configuration-and-feature-flags.md) and `src/lib/constants.ts` (plus DB constraints if mirrored) in the same PR.
