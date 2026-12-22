---
name: performance-accessibility-audit
description: Run evidence-based whole-site performance, accessibility, responsive and real-browser audits for Lado Organics.
---

# Performance and Accessibility Audit

## Procedure
1. Enumerate public routes from sitemap and app routing. Include key customer journeys and admin flows where safe test access exists.
2. Test representative mobile, tablet and desktop viewports. Check horizontal overflow, tap target size, readable type, focus order and sticky overlays.
3. Validate semantic landmarks, heading hierarchy, labels, accessible names, keyboard operation, visible focus, contrast and reduced-motion behaviour.
4. Run automated accessibility checks but manually inspect dynamic widgets, menus, dialogs, validation and screen-reader naming.
5. Measure Core Web Vitals/lab metrics on representative pages: LCP, CLS, INP where field data exists, plus FCP/TBT as lab diagnostics.
6. Inspect image sizes, responsive sources, font strategy, client bundle, third-party scripts, caching and server response.
7. Review loading, empty, error, offline and retry states. Ensure service workers do not serve stale or private data.
8. Check browser console, failed requests, hydration warnings, uncaught exceptions and layout shifts.
9. Repeat tests after fixes and compare exact same routes/viewports/build.
10. Report the test tool/version, environment, routes, sample sizes, exact results and untested areas.

## Guardrails
Never report Lighthouse or WCAG compliance from an unexecuted scan. Automated tools do not prove full accessibility. Do not modify production DNS, hosting or security configuration during an audit.

## Reference projects
Audit ideas reviewed from Unlighthouse, Astro and the Lado project's own browser/performance checks.
