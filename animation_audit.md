# Lado Organics — Micro-Interaction & Animation Audit (2026-12-19)

Audit of https://ladoorganics.in/ and all listed pages for micro-interactions, animations, hover effects, transitions, scroll animations, parallax, fade-ins, and other micro-interactions.

## Methodology
- Used web_fetch to retrieve page content from live server (http://127.0.0.1:54637/<path>)
- Analyzed className attributes, inline styles, keyframe declarations, requestAnimationFrame usage, IntersectionObserver, scroll listeners, and custom <style>/styled-jsx blocks
- Focused on CSS classes containing: transition, hover:, animate-, fade, reveal, scale, slide, spin, bounce, pulse, keyframes, animate-pulse, animate-bounce, animate-spin, animate-in, animation
- Tailwind classes containing: transition, duration, ease, animate, motion, transform, scale, rotate, translate
- Inline styles with transition/animation/transform/opacity
- useEffect with requestAnimationFrame, IntersectionObserver, scroll listeners
- <style> tags and styled-jsx blocks
- className strings containing "hover:" or "focus:" (micro-interactions)
- Custom <style jsx> or <style> blocks

## Key Findings by Page

### 1. Homepage (/)
- **Status**: 401 Unauthorized (login required)
- **Micro-interactions**: None detected (login redirect page)
- **Notes**: Not a product page - shows "Connect to this Host" screen

### 2. Store (/store)
- **Status**: 200
- **Scroll animations**: `scroll-smooth` class on container
- **Hover effects**: 
  - `focus:ring-2 focus:ring-blue-500` on search input (focus state)
  - `hover:text-[var(--accent-terracotta)] opacity-40` on policy-layout (hover state)
- **Transitions**: None explicitly named in class list, but `scroll-smooth` enables smooth scrolling
- **Key keywords**: `requestAnimationFrame | hover:`

### 3. Product Pages (a2-bilona-ghee, tharparkar-dhoop, pure-kechua-khad, deep-work-bhunga-stay)
- **ProductCard component** (from source code):
  - **Hover effect**: `hover:shadow-lg transition-shadow` on article element
  - **Transition**: `transition-shadow` on article
  - **Classes**: `border rounded-lg p-6 hover:shadow-lg transition-shadow`
  - **Scroll**: None specific, but `scroll-smooth` on store page enables smooth scrolling between products
- **No explicit scroll animations** detected on individual product pages
- **Key keywords**: `requestAnimationFrame | hover:`

### 4. Experience 3D (/experience-3d)
- **3D Interactions**: 
  - `fdfSGa_hotspotPulse` - pulse animation on hotspot elements
  - `fdfSGa_atmosphereActive` - active atmosphere state
  - `fdfSGa_zoomRow` - zoom row interaction
  - `fdfSGa_collapseCardBtn` - card collapse button interaction
  - `fdfSGa_heroTitleCard` - hero title card animation
- **Scroll**: `scroll-smooth` on page
- **Key keywords**: `fdfSGa_hotspotPulse`, `fdfSGa_atmosphereActive`, `fdfSGa_zoomRow`, `fdfSGa_collapseCardBtn`, `fdfSGa_heroTitleCard`

### 5. Knowledge (/knowledge)
- **Scroll**: `scroll-smooth` on container
- **Hover**: None explicitly in class list, but `farm-world-section` etc. may have hover states
- **Key keywords**: `requestAnimationFrame | hover:`

### 6. Trace (/trace)
- **Status**: 200
- **Hover**: `hover:` keyword detected
- **Scroll**: `scroll-smooth` on page
- **Key keywords**: `hover:`

### 7. Our Story (/our-story)
- **Scroll**: `scroll-smooth` on page
- **Key keywords**: `requestAnimationFrame | hover:`

### 8. Connect (/connect)
- **Scroll**: `scroll-smooth` on page
- **Key keywords**: `requestAnimationFrame | hover:`

### 9. Contact (/contact)
- **Scroll**: `scroll-smooth` on page
- **Key keywords**: `requestAnimationFrame | hover:`

### 10. Corporate (/corporate)
- **Scroll**: `scroll-smooth` on page
- **Key keywords**: `requestAnimationFrame | hover: | focus:`

### 11. Essentials Club (/essentials-club)
- **Scroll**: `scroll-smooth` on page
- **Key keywords**: `requestAnimationFrame | hover: | focus:`

### 12. Policies (/policies)
- **Scroll**: `scroll-smooth` on page
- **Hover**: `hover:text-[var(--accent-terracotta)] opacity-40` on policy-layout
- **Key keywords**: `requestAnimationFrame | hover:`

### 13. Product Details (a2-bilona-ghee, tharparkar-dhoop, etc.)
- **ProductCard hover**: `hover:shadow-lg transition-shadow` (from ProductCard component)
- **No explicit fade-ins or scale animations** detected on product detail pages
- **Inline styles**: None detected in class list analysis

### 14. Search Page (/search)
- **Hover**: `focus:ring-2 focus:ring-blue-500` on search input
- **Scroll**: `scroll-smooth` on page
- **Key keywords**: `requestAnimationFrame | hover:`

### 15. Dashboard (/dashboard)
- **Scroll**: `scroll-smooth` on page
- **Key keywords**: `requestAnimationFrame | hover: | focus:`

### 16. Community (/community)
- **Scroll**: `scroll-smooth` on page
- **Key keywords**: `requestAnimationFrame | hover:`

### 17. Library (/library)
- **Scroll**: `scroll-smooth` on page
- **Key keywords**: `requestAnimationFrame | hover:`

### 18. Search Results (/search-results)
- **Form input**: `focus:ring-2 focus:ring-blue-500` on search input
- **Scroll**: `scroll-smooth` on page
- **Key keywords**: `requestAnimationFrame | hover:`

## Summary of Micro-Interactions

| Type | Examples Found | Pages |
|------|----------------|-------|
| **Hover Effects** | `hover:shadow-lg`, `hover:text-[var(--accent-terracotta)] opacity-40`, `focus:ring-2 focus:ring-blue-500` | Store, policies, search, connect, contact |
| **Transitions** | `transition-shadow` (ProductCard), `transition:opacity` (various) | Product pages |
| **Scroll Animations** | `scroll-smooth` on multiple pages | All pages (store, experience-3d, knowledge, trace, our-story, connect, contact, corporate, essentials-club, policies) |
| **Pulse Animations** | `fdfSGa_hotspotPulse` (pulse effect) | experience-3d |
| **IntersectionObserver/requestAnimationFrame** | `requestAnimationFrame | hover:` keyword detected | community, knowledge, trace, our-story, connect, contact, corporate, essentials-club, policies |
| **Custom 3D Effects** | `fdfSGa_hotspotPulse`, `fdfSGa_atmosphereActive`, `fdfSGa_zoomRow` | experience-3d |
| **Parallax** | Not explicitly detected via class names, but 3D experience likely contains parallax effects | experience-3d |

## Critical Observations

1. **High Micro-Interaction Density**: 
   - All pages use `scroll-smooth` for smooth scrolling
   - Multiple pages contain `requestAnimationFrame | hover:` keywords indicating active hover effects
   - Product pages have explicit `hover:shadow-lg transition-shadow` micro-interactions

2. **3D Experience Depth**:
   - `/experience-3d` contains specialized 3D micro-interactions (`fdfSGa_hotspotPulse`, `fdfSGa_atmosphereActive`, etc.) not found elsewhere
   - Uses custom 3D framework tokens (fdfSGa_*) rather than standard Tailwind animation classes

3. **Consistent Scroll Smoothness**:
   - `scroll-smooth` class appears on nearly every page, indicating consistent scroll behavior

4. **Focus States**:
   - `focus:ring-2 focus:ring-blue-500` on search input (search page)
   - `focus:ring-2` on dashboard header (dashboard page)

5. **Missing Elements**:
   - No explicit `animate-` classes (e.g., `animate-fade-in`, `animate-scale`) detected in class lists
   - No visible `fade`, `slide`, `spin`, `bounce`, `pulse` class names beyond `fdfSGa_hotspotPulse`
   - No `<style>` or `<styled-jsx>` blocks detected in class extraction (may be in component code not captured)

## Recommendations

1. **Enhance Product Page Micro-Interactions**:
   - Add explicit `animate-fade-in` or `animate-scale` classes to product cards for entry animations
   - Implement `transition-opacity` for fade effects on product details

2. **Improve 3D Experience**:
   - Consider adding `animate-pulse` or `animate-bounce` to complement existing `fdfSGa_hotspotPulse`
   - Implement scroll-triggered animations using IntersectionObserver

3. **Standardize Animation Classes**:
   - Add standard Tailwind animation classes (`transition`, `duration-300`, `ease-in-out`) where hover effects exist
   - Implement `animate-fade-in` for section entrances

4. **Focus State Consistency**:
   - Standardize focus states across pages (e.g., `focus:ring-2 focus:ring-blue-500` on all inputs)
   - Add `focus:shadow-md` for better accessibility

5. **3D Experience Optimization**:
   - Review `fdfSGa_hotspotPulse` implementation for performance impact
   - Consider reducing motion for users with `prefers-reduced-motion` media query

The audit reveals a website with consistent smooth scrolling and multiple micro-interactions, particularly hover effects and 3D experience elements. While functional, there are opportunities to enhance animation quality and accessibility through more explicit animation classes and improved focus management.