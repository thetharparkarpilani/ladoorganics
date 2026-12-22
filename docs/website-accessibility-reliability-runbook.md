# Lado Organics Website Accessibility & Reliability Runbook

Canonical public origin: https://ladoorganics.in  
Hosting: Vercel  
Authoritative DNS provider: GoDaddy (external DNS)  
Canonical host policy: apex domain; www redirects permanently to apex.

## Operational safety rules

- Never replace the complete DNS zone with a template.
- Never change nameservers or apex/www records without recording the current zone and confirming Vercel's current domain configuration.
- Preserve all MX, SPF, DKIM, DMARC, ImprovMX and other mail-related records.
- Do not create wildcard DNS records unless a documented subdomain service requires them.
- Do not enable automatic DNS repair. DNS changes require owner approval and a rollback snapshot.
- Do not change production aliases, authentication callbacks, payment routes or Supabase settings as part of a routine uptime repair.

## Expected public entry points

| Input | Expected outcome |
|---|---|
| http://ladoorganics.in | HTTPS canonical apex |
| https://ladoorganics.in | 200 on canonical apex |
| http://www.ladoorganics.in | HTTPS canonical apex |
| https://www.ladoorganics.in | Permanent redirect to canonical apex |

All other supported public pages should resolve on the canonical origin. Unknown paths should return a genuine 404, not a soft 200.

## DNS inspection procedure

1. Export or screenshot the complete GoDaddy DNS zone before any change.
2. Record A, AAAA, CNAME, ALIAS/ANAME, TXT, MX, CAA, SRV and nameserver values.
3. Compare apex and www records against the current Vercel domain dashboard; use current Vercel recommendations, not stale values copied from old guides.
4. Verify MX and mail TXT records against ImprovMX's current instructions.
5. Query at least two public recursive resolvers and, where possible, the authoritative nameservers.
6. Wait for the existing TTL and verify from an independent network.
7. Keep a rollback copy and change only the specific record proven incorrect.

The current connected Vercel audit previously reported both apex and www as verified, no Vercel domain misconfiguration, and external DNS at GoDaddy. This is not proof that every ISP resolver has converged.

## Security verification

- HTTPS certificate is valid for apex and www.
- HTTP redirects to HTTPS.
- www redirects to apex using a permanent redirect.
- Check HSTS, content-type options, referrer policy, frame policy and permissions policy.
- Do not introduce a restrictive Content-Security-Policy until inline scripts, payment providers, analytics, Google sign-in and all required origins have been inventoried and tested.
- Never expose Supabase service-role keys, GitHub App private keys or payment secrets in browser bundles.

## SEO and crawlability

- Keep one canonical URL per indexable page.
- Sitemap must contain only canonical HTTPS URLs and valid public pages.
- robots.txt must not block public product/story pages or accidentally expose private admin routes.
- Validate title, description, language, viewport, structured data, image alternatives and internal links.
- Submit sitemap and inspect indexing in Google Search Console; CI cannot prove Google has indexed a page.
- Remove staging hostnames from canonical tags, sitemap and public structured data.

## Accessibility and device verification

Automated source checks are signals, not a WCAG conformance certification. Test with keyboard-only navigation, visible focus, screen readers, 200% zoom, reduced motion, contrast checks and real mobile devices. Verify menu, search, product detail, cart/checkout (if enabled), forms, WhatsApp links, Google sign-in and admin flows with test accounts.

## Performance

Track real-user Core Web Vitals (LCP, INP, CLS) in field data. Use lab measurements for repeatable comparisons. Set page-specific budgets after collecting a baseline; do not claim a page passes Core Web Vitals based only on server response time. Review image formats/sizes, font loading, JS bundles, caching, third-party scripts and mobile network performance.

## Monitoring and incident response

The GitHub Actions accessibility workflow performs read-only daily checks for DNS, redirect chains, TLS/headers, public routes, sitemap pages, mobile user-agent delivery, internal links, accessibility signals and basic response-size/latency budgets.

On failure:
1. Confirm from a second resolver/network before treating DNS as an outage.
2. Check Vercel deployment and domain status.
3. Check the most recent merged commit and deployment logs.
4. Determine whether the failure is DNS, TLS, redirect, application, data provider or third-party service.
5. Roll back only the identified bad deployment/configuration using the platform's supported rollback.
6. Re-run all monitors and document timestamps, evidence and resolution.

Monitoring does not have credentials to edit DNS, publish content, alter prices, refund orders, or deploy/rollback production automatically.

## Scope boundaries / remaining manual validation

The GitHub runner can validate public HTTP behavior and server-delivered HTML. It cannot fully validate:
- Google Search Console ownership/index coverage.
- Every ISP, captive portal, corporate proxy or mobile carrier.
- Visual behavior on every browser/device.
- Authenticated user journeys without provisioned test accounts and safe credentials.
- Live payment/refund behavior.
- Real-user Core Web Vitals without field telemetry.
- GoDaddy account state or mail routing unless separately connected and verified.

Record these as blocked/manual rather than marking them passed.
