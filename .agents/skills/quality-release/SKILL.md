---
name: quality-release
description: Plan and execute code quality, CI, browser verification, regression testing and safe release for Lado Organics.
---

# Quality Assurance and Release

## Workflow
1. Convert the request into explicit acceptance criteria and a regression checklist.
2. Inspect package scripts, workflow definitions, required checks, current branch, PR diff and latest commit SHA.
3. Run the smallest relevant tests during development; run the complete available suite for broad changes.
4. Check TypeScript, lint, unit/contract tests, database migration tests and production build as applicable.
5. Inspect the exact commit's CI result. A passing older commit does not verify a newer head.
6. For UI changes, open the actual preview in a browser and test desktop/mobile, navigation, imagery, forms and CTA routes.
7. For auth/admin/checkout/database changes, perform end-to-end tests with safe test accounts and isolated data. Do not claim these were tested if unavailable.
8. Inspect browser console, network requests, server runtime logs and error states.
9. Confirm preview deployment corresponds to the tested commit and the correct environment.
10. Review the final diff for accidental secrets, debug code, generated asset changes and unrelated files.
11. Merge/deploy only when all required gates pass and the user has authorized release. Otherwise leave the PR open and list blockers.

## Status vocabulary
- **Passed:** executed successfully on the exact commit/environment.
- **Failed:** executed and produced a failure.
- **Not run:** not executed.
- **Blocked:** could not be executed because of missing access, credentials, environment or tooling.
- **Not verified:** evidence is insufficient.

Never convert “build passed” into “website fully tested”. Never say deployed unless the deployment result confirms it.
