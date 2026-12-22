---
name: ui-design-system-motion
description: Design and implement consistent premium Lado Organics interfaces, reusable components, responsive layouts and purposeful motion.
---

# UI Design System and Motion

## Design intent
Lado should feel premium, warm, welcoming, authentic and rooted in Rajasthan—not generic SaaS, sterile, cluttered or over-animated.

## Procedure
1. Inspect existing design tokens, typography, components, route layouts, breakpoints and current visual references before introducing a new system.
2. Define or reuse semantic tokens for color, spacing, type scale, radii, shadows, borders, focus and motion. Document the source of truth.
3. Establish hierarchy before decoration: one dominant purpose per section, readable text, consistent alignment and predictable spacing.
4. Build with semantic, accessible primitives. Reuse current component conventions; add dependencies only when a measurable need exists.
5. Use icon libraries consistently; do not mix arbitrary icon styles or create malformed hand-drawn brand marks.
6. Use motion to clarify state, focus, transitions and storytelling. Avoid constant movement, distracting loops, parallax that harms usability, or motion that blocks content.
7. Respect `prefers-reduced-motion`, keyboard navigation, touch interaction and low-powered mobile devices.
8. Verify all breakpoints and actual browser output. Check clipping, overflow, font loading, image aspect ratios, z-index, focus visibility and layout shifts.
9. Review visual consistency across homepage, shop, product details, account, admin and footer.
10. Compare screenshots at the same viewport before/after; document intentional differences.

## Lado asset guardrails
Do not redraw, crop, distort, recolour or regenerate the approved logo or original product packaging. Product pack shots must preserve the complete artwork and legibility. Do not imply generated lifestyle images are actual Lado farm photography.

## Acceptance criteria
- Clear visual hierarchy and consistent design tokens.
- Reusable components without duplicate styling systems.
- Responsive and keyboard-usable interactions.
- Motion is purposeful, performant and reduced-motion aware.
- No logo/package distortion or text/brand mismatch.

## Reference projects
Patterns reviewed from Astro, awesome-design-md, shadcn/ui, Tailwind CSS, Lucide, Magic UI, Motion and UI UX Pro Max. Reuse ideas only where they fit the existing Next.js architecture; do not migrate frameworks to imitate a reference.
