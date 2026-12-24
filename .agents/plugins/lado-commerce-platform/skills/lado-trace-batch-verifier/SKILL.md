---
name: lado-trace-batch-verifier
description: Use when creating, updating, publishing, or verifying product batches, QR traceability links (/trace/[batchCode]), lab report URLs, or batch date validation in Lado Organics.
---

# Lado Organics Traceability & Batch Verifier (`commerce` + `medusa`/`saleor` patterns)

## Key Surfaces
- Public QR Verification: `src/app/trace/page.tsx`, `src/app/trace/[batchCode]/page.tsx`, `src/app/api/trace/[batchCode]/route.ts`
- Admin Batch Creation & Publishing: `src/app/api/admin/records/route.ts` (`create_batch`), `src/app/api/admin/operations/route.ts` (`create_batch`), `src/components/AdminOperationsPanel.tsx`

## Core Rules
1. **Strict Calendar Date Validation:** Validate `productionDate`, `packagingDate`, and `bestBeforeDate` with UTC round-trip `isValidIsoDate` (`YYYY-MM-DD`) so impossible calendar dates (e.g., `2026-02-31`) return HTTP `400` rather than failing in PostgreSQL (`22008` -> `500`/`503`).
2. **Duplicate Batch & Lab URL Guards:** Handle PostgreSQL `23505` duplicate batch codes cleanly with HTTP `409`; allow only verified `https://` lab report URLs.
3. **Role-Gated Publishing:** Only `owner` or `manager` actors can publish (`is_approved = TRUE`) verified customer-facing QR batches; unpublished drafts stay hidden from `/trace/[batchCode]`.
4. **Stock & Ledger Parity:** Whenever production output (`quantityProduced > 0`) increments `product_variants.stock_qty`, record a matching `inventory_movements` row (`movement_type = 'production'`, explicit `batch_id`) inside the same DB transaction (`BEGIN ... COMMIT`).

## Verification Gate
Run `npm run test:roadmap` and `npm run test:full-roadmap` (verifies approved traceability and batch verification contracts).
