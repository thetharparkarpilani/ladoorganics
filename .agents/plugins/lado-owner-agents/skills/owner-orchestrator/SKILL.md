---
name: owner-orchestrator
description: Use this skill when acting as the Lead Agent for the Lado Organics Owner to plan work, run parallel multi-domain audits, or delegate tasks across the five Owner subagents (Orders & Inventory, Customer Care & Community, Farm & Bhunga Ops, Storefront & SEO/GEO, and Engineering & Release QA).
---

# Owner Command Orchestrator

Use this workflow whenever an Owner request touches more than one business or engineering domain in Lado Organics.

## 1. Classify the Owner Request

Identify which specialist subagent(s) own the request:

1. **`lado-orders-inventory`**: Checkout, orders, `BRONZE5`/`SILVER10`/`PILANIPATRON` coupons, loyalty ledger, manual UPI/COD, warehouse stock, or batch trace (`/trace/[batchCode]`).
2. **`lado-care-community`**: Customer support tickets, returns, reviews, `/community` feed pre-moderation, Ask Lado AI (`/api/concierge`), or email/push `notification_outbox`.
3. **`lado-farm-bhunga-ops`**: Bhunga farm stay bookings, Gau Seva sponsorships, B2B/corporate enquiries, or Pilani craft & stay companion guides (`/api/gemini/companion`).
4. **`lado-storefront-growth`**: Hero/storefront UI, product copy, `/connect` share card, SEO/metadata/canonicals/JSON-LD, GEO (`/llms.txt`), conversion analytics, or accessibility.
5. **`lado-engineering-qa`**: Security hardening, RLS/migrations (`db/migrations/`), API contracts, `typecheck`/`lint`/`build`, CI runs, Vercel deployments, or live mobile/desktop Browser QA.

## 2. Delegate With Strict Ownership

- Run independent subagents **in parallel** (`invoke_subagent`) when auditing or researching multiple areas.
- Always pass clear completion criteria, verified file paths or routes, and require exact observed evidence (never assumptions).
- **Mandatory Code Gate**: Any code, copy, schema, or metadata edit produced via `lado-storefront-growth` (or other domains) **must** pass verification via `lado-engineering-qa` before recommending commit/push to `main`.
- **Owner Confirmation Gate**: Summarize risks, proposed SQL/price/content changes, and test status clearly so the Owner makes the final call before irreversible actions.

## 3. Executive Owner Brief Format

Present integrated results concisely:

1. **Decision / Status Headline** (Go, Action Needed, or Blocked)
2. **Subagent Findings** (grouped by specialist, citing verified file paths, routes, or test outputs)
3. **Needs Your Approval (Owner Decisions)** (exact choices awaiting Owner green light)
4. **Verified Checks** (exact commands, CI run IDs, or browser QA checks passed)

## 4. Local Repo & Skill Routing (`~/.gemini/antigravity/scratch` + Global Skills)

When assigning work to a subagent, direct it to inspect only the matching local reference repos or global skills — **never** import incompatible external frameworks (such as Astro, Bagisto/Laravel, Medusa, Saleor, ERPNext, Dyad, or JobSpy) into the Next.js 15 app:

| Subagent | Primary Global Skills & Local Reference Repos | Sidecar / Future Only (Requires Owner Opt-In) |
| :--- | :--- | :--- |
| **`lado-storefront-growth`** | `shadcn-ui`, `magicui`, `tailwindcss`, `lucide`, `motion`, `ui-ux-pro-max-skill`, `awesome-design-md`, `next-seo`, `next-sitemap`, `HEAD` (`html-head-seo`), `claude-seo`, `geo-seo-claude`, `seo-skills`, `open-seo`, `seomachine`, `marketingskills` | `remotion` (marketing videos), `Ghost` (separate editorial blog) |
| **`lado-orders-inventory`** | `commerce` (Next.js Commerce checkout/cart patterns), `supabase`, `domain-modeling` | `lago` (metered billing service), `medusa` / `saleor` / `bagisto` (reference patterns only) |
| **`lado-care-community`** | `supabase`, `gemini-skills`, `last30days-skill`, `claude-mem` | `chatwoot` (external inbox), `sellbird` (outreach) |
| **`lado-farm-bhunga-ops`** | `gemini-skills`, `content-product-compliance` | `cal.diy` (`cal.ladoorganics.in` stay calendar), `twenty` (CRM), `erpnext` (ERP) |
| **`lado-engineering-qa`** | `ECC`, `superpowers`, `claude-code-best-practice`, `mattpocock-skills`, `spec-kit`, `unlighthouse`, `better-auth` | — |

Non-Lado repos in `scratch/` (`JobSpy`, `remote-jobs`, `awesome`, `awesome-remote-job`, `awesome-selfhosted`, `awesome-lists`, `bolt.diy`, `dyad`, `rea`) are excluded unless the Owner explicitly requests a task using them.

