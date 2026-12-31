import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(resolve(root, path), "utf8");

const layout = read("src/app/layout.tsx");
const locale = read("src/context/LocaleContext.tsx");
const robots = read("src/app/robots.ts");
const cart = read("src/components/CartCheckoutDrawer.tsx");
const checkout = read("src/components/ManualCheckout.tsx");
const coupons = read("src/lib/coupons.ts");
const staffRoute = read("src/app/api/admin/staff/route.ts");
const conciergeOrders = read("src/app/api/concierge/orders/route.ts");
const authExchange = read("src/app/api/auth/google/exchange/route.ts");
const paymentVerify = read("src/app/api/payments/verify/route.ts");
const nextConfig = read("next.config.ts");
const privacyPolicy = read("src/app/policies/privacy/page.tsx");
const geminiHelper = read("src/lib/gemini.ts");
const geminiCompanion = read("src/app/api/gemini/companion/route.ts");

assert.match(layout, /metadataBase:\s*new URL\(siteUrl\)/, "metadata must use the configured canonical site origin");
assert.match(layout, /<LocaleProvider>/, "root layout must mount the locale provider");
assert.match(locale, /document\.documentElement\.lang = locale === "ma" \? "mwr" : locale/, "client locale changes must preserve the Marwari language tag");
assert.match(locale, /document\.documentElement\.dataset\.locale = locale/, "the active locale must be reflected on the document root");
assert.match(locale, /window\.location\.protocol === "https:"/, "locale preference cookies must use Secure on HTTPS");
assert.match(robots, /"\/store"/, "robots must allow the live store route");
assert.doesNotMatch(robots, /"\/products\//, "robots must not advertise a non-existent product route");
assert.match(robots, /"\/dashboard\/"/, "robots must exclude private dashboard routes");
assert.ok(!existsSync(resolve(root, "public/robots.txt")), "conflicting static public/robots.txt must not exist alongside app/robots.ts");
assert.ok(!existsSync(resolve(root, "public/llms.txt")), "conflicting static public/llms.txt must not exist alongside app/llms.txt/route.ts");
assert.ok(existsSync(resolve(root, "src/app/llms.txt/route.ts")), "src/app/llms.txt/route.ts must exist for dynamic AI discovery");
assert.doesNotMatch(cart, /NEXT_PUBLIC_WHATSAPP_NUMBER\s*\|\|\s*["']\d{10,15}["']/, "checkout must not contain a hard-coded WhatsApp fallback");
assert.match(cart, /whatsappNumber\s*\?\s*\(/, "checkout must render WhatsApp support conditionally");
assert.ok(!checkout.includes(String.fromCharCode(92) + "n      {error &&"), "checkout must not contain an escaped newline in JSX text");

assert.match(coupons, /FROM loyalty_ledgers/, "tiered coupon check must aggregate loyalty_ledgers");
assert.doesNotMatch(coupons, /SELECT loyalty_points FROM users/, "users table has no loyalty_points column");
assert.match(staffRoute, /getAdminActor\(req,\s*"staff"\)/, "staff route must authenticate Google-signed-in owner sessions");
assert.match(conciergeOrders, /getCustomerIdentity\(req\)/, "concierge orders must use verified customer identity directly");
assert.doesNotMatch(conciergeOrders, /get_my_customer_orders/, "concierge orders must not call revoked PostgREST RPC");
assert.match(authExchange, /enforceRateLimit/, "Google PKCE exchange must be rate-limited");
assert.match(paymentVerify, /ENABLE_RAZORPAY_CHECKOUT/, "payment verification must enforce gateway feature flag");
assert.match(nextConfig, /key:\s*"Content-Security-Policy"/, "CSP must be enforced rather than report-only");
assert.doesNotMatch(privacyPolicy, /Cashfree/i, "privacy policy must reflect live payment methods accurately");
assert.match(geminiHelper, /@google\/genai/, "Gemini helper must use official @google/genai SDK");
assert.match(geminiHelper, /gemini-3\.8-flash/, "Gemini helper must use the selected primary Gemini Flash model");
assert.match(geminiHelper, /gemini-3\.5-flash-lite/, "Gemini helper must retain the lightweight fallback model");
assert.match(geminiHelper, /retry-after/, "Gemini helper must honor provider Retry-After during overload");
assert.match(geminiHelper, /interactions\.create/, "Gemini helper must use the Interactions API");
assert.match(geminiCompanion, /enforceRateLimit/, "Gemini companion endpoint must enforce rate limiting");

console.log("Production readiness contracts passed.");
