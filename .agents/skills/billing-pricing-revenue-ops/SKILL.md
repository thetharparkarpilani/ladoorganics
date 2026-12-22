---
name: billing-pricing-revenue-ops
description: Analyze billing, pricing, subscription, payment reconciliation and revenue operations for Lado Organics without changing live commercial settings.
---

# Billing, Pricing and Revenue Operations

## Procedure
1. Determine whether the workflow is one-time product commerce, recurring membership, subscription, usage-based billing or internal finance. Do not force SaaS billing concepts onto retail products.
2. Identify authoritative price, tax, discount, payment, invoice, refund and settlement sources.
3. Define money calculations with currency, integer minor units where appropriate, rounding rules, tax inclusivity and reconciliation keys.
4. Trace payment initiation, provider confirmation/webhook, order state, invoice and refund. Treat browser redirects as untrusted.
5. Verify webhook signatures, replay protection, idempotency, duplicate events, delayed settlement and reconciliation.
6. Build reports from source transactions; clearly separate gross sales, discounts, tax, refunds, fees, net receipts and cash settlement.
7. For pricing experiments, state the hypothesis, margin assumptions, customer impact and guardrails. Do not alter live prices.
8. Keep financial records access-controlled and avoid exposing bank, payment or customer identifiers in logs.
9. Test in sandbox with synthetic records. Never initiate live payments or refunds as a test.
10. Require owner approval before changing prices, payment settings, invoices, refunds, subscription plans or billing schedules.

## Reference projects
Billing and ERP patterns reviewed from Lago and ERPNext, alongside commerce repositories and the existing Lado implementation. Usage-metering platforms are not assumed to be appropriate for Lado's retail model.
