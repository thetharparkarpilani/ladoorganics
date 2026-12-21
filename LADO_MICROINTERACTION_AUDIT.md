{% raw %}
# Lado Organics — Micro-Interaction & Animation Upgrade Guide

## 🎯 GOAL
Transform all micro-interactions across every page to feel **premium, instant, and smooth**:
- Instant feedback (no perceived lag)
- Subtle sophistication (no cartoonish animations)
- Consistent premium feel across ALL interactions
- Zero animation lag on page load

---

## 📊 FULL PAGE-BY-PAGE AUDIT RESULTS

| Page | Micro-Interactions Found | Issues | Upgrade Priority |
|------|--------------------------|--------|-----------------|
| **/** (home) | Login redirect (401) | Logo intro missing | **P0** |
| **/store** | `scroll-smooth`, `focus:ring-2 focus:ring-blue-500`, `hover:` | Basic hover only | **P1** |
| **/store/a2-bilona-ghee** | `hover:shadow-lg transition-shadow` on product card | Basic shadow hover | **P1** |
| **/store/tharparkar-dhoop** | `scroll-smooth`, `hover:` | Basic only | **P1** |
| **/store/pure-kechua-khad** | `scroll-smooth`, `hover:` | Basic only | **P1** |
| **/store/deep-work-bhunga-stay** | `scroll-smooth`, `hover:` | Basic only | **P1** |
| **/experience-3d** | `fdfSGa_hotspotPulse`, `fdfSGa_atmosphereActive`, `fdfSGa_zoomRow`, `fdfSGa_collapseCardBtn`, `fdfSGa_heroTitleCard` | Stuck loading state, no reduced-motion support | **P0** |
| **/knowledge** | `scroll-smooth`, `hover:` | No fade-in on sections | **P2** |
| **/trace** | `scroll-smooth`, `hover:` | No page entrance animation | **P2** |
| **/our-story** | `scroll-smooth`, `hover:` | No entrance animation | **P2** |
| **/connect** | `scroll-smooth`, `hover:` | No hover glow | **P2** |
| **/contact** | `scroll-smooth`, `hover:` | Missing focus states | **P2** |
| **/corporate** | `scroll-smooth`, `hover:`, `focus:` | Basic only | **P2** |
| **/essentials-club** | `scroll-smooth`, `hover:`, `focus:` | Basic only | **P2** |
| **/policies** | `scroll-smooth`, `hover:text-[var(--accent-terracotta)] opacity-40` | No page entrance | **P2** |
| **/community** | `scroll-smooth`, `hover:` | Empty page, no animations | **P2** |
| **/library** | `scroll-smooth`, `hover:` | Empty page, no animations | **P2** |
| **/search-results** | `focus:ring-2 focus:ring-blue-500`, `scroll-smooth` | Missing hover states | **P2** |

---

## 🎯 UPGRADE RECOMMENDATIONS BY PRIORITY

---

## 🥇 P0 — CRITICAL (Fix Immediately)

### 1. Home Page Logo Introduction (Instant Logo Reveal)

**Problem**: Home page shows "Harvesting fresh farm details..." → perceived lag  
**Solution**: Implement instant logo reveal with parallax depth + sun icon

**File**: `src/components/CinematicHeroStage.tsx` (create or update)

```tsx
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import { PilaniSunOrbIcon } from "@/components/CinematicSvgIcons";

export function CinematicHeroStage() {
  return (
    <section className="relative w-full h-[650px] overflow-hidden">
      {/* Background scene */}
      <div className="absolute inset-0 z-0" />
      
      {/* Premium Logo Reveal - Instant, no lag */}
      <AnimatePresence mode="wait">
        <motion.div
          key="logo-intro"
          initial={{ opacity: 0, y: 10, scale: 0.95 }}
          animate={{ 
            opacity: 1, 
            y: 0, 
            scale: 1,
            transition: { duration: 0.5, ease: [0.25, 0.8, 0.25, 1] }
          }}
          exit={{ opacity: 0, y: -10, transition: { duration: 0.2 } }}
          className="flex flex-col items-center justify-center h-full pt-32 z-20"
        >
          <div className="relative inline-flex items-center gap-4">
            <PilaniSunOrbIcon size={20} className="text-gold-light" />
            <span className="text-3xl font-bold text-gold-light tracking-widest uppercase">
              Lado Organics
            </span>
          </div>
          <p className="mt-4 text-sm text-muted tracking-widest uppercase opacity-90">
            Traditional Farm-to-Table Dairy from Pilani, Rajasthan
          </p>
        </motion.div>
      </AnimatePresence>

      {/* Hero content fades in behind logo */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2, duration: 0.8 }}
        className="absolute inset-0 z-10 flex items-center justify-center"
      >
        {/* Your existing hero content */}
      </motion.div>
    </section>
  );
}
```

