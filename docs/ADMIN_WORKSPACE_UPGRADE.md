# Lado Organics Admin Workspace — Implementation Notes

## Delivered in this upgrade

### Cinematic IDE shell
- Dark charcoal, emerald and warm-gold admin shell with grouped workspace explorer.
- Route-aware title/breadcrumb, responsive mobile navigation, secure-session affordance, storefront shortcut and agent-control shortcut.
- Existing admin routes, authentication, role checks, APIs and database workflows remain the source of truth.

### Keyboard command workspace
- Open the launcher with **Ctrl+K** or **⌘K**, or use the COMMANDS control in the top bar.
- Search all 16 registered admin workspaces by title, group or keywords.
- Navigate results with Up/Down and open with Enter; Escape closes the launcher.
- Recent routes are stored only in browser local storage on the current device. No customer, order or staff data is copied into this history.
- Selecting the current route refreshes it rather than navigating away.
- No AI provider, external API key, model request or AI token is used by this launcher.

### Existing operational workspaces retained
The current app already has dedicated routes for commerce, customers, support, communications, analytics, agents, knowledge, staff, content, community and operations. This change adds a unified navigation layer; it does not fabricate missing operational data or replace the existing permission model.

## Safety and architecture boundaries
- The admin API and server-side role checks remain authoritative. A route appearing in the palette is navigation only, not permission to perform an action.
- Existing explicit approval gates for agent actions remain in place.
- The command launcher performs client-side navigation and local recent-history bookkeeping only.
- No database migration is required.
- The 3D command centre remains a CSS/isometric presentation backed by existing authenticated API snapshots; it is not represented as a WebGL simulation or guaranteed push/Realtime feed.

## Verification
The admin workspace contract test checks all 16 routes, keyboard controls, recent-route storage, launcher integration, styling hook and absence of AI-provider dependencies. The standard CI pipeline also runs TypeScript, the full contract suite, ESLint and a production build.

## Remaining integrations that require external configuration or real business data
- Live email sending depends on valid provider credentials and verified sender/domain configuration.
- Live payment collection depends on an enabled gateway and its production credentials; disabled payment routes must remain disabled.
- Courier booking/tracking depends on a chosen carrier account and API credentials.
- Analytics and forecasting are only as reliable as the underlying event, order and inventory data.
- Supabase Realtime subscriptions should be introduced per table only after confirming publication/RLS configuration and a measurable need; polling is retained where it is currently the safe implementation.
- Infrastructure dashboards must not expose secrets, raw environment values, or privileged database credentials to the browser.

These are integration gates, not tasks that can be truthfully marked complete by adding placeholder UI.


## Developer Studio (read-only foundation)
- `/admin/developer-studio` is the source-backed engineering cockpit for repository metadata, branches, open pull requests, recent GitHub Actions runs and commits.
- The server API uses a short-lived GitHub App installation token. Private keys stay server-side; no provider secret is returned to the browser.
- Required configuration: `GITHUB_APP_ID`, `GITHUB_APP_INSTALLATION_ID`, and `GITHUB_APP_PRIVATE_KEY`. `GITHUB_REPOSITORY` is optional and defaults to `thetharparkarpilani/ladoorganics`.
- Required read permissions: repository contents, pull requests and Actions. Write permission is not used by this workspace.
- This phase deliberately does not edit source, create branches, run workflows, merge pull requests or deploy. Those actions require a separate owner-approved change workflow with a preview, exact diff, test evidence, audit entry and rollback plan.
- If GitHub App credentials are absent, the workspace reports the missing configuration and does not fall back to browser-held or public unauthenticated credentials.
