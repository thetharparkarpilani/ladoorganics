# Lado Organics Skill Library — ChatGPT/Codex export

The canonical source for all reusable skills is `.agents/skills/<skill-name>/SKILL.md`. Each folder follows the portable Agent Skills format.

## Generate ChatGPT upload ZIPs

From the repository root, run:

```bash
python scripts/export-chatgpt-skills.py
```

This creates one ZIP per skill in `dist/chatgpt-skills/` plus a master ZIP containing those individual ZIPs. **Upload each individual skill ZIP separately** in ChatGPT; the master ZIP is a transport bundle, not a single multi-skill install.

To export one skill only:

```bash
python scripts/export-chatgpt-skills.py --skill spec-driven-development
```

## Upload in ChatGPT

1. Open ChatGPT and look for **Plugins → Skills → Add/Create → Upload from your computer**.
2. Upload one generated skill ZIP at a time.
3. Review the skill scan and install flow.
4. Test the installed skill in a new conversation.

OpenAI's Help Center currently describes Skills as available to eligible Business, Enterprise, Healthcare and Edu users, subject to workspace settings. The public pricing page may present availability differently across product surfaces. Check whether the Skills tab and upload option appear in your signed-in account; this repository cannot enable account features or install skills into the model itself.

## Install order

Start with `spec-driven-development`, `agent-memory-codebase-intelligence`, `ui-design-system-motion`, `identity-authorization-review`, `seo-geo-content-research`, `marketing-growth-analytics`, `commerce-architecture-operations`, `customer-support-crm-sales`, `billing-pricing-revenue-ops`, `research-market-intelligence`, `video-motion-content`, `performance-accessibility-audit`, `integration-ai-cost-governance`, and `reverse-engineering-feature-parity`.

The eight original Lado-specific skills are included automatically by the exporter.

## Safety

Skills provide instructions; they do not grant access to GitHub, Supabase, Vercel, customer data or external accounts. Connected apps still require authorization. Sending, publishing, purchasing, refunds, stock/price changes, production deployment and destructive migrations remain approval-gated.
