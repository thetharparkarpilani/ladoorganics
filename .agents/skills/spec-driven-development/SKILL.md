---
name: spec-driven-development
description: Turn Lado Organics requests into evidence-based specifications, plans, small implementation steps and verified acceptance criteria before coding.
---

# Spec-Driven Engineering

## Use when
A request spans multiple files, affects customer/admin workflows, changes architecture, or has unclear acceptance criteria.

## Procedure
1. Restate the requested outcome without silently expanding scope.
2. Inspect the current repository state, branch, open PRs, package scripts, relevant code, migrations, assets and environment contracts.
3. Separate confirmed facts, assumptions, unknowns and decisions requiring owner approval.
4. Write observable acceptance criteria and explicit non-goals. Include mobile/desktop, accessibility, security, failure states and regression coverage where relevant.
5. Map dependencies and data flow before proposing a design. Prefer existing patterns and smallest viable change.
6. Break the work into ordered, independently verifiable tasks. Identify prerequisites and rollback strategy for risky changes.
7. Implement one coherent slice at a time. Keep changes focused and avoid unrelated refactors.
8. Add tests before or alongside implementation; use failing tests to define the defect when practical.
9. Verify the exact final diff, run relevant checks, and inspect the exact commit's CI.
10. Report what is done, what is not done, what could not be verified and why.

## Lado constraints
- Read `AGENT.md`, `AGENTS.md`, `README.md` and the relevant playbooks.
- Preserve approved product images, packaging, logo and current production behaviour.
- Do not invent product facts, prices, stock, customer records, legal claims or credentials.
- No production deployment, merge, DNS change, secret rotation, destructive migration, outbound message, publishing or commercial transaction without explicit authorization.
- Do not call a task complete merely because files were edited or a build passed.

## Quality gates
A specification is complete only when each acceptance criterion has a verification method and owner-only decisions are called out. A plan is complete only when task order, risks and rollback are explicit.

## Reference projects
Inspired by workflow concepts in addyosmani/agent-skills, affaan-m/ECC, shanraisshan/claude-code-best-practice, mattpocock/skills, github/spec-kit, obra/superpowers and dietrichgebert/ponytail. This is an original Lado workflow, not copied source code.
