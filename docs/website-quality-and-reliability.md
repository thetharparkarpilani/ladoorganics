# Website performance, accessibility, browser compatibility and reliability

This release adds measurable quality gates around the public customer journeys without changing DNS, pricing, checkout behavior, customer data, or production infrastructure.

## Real browser compatibility

`scripts/check-browser-compatibility.mjs` runs the home, store, story and contact routes in Chromium, Firefox and WebKit at desktop and mobile viewport sizes. It checks successful navigation, document titles, viewport metadata, main landmarks, runtime exceptions and horizontal overflow. Runtime exceptions and failed route responses fail the job; overflow and missing landmarks are warnings for triage.

The GitHub Actions workflow installs Playwright as an isolated CI-only dependency; it does not add browser automation packages to the production application bundle or modify the lockfile.

## Lighthouse quality budgets

`.lighthouserc.cjs` collects three Lighthouse samples for the home, store and story pages and preserves reports as a workflow artifact. Accessibility and SEO are enforced at 0.90. Performance and best-practice thresholds initially warn rather than block while a stable baseline is established. Review the three-run report before tightening budgets.

Lighthouse measures lab conditions. It does not replace field Core Web Vitals (CrUX/RUM) or tests on physical devices and real mobile networks.

## Automated monitoring and incident handling

The workflow runs for pull requests, daily and manually. If browser or Lighthouse checks fail, it creates or comments on one deduplicated GitHub issue. The alert contains the workflow run link and does not attempt unsafe automatic production changes.

Existing domain, sitemap, accessibility-signal and performance-budget monitors remain in place. The monitor does not alter GoDaddy DNS, Vercel domains, Supabase, email routing, prices, stock, or customer records.

## SEO and accessibility coverage

The existing route/sitemap checks continue to verify canonical origin, titles, viewport metadata, noindex signals, public sitemap routes and internal links. HTML checks inspect document language, main landmark, description metadata, image alt attributes, form labels and heading structure. Lighthouse adds browser-rendered accessibility and SEO audits.

## What this does not claim

- User-agent simulation is not the same as testing every physical phone, browser version, ISP or network.
- Lighthouse lab scores are not field Core Web Vitals.
- Automated issue creation is alerting and triage, not self-healing production infrastructure.
- A passing audit is evidence for the tested routes and time window, not a guarantee that every customer journey is defect-free.
