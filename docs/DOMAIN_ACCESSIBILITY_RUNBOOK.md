# Lado Organics domain accessibility runbook

## Canonical address

The only canonical public origin is **https://ladoorganics.in**. The following four customer entry points must resolve to the same HTTPS origin:

- http://ladoorganics.in
- https://ladoorganics.in
- http://www.ladoorganics.in
- https://www.ladoorganics.in

The Vercel project must keep both custom domains attached to the production project, with `www.ladoorganics.in` permanently redirecting to `ladoorganics.in`. Vercel owns HTTP-to-HTTPS edge handling for the attached custom domains.

## Automated monitoring

Run `npm run check:domain-accessibility` to check:

- IPv4 DNS resolution for the apex and www hostnames through the runner, Google Public DNS, and Cloudflare DNS (and report IPv6 if published).
- Redirect chains for all four entry points, with a five-hop ceiling.
- A final HTTP 200 at the canonical HTTPS homepage.
- HTTP 200 responses from the homepage, store, story, knowledge, contact, 3D experience, robots, sitemap, and health routes.
- Homepage security headers, canonical sitemap advertisement, and absence of the staging hostname from the sitemap.
- The health endpoint's expected service identity.

GitHub Actions runs this check daily and supports manual execution from the Actions tab. The monitor is read-only: it never edits DNS, Vercel settings, GitHub content, email routing, or customer data.

## DNS ownership and safe changes

The domain's authoritative nameservers are currently GoDaddy (`ns53.domaincontrol.com` and `ns54.domaincontrol.com`). DNS is external to Vercel. The apex A record observed in Vercel's domain configuration is `216.198.79.1`, and Vercel currently reports the domain as not misconfigured.

Before any DNS edit, inspect the complete authoritative zone and preserve all existing mail and verification records. In particular, do not remove or replace MX, SPF, DKIM, DMARC, domain-verification TXT, or nameserver records. Lado's `contact@ladoorganics.in` forwarding depends on the mail configuration remaining intact. Do not create a second apex A record or replace the www record based on generic examples; use the exact current Vercel domain instructions and confirm the registrar's active zone first.

## Incident triage

1. Run the domain monitor and save the failing hostname, DNS result, redirect chain, and HTTP status.
2. Compare the same hostname using a second resolver/network. A single local failure may be a resolver or browser cache issue.
3. If DNS fails, inspect GoDaddy's authoritative zone and delegation before touching records.
4. If DNS resolves but HTTPS fails, inspect Vercel domain verification and certificate status.
5. If HTTPS works but redirects fail, inspect the Vercel project domain redirect configuration. Keep apex as canonical.
6. If the homepage works but a public route fails, inspect the Next.js route and deployment logs.
7. Make one scoped change at a time, rerun the monitor, and keep the previous DNS values for rollback.

## What this monitor does not prove

A passing check is evidence from the GitHub Actions runner at that time. It does not guarantee availability from every ISP, country, browser, device, DNS cache, or Vercel edge location. It does not test Google indexing, Search Console ownership, conversion tracking, checkout, OAuth, or authenticated admin journeys. Those require separate platform and browser checks.
