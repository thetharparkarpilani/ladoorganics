# Lado Organics automated testing

## Commands

- `npm run test:website-unit` — deterministic unit tests for reusable domain and presentation helpers.
- `npm run test:customer-inputs` — checkout/customer field validation, including Indian mobile numbers, email, name, PIN code and address boundaries.
- `npm run test:route-inventory` — checks the tracked App Router inventory, page exports and API handler exports.
- `npm run test:google-reviews-ordering` — verifies India-local delivery-date boundaries, persisted idempotent dates, and survey eligibility for confirmed orders only.
- `npm run test:website-e2e` — Chromium browser coverage for every inventoried page, every exported API method, anonymous security boundaries and core customer journeys.
- Before running the browser suite locally, install its pinned runner and browser: `npm install --no-save --package-lock=false @playwright/test@1.66.1 @axe-core/playwright@4.11.0` followed by `npx playwright install --with-deps chromium firefox webkit`.
- `npm run test:full-site` — runs all deterministic suites followed by the full browser/API suite.
- `npm run test:all` — runs the new tests and the repository's existing deterministic/contract test scripts.
- `npm run test:db-migrations` — PostgreSQL migration/RLS integration suite; requires an isolated disposable `DATABASE_URL`.

## Current unit-test coverage

Customer-input tests cover valid/invalid Indian mobile formats (including +91, leading 0, spaces and hyphens), malformed/short/long phone values, Unicode names, email syntax and length, six-digit Indian PIN codes, required address fields, oversized values and markup/control characters. The shared validation helper is used by checkout order creation, customer profile updates, Bhunga stay booking requests, Gau Seva sponsorship requests (phone optional) and support tickets (phone optional). API handlers enforce validation independently of browser controls. Phone formatting checks do not prove number ownership; SMS verification is not enabled. Phone format checks do not verify number ownership; no SMS OTP is sent.

The initial native Node test suite covers connect-card context and URL generation, vCard formatting, post-auth redirect sanitization, community text and image URL sanitization, user-owned storage paths, external-anchor classification, original product image mapping, loyalty tier boundaries, locale completeness and motion design tokens.

The route inventory records all App Router page and route-handler source files found at the baseline commit. The Playwright suite now opens every inventoried page and exercises every exported API method using unauthenticated/invalid synthetic requests. This is broad runtime smoke and security-boundary coverage; it is not a substitute for authenticated fixture-driven business lifecycle tests. See TESTING_ROADMAP.md for the full coverage matrix and remaining gaps.

## Safety

Tests must use synthetic identities and isolated test databases. Never send real email, WhatsApp, push notifications, payment requests, refunds or production writes from tests. External providers should be mocked. Do not point destructive integration tests at production Supabase.

## Known follow-up coverage

Authenticated customer/admin journeys, live OAuth and payment sandbox tests, visual regression, accessibility automation, cross-browser/physical-device coverage and load testing remain separate follow-up layers. They require dedicated test identities, seeded isolated fixtures and provider sandbox credentials. A passing build or route inventory must not be described as proof of zero bugs.
