# Lado Organics Connect Card — Social Sharing & Growth Specification

## Purpose

The Connect Card is a shareable introduction to Lado Organics. Its primary outcome is not merely a page view: a recipient should be able to discover Lado, follow the official profiles, contact the team, find the Pilani farm, explore the 3D experience and visit the store.

The interactive page is the destination. The downloadable PNG is a visual invitation and preview image.

## What is implemented

### Clickable profile destinations

The six official profiles are maintained in `src/lib/lado-social-links.ts` as the single source of truth. The card uses them in two places:

- A direct "Come closer. Stay connected." panel on the main card page. Every platform tile opens its profile in a new tab.
- The double-sided rotating card's reverse face. Every orbit item is an actual anchor, not a decorative icon.

The global `SocialLinks` component reuses the same data, which prevents the footer/home section and Connect Card from drifting to different profile URLs.

The profiles are Instagram, Facebook, YouTube, Pinterest, Threads and X. Brand marks are loaded from Simple Icons CDN; the profile anchors still include visible platform names and accessible labels if an image does not load.

### Message and call to action

The share copy follows this sequence:

1. Introduce Lado Organics and its Pilani roots.
2. Invite the recipient to explore products, farm location and the interactive 3D tour.
3. Explicitly ask them to check out and follow the official social profiles.
4. Send one canonical Connect Card link where every action is available.

The Instagram caption is a separate, editable copy-ready caption with hashtags. The person sharing the image can paste it into an Instagram post or story.

### Platform share actions

| Channel | Share behaviour |
| --- | --- |
| Device share sheet | Uses the browser/OS native share UI. It attempts to share the PNG file when `navigator.canShare({ files })` says that file sharing is supported; otherwise it falls back to text and link. |
| WhatsApp | Opens a ready-to-send message containing the Lado invitation and Connect Card URL. |
| Facebook | Opens the Facebook share flow for the Connect Card URL. The link preview uses the page's Open Graph metadata. |
| Telegram | Opens Telegram's share URL with the link and prefilled message. |
| X | Opens the post intent with the share copy and destination URL. |
| Threads | Opens the Threads web post intent with the text and link. |
| Pinterest | Opens the Pinterest Pin creation flow with the Connect Card page URL, generated card PNG and description. |
| Email | Opens a prefilled email with the invitation and destination URL. |
| Instagram | There is no universal web URL that reliably posts a website/image to an Instagram account. The supported flow is native sharing when Instagram appears as a device target, or download the PNG and copy the supplied caption for a manual post/story. |

No platform post is published automatically. The user chooses the recipient, destination and whether to send or post.

## Clickable image vs clickable page

A PNG/JPEG is a flat raster image. It cannot contain separate clickable Instagram, Facebook, YouTube or other hotspots. A URL preview can display the card artwork, but the whole preview opens the shared webpage rather than opening an icon-specific destination.

Therefore:

- Share the Connect Card URL when the recipient should be able to tap individual social links, contact actions, farm directions and the 3D tour.
- Share the PNG when the goal is a visual introduction or a post/story image.
- Where possible, the device's native share sheet sends the PNG plus the destination link and call-to-action text together.

## Attribution

Platform links created by the Connect Card add UTM parameters:

- `utm_source`: the originating platform (WhatsApp, Facebook, Telegram, X, Threads, Pinterest, email or native share).
- `utm_medium=social`.
- `utm_campaign=connect_card`.
- `utm_content`: the relevant share surface.

Referral codes remain supported. The canonical Connect page URL and its Open Graph URL remain clean so campaign parameters do not create different canonical pages.

UTM parameters make source attribution possible once a site analytics tool is configured to collect and report them. They do not by themselves guarantee analytics collection or identify a person.

## Quality and accessibility safeguards

- Social destinations come from a single constant used by the Connect Card and global social section.
- External profile links open in a new tab with `rel="noopener noreferrer"`.
- Every profile anchor has a descriptive accessible label and a visible platform name.
- Native file sharing is feature-detected with `navigator.canShare`; it is never assumed to be supported on every browser.
- Native sharing remains initiated by a real button click and requires the secure HTTPS context supported by the browser.
- A missing public WhatsApp number does not trigger a made-up number. The visitor is sent to the contact page instead.
- The original Lado logo and product packaging assets are not modified by the share system.

## Manual release checklist

### Desktop
- Open `/connect` in Chrome, Edge and Firefox.
- Click each of the six profile tiles and confirm the correct official profile opens.
- Rotate to the reverse side and test each social link there too.
- Test WhatsApp, Facebook, Telegram, X, Threads, Pinterest and Email share actions.
- Copy the Instagram caption; confirm line breaks, hashtags and the Connect Card URL.
- Copy and download the PNG; verify it is 1200 × 630 and the original logo is preserved.

### Mobile
- Open `/connect` on Android Chrome and iOS Safari.
- Use the native share button and verify the available target apps are offered by the operating system.
- Confirm image-plus-text sharing when file sharing is supported; confirm text-plus-link fallback otherwise.
- Download the PNG and paste the copied Instagram caption in a draft (do not publish without owner approval).
- Tap every profile tile and confirm each opens the intended profile in the app or browser.
- Check the share menu is fully visible and usable on a small viewport.

### Analytics
- Share using at least two different platforms.
- Inspect the destination URL for the matching UTM source.
- Confirm the analytics provider actually records campaign sessions before relying on conversion reporting.

## Further upgrades — recommended backlog