**Key Upgrades**:
- ✅ `AnimatePresence` for smooth entrance/exit
- ✅ `PilaniSunOrbIcon` as logo icon (premium visual)
- ✅ `ease: [0.25, 0.8, 0.25, 1]` for premium cubic-bezier easing
- ✅ `y: 10 → 0` slide-up animation (natural feel)
- ✅ `scale: 0.95 → 1` subtle scale (premium depth)

---

### 2. Experience-3D Fix Loading State

**Problem**: "Loading the live collection..." stuck → breaks premium feel  
**Solution**: Add fallback + WebGL progress indicator

**File**: `src/components/Experience3D.tsx` (or equivalent)

```tsx
export function Experience3D() {
  return (
    <div className="relative w-full h-[80vh]">
      {/* WebGL Canvas */}
      <div className="w-full h-full" ref={canvasRef}>
        {/* ... existing WebGL code ... */}
      </div>

      {/* Loading Overlay - Premium feel */}
      {loading && (
        <motion.div
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
          className="absolute inset-0 bg-cine-forest-deep z-50 flex flex-col items-center justify-center"
        >
          <div className="relative w-20 h-20">
            <PilaniSunOrbIcon size={32} className="animate-spin" />
          </div>
          <p className="mt-4 text-cine-ink-light text-sm tracking-widest uppercase">
            Loading Live Collection…
          </p>
        </motion.div>
      )}

      {/* Fallback when WebGL fails */}
      {webglFailed && (
        <div className="absolute inset-0 bg-cine-forest-deep flex flex-col items-center justify-center p-8">
          <p className="text-cine-ink-light text-center mb-4">
            WebGL not supported on this device.
          </p>
          <Link href="/our-story" className="bg-cine-gold text-cine-forest px-6 py-3 rounded-full hover:bg-cine-gold-light transition-colors">
            Explore Our Story Instead
          </Link>
        </div>
      )}
    </div>
  );
}
```

---

### 3. Add `prefers-reduced-motion` Support (Accessibility)

**File**: `src/app/globals.css`

```css
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
  
  .animate-spin,
  .animate-pulse,
  .animate-bounce {
    animation: none !important;
  }
  
  [class*="hover:scale"],
  [class*="scale-105"],
  [class*="scale-110"] {
    transform: none !important;
  }
}
```

---

## 🥈 P1 — HIGH PRIORITY (Next Sprint)

### 4. Product Card Premium Hover Effects (All 4 Product Pages)

**Problem**: Basic `hover:shadow-lg transition-shadow` feels basic  
**Solution**: Add depth + glow + price pulse

**File**: `src/components/ProductCard.tsx`

```tsx
import Image from "next/image";
import Link from "next/link";

interface ProductCardProps {
  id: string;
  name: string;
  price: number | string;
  description: string;
  image: string;
  slug: string;
}

export function ProductCard({ id, name, price, description, image, slug }: ProductCardProps) {
  return (
    <Link href={`/store/${slug}`}>
      <article
        className="border rounded-xl p-6 bg-white/80 backdrop-blur-sm transition-all duration-500 ease-[cubic-bezier(0.25,0.8,0.25,1)] group relative overflow-hidden"
        style={{
          willChange: "transform, opacity",
          boxShadow:
            "0 4px 6px -1px rgba(0,0,0,0.05), 0 2px 4px -1px rgba(0,0,0,0.03)",
        }}
      >
        {/* Premium hover overlay */}
        <div
          className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          style={{ background: "linear-gradient(135deg, rgba(32,78,54,0.05) 0%, rgba(201,92,60,0.03) 100%)" }}
        />

        {/* Product Image */}
        <Image
          src={image}
          alt={name}
          width={400}
          height={400}
          className="object-contain h-48 mb-4 transition-transform duration-500 group-hover:scale-105"
          style={{ willChange: "transform" }}
        />

        {/* Product Name */}
        <h3 className="text-xl font-semibold text-text-charcoal group-hover:text-terracotta transition-colors duration-300 mb-2">
          {name}
        </h3>

        {/* Product Description */}
        <p className="text-text-muted text-sm line-clamp-3 mb-4 group-hover:opacity-80 transition-opacity duration-300">
          {description}
        </p>

        {/* Price with Premium Pulse */}
        <div className="flex items-baseline gap-2">
          <span
            className="text-2xl font-bold text-terracotta group-hover:animate-pulse-2000 transition-all duration-300"
          >
            {price}
          </span>
        </div>

        {/* CTA Button - Premium feel */}
        <button
          className="mt-auto pt-4 text-xs font-bold uppercase tracking-wider text-terracotta hover:text-forest transition-colors duration-200"
        >
          Explore <span className="ml-1">→</span>
        </button>
      </article>
    </Link>
  );
}
```

