---
name: agent-memory-codebase-intelligence
description: Build reliable codebase understanding, session handoffs and decision memory for recurring Lado Organics engineering work.
---

# Agent Memory and Codebase Intelligence

## Goal
Reduce repeated discovery while keeping repository knowledge accurate, traceable and safe.

## Procedure
1. Start from current Git state and current source files. Treat prior chat summaries and memory as leads, never as proof of current implementation.
2. Maintain durable decision records for architecture choices, rejected alternatives, constraints, migrations and known failure modes.
3. Each record must include date, affected paths/systems, evidence links or commit SHA, decision, rationale, status and conditions for revisiting it.
4. Separate stable project rules from temporary task state. Expire or mark stale facts when code, infrastructure or owner decisions change.
5. For codebase exploration, build a route/component/API/schema/asset dependency map using existing tooling and repository searches. Use a graph only when it adds traceability beyond ordinary search.
6. For every handoff, state current branch/commit, changed paths, tests run, test outcomes, blockers, next concrete action and any uncommitted work.
7. Never store credentials, tokens, customer PII, payment details, private health data or other secrets in memory, docs, logs or generated graphs.
8. Do not install a persistent daemon, external memory service, vector database or MCP server without a clear need, security review and owner approval.
9. Revalidate remembered facts before consequential changes.

## Outputs
- Short architecture map with source paths.
- Decision record or handoff note.
- Staleness/uncertainty labels.
- Searchable links to source evidence.

## Lado-specific memory rules
Keep the original packaging/logo preservation rule, food/non-food separation, no fabricated claims, zero-cost deterministic-first agent preference, and no unauthorized publish/send/deploy actions visible in relevant handoffs.

## Reference projects
Concepts reviewed from thedotmack/claude-mem, Graphify-Labs/graphify, awesome indexes and agent workflow repositories. Use native Git/docs first; do not introduce an external memory dependency by default.
