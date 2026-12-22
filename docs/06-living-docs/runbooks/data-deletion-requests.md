# Runbook: Data Deletion Requests

> **Related:** [Privacy & data protection record](../privacy-and-data-protection-record.md) · [File storage](../../02-system-design/07-file-storage-and-documents.md)

1. Verify the requester (customer order reference + phone match, or store owner identity).
2. Remove associated objects from `customer-documents` via Supabase Storage API, mark `order_files.deleted_at = now()`, and scrub order PII fields (`customer_name`, `customer_phone`, `instructions`, `cancel_reason`).
3. Record a PII-free `audit_events` row documenting completion of the deletion request.
