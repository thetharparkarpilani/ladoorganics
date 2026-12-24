# Lado Token Ops Rules

- **Query Graph First (`graphify-out/graph.json`):** Before grepping or opening files across `src/`, check `graphify-out/GRAPH_REPORT.md` or run `graphify query "<terms>" --budget 800`.
- **Line-Slice Reads:** Search first (`Select-String`), then read only the targeted lines (`StartLine..EndLine <= 120`).
- **Smallest Complete Diff (`ponytail`):** Reuse existing Lado helpers (`db`, `getAdminActor`, `getCustomerIdentity`, `enforceRateLimit`, `sanitizeNextPath`) instead of creating speculative wrappers.
- **Release Gate:** Keep day-to-day pushes on `staging`; merge to `main` only after full checks pass and the Owner approves live deployment.
