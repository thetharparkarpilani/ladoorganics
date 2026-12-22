---
name: reverse-engineering-feature-parity
description: Analyze observable third-party product behaviour and public technical artifacts to inform Lado Organics feature design without copying proprietary code or bypassing protections.
---

# Reverse Engineering and Feature Analysis

## Allowed scope
Use public documentation, public interfaces, user-provided screenshots, browser-observable behaviour, public APIs and source code whose license permits inspection and reuse.

## Procedure
1. State the product question and the specific behaviour to understand.
2. Collect only authorized public evidence: screenshots, interaction sequences, docs, network behaviour from permitted sessions and published source.
3. Separate observation from inference. Record browser/device, date, account state and missing evidence.
4. Map user journey, states, validation, error handling, accessibility, responsive behaviour and integration boundaries.
5. Compare the observed behaviour with Lado's current architecture and user needs.
6. Write an original specification describing the desired outcome—not a copy of protected UI assets, text, source code or proprietary implementation.
7. Implement with Lado's existing patterns, original design language and approved assets.
8. Test equivalent user outcomes and edge cases without reproducing proprietary branding or inaccessible endpoints.
9. Document source links, assumptions, license constraints and differences.
10. Stop if the task would require bypassing authentication, paywalls, DRM, rate limits or other technical protections.

## Lado guardrails
Never copy another brand's logo, product photography, text or distinctive trade dress. Preserve Lado's approved logo and original product images.

## Reference project
Workflow concepts reviewed from morluto/rea. No decompilation, binary inspection or mobile-app extraction is authorized by default.
