# ADR-0008: Public identifiers — immutable store slug and random order reference

> **Status:** Accepted · **Version:** 1.0 · **Updated:** 2026-12-18 · **Owner:** Solo developer
>
> **Sources:** [PRD](../../../QR_Xerox_Store_Automation_PRD.md) §6.1, §7.2 (STORE-04), §7.3 (QR-01, QR-06, QR-07), §7.6 (ORD-03), §10 · [Workflow](../../../QR_Xerox_Complete_Workflow_and_Feature_List.md) §5–§6, §25 · **Related:** [Store onboarding & QR design](../../02-system-design/10-store-onboarding-and-qr.md) · [Decision log DEC-029/030](../../06-living-docs/decision-log.md)

## Context

**Store URL**

- Every store needs one canonical, persistent public URL encoded in a printed QR.
- Editing the name or address must not change it (QR-06).
- The URL must not reveal internal or sequential database IDs (QR-07). It should be "unique, non-guessable … or stable store slug" (PRD §6.1).
- The PRD example is `/s/lakshmi-xerox`.

**Order reference**

- Every order needs a reference that is unique platform-wide, readable at a noisy counter, not based only on a predictable sequence, and never an authorisation secret (Workflow §25).
- The PRD offers two styles: `XR-20261217-0042` or `XR7K4P2`.

## Options considered

**Store slug**

| Option | Pros | Cons |
| --- | --- | --- |
| Name only (`lakshmi-xerox`) | Most readable | Collisions between same-named shops; trivially guessable; still "stable" only if frozen |
| Opaque code (`/s/k4p2x9qz`) | Non-guessable | Customers cannot tell which shop a link belongs to before scanning |
| **Name + short random suffix (`lakshmi-xerox-k4p2`), frozen at creation** | Readable and unique; not enumerable; stable | URL keeps the old name after a rename (acceptable) |

**Order reference**

| Option | Pros | Cons |
| --- | --- | --- |
| Date + daily sequence (`XR-20261217-0042`) | Encodes the date | Long to read aloud; reveals volume; sequence is predictable |
| **`XR-` + 6 random Crockford Base32 characters (`XR-7K4P2M`)** | Short; no confusable characters (no I, L, O, U); ~1.07 billion combinations; not sequential | Needs a uniqueness check (retry on collision) |
| UUID fragment | Unique | Hard to read; looks technical |

## Decision

**Store slug** ([DEC-030](../../06-living-docs/decision-log.md))

1. `base = slugify(name)`:
   - lowercase
   - transliterate nothing; keep only ASCII `a–z`, `0–9`
   - turn runs of other characters into `-`
   - trim `-`
   - cut to 40 characters at a word boundary
   - if fewer than 3 characters remain, use `store`
2. `suffix` = 4 characters from the lowercase Crockford alphabet `0123456789abcdefghjkmnpqrstvwxyz`, drawn from a CSPRNG.
3. `slug = base + "-" + suffix`. Insert with `UNIQUE(slug)` and retry with a new suffix on conflict (≤ 5 attempts).
4. **Immutable**: a database trigger rejects any `UPDATE` of `stores.slug`. Regenerating a QR is **not supported** in the MVP (PRD §6.1).
5. Lookup normalises input: trim, lowercase, reject anything outside `^[a-z0-9-]{3,60}$` before hitting the database.
6. Internal IDs are UUIDv4 (`gen_random_uuid()`) and never appear in public URLs or public API responses.

**Order reference** ([DEC-029](../../06-living-docs/decision-log.md))

1. Generated **in the database** by `generate_order_number()`: `'XR-' ||` 6 characters from `0123456789ABCDEFGHJKMNPQRSTVWXYZ`, using `gen_random_bytes`.
2. `UNIQUE(order_number)`. `finalize_submission()` retries up to 5 times on unique violation.
3. Format regex: `^XR-[0-9A-HJKMNP-TV-Z]{6}$`. The UI may show it as `XR-7K4-P2M` for readability. Search accepts either form, case-insensitively, and maps `O→0`, `I/L→1`.
4. **The reference is never a credential.** No public endpoint accepts it. Dashboard lookups are always scoped to the caller's store.

## Consequences

**Positive**

- QR codes survive renames, address changes and logo changes.
- Store and order IDs cannot be enumerated.
- References are short enough to say aloud at a counter.

**Negative**

- A renamed store's URL shows the old name. This is documented on the QR page: "Your QR link never changes, even if you rename your shop".
- Store names in Indian scripts get the `store-xxxx` slug. The store name is still shown prominently on the page.

**Follow-ups**

- A vanity/custom slug at creation time is backlog BL-033.
- Confirm the reference format with pilot stores ([OQ-011](../../06-living-docs/open-questions.md)).
