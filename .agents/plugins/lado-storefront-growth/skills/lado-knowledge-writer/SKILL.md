---
name: lado-knowledge-writer
description: Use when writing, updating, or reviewing Lado Organics Knowledge library guides, product sourcing stories, FAQ sections, or AI Companion educational content.
---

# Lado Organics Knowledge & Editorial Writer (`seomachine` + `open-seo` + `geo-seo-claude`)

## Key Surfaces
- Knowledge & Companion UI: `src/app/knowledge/page.tsx`, `src/app/api/gemini/companion/route.ts`
- Brand Story & Compliance: `src/app/our-story/page.tsx`, `src/app/library/page.tsx`, `src/lib/lado-ai-retrieval.ts`

## Authoring Rules
1. **Truthful Pilani Heritage:** Ground every article in verified practices at Tharparkar farm, Pilani (Vedic Bilona hand-churning from indigenous Tharparkar cow curd, cow-dung Dhoop binders, biogas-slurry Kechua Khad vermicompost, climate-responsive Bhunga mud stays).
2. **Zero Fabricated Claims:** Keep food vs non-food claims distinct; never invent medical cures, unverified lab counts, awards, or reviews (`content-product-compliance`).
3. **Search & AI Citability Structure (`seomachine` / `geo-seo-claude`):**
   - Lead each topic with a concise, direct 40–60 word answer summary.
   - Organize subsections as clear questions (preparation, storage, dosage/application, batch traceability, authenticity checks).
   - Link cleanly to canonical product routes (`/store/a2-bilona-ghee`, `/store/tharparkar-dhoop`, `/store/pure-kechua-khad`, `/store/deep-work-bhunga-stay`) and `/trace`.
4. **Post-Edit Checks:** Run `npm run test:lado-ai` when retrieval knowledge or `/knowledge` companion data changes.
