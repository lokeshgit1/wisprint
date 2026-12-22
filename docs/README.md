# QR Xerox — Documentation Hub

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../QR_Xerox_Store_Automation_PRD.md) · [Workflow & Feature List](../QR_Xerox_Complete_Workflow_and_Feature_List.md) · **Related:** [Project README](../README.md) · [Master tracker](05-tracking/00-master-tracker.md)

This folder holds the engineering documentation for **QR Xerox**: a multi-store web platform. A xerox shop shows its own QR code; customers scan it, upload documents, and the files go straight to that shop's dashboard. All of these docs are derived from the two source documents at the repository root. Those two documents are still the product source of truth.

---

## 1. Folder map

| Folder | Answers the question | Start with |
| --- | --- | --- |
| [01-architecture/](01-architecture/README.md) | *What* the system is made of and *why*: context, containers, components, security, data, deployment, observability, limits, and the decision records (ADRs) | [Architecture overview](01-architecture/01-architecture-overview.md) |
| [02-system-design/](02-system-design/README.md) | *How* each part works: schema, SQL functions, RLS, API contracts, flows, state machines, storage, realtime, jobs, testing | [Domain model](02-system-design/01-domain-model.md) |
| [03-design/](03-design/README.md) | *What users see and do*: UI/UX principles, flows, design system, components, screens, copy, accessibility | [Design principles](03-design/01-design-principles-and-personas.md) |
| [04-plan/](04-plan/README.md) | *How we deliver*: charter, traceability, roadmap, phases, WBS, schedule, QA, release, pilot, risks | [Project charter](04-plan/01-project-charter.md) |
| [05-tracking/](05-tracking/README.md) | *Where we are*: master tracker, one task tracker per phase, backlog, bugs, Definition of Done | [Master tracker](05-tracking/00-master-tracker.md) |
| [06-living-docs/](06-living-docs/README.md) | *What must be kept current*: glossary, decisions, open questions, registers, privacy record, runbooks, templates | [Living docs index](06-living-docs/README.md) |

---

## 2. Reading paths by role

| You are… | Read in this order |
| --- | --- |
| **Developer starting the build** | [Architecture overview](01-architecture/01-architecture-overview.md) → [ADR index](01-architecture/adr/README.md) → [Domain model](02-system-design/01-domain-model.md) → [Database schema](02-system-design/02-database-schema.md) → [API spec](02-system-design/04-api-specification.md) → [Project structure](02-system-design/16-project-structure-and-coding-standards.md) → [Master tracker](05-tracking/00-master-tracker.md) → current phase file |
| **Designer / UI implementer** | [Design principles](03-design/01-design-principles-and-personas.md) → [Information architecture](03-design/02-information-architecture.md) → [User flows](03-design/03-user-flows.md) → [Design system](03-design/04-design-system-and-tokens.md) → screen specs → [Microcopy](03-design/10-content-and-microcopy.md) |
| **Product owner / reviewer** | [Charter](04-plan/01-project-charter.md) → [Roadmap](04-plan/03-roadmap-and-milestones.md) → [Decision log](06-living-docs/decision-log.md) → [Open questions](06-living-docs/open-questions.md) → [Risks](04-plan/11-risk-management-plan.md) |
| **Security / privacy reviewer** | [Security architecture](01-architecture/06-security-architecture.md) → [Multi-tenancy & access control](01-architecture/05-multi-tenancy-and-access-control.md) → [Functions & RLS](02-system-design/03-database-functions-and-rls.md) → [Privacy record](06-living-docs/privacy-and-data-protection-record.md) |
| **Operating the pilot** | [Pilot plan](04-plan/10-pilot-plan.md) → [Runbooks](06-living-docs/runbooks/README.md) → [Observability](01-architecture/09-observability.md) |

---

## 3. Source of truth and precedence

When two documents disagree, the one higher in this list wins:

1. **Source product documents** (repository root): [PRD](../QR_Xerox_Store_Automation_PRD.md) and [Workflow & Feature List](../QR_Xerox_Complete_Workflow_and_Feature_List.md).
2. **[Decision log](06-living-docs/decision-log.md)**: explicit, dated product decisions. A *Confirmed* DEC entry may override a source-document statement.
3. **[ADRs](01-architecture/adr/README.md)**: technical decisions with their trade-offs.
4. **[System design](02-system-design/README.md)**: exact technical contracts.
5. **[UI/UX design](03-design/README.md)**: user-facing behaviour and copy.
6. **[Plan](04-plan/README.md) and [tracking](05-tracking/README.md)**: delivery sequencing. They never redefine behaviour.

**One fact, one home.** Each value (limit, TTL, status rule, ID format) is defined in exactly one document; every other document links to it. The canonical values table lives in [15-configuration-and-feature-flags.md](02-system-design/15-configuration-and-feature-flags.md).

---

## 4. Conventions

### 4.1 Header block

Every document starts with an H1 title and this header:

```text
> **Status:** Draft · **Version:** 0.1 · **Updated:** YYYY-MM-DD · **Owner:** Solo developer
>
> **Sources:** PRD §x · Workflow §y · **Related:** links to sibling docs
```