1. **Share conversion dashboard:** Track Connect Card visits, platform source, profile-link clicks, WhatsApp/contact clicks, map opens, 3D tour starts and store visits. Use privacy-respecting aggregate analytics and avoid collecting personal details unnecessarily.
2. **QR version of the Connect Card:** Add a QR code linking to the canonical Connect Card on the physical farm counter, product inserts, event flyers and business cards.
3. **Platform-specific creative exports:** Create square (1080 × 1080), portrait/story (1080 × 1920) and landscape (1200 × 630) versions with safe text margins, while preserving the original brand artwork.
4. **Smart language variants:** Offer English, Hindi and Rajasthani share captions. Keep profile URLs and the destination page consistent.
5. **Copy-ready WhatsApp forwards:** Offer a short personal message and a slightly longer brand introduction without auto-sending either.
6. **Product-specific sharing:** Allow approved product pages to share their own image and details while linking back to the store product; keep the Connect Card as the general brand introduction.
7. **Share preview health check:** Validate Open Graph title, description, canonical URL and image response whenever the card copy or image changes. Re-scrape platform caches when required.
8. **Profile governance:** Keep a small owner-maintained registry of official handles and a periodic link check so changed usernames do not silently break the card.
9. **Referral attribution:** Expand referral codes only after defining a consent-aware, transparent referral programme. Do not imply discounts or rewards until those are approved.
10. **Contact actions:** Add click-to-call only when the business phone number is verified and configured. Do not hard-code a fallback phone number into the card.

## Platform and browser references

- Web Share API: https://developer.mozilla.org/en-US/docs/Web/API/Web_Share_API
- Navigator share/canShare: https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share
- WhatsApp click to chat: https://faq.whatsapp.com/5913398998672934/
- Facebook Open Graph sharing guidance: https://developers.facebook.com/docs/sharing/webmasters/
- Telegram sharing button: https://core.telegram.org/widgets/share
- Pinterest Save button: https://developers.pinterest.com/docs/web-features/buttons/
- Threads web intents: https://developers.facebook.com/documentation/threads/threads-web-intents


## Roadmap implementation update — December 2026

### Share creative exports
- Landscape link-preview artwork: 1200 × 630 PNG.
- Square social artwork: 1080 × 1080 PNG, with an embedded scan-to-open QR panel.
- Vertical Story artwork: 1080 × 1920 PNG, with an embedded scan-to-open QR panel.
- The original Lado logo is reused as-is; no source logo or product packaging assets are modified.

### Offline QR access
- `/connect-qr` produces a print-ready QR in SVG or PNG.
- Image size is bounded to a safe range; `download=1` supplies a filename; referral codes are strictly validated.
- QR URLs use `utm_source=qr_code`, `utm_medium=offline` and `utm_campaign=connect_card`.
- The Connect Card page has a QR panel linking to downloadable PNG and vector SVG versions.

### Localized share copy
- English, Hindi and Marwari (ma) copy variants are selectable in the share panel.
- The same locale selection drives platform intent messages and the copy-ready Instagram caption.
- This localizes share copy, not the complete website or legal pages.

### Product-specific sharing
- Product detail shares reuse the live display name and slug already present on the page.
- Generated artwork describes the product without inventing prices, stock or certification claims.
- Product share interactions can be separated from generic Connect Card sharing.

### Consent-based anonymous engagement
- A visitor action is measured only after analytics consent is granted.
- Allowed events cover share actions, social profile opens, WhatsApp/email/contact actions, farm directions, 3D tour opens and product shares.
- The server validates event and channel names, validates product slugs, limits payload size and applies the shared IP-HMAC rate limiter.
- The private event ledger stores only event name, platform, optional validated product slug and timestamp. It stores no names, email addresses, raw IP addresses, user agents or referrer URLs. Records older than 90 days are pruned on a bounded insertion cadence.
- Anonymous 30-day aggregate counts appear in the staff-only Admin Analytics screen; no individual visitor view is created.
- Existing Umami and GA/GTM instruments are reused behind the site's current consent setting. UTM tags identify campaign sources only when the configured analytics provider is allowed to run.

### Ongoing monitoring
- `scripts/check-social-links.mjs` checks the six canonical profile URLs. HTTP 404/410 is treated as broken; 401/403/429/5xx and network blocks are inconclusive because social networks restrict automated requests.
- `.github/workflows/social-profile-health.yml` runs on profile registry changes, daily and by manual dispatch.
- `scripts/check-connect-card-preview.mjs` validates the rendered page, six profile URLs, share PNG dimensions (1200×630, 1080×1080, 1080×1920), and PNG/SVG QR endpoints. Set `CONNECT_CARD_BASE_URL` to a preview or production host before running it.
- Automated growth tests cover translations, export formats, QR generation, private event ledger, product-specific share wiring and admin aggregates.

### Release acceptance checklist
1. Run TypeScript, tests, lint, database integration tests and the optimized production build.
2. Apply the private engagement-ledger migration to Supabase and verify RLS is enabled with no Data API grants to `anon` or `authenticated`.
3. Deploy a Vercel preview and run `CONNECT_CARD_BASE_URL=<preview URL> npm run check:connect-card-preview`.
4. Test QR scanning and native share on Android Chrome and iOS Safari; available target apps depend on the device.
5. Merge and deploy only after automated checks pass, then run the preview verifier against `https://ladoorganics.in`.

The card does not auto-publish posts or send messages. Visitors still choose the platform, recipient and whether to publish or send.
