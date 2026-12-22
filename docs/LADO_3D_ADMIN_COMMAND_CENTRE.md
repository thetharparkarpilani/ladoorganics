# Lado Organics 3D Live Admin Command Centre

## What is included

- A protected `/admin/3d` route within the existing admin shell.
- An interactive, CSS-rendered isometric farm scene with eight selectable business departments.
- Department links into existing operational workspaces.
- Authenticated live metrics from the existing `/api/admin/stats` endpoint.
- Agent health and approval summary from the existing `/api/admin/agents` endpoint.
- Manual refresh and a 30-second polling refresh.
- A persistent route back to the standard 2D admin dashboard.
- Reduced-motion support and a responsive layout.

## Data and security

The page does not create a new database, schema, service-role client, or external API dependency. It obtains the existing short-lived admin session sentinel through `getAdminClientToken()` and sends it to existing server-side admin APIs. Those APIs remain responsible for session and role validation. The browser never receives database credentials.

Business figures are labelled as collected revenue, order counts, inventory units and registered customers according to the existing stats endpoint. The page does not estimate profit or fabricate missing data. If the agent endpoint is unavailable, its summary is shown as unavailable and the dedicated agent console remains linked.

## Rendering decision

The first release uses CSS 3D/isometric rendering rather than adding a heavy WebGL dependency. This keeps the command centre lightweight and usable on mobile devices and lower-powered computers. The department scene is interactive, but it is not a Three.js/WebGL model; a future WebGL scene can replace the renderer behind the same department and data contracts if a richer navigable 3D world is justified.

## Live update behaviour

- Metrics and agent summary are fetched on initial page load.
- A manual refresh is available.
- Data is polled every 30 seconds while the page is mounted.
- All requests use `cache: no-store`.
- Errors are surfaced without replacing live values with sample figures.

## Verification checklist

1. Sign in with an owner or manager account.
2. Open `/admin/3d`; confirm the 2D admin shell remains intact.
3. Confirm the metrics match `/api/admin/stats`.
4. Confirm the agent summary matches `/api/admin/agents`.
5. Select every department and follow its workspace link.
6. Test manual refresh and the 30-second refresh.
7. Test mobile widths and reduced-motion settings.
8. Confirm unauthenticated requests are rejected by the existing server APIs.
9. Run TypeScript, lint, tests and production build in CI before production promotion.

## Known boundaries

The existing application does not expose verified real-time database subscriptions for every business domain. This release therefore uses authenticated 30-second polling. It does not claim sub-second Supabase Realtime updates. Department panels link to existing workspaces rather than inventing new CRUD operations. Agent task approvals and side effects continue to be controlled by the existing agent console.
