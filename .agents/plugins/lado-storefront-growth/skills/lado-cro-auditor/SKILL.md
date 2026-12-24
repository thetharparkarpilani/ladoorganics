---
name: lado-cro-auditor
description: Use when auditing homepage-to-checkout conversion funnels, mobile CTA layout overlaps, cart drawer friction, Core Web Vitals, or form abandonment on Lado Organics.
---

# Lado Organics CRO & Funnel Auditor (`marketingskills` + `ui-ux-pro-max-skill` + `unlighthouse`)

## Audited Funnel Paths
`Hero / Store CTA` -> `PDP (/store/[slug])` -> `Bag / CartCheckoutDrawer` -> `Promo Validation (BRONZE5)` -> `Checkout (/checkout, /api/orders)` -> `Thank You / UPI / COD Confirmation`

## Inspection Protocol
1. **First-Screen Clarity & Viewport (`1440x900`, `860x900`, `375x812`):**
   - Verify primary Shop CTA, header navigation, `MENU` drawer, and `BAG` counter stay cleanly inside viewport (`scrollWidth <= clientWidth`) with zero overlap over floating WhatsApp or Ask Lado AI controls.
2. **Trust & Checkout Friction:**
   - Ensure promo code errors (`BRONZE5`, cancelled-order reuse) give clear actionable copy.
   - Confirm shipping address, 10-digit Indian phone, PIN code, Cash on Delivery, and manual UPI instructions remain honest and concise, with loading + error recovery states.
3. **Web Vitals & Asset Hygiene (`unlighthouse`):**
   - Verify LCP image priority, proper image aspect ratios (`aspect-[16/9]` / `object-contain` where packaging integrity matters), zero console/CSP errors on `ladoorganics.in`, and valid interactive calculator state (`#experiences`, `#build-experience`).

## Measurement Integrity
Report only real observed conversion metrics, browser measurements, or Vercel analytics—never extrapolate unmeasured lift percentages.
