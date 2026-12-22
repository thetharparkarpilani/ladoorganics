---
name: commerce-architecture-operations
description: Evaluate and improve Lado Organics commerce architecture, catalogue, inventory, fulfilment and order workflows without unnecessary platform replacement.
---

# Commerce Architecture and Operations

## Procedure
1. Map the current commerce stack: product source of truth, catalogue, cart, checkout, payment, order persistence, fulfilment, notifications and admin.
2. Inspect existing implementation and business requirements before considering a platform migration.
3. Compare architecture options on total cost, data portability, Indian payment/tax/shipping needs, operational burden, security, integration fit and exit path.
4. Model products, variants, units, pricing, stock, orders, refunds, shipping and customer records explicitly. Avoid ambiguous fields and client-trusted totals.
5. Validate inventory transitions and order state machine. Make payment webhooks idempotent, verify signatures and reconcile asynchronous events.
6. Keep food/dairy and non-food catalogue categories separate where product handling or compliance differs.
7. Build admin workflows with least privilege, audit history, confirmation for irreversible actions and safe recovery.
8. Test edge cases: concurrent orders, out-of-stock, duplicate webhook, payment pending/failed, cancelled order, partial refund and delivery failure where supported.
9. Use test payment providers and isolated data. Never run a live transaction to validate code.
10. Recommend migration only with a quantified reason, phased plan, data mapping, rollback and owner approval.

## Guardrails
Do not change prices, stock, orders, refunds, payment settings, fulfilment commitments or production records without explicit approval. Never assume Razorpay or any commerce provider is enabled.

## Reference projects
Architecture patterns reviewed from Bagisto, Vercel Commerce (archived; its README points to vercel/shop), ERPNext, Medusa, Saleor and the Lado storefront. These are comparisons, not a mandate to install or migrate.
