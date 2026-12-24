---
name: lado-ecommerce-checkout-ops
description: Use when working on cart, checkout, promo coupons, COD or manual UPI payments, order status transitions, cancellations, stock movements, or inventory admin APIs in Lado Organics.
---

# Lado Organics Checkout, Orders & Inventory Operations

Distilled for Lado Organics from `commerce` (`vercel/commerce`), `lago`, `medusa`, `saleor`, `bagisto`, and `supabase` reference patterns.

## Key Project Surfaces
- Customer cart & checkout: `src/components/CartCheckoutDrawer.tsx`, `src/app/checkout/page.tsx`, `src/app/api/orders/route.ts`, `src/lib/coupons.ts`, `src/app/api/coupons/validate/route.ts`
- Admin orders, inventory & ledger: `src/app/api/admin/records/route.ts`, `src/app/api/admin/operations/route.ts`, `src/app/api/admin/catalog/route.ts`
- Admin UI workspaces: `src/components/AdminRecordWorkspace.tsx`, `src/components/AdminOperationsPanel.tsx`, `src/components/AdminNotificationCentre.tsx`

## Core Patterns
1. **Server-Trusted Pricing & Stock Locks:** Recalculate subtotal, coupon discounts (`BRONZE5`, `SILVER10`, `PILANIPATRON`), and totals server-side inside `BEGIN ... COMMIT` using `FOR UPDATE` row locks and idempotency keys. Never trust client-submitted prices or totals.
2. **Payment State Integrity (`storefront` & `admin`):** Keep workflow status (`pending_confirmation -> processing -> shipped -> delivered | cancelled`) strictly separate from payment verification (`pay_on_delivery`, `awaiting_manual_payment`, `payment_submitted`, `paid`, `refunded`). Manual UPI confirmation requires a verified UTR (`^[A-Z0-9-]{6,80}$`) and exact whole-rupee match.
3. **Clean Cancellation Reversals:** When cancelling an order (`update_order_status` -> `cancelled`):
   - Guard `inventory_released_at IS NULL` to avoid double-restocking.
   - Restore `product_variants.stock_qty` and cancel pending referrals.
   - Delete matching `coupon_redemptions` rows and decrement `discount_coupons.uses_count` safely (`GREATEST(0, uses_count - 1)`), and ignore `orders.status = 'cancelled'` when validating prior redemptions.
   - Exclude `cancelled` and `refunded` orders from `AdminNotificationCentre` pending alerts even if `payment_status` was `awaiting_manual_payment`.
4. **PostgreSQL Parameter Discipline (`42P08` Prevention):** Never reuse the same positional placeholder (`$1`) for both a `UUID` column (`order_id`, `product_variant_id`) and a `TEXT` column (`inventory_movements.reference_id`) inside one query—bind distinct `$N` parameters and explicit `::uuid` casts.

## Verification Checklist
- Run `npm run test:roadmap`, `npm run test:backend-security`, and `npm run test:full-roadmap`.
- After any checkout/inventory change, test a tagged COD order with `BRONZE5` on staging and cancel it from `/admin/orders` to confirm stock and pending alerts revert cleanly.
