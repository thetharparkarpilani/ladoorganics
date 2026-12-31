import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const [
  checkout,
  layout,
  concierge,
  conciergeRoute,
  catalog,
  orders,
  bookings,
  corporate,
  dashboardOrders,
  refundPolicy,
  productDetailPage,
  productDetailClient,
  authModal,
  connectCardRoute,
  aboutPage,
  connectCardUi,
  connectPage,
  shareButton,
  robots,
  trace,
  otpSend,
  otpVerify,
  paymentCreate,
  docs,
] = await Promise.all([
  read("src/components/ManualCheckout.tsx"),
  read("src/app/layout.tsx"),
  read("src/components/ConciergeWidget.tsx"),
  read("src/app/api/concierge/route.ts"),
  read("src/app/api/catalog/route.ts"),
  read("src/app/api/orders/route.ts"),
  read("src/app/api/bookings/route.ts"),
  read("src/components/CorporateGiftingSection.tsx"),
  read("src/app/dashboard/orders/page.tsx"),
  read("src/app/policies/refunds/page.tsx"),
  read("src/app/store/[slug]/page.tsx"),
  read("src/components/ProductDetailClient.tsx"),
  read("src/components/AuthModal.tsx"),
  read("src/app/connect-card.png/route.ts"),
  read("src/app/about/page.tsx"),
  read("src/components/LadoConnectCard.tsx"),
  read("src/app/connect/page.tsx"),
  read("src/components/ShareButton.tsx"),
  read("src/app/robots.ts"),
  read("src/app/api/trace/[batchCode]/route.ts"),
  read("src/app/api/auth/otp/send/route.ts"),
  read("src/app/api/auth/otp/verify/route.ts"),
  read("src/app/api/payments/create-order/route.ts"),
  read("docs/TESTING_AND_KNOWN_LIMITATIONS.md"),
]);

// Contact destinations must be explicitly configured, never silently guessed.
assert.ok(!checkout.includes("919636100337"), "Checkout must not contain an unverified WhatsApp number");
assert.ok(!layout.includes("919636100337"), "Root layout must not contain an unverified WhatsApp number");
assert.ok(!productDetailClient.includes("919636100337"), "PDP client must not contain an unverified WhatsApp number");
assert.match(checkout, /whatsapp \?/);
assert.match(concierge, /\{whatsappUrl && \(/);

// The customer confirmation must reflect the server's persisted order result.
assert.match(checkout, /const confirmedMethod = result\.paymentMethod/);
assert.match(checkout, /onSuccess\(result\.orderNumber, confirmedMethod, confirmedTotal(?:,\s*confirmedMeta)?\)/);

// Catalogue response is a single aggregated query with bounded public cache lifetime.
assert.match(catalog, /jsonb_agg\(/);
assert.match(catalog, /s-maxage=60, stale-while-revalidate=300/);
assert.doesNotMatch(catalog, /variantsRes/);

// Critical checkout, coupon, booking, corporate, PDP and policy contracts.
assert.match(orders, /idempotency-key/i);
assert.match(orders, /FOR UPDATE OF pv/);
assert.match(orders, /validateCouponForCheckout/);
assert.match(bookings, /selected_activities/);
assert.match(bookings, /guest_notes/);
assert.match(corporate, /fetch\("\/api\/corporate"/);
assert.match(productDetailPage, /generateMetadata/);
assert.match(productDetailPage, /<ProductDetailClient/);
assert.doesNotMatch(productDetailClient, /currently listed in stock/);
assert.match(dashboardOrders, /No-Return|Order Timeline|Receipt/i);
assert.match(refundPolicy, /no-return|No-Return/i);
assert.match(authModal, /EmailMagicLinkForm/);
assert.match(connectCardRoute, /ImageResponse/);
assert.ok(connectCardRoute.includes('"Content-Type": "image/png"'));
assert.ok(aboutPage.includes('permanentRedirect("/our-story")'));
assert.match(connectCardUi, /buildLadoVCard/);
assert.doesNotMatch(connectCardUi, /919636100337/);
assert.match(connectPage, /<LadoConnectCard/);
assert.match(shareButton, /buildConnectCardImageUrl/);
assert.match(shareButton, /files: \[preparedShareFile\]/);
assert.match(shareButton, /ClipboardItem/);
assert.match(robots, /"\/connect-card\.png"/);
assert.doesNotMatch(conciergeRoute, /Dholi Sheri|draft templates/i);
assert.match(trace, /is_approved = TRUE/);
assert.match(trace, /LO-PILANI-SAMPLE-001/);

// Unconfigured phone OTP and disabled gateway payment flows must stay closed.
assert.match(otpSend, /status: 410/);
assert.match(otpVerify, /status: 410/);
assert.match(paymentCreate, /status: 410/);
assert.match(docs, /manual UPI/i);
assert.match(docs, /does not integrate a courier service/i);

console.log("Roadmap contract checks passed: checkout, coupons, bookings, corporate, PDP SEO, email auth, payment gates and approved traceability.");
