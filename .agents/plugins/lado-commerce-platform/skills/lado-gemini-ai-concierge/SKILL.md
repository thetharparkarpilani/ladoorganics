---
name: lado-gemini-ai-concierge
description: Use when building, tuning, debugging, or benchmarking Ask Lado AI concierge, Gemini Ritual & Kitchen Companion, retrieval grounding, or AI latency and fallbacks.
---

# Lado Organics Gemini AI & Concierge

Distilled for Lado Organics from `gemini-skills`, `omniroute`, `claude-mem`, and `last30days-skill`.

## Key Project Surfaces
- Chat concierge & retrieval: `src/app/api/concierge/route.ts`, `src/lib/lado-ai-retrieval.ts`, `src/app/api/concierge/orders/route.ts`
- Knowledge companion: `src/app/api/gemini/companion/route.ts`, `src/app/knowledge/page.tsx`
- Admin knowledge curation & benchmark: `src/app/admin/ai-knowledge/page.tsx`, `scripts/test-lado-ai-retrieval.mjs`

## Core Patterns
1. **SDK Timeouts & Fast Fallbacks (`gemini-skills`):**
   - Pass explicit `RequestOptions` timeouts (`timeout_ms`) per Gemini API call and disable redundant SDK retries so Vercel serverless functions (`maxDuration = 60`) never stall until a 30s/60s gateway timeout.
   - Keep a fast fallback model chain (`gemini-4-hydrogen` with minimal/low thinking -> fast flash-lite fallback -> deterministic keyword-matched retrieval fallback) so customers always receive a grounded reply.
2. **Product & Fact Grounding:**
   - In `/api/gemini/companion`, always lock `pairedProductSlug` to the caller's selected `fallbackSlug` (e.g., `tharparkar-dhoop`) rather than letting model output drift back to a default SKU (`a2-bilona-ghee`).
   - Ground answers strictly in verified `ai_knowledge` and catalog records; never fabricate lab numbers, prices, stock, or delivery promises.
3. **Safety & Abuse Guardrails:** Keep shared rate limiting active on `/api/concierge` and `/api/gemini/companion`, sanitize user input against prompt injection, and scope `/api/concierge/orders` strictly to verified customer sessions.

## Verification Checklist
- Run `npm run test:lado-ai` (must remain at `120/120` retrieval accuracy, `26/26` Hindi/Devanagari phrasing checks, and `15` topic checks).
- Test `/api/gemini/companion` on `/knowledge` with a non-default SKU like `tharparkar-dhoop` and confirm `View Product` targets `/store/tharparkar-dhoop`.
