# Lado AI Roadmap — Step-by-Step Phases

**Repo:** `thetharparkarpilani/ladoorganics` (main, commit `5953539`)
**Website:** https://ladoorganics.vercel.app
**Guidance:** Workspace-write policy; approval prompts enabled (fail closed if no answerer); token-auth GitHub PAT `[REDACTED]`

---

## Phase 0 — Baseline & Inventory (Done)

| Item | Status |
|---|---|
| `git status` — clean on `master` | ✅ |
| Latest commit `5953539` — "resolve merge conflict for logo animation push" | ✅ |
| Remote `origin/main` contains `src/components/LogoAnimations.tsx` (≈446 lines) | ✅ |
| Open PRs: #155 (deterministic customer skills), #156 (a11y bag/social-orbit labels), #158, #159, #160 | See below |
| Push `master → main` succeeded (schannel → OpenSSL workaround) | ✅ |

### Existing artifacts
- `src/components/CinematicHeroStage.tsx` — resolved conflict, committed.
- `src/components/LogoAnimations.tsx` — consolidated (`motion/react`, SSR guard, `useSafeMotion`, `motionTokens`).
- `src/components/LogoVideo.tsx`, `LogoWordmark.tsx`.
- PR #159: deterministic customer skills (v3) — adds 8 tests, blocking CI.
- PR #160: a11y fix — bag/social-orbit aria labels merged.

---

## Phase 1 — Deterministic Customer Skills (v3) — AI Routing Before Catalogue/FAQ/Model Handling

**PR #155** (closed) — *feat: add deterministic customer skills and reduce concierge API calls*
- **What:** Typed, versioned deterministic skill registry for official social profiles, Connect Card, WhatsApp contact, Pilani farm directions, explicit website navigation.
- **How:** Routes matching customer requests through skills *before* catalogue/FAQ/model handling; results include skill ID + deterministic execution mode.
- **Sources:** shared website social-link registry (6 destinations).
- **Safety:** No customer records, order data, pricing, stock, payment settings, DB schema, or production config changed. External AI used only for unresolved open-ended questions, max one provider per request.
- **Verification:** 8 focused tests + blocking CI step; requires lint, TypeScript, deterministic skill tests, full-site unit/E2E, cross-browser, Lighthouse/monitoring checks.

> ⚠️ **Approval needed:** Confirm scope of external-AI usage (unresolved-only, ≤1 provider/request) before merging.

---

## Phase 2 — Strict Lighthouse Accessibility Gates (CI)

**PR #159** (open → merged `a6d474c40b81c9a047c24e7c6233f0efdef42fed`) — *ci: test pull-request builds with strict Lighthouse accessibility gates*

**Scope:**
- Blocking Lighthouse checks: invalid ARIA roles, text contrast, heading order, form labels, visible-label/accessibility-name consistency.
- Performance remains warning-only during optimization.
- Pull-request failures no longer create production monitoring incidents.

> ✅ Already merged; verify locally that PR passes before pushing again.

---

## Phase 3 — Cinematic Hero Animation (motion/react)

**PR #4533df4** — `feat/3d-cinematic-homepage-logo-reveal`
- Refined cinematic homepage logo reveal using **motion/react** (not framer-motion).
- Uses `motion-foundations`: motion tokens, spring presets, reduced-motion handling, SSR-safe animation.
- Resolves conflict in `CinematicHeroStage.tsx`.

> ✅ Committed on master.

---

## Phase 4 — Umami Analytics Integration

**Branch:** `feat/add-umami-analytics`
- Adds umami flavor tracking to content/inventory pages.
- Part of the broader "Umami" feature set.

---

## Phase 5 — Consent-Gated Google Tag Manager

**Branch:** `feat/consent-gated-google-tag-manager`
- Makes Google Tag Manager orbit links derive accessible names from visible social platform + description.
- Fixes remaining visible-label/name mismatches (bag controls expose count as text instead of overriding incomplete aria-label).

