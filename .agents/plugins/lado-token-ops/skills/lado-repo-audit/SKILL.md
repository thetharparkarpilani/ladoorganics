---
name: lado-repo-audit
description: Use when auditing Lado Organics for dead code, duplicate helpers, over-engineered wrappers, skipped validations, or leftover technical shortcuts before refactoring or merging.
---

# Lado Organics Dead-Code & Debt Audit (`ponytail` + `mattpocock-skills` + `graphify`)

## Audit Workflow
1. **Locate Unreferenced Exports & Single-Caller Abstractions:**
   - Query `graphify-out/GRAPH_REPORT.md` (god nodes and 0-edge / isolated nodes) or run `uv run --python 3.13 --with 'C:\Users\aksai\.gemini\antigravity\scratch\graphify' graphify query "<symbol>" --budget 800`.
   - Flag helpers, wrappers, or types with only 1 caller that add indirection without isolating a real boundary (`db`, `admin-auth`, `customer-auth`, `rate-limit`).
2. **Duplicate Logic Check:**
   - Check `/api/admin/**` and `src/components/Admin*.tsx` for duplicated fetch-error guards, status option arrays, date validators (`isValidIsoDate`), or payment dialogs (`AdminRecordWorkspace`).
3. **Shortcut & Validation Hygiene (`ponytail`):**
   - Check `shortcut:` comments, silenced `catch` blocks (`catch { return null; }`), and mismatched client vs server status transitions (`AdminOperationsPanel` vs `/api/admin/records`).
4. **Type & Strictness Check:**
   - Eliminate `any` casts in request body parsers; verify PostgreSQL parameter types (`$N::uuid` vs `$N::text` to avoid `42P08`).

## Verification Gate
Run `npm run typecheck` and `npm run lint` after every removal or consolidation, and remove nothing referenced dynamically by Next.js App Router (`page.tsx`, `route.ts`, `layout.tsx`).
