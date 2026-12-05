# Amrit Dairy storefront reference study

**Reference inspected:** https://amritdairy.in/  
**Inspection date:** 5 December 2026  
**Purpose:** Extract public-facing interaction and design patterns that can inform an original Lado Organics storefront. This is a design study, not a code-copying exercise.

## 1. What is publicly observable

The storefront is served by Shopify. Its public HTML exposes a custom theme asset namespace under `/cdn/shop/t/10/assets/`, including:

- `amrit-app.css` — primary visual system and layout rules.
- `amrit-app.js` — storefront interaction controller.
- `ai.js` — custom SVG icon/illustration system.
- `bees.js`, `v9.js`, `grass.js`, `lfarm.js` — additional visual and interaction effects.
- `amrit-seo-sync.js` — SEO-related storefront script.

The HTML reports the theme label **Amrit Living Farm**, version **11.0.0**. The storefront uses Shopify product/account/checkout infrastructure. The publicly delivered HTML, CSS, JavaScript and media assets are inspectable; private Liquid source, theme settings, unpublished assets, backend logic and Shopify admin data are not exposed by the public site.

## 2. Design system observed

- Deep forest palette: approximately `#0b2919`, `#0f3621`, `#14462b`.
- Warm gold accents: approximately `#d4ad55`, `#f1d38a`.
- Cream/milk paper surfaces: approximately `#f8f1e1`, `#fffaf0`.
- English display typography: Fraunces; Hindi/body typography: Mukta with Noto Serif Devanagari.
- Floating, rounded navigation container with a gold hairline and deep-green gradient.
- Large cinematic hero with a product-focused scene, short Hindi-led message, and swipe/arrow navigation.
- A time-of-day presentation switch (morning/night).
- Product-specific visual presentation and a concise selected-product information panel.
- Farm/honey storytelling and custom animated illustration details.
- Reduced-motion handling is present in the public CSS/JS.

## 3. Interaction patterns worth learning from

1. **A single focal hero:** the opening view centres one product/story moment rather than presenting many competing modules.
2. **Product-led discovery:** visitors can move between featured products using clear controls, including touch gestures.
3. **A memorable navigation treatment:** the floating pill groups key routes into a compact, high-contrast control.
4. **A clear visual signature:** forest green, warm gold and cream are repeated consistently across navigation, hero and content.
5. **Storytelling through sequence:** product, farm and process content are presented as connected chapters.
6. **Progressive interaction:** animation adds atmosphere, but the page still has conventional links, buttons and product details.

## 4. What Lado already has

The current Lado homepage in `src/app/page.tsx` already contains:

- Approved Lado logo and a first-screen hero.
- A direct Shop/collection CTA and a secondary farm-story CTA.
- Live catalogue loading and product cards using `ResilientProductImage`.
- Product add-to-bag actions and a cart drawer.
- Farm story, farm-world chapters, trust/process, traceability and journal sections.
- WhatsApp-aware contact/enquiry paths where a configured number is available.
- An optional 3D experience link, separate from the default shopping experience.
- A collapsed “explore more” area for secondary modules.

The main opportunity is therefore **not to add more homepage sections**. It is to strengthen the first impression, make the shopping path feel more immediate, and make the existing sections feel like one coherent brand journey.

## 5. Lado-specific direction

### Preserve

- The approved Lado Organics logo and the “Lado Love Pure” identity.
- Original product/packaging images already stored in the repository. Never redraw, regenerate, crop, recolour or replace them.
- Existing product catalogue, prices, stock, SKU/variant and cart behaviour.
- Existing verified contact routes and the current separation between food and non-food products.
- The default 2D storefront. Keep 3D as an optional destination, not the default homepage.

### Adapt as original Lado design

