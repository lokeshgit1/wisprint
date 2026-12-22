# 01 — System Architecture

> **Status:** Draft · **Version:** 0.1 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../QR_Xerox_Store_Automation_PRD.md) §9, §13, §15, §19 · **Related:** [Docs hub](../README.md) · [System design](../02-system-design/README.md)

This folder answers *what* QR Xerox is made of and *why* it is shaped that way. Exact contracts (tables, endpoints, algorithms) live in [02-system-design](../02-system-design/README.md).

## Contents

| # | Document | What it covers |
| --- | --- | --- |
| 01 | [Architecture overview](01-architecture-overview.md) | Drivers, ranked quality attributes, principles P-01…P-15, technology stack with rationale, quality-attribute scenarios |
| 02 | [System context (C4 L1)](02-system-context.md) | Actors, external systems, interactions, trust boundaries TB-1…TB-6 |
| 03 | [Container view (C4 L2)](03-container-view.md) | Next.js parts, Supabase, Clerk, Cron, Sentry; route groups; communication matrix; runtime characteristics |
| 04 | [Component view (C4 L3)](04-component-view.md) | Layers, dependency rules, service/domain/infra/browser modules, request pipeline, error model |
| 05 | [Multi-tenancy & access control](05-multi-tenancy-and-access-control.md) | Tenant model, roles and permissions, authorisation pipeline, defense in depth, realtime scoping |
| 06 | [Security architecture](06-security-architecture.md) | Assets, threat actors, STRIDE threats T-01…T-23, SEC controls, headers/CSP, secrets, file-content risks |
| 07 | [Data architecture](07-data-architecture.md) | Domains, classification, data flow, document lifecycle, retention summary, integrity, residency, backups |
| 08 | [Deployment & environments](08-deployment-and-environments.md) | Local/staging/production, hosting topology, domains, CI/CD, migrations, rollback |
| 09 | [Observability](09-observability.md) | Logging, Sentry, health/uptime, pilot metrics, alerts AL-01…AL-08, service objectives |
| 10 | [Performance, scalability & limits](10-performance-scalability-and-limits.md) | Capacity model, platform limits, budgets, efficiency tactics, scale path, load tests |
| — | [ADR index](adr/README.md) | ADR-0001…ADR-0014 decision records |

## Suggested reading order

1. Overview → 2. Context → 3. Containers → 5. Multi-tenancy → 6. Security → ADRs 0003–0007 → the rest as needed.

## Maintenance

| Trigger | Update |
| --- | --- |
| New or changed technical decision | Add/supersede an ADR; refresh the overview's decision table |
| New external service or integration | System context §3, container view §4, [third-party register](../06-living-docs/third-party-services-and-accounts.md) |
| New threat found or control changed | Security architecture §4–§5 |
| Platform limit or pricing changes | Performance & limits §2, [budget](../04-plan/07-resources-tools-and-budget.md) |
| Environment or pipeline change | Deployment & environments, [secrets register](../06-living-docs/environments-and-secrets-register.md) |
