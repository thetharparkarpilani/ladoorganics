# Lado Organics automated testing

## Commands

- `npm run test:website-unit` — deterministic unit tests for reusable domain and presentation helpers.
- `npm run test:customer-inputs` — checkout/customer field validation, including Indian mobile numbers, email, name, PIN code and address boundaries.
- `npm run test:route-inventory` — checks the tracked App Router inventory, page exports and API handler exports.
- `npm run test:all` — runs the new tests and the repository's existing deterministic/contract test scripts.
- `npm run test:db-migrations` — PostgreSQL migration/RLS integration suite; requires an isolated disposable `DATABASE_URL`.

## Current unit-test coverage

Customer-input tests cover valid/invalid Indian mobile formats (including +91, leading 0, spaces and hyphens), malformed/short/long phone values, Unicode names, email syntax and length, six-digit Indian PIN codes, required address fields, oversized values and markup/control characters. The shared validation helper is used by checkout order creation, customer profile updates, Bhunga stay booking requests, Gau Seva sponsorship requests (phone optional) and support tickets (phone optional). API handlers enforce validation independently of browser controls. Phone formatting checks do not prove number ownership; SMS verification is not enabled. Phone format checks do not verify number ownership; no SMS OTP is sent.

The initial native Node test suite covers connect-card context and URL generation, vCard formatting, post-auth redirect sanitization, community text and image URL sanitization, user-owned storage paths, external-anchor classification, original product image mapping, loyalty tier boundaries, locale completeness and motion design tokens.

The route inventory records all App Router page and route-handler source files found at the baseline commit. It is a completeness/structure guard, not a claim that every route has been exercised end-to-end.

## Safety

Tests must use synthetic identities and isolated test databases. Never send real email, WhatsApp, push notifications, payment requests, refunds or production writes from tests. External providers should be mocked. Do not point destructive integration tests at production Supabase.

## Known follow-up coverage

The first suite does not yet constitute full UI component, browser E2E, visual regression, physical-device, live OAuth-provider, payment-provider or production database testing. Add those as dedicated suites with safe test credentials and isolated environments. A passing build or route inventory must not be described as proof of zero bugs.