- Retain Lado’s forest/ivory/clay palette, introducing restrained antique-gold details only where they improve hierarchy.
- Keep the hero calm and welcoming, with one clear headline, a prominent **Shop** action and one secondary farm/story action.
- Consider a lightweight featured-product switcher only if it uses existing catalogue data and original Lado product imagery; do not introduce a second competing product grid.
- Use a compact, responsive navigation treatment without obscuring the logo, cart or language control.
- Make the product collection appear early and give cards consistent image framing that preserves the complete package artwork.
- Use restrained motion, keyboard/touch support and `prefers-reduced-motion`; do not port Amrit’s animation scripts or custom illustrations.
- Keep lead-generation actions explicit and truthful: product enquiry, contact and corporate/bulk enquiry only where the existing routes support them.

## 6. Proposed implementation sequence

### Phase A — first-viewport refinement

- Inspect the actual desktop and mobile rendering of the current Lado homepage.
- Refine headline/subhead hierarchy and hero image positioning without changing the approved asset.
- Make Shop the most prominent action; retain one clear story action.
- Review header density and tap targets at narrow widths.
- Verify the 3D link remains secondary.

### Phase B — product discovery

- Review catalogue order and the first six visible product cards.
- Ensure original packaging images render in full, with stable aspect ratio and no montage cropping.
- Keep live price/stock/variant values from the catalogue; do not hardcode competitor-style prices.
- Verify product detail, add-to-bag and cart paths.

### Phase C — trust and lead generation

- Tighten the sequence of farm story, process, traceability and contact content.
- Remove duplication rather than adding more homepage modules.
- Use WhatsApp only when the configured verified number exists; otherwise route to the existing contact page.
- Do not invent reviews, certifications, awards, health claims or guarantees.

### Phase D — quality gate

- Run typecheck, all relevant repository test scripts and production build.
- Inspect desktop and mobile browser output.
- Test navigation, product imagery, catalogue loading/error states, product details, add-to-bag, cart, search, contact/enquiry routes and reduced-motion behaviour.
- Review console/network/runtime errors and exact-head CI.
- Keep the work in a feature PR; do not merge or deploy until all required checks and browser verification pass.

## 7. Explicit non-goals

- Do not copy Amrit Dairy source code, CSS selectors, SVG illustrations, product photography, copy, logo or brand assets.
- Do not scrape or attempt to access Shopify admin, private Liquid templates, unpublished assets or backend systems.
- Do not replace Lado’s Next.js architecture with Shopify.
- Do not introduce a new carousel/animation library unless a demonstrated requirement cannot be met with existing browser APIs.
- Do not add homepage modules merely to make the page longer or more “feature rich”.

## 8. Public reference assets inspected

- [Live homepage](https://amritdairy.in/)
- [Public stylesheet](https://amritdairy.in/cdn/shop/t/10/assets/amrit-app.css?v=168794525625609214421792542904)
- [Public application script](https://amritdairy.in/cdn/shop/t/10/assets/amrit-app.js?v=139950956084756168331792542904)
- [Public icon system](https://amritdairy.in/cdn/shop/t/10/assets/ai.js?v=95490110520760616961792542904)
- [Public interaction utilities](https://amritdairy.in/cdn/shop/t/10/assets/v9.js?v=183210189716006342461792542904)

These links are public assets and may change when the store publishes a new theme version.

## 9. Lado deployment observation during this study

- `https://ladoorganics.vercel.app/` returned HTTP 200 and served Lado Organics page metadata during the live check on 5 December 2026.
- The older deployment URL `https://ladoorganics-g6m6d3awo-tharparkar.vercel.app/` returned HTTP 410 (Gone); it should not be used as the current preview link.
- A live fetch of `https://ladoorganics.in/` failed DNS resolution from the inspection service. This does not prove a global DNS outage, but the custom domain should be checked separately with authoritative DNS and Vercel domain verification before any production release.
- A screenshot artifact was returned for the current Vercel domain, but the inspection service's signed screenshot URL could not be retrieved in this environment. Therefore no claim is made that desktop/mobile visual browser verification has been completed.
