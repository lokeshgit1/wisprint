# Runbook: Store Support and Suspension

> **Related:** [Admin screens](../../03-design/08-screens-platform-admin.md) · [Open questions](../open-questions.md) (`OQ-010`, `OQ-022`)

## Suspend / Reactivate a Store (Without Admin UI)

1. Run parameterized SQL in Supabase SQL editor (or `supabase/queries/support/`) calling `admin_set_store_status` with reason and actor ID, ensuring an `audit_events` row is written.
2. Suspended stores block new submissions on `/s/[slug]` while allowing staff to finish existing orders (`DEC-038`).

## Owner Account Deleted (`user.deleted`)

- Webhook disables `store_members` rows. Reassign ownership only after verifying store owner identity out-of-band and recording an `audit_events` entry.

## Break-Glass Order Lookup

- Only retrieve customer/file details during an active support incident, log an `audit_events` entry, and never leave PII in support chats or logs.
