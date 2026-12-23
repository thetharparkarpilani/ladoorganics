# Lado Organics full-website test strategy

## Objective

Test the website as a working commerce and operations product, not merely as a collection of source files. The suite combines deterministic unit tests, database/RLS integration tests, HTTP/API contract tests, Chromium browser journeys, axe-core accessibility scans, synthetic concurrency checks, and Chromium/Firefox/WebKit smoke coverage. Tests use synthetic identities and an isolated local app server; they must never trigger real customer communication, payment capture, refunds, production writes or production database mutations.

## Coverage map

| Product area | Required behaviour | Automated coverage |
|---|---|---|
| Public shell and navigation | Home, global navigation, footer, canonical route rendering | Browser smoke for every inventoried App Router page |
| Store and catalogue | Catalogue fallback, search, category filters, empty states, sort controls | Browser interaction tests + API handler checks |
| Product details and traceability | Dynamic product and batch routes, missing-record states | Dynamic route smoke tests; expand with seeded fixture tests |
| Cart and checkout | Cart persistence, quantity limits, required fields, invalid customer data, order success/error | Browser checkout journey + live API validation |
| Authentication | Google sign-in setup failure, callback routes, session boundaries, redirect safety | Browser auth setup test + existing redirect unit tests + API security tests |
| Customer dashboard | Anonymous access blocked, account data not leaked | Browser and API tests |
| Community | Anonymous access boundaries, post/comment/like/review/upload routes | API method smoke/security tests; add authenticated seeded journey |
| Farm stays and Gau Seva | Booking/sponsorship endpoints, invalid payload handling | API runtime tests + domain validation tests |
| Support and waitlist | Invalid and unauthenticated requests fail safely | API runtime tests; add delivery-provider sandbox tests when configured |
| Payments | Gateway disabled behaviour and webhook HMAC boundaries | Payment API negative tests plus valid/invalid/malformed HMAC unit tests; database event processing and signed provider sandbox tests remain separate |
| Admin workspace | Anonymous users cannot access staff records or admin APIs | Browser admin boundary + every admin API handler unauthenticated |
| Admin modules | Orders, customers, inventory, bookings, support, staff, content, analytics, agents, automations | Existing admin/agent contracts + pure exhaustive RBAC matrix for all eight roles and nine capabilities; authenticated API mutation tests still required |
| Database | Migrations, constraints, RLS, role access | Isolated PostgreSQL migration/RLS CI suite |
| AI and deterministic agents | Retrieval, routing, token-safe rules, control plane and safe operations | Existing deterministic AI/agent contract suites |
| Responsive UX | Key journeys at mobile viewport; no horizontal overflow | Chromium mobile viewport journey plus cross-browser responsive smoke in Chromium, Firefox and WebKit |
| Accessibility | WCAG 2.1 A/AA axe-core scan; zero critical violations on key public routes | CI axe-core scans of home, store, login, checkout and contact |
| Browser compatibility | Core rendering, navigation and mobile width across browser engines | Chromium, Firefox and WebKit smoke suite |
| Resilience | Public health and anonymous privilege boundaries under concurrent synthetic requests | 40 concurrent health probes and 30 concurrent anonymous protected-route probes |
| Build and static quality | TypeScript, lint, production build | Required CI checks |

## Commands

- npm run test:website-unit — deterministic domain/helper unit tests.
- npm run test:customer-inputs — detailed customer-input boundary tests.
- npm run test:admin-capabilities — exhaustive staff-role/capability matrix.
- npm run test:razorpay-signature — raw-body HMAC signature acceptance and rejection boundaries.
- npm run test:route-inventory — detects missing or malformed App Router entries.
- npm run test:website-e2e — runs the full Chromium page, API and customer-journey suite against the production build.
- npm run test:all — all deterministic unit/contract suites.
- npm run test:full-site — deterministic suites followed by browser/API E2E.
- npm run test:db-migrations — isolated PostgreSQL migration/RLS integration suite.

The CI browser job installs pinned Playwright and axe-core packages plus Chromium, Firefox and WebKit after the production build. The Chromium suite includes axe-core critical-violation scans and synthetic concurrency probes. A separate cross-browser suite exercises core pages and mobile layout in all three engines. Browser traces, screenshots and the HTML report are retained as workflow artifacts on failure.

## Important coverage boundaries

A route smoke test proves that a route responds safely to the tested request; it does not prove every valid business workflow or role-specific outcome. A route inventory proves source completeness, not runtime behaviour. This phase exercises every inventoried page and every exported API method with unauthenticated/invalid requests, plus key public customer journeys. The following still need dedicated isolated fixtures or provider sandboxes before they can be called fully covered:

1. Authenticated customer journeys with synthetic Supabase users and seeded database fixtures.
2. Admin role/capability matrix for every staff role and each admin mutation.
3. Complete order lifecycle, stock reservation, idempotency/retry and notification outbox processing.
4. Razorpay test-mode order creation, database-backed captured/failed webhook processing, replay/idempotency, amount mismatch audit and refund reconciliation (raw-body HMAC signature validation is now unit-tested).
5. Google OAuth end-to-end in a dedicated test Supabase project.
6. Community media upload, moderation, ownership and storage policy integration.
7. Visual regression comparison (baseline screenshot approval and drift thresholds); axe-core scans currently cover critical violations only on five public routes.
8. Real iOS/Android physical-device testing and broader browser-specific functional coverage beyond the smoke journeys.
9. Production-like load, sustained concurrency, rate-limit saturation and recovery testing; current synthetic burst checks are a small CI baseline.
10. Scheduled synthetic production monitoring that uses read-only probes only.

Do not run destructive or write-capable tests against production. Do not send real emails, WhatsApp messages, push notifications, SMS or payments from CI. Keep secrets out of test reports and artifacts.
