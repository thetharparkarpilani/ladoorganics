---
name: lado-ui-motion-craft
description: Use when building or fixing Lado Organics UI components, Framer Motion animations, Tailwind responsive headers, icons, or heritage design tokens across desktop and mobile viewports.
---

# Lado Organics UI, Motion & Design Craft

Distilled for Lado Organics' Next.js 15 + React 19 + Tailwind + Framer Motion stack from `ui-ux-pro-max-skill`, `magicui`, `shadcn-ui`, `tailwindcss`, `motion`, `lucide`, and `awesome-design-md`.

## Source Files & Design System
- Heritage styles: `src/app/lado-design-system.css`, `src/app/lado-heritage-theme.css`
- Chrome & navigation: `src/components/GlobalSiteChrome.tsx`
- Motion sections & farm craft: `src/app/page.tsx`, `src/components/FarmExperienceSection.tsx`, `src/components/BuildYourOwnExperience.tsx`, `src/components/FarmShortsSection.tsx`

## Core Patterns
1. **Tall Scroll Reveals (`motion`):** Never put `initial={{ opacity: 0 }}` with an arbitrary `viewport={{ amount: 0.12 }}` on tall multi-screen sections (`#experiences`, galleries); use `initial={false}` with `viewport={{ once: true, amount: "some" }}` so content never stays stuck invisible on tall/short screens.
2. **Header & Responsive Breakpoints:**
   - Keep `.lado-global-header-inner` constrained within `min(1360px, calc(100% - 32px))` with flex-wrap at `<= 980px` so the `MENU` drawer stacks cleanly at `761px–980px` without overflowing horizontally.
   - Verify right-most pills (`BAG`) stay inside `1440px` and `375px` (`document.documentElement.scrollWidth <= document.documentElement.clientWidth`).
3. **Unique DOM Anchors:** Ensure section wrappers in `src/app/page.tsx` never duplicate component root IDs (`#experiences` lives on `FarmExperienceSection`, `#build-experience` lives on `BuildYourOwnExperience`).
4. **Motion & Asset Restraint:**
   - Animate GPU-composited properties (`transform`, `opacity`) and honor `prefers-reduced-motion`.
   - Use crisp vector icons (`lucide` style) and authentic approved Pilani photography from `public/images/lado-organics/`.
   - Adapt React/Tailwind UI primitives cleanly from `shadcn-ui` and `magicui`—never copy Astro/Vue/Laravel templates.

## Verification Checklist
- Check zero horizontal overflow at `1440x900`, `860x900` (with `MENU` open), and `375x812`.
- Confirm hero CTA, bag trigger, and bottom WhatsApp/Ask Lado AI bar do not overlap critical imagery or text.
- Run `npm run lint` and `npm run typecheck`.
