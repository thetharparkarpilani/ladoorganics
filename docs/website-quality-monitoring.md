# Lado Organics website quality monitoring

## What runs

The scheduled GitHub Actions workflow checks the public production origin and must not mutate DNS, Vercel settings, email routing, production data, or customer records.

- Domain checks: DNS resolution through runner, Google Public DNS and Cloudflare DNS; apex/www redirect chains; HTTPS and security headers; health, robots and sitemap endpoints.
- Site journeys: sitemap URL status, desktop/mobile user-agent delivery, title/viewport/canonical metadata, and discovered internal links.
- HTML audit: page size and response-time budgets, document language, landmarks, image alt attributes, form labels and heading structure.
- Real-browser audit: Chromium at 320, 390, 768, 1024 and 1440 CSS-pixel widths on core pages, plus mobile/desktop coverage of sitemap routes; horizontal overflow, runtime errors, responsive metadata, title/H1/main landmarks, axe-core WCAG 2.0/2.1 A/AA checks, FCP/LCP/CLS and long-task observations.

## Threshold interpretation

Critical and serious axe violations, broken pages, missing viewport/title, and horizontal overflow fail the browser audit. Moderate/minor accessibility findings and performance budget overruns are warnings initially, because production traffic, cache state, geography and third-party services affect lab measurements. FCP target is 3 seconds, LCP target is 4 seconds, and CLS above 0.25 is flagged. These are lab observations, not field Core Web Vitals or a Google ranking guarantee.

## Monitoring and recovery

Runs on pull requests, daily at 02:17 UTC, and manual dispatch. A failed run is diagnostic evidence requiring review. The workflow deliberately does not auto-edit DNS, purge caches, change environment variables, roll back releases, or deploy code: those actions can interrupt the live store, authentication, checkout, or email. Recovery is limited to repeatable checks and evidence; any production mutation requires a separately reviewed and approved change.

## Scope and limitations

User-agent emulation is not a substitute for testing every physical device, browser version, ISP, assistive technology, or low-bandwidth connection. Chromium is the automated baseline; Safari/WebKit and Firefox manual/CI coverage can be added in a later phase. Lab FCP/LCP/CLS are not CrUX field data. Google Search Console ownership, indexing, crawl stats and search performance must be verified in the Search Console account; repository code cannot guarantee indexing.
