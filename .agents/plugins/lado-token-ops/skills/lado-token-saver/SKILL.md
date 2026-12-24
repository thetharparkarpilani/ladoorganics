---
name: lado-token-saver
description: Use when exploring the Lado Organics codebase, planning changes, avoiding full-file reads, reducing prompt or output token burn, or querying the codebase dependency graph.
---

# Lado Organics Token Saver (`graphify` + `ponytail` + `omniroute` + `claude-mem`)

Distilled for Lado Organics from `graphify`, `ponytail`, `omniroute`, `addyosmani-agent-skills` (`context-engineering`), `claude-code-best-practice`, and `claude-mem`.

## 1. Query the Graph First (`graphify`) — Zero-Search Navigation
Never read 10 files to trace where a symbol or route is used. Query the AST graph first (`0` LLM tokens to build, ~800 tokens per lookup):

```powershell
# Broad context (BFS, capped at ~800 tokens)
uv run --python 3.13 --with 'C:\Users\aksai\.gemini\antigravity\scratch\graphify' graphify query "getAdminActor orders" --budget 800

# Trace one exact call chain (DFS)
uv run --python 3.13 --with 'C:\Users\aksai\.gemini\antigravity\scratch\graphify' graphify query "checkout coupon" --dfs --budget 1000

# Refresh local AST graph after editing files (0 LLM tokens, ~3s)
uv run --python 3.13 --with 'C:\Users\aksai\.gemini\antigravity\scratch\graphify' python .agents/plugins/lado-token-ops/skills/lado-token-saver/scripts/build_graph.py
```

Check `graphify-out/GRAPH_REPORT.md` (lines 99–125) for Lado's 10 core hubs (`db`, `enforceRateLimit`, `mountLadoWorld`, `getCustomerIdentity`, `getAdminActor`, `HomePage`, `ShareButton`, `useLocale`) before inventing helpers.

## 2. Targeted Slice Reading (`claude-mem` + `context-engineering`)
- For prior decisions, deploys, and env IDs: query `claude-mem` (`search` -> `timeline` -> `get_observations`) instead of re-auditing files from scratch.
- For code inspection: search with `Select-String` first, then `read_file` with exact `StartLine`/`EndLine` slices (`<= 120` lines). Never load whole files like `src/app/page.tsx` (`1,283` lines) or `db/migrations/*.sql` unless directly needed.
- Never load incompatible `scratch/` repos (`astro`, `bagisto`, `medusa`, `saleor`, `erpnext`, `bolt.diy`, `dyad`, `JobSpy`) into context.

## 3. Minimal Diffs, Small Outputs (`ponytail` + `omniroute`)
- **Reuse existing Lado helpers:** `db` (`src/lib/db.ts`), `getAdminActor` (`src/lib/admin-auth.ts`), `getCustomerIdentity` (`src/lib/customer-auth.ts`), `enforceRateLimit` (`src/lib/rate-limit.ts`), `sanitizeNextPath` (`src/lib/auth-redirect.ts`). Never write new wrappers or speculative abstractions.
- **Smallest complete edit:** Check every caller via `graphify` or `Select-String`, fix the root cause once in shared code, and skip unrequested refactors.
- **Run targeted checks while iterating:** Test the narrow contract (`npm run test:backend-security` or `npm run test:lado-ai`), and run the full 8-command verification + `next build` suite only once right before commit.
- **Compact responses (`omniroute` / Caveman rule):** Reply in short, exact facts (`file:line`, symbol, pass/fail output) without repeating plans or dumping file contents.