Status values: `Draft` → `In review` → `Approved` → `Superseded`. Bump **Version** on every material change and record it in the [CHANGELOG](../CHANGELOG.md).

### 4.2 Identifier scheme

| Prefix | Meaning | Defined in |
| --- | --- | --- |
| `AUTH-`, `STORE-`, `QR-`, `UP-`, `ORD-`, `RT-` + 2 digits | PRD functional requirements (51 IDs, reused verbatim) | [PRD §7](../QR_Xerox_Store_Automation_PRD.md) |
| `SEC-`, `PRIV-`, `RET-`, `NFR-`, `OBS-`, `TEAM-`, `ADM-` + 2 digits | Additional requirements derived from PRD prose (§12–§17) and Workflow §20 | [Traceability matrix](04-plan/02-requirements-traceability-matrix.md) |
| `P{n}-T{nn}` | Task `nn` in phase `n` (e.g. `P3-T05`) | [05-tracking](05-tracking/README.md) phase files |
| `TC-UNIT-`, `TC-INT-`, `TC-ISO-`, `TC-E2E-`, `TC-DEV-`, `TC-EDGE-` + 2 digits | Test cases | [Testing strategy](02-system-design/17-testing-strategy.md) |
| `ADR-nnnn` | Architecture decision record | [ADR index](01-architecture/adr/README.md) |
| `DEC-nnn` | Product / process decision | [Decision log](06-living-docs/decision-log.md) |
| `OQ-nnn` | Open question | [Open questions](06-living-docs/open-questions.md) |
| `R-nnn` | Risk | [Risk management plan](04-plan/11-risk-management-plan.md) |
| `A-nnn` / `C-nnn` | Assumption / constraint | [Assumptions & constraints](06-living-docs/assumptions-and-constraints.md) |
| `BL-nnn` | Backlog item (post-MVP / deferred) | [Backlog](05-tracking/backlog.md) |
| `BUG-nnn` | Defect | [Issues & bugs log](05-tracking/issues-and-bugs-log.md) |
| `M0`–`M8` | Milestones | [Roadmap](04-plan/03-roadmap-and-milestones.md) |

### 4.3 Priorities and statuses

| Priority | Meaning |
| --- | --- |
| **P0** | Required for MVP / pilot. Phase exit criteria only ever depend on P0. |
| **P1** | Desirable for MVP; delivered if time permits (small items inside phases, Team + Admin in optional Phase 6). |
| **P2** | Later release; tracked in the [backlog](05-tracking/backlog.md). |

Task status values: `TODO` · `DOING` · `BLOCKED` · `DONE` · `DEFERRED` · `DROPPED`.

### 4.4 Diagrams and wireframes

- Diagrams use **Mermaid** fenced blocks only (`flowchart`, `sequenceDiagram`, `erDiagram`, `stateDiagram-v2`, `gantt`). GitHub renders them natively. In VS Code, install the **"Markdown Preview Mermaid Support"** extension (`bierner.markdown-mermaid`) to see them in the preview.
- Wireframes are low-fidelity ASCII inside ```` ```text ```` fences. They show layout and content order, not visual style.

### 4.5 Labels used in text

| Label | Meaning |
| --- | --- |
| **(PRD)** | Value or rule comes straight from the source documents |
| **(proposed — OQ-nnn)** | A default chosen for these docs that still needs confirmation; the OQ tracks the decision |
| **(verify at Phase 0)** | Depends on a vendor plan/limit/price that can change; re-check when provisioning |

These docs make **no legal assertions**. Anything touching Indian data-protection law is routed to the legal review in [OQ-006](06-living-docs/open-questions.md).

---

## 5. Keeping the docs alive

| When this happens… | …update these docs |
| --- | --- |
| A task changes status | Phase file in [05-tracking](05-tracking/README.md); weekly roll-up in the [master tracker](05-tracking/00-master-tracker.md) and [progress log](05-tracking/progress-log.md) |
| A technical decision is made or reversed | New/updated ADR in [adr/](01-architecture/adr/README.md); mark superseded ADRs |
| A product/scope decision is made | [Decision log](06-living-docs/decision-log.md); close the related [open question](06-living-docs/open-questions.md) |
| Schema, API or config changes | [Schema](02-system-design/02-database-schema.md), [API spec](02-system-design/04-api-specification.md), [config](02-system-design/15-configuration-and-feature-flags.md); [CHANGELOG](../CHANGELOG.md) |
| A new env var, secret or vendor account | [Environments & secrets register](06-living-docs/environments-and-secrets-register.md), [third-party services](06-living-docs/third-party-services-and-accounts.md) |
| A new risk or incident | [Risk plan](04-plan/11-risk-management-plan.md); postmortem from [templates](06-living-docs/templates/README.md) |
| Release shipped | [CHANGELOG](../CHANGELOG.md), [release plan](04-plan/09-release-and-deployment-plan.md) checklist |

The **Definition of Done** for every task includes "docs updated" (see [Development workflow](06-living-docs/development-workflow.md)).
