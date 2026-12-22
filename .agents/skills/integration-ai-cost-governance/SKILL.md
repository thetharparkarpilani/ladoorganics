---
name: integration-ai-cost-governance
description: Evaluate APIs, MCP integrations, model routing and automation cost for Lado Organics with deterministic-first and approval-gated execution.
---

# Integrations and AI Cost Governance

## Principles
- Prefer deterministic code, local computation and existing APIs for routine tasks.
- Use an LLM only when the task requires generation or interpretation that deterministic code cannot safely provide.
- Never add a paid API or model dependency without an explicit value/cost rationale and owner approval.

## Procedure
1. Inventory existing integrations, SDK versions, secrets, cron jobs, webhooks, permissions, data flows and vendor dependencies.
2. Define the exact task, required inputs/outputs, latency, reliability, privacy and cost envelope.
3. Compare no-AI deterministic logic, existing connected services, self-hosted options and paid APIs.
4. Minimize payloads and retained data. Redact secrets and personal data before sending anything to a provider.
5. For model routing/fallback, document data residency, provider logging, key management, retry loops, rate limits, timeout, spend cap and failure mode.
6. Use least-privilege scopes and read-only access by default. Separate read, draft and write capabilities.
7. Make all consequential actions approval-gated: sending, publishing, purchasing, refunds, stock changes, price changes, production deploys or external account mutations.
8. Add idempotency, audit logs, timeouts, bounded retries and circuit breakers. Prevent infinite agent loops.
9. Test offline, provider unavailable, invalid key, quota exceeded, malformed output and permission denied.
10. Track actual request counts and spend from provider billing or internal counters. Do not estimate savings without a measured baseline.

## Lado-specific constraints
The existing code-first agent design aims for zero model tokens for routine checks. Do not introduce Gemini/OpenAI calls into deterministic monitoring. Never bypass existing approval controls or use an API key to silently perform owner-only actions.

## Reference projects
Integration and model-context patterns reviewed from OmniRoute, Gemini API skills, Bolt.diy, Dyad and connected-agent workflows. These are references, not permission to install gateways or connect accounts.
