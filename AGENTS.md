# Repository Agent Guide

This file is the standard discovery entry point for coding agents. The full repository rules are maintained in [AGENT.md](./AGENT.md).

Before working:
1. Read [README.md](./README.md).
2. Follow every applicable rule in [AGENT.md](./AGENT.md).
3. Read the task-specific playbook listed in [skill.md](./skill.md) and open the matching `.agents/skills/*/SKILL.md`.
4. Operate under the Owner command plugin in [.agents/plugins/lado-owner-agents/](./.agents/plugins/lado-owner-agents/README.md) (`rules/AGENTS.md`, `owner-orchestrator` skill, and the 5 `lado-*` specialist subagents).
5. Inspect current code, assets, tests, branch and CI before editing.

Do not skip security checks, browser verification for UI changes, or release gates. Do not merge or deploy unverified work.
