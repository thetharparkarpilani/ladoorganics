---
name: storefront-commerce
description: Maintain the Lado Organics shop, catalogue, product details, cart, checkout and customer order journey.
---

# Storefront and Commerce

## Workflow
1. Inspect existing product schema/data, catalogue APIs, product detail routes, cart state, checkout handlers, payment configuration and order persistence.
2. Use canonical product records and verified slugs. Never invent products, prices, stock, discounts, shipping terms or availability.
3. Keep food/dairy and non-food categories distinct in taxonomy, copy, filters, handling information and regulatory context.
4. Preserve the original approved product images and their exact package artwork. Confirm every product-to-image mapping; test actual browser rendering.
5. Ensure product pages state useful verified information: name, category, description, price if configured, availability if known, images, quantity and clear next action.
6. Validate cart quantity, totals, rounding, stock checks, order idempotency and server-side price calculation. Never trust client-submitted totals.
7. For checkout, inspect enabled payment methods and current configuration first. Do not assume Razorpay is active. Preserve COD/manual UPI only where current implementation supports it.
8. Validate forms and show accessible loading, success and error states. Protect customer data and avoid leaking order details across accounts.
9. Test complete customer journey in a safe test environment.

## Acceptance criteria
- Shop and product navigation work on desktop/mobile.
- Product details match canonical data and correct original images.
- Cart and checkout calculations are server-validated.
- Order creation is safe against duplicate submissions.
- Payment and confirmation states are truthful and recoverable.
- Empty, unavailable, validation and server-error states are handled.
- No payment or customer-data secrets are exposed client-side.
