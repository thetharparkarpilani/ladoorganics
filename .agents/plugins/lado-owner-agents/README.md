# Lado Organics Owner & Subagents (`lado-owner-agents`)

Workspace plugin defining the **Owner-first multi-agent command structure** for Lado Organics (`Pilani, Rajasthan`).

## Open as Active Workspace

1. Open folder `C:\Users\aksai\.gemini\antigravity\scratch\ladoorganics` in Antigravity so workspace discovery activates `.agents/plugins/lado-owner-agents/`.
2. The always-on rule in `rules/AGENTS.md` enforces your authority as **Sole Owner** over pricing, refunds, stock, moderation, roles, migrations, DNS, and production deployments.

## Team Structure

- **Lead Orchestrator (`owner-orchestrator` skill + `rules/AGENTS.md`)**: Coordinates work under your Owner directives.
- **5 Specialist Subagents (`agents/*.md`)**:
  - `lado-orders-inventory` — Checkout, coupons, loyalty ledger, inventory opening balance, and `/trace/[batchCode]` batch traceability
  - `lado-care-community` — Support tickets, pre-moderated community feed, Ask Lado AI concierge, and `notification_outbox` email/push queue
  - `lado-farm-bhunga-ops` — Deep Work Bhunga Stays, Gau Seva sponsorships, corporate/B2B enquiries, and Pilani Kitchen & Farm Companion
  - `lado-storefront-growth` — Brand copy, `/store` & `/knowledge` conversion UX, Connect Card, SEO/JSON-LD, `/llms.txt` GEO, and analytics
  - `lado-engineering-qa` — TypeScript, ESLint, security & DB migrations, Next.js builds, GitHub CI, Vercel deployments, and live browser QA

## Local Reference Repos & Skills

`skills/owner-orchestrator/SKILL.md` maps your local cloned GitHub repos (`shadcn-ui`, `magicui`, `motion`, `commerce`, `supabase`, `next-seo`, `next-sitemap`, `claude-seo`, `geo-seo-claude`, `marketingskills`, `unlighthouse`, `ECC`, `superpowers`, `gemini-skills`, etc.) directly to each specialist subagent while keeping non-Next.js stacks isolated as optional sidecars.