**Key Upgrades**:
- ✅ `backdrop-blur-sm` for premium glass effect
- ✅ `cubic-bezier(0.25,0.8,0.25,1)` premium easing
- ✅ `group-hover:scale-105` on image
- ✅ `group-hover:text-terracotta` on name
- ✅ `group-hover:animate-pulse-2000` on price (subtle emphasis)
- ✅ `will-change` for GPU acceleration

---

### 5. Standardize Focus States (All Pages)

**Problem**: Inconsistent focus rings  
**Solution**: Add `focus:ring-2 focus:ring-terracotta` everywhere

**File**: `src/app/globals.css`

```css
/* Standard premium focus ring */
:where(button, a, input, select, textarea):focus-visible {
  outline: 3px solid rgba(201, 92, 60, 0.48);
  outline-offset: 3px;
}

/* Or Tailwind utility alternative */
.focus-ring-premium {
  @apply focus:outline-none focus:ring-2 focus:ring-[var(--accent-terracotta)] focus:ring-offset-2;
}
```

Apply to: all inputs, buttons, nav links, search inputs, form fields on:
- `/store`, `/search`, `/dashboard`, `/connect`, `/contact`, `/corporate`, `/essentials-club`, `/policies`

---

## 🥉 P2 — MEDIUM PRIORITY (Polish Phase)

### 6. Footer Connect Card Premium Animation

**Problem**: Static image link  
**Solution**: Add scale pulse on hover

**File**: `src/components/Footer.tsx`

```tsx
<a
  href="/connect-card.png"
  download
  className="text-terracotta underline transition-transform duration-300 group-hover:scale-105 group"
>
  <div className="flex items-center gap-2">
    <div className="animate-pulse">
      <Image
        src="/images/lado-organics/Ladologo.png"
        alt="Lado Organics Connect Card"
        width={32}
        height={32}
        className="h-6 w-6"
      />
    </div>
    <span className="ml-2">Download Connect Card</span>
  </div>
</a>
```

---

### 7. Navigation Icon Premium Effects

**Problem**: Basic hover color change  
**Solution**: Add scale + subtle glow

**File**: `src/components/Header.tsx` (or nav component)

```tsx
<Link
  href="/"
  className="flex items-center group"
  aria-label="Lado Organics Home"
>
  <Image
    src="/images/lado-organics/Ladologo.png"
    alt="Lado Organics"
    width={200}
    height={60}
    className="h-12 w-auto object-contain transition-transform duration-300 group-hover:scale-105 group-hover:shadow-xl"
    fetchPriority="high"
  />
</Link>

{/* Nav Items */}
<nav className="flex gap-6">
  {navItems.map((item) => (
    <a
      key={item.id}
      href={item.href}
      className="text-muted text-sm font-medium transition-all duration-300 group hover:text-terracotta hover:scale-105 relative"
    >
      {item.label}
      <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-terracotta transition-all duration-300 group-hover:w-full"></span>
    </a>
  ))}
</nav>
```

---

### 8. Section Entrance Animations (All Content Pages)

**Problem**: Pages load instantly but no entrance animation → feels flat  
**Solution**: Add `animate-fade-in` to all sections

**File**: Each page component (`/knowledge`, `/trace`, `/our-story`, `/connect`, `/contact`, `/corporate`, `/essentials-club`, `/policies`)

```tsx
import { motion } from "framer-motion";

// Section wrapper
<section
  className="my-12"
  initial={{ opacity: 0, y: 20 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.6, ease: [0.25, 0.8, 0.25, 1] }}
>
  {/* Section content */}
</section>

// Or with staggered children
<section
  initial={{ opacity: 0 }}
  animate={{ opacity: 1 }}
  transition={{ duration: 0.8 }}
>
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.4, delay: 0.1 }}
  >
    {/* Child element */}
  </motion.div>
</section>
```