> ✅ Merged 2026-12-23T08:03:22Z (merge commit `e7b7c172...`).

---

## Phase 6 — Single-File LogoAnimations Consolidation

**Action:** Replace `src/components/LogoAnimation.tsx` (old canvas-based remote) with consolidated `src/components/LogoAnimations.tsx` (~446 lines).
- Kept: `motion/react`, SSR guard, `useSafeMotion`, `motionTokens`.
- Discarded older canvas-based remote version.
- Working tree clean on `master`.

---

## Phase 7 — Product Launch & Shipping

### Milestones
1. **Verify all branches on `origin/main`** — `git fetch origin && git checkout main && git push origin main`.
2. **Run full site verification** — unit/E2E suite, cross-browser checks, Lighthouse/domain monitoring, migration integration checks.
3. **Deploy to Vercel** — homepage `https://ladoorganics.vercel.app`.
4. **Smoke-test** — critical flows: bag controls, Connect Card orbit links, social orbit, premium logo reveal.

### Deliverables
- [ ] All PRs merged (including #155, #159, #160, #4533df4, #156).
- [ ] `src/components/LogoAnimations.tsx` present on `main`.
- [ ] CI builds pass on local Next.js app (no live prod site testing).
- [ ] Accessibility gate coverage met (ARIA roles, headings, contrast, form labels).
- [ ] Umami analytics wired.
- [ ] Consent-gated GTM orbit links functional.
- [ ] Cinematic hero animation runs without SSR mismatch.

---

## Suggested Order (next steps)

1. **Approve Phase 1 scope** (deterministic customer skills) — reply with confirmation or adjustments.
2. **Review Phase 3** (cinematic hero animation) — confirm motion/react vs other library.
3. **Kick off Phase 4–5** once Phase 1 design is locked.
4. **Merge Phase 2** (already merged, but re-verify locally).
5. **Launch Phase 7** after all branches are green.

---

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| External AI call failure (skill routing) | Fall back to local knowledge / safe error; prevent duplicate provider calls. |
| Lighthouse CI flakiness on PRs | Keep performance warnings only; block ARIA/contrast/heading/label failures. |
| Redundant code between `LogoAnimations.tsx` and old canvas branch | Full replace; no overlap. |
| SSR mismatch on animated components | Guard with `motion-react` SSR safety; test locally before push. |

---

## Alignment with `docs/CENTRAL_AI_ULTIMATE_ROADMAP.md`

The repository also contains an authoritative Central AI platform roadmap:
[`docs/CENTRAL_AI_ULTIMATE_ROADMAP.md`](docs/CENTRAL_AI_ULTIMATE_ROADMAP.md)
(delivered through migrations 042/043/047). The two roadmaps are complementary, not duplicate:

| This roadmap (lado-ai-roadmap.md) | Central AI roadmap (docs/CENTRAL_AI_ULTIMATE_ROADMAP.md) |
|---|---|
| Marketing/content/UX phases: deterministic customer skills, Lighthouse a11y gates, cinematic hero, Umami analytics, consent-gated GTM, LogoAnimations consolidation, product launch. | Central AI control plane: mission/step storage, policy catalogue, approval fingerprints, agent workforce, Mission Control UI, executor tables (blog drafts, social drafts, AI tool runs), integration verification (GitHub App, Supabase, SMTP). |
| Deterministic customer skills (Phase 1) overlap with Central AI specialist worker capabilities. | Central AI Stage A (control plane) and Stage J (hardening) already include the control plane, policies, and audit in the current branch. |
| Phase 7 launch readiness. | Stages E–J (developer studio, business operations, automation studio, proactive ops, hardening). |

The authoritative source for Central AI is
`docs/CENTRAL_AI_ULTIMATE_ROADMAP.md`; extend it for Central AI work. Extend this file only for
website/customer-experience phases. Do not create a third roadmap.

---

*Last updated: 2026-12-26 (UTC+5:30 Asia/Calcutta)*