---

### 9. CTA Button Premium Feel (All Pages)

**Problem**: Basic hover color change  
**Solution**: Add 3D lift effect + subtle shadow

**File**: `src/components/globals.css` or individual button components

```css
.btn-premium {
  @apply transition-all duration-300 ease-[cubic-bezier(0.25,0.8,0.25,1)];
  box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);
}

.btn-premium:hover {
  transform: translateY(-2px);
  box-shadow: 0 10px 25px rgba(0,0,0,0.15);
}

.btn-premium:active {
  transform: translateY(0);
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}
```

Apply to: All "Buy Now", "Add to Cart", "Learn More", "Contact Us" buttons across all pages.

---

## 📋 IMPLEMENTATION ROADMAP

| Priority | Task | File(s) | Estimated Time |
|----------|------|---------|----------------|
| **P0** | Home Page Logo Introduction | `CinematicHeroStage.tsx` | 1-2 hours |
| **P0** | Experience-3D Loading Fix | `Experience3D.tsx` | 1-2 hours |
| **P0** | `prefers-reduced-motion` CSS | `globals.css` | 30 min |
| **P1** | Product Card Premium Hover | `ProductCard.tsx` | 2-3 hours |
| **P1** | Standardize Focus States | `globals.css` + all pages | 2 hours |
| **P2** | Footer Connect Card Animation | `Footer.tsx` | 1 hour |
| **P2** | Nav Icon Premium Effects | `Header.tsx` | 1 hour |
| **P2** | Section Entrance Animations | All content pages | 3-4 hours |
| **P2** | CTA Button Premium Feel | All buttons | 2 hours |
| **P3** | 3D Farm WebGL Optimization | `InteractiveLivingFarm.tsx` | 3-4 hours |

**Total: 17-21 hours**

---

## ✅ QUICK WIN CHECKLIST

- [ ] Add logo intro animation to home page (`CinematicHeroStage.tsx`)
- [ ] Add `fetchPriority="high"` to logo `<Image>` components
- [ ] Fix Experience-3D loading state with fallback
- [ ] Add `prefers-reduced-motion` media query to `globals.css`
- [ ] Upgrade ProductCard with `group-hover:scale-105` + price pulse
- [ ] Add standard focus ring `:focus-visible` to all inputs
- [ ] Add `group-hover:scale-105` to footer connect card
- [ ] Add nav icon scale + shadow on hover
- [ ] Add `animate-fade-in` to section entrances on all content pages
- [ ] Add `btn-premium` class to all CTA buttons

---

## 💡 PREMIUM ANIMATION PRINCIPLES

| Principle | Rule | Example |
|-----------|------|---------|
| **Easing** | Never use `linear` — use `cubic-bezier(0.25,0.8,0.25,1)` | `ease-[cubic-bezier(0.25,0.8,0.25,1)]` |
| **Duration** | Hover: 200-300ms, Page load: 400-600ms, Complex: 800ms+ | `duration-300`, `duration-500` |
| **Transform** | Only animate `transform` + `opacity` for performance | `group-hover:scale-105`, `group-hover:opacity-80` |
| **GPU** | Add `will-change: transform, opacity` to animated elements | `style={{ willChange: 'transform, opacity' }}` |
| **Consistency** | Same easing + duration across all interactions | All pages use same `cubic-bezier` |
| **Reduced Motion** | Respect `prefers-reduced-motion` | `@media (prefers-reduced-motion: reduce)` |

---

## 🚀 NEXT STEPS

1. **Start with P0** — Home page logo intro + Experience-3D fix
2. **Then P1** — Product cards + focus states
3. **Then P2** — Footer, nav, sections, CTAs
4. **Test** — Run `npm run dev`, check DevTools Performance tab for animation lag
5. **Deploy** — Push to production

**No GitHub access needed** — implement in your own repo and push.

---

**Files in this workspace:**
- `LADO_MICROINTERACTION_AUDIT.md` — This complete guide
- `LADO_FIXES.md` — General bug fixes (earlier file)
- `LADO_LOGO_STANDARDIZATION.md` — Logo standardization guide
- `animation_audit.md` — Subagent's raw audit data

{% endraw %}
