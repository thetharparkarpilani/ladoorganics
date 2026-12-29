import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (p) => readFile(new URL("../" + p, import.meta.url), "utf8");
const [
  migration,
  migration035,
  catalogApi,
  adminUi,
  home,
  chrome,
  orders,
  outbox,
  worker,
  email,
  payment,
  config,
  experience,
  world,
] = await Promise.all([
  read("db/migrations/029_catalogue_taxonomy_and_notification_outbox.sql"),
  read("db/migrations/035_comprehensive_upgrades.sql"),
  read("src/app/api/admin/catalog/route.ts"),
  read("src/components/AdminProductInventory.tsx"),
  read("src/components/HomePageClient.tsx"),
  read("src/components/GlobalSiteChrome.tsx"),
  read("src/app/api/orders/route.ts"),
  read("src/lib/notification-outbox.ts"),
  read("src/app/api/internal/notifications/process/route.ts"),
  read("src/lib/email.ts"),
  read("src/app/api/payments/create-order/route.ts"),
  read("docs/CONFIGURATION_AND_DEPLOYMENT.md"),
  read("src/components/Cinematic3DExperience.tsx"),
  read("src/components/LadoWorldEngine.ts"),
]);

assert.match(migration, /business_category IN \('food','non_food','experience','other'\)/);
assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.notification_outbox/i);
assert.match(migration, /idempotency_key TEXT NOT NULL UNIQUE/i);
assert.match(migration, /ENABLE ROW LEVEL SECURITY/i);
assert.match(migration, /REVOKE ALL PRIVILEGES ON TABLE public\.notification_outbox FROM anon,authenticated/i);

assert.match(migration035, /coupon_code/i);
assert.match(migration035, /selected_activities/i);
assert.match(migration035, /orders_payment_method_check/i);

assert.match(catalogApi, /getAdminActor\(req,\s*"inventory"\)/);
assert.match(catalogApi, /action === "create_product"/);
assert.match(catalogApi, /business_category, is_active\) VALUES \(\$1,\$2,\$3,\$4,FALSE\)/);
assert.match(catalogApi, /INSERT INTO product_variants/);
assert.match(catalogApi, /action === "create_variant"/);
assert.match(adminUi, /Add another pack or variant/);
assert.match(catalogApi, /PRODUCT_CREATED/);
assert.match(adminUi, /Register a product/);
assert.match(adminUi, /Create hidden product/);
assert.match(adminUi, /Food product/);
assert.match(adminUi, /non_food/);

assert.match(home, /NEXT_PUBLIC_WHATSAPP_NUMBER \|\| ""/);
assert.doesNotMatch(home, /919636100337/);
assert.doesNotMatch(home, /defaultPriceInr|fallbackProducts|orderFallbackProduct/, "Homepage must never invent product prices or stock when the live catalogue is unavailable");
assert.doesNotMatch(home, /priceRange:\s*["\u0027]₹/, "Homepage structured data must not publish an unverified price range");
assert.match(home, /catalogueUnavailable/, "Catalogue failures must show a clear contact path instead of estimated offers");
assert.match(home, /matchedVariant\.priceInr > 0/, "Homepage quick-add must require a verified live price");
assert.match(home, /onError=\{\(\) => setLogoLoadFailed\(true\)\}/);
assert.match(chrome, /onError=\{\(\) => setHeaderLogoLoadFailed\(true\)\}/);
assert.match(chrome, /onError=\{\(\) => setFooterLogoLoadFailed\(true\)\}/);
assert.match(home, /<main id="home-main-content">/, "Homepage main landmark must have a unique ID distinct from the shared layout skip-link target");
assert.match(experience, /tabIndex=\{0\}/, "3D canvas must be keyboard focusable");
assert.match(experience, /Press Home to reset/, "3D canvas must explain its keyboard controls");
assert.match(world, /ArrowLeft/, "3D scene must support arrow-key camera navigation");
assert.match(world, /canvas\.addEventListener\("keydown",keyDown\)/, "3D scene must register keyboard controls");
assert.match(world, /canvas\.removeEventListener\("keydown",keyDown\)/, "3D scene must clean up keyboard listeners");

const carouselMotion = await read("src/components/Cinematic3DTileCarousel.tsx");
const homepageMotionStyles = await read("src/app/lado-cinematic-home.css");
assert.match(carouselMotion, /useReducedMotion/, "3D carousel pointer tilt must respect the user's reduced-motion preference");
assert.match(carouselMotion, /if \(prefersReducedMotion\) return/, "3D carousel must skip pointer tilt when reduced motion is requested");
assert.match(homepageMotionStyles, /lado-cine-product-card:hover \.lado-cine-card-media img/, "Product imagery should receive restrained hover feedback");
assert.match(homepageMotionStyles, /prefers-reduced-motion: reduce/, "Homepage motion styles must include a reduced-motion override");
assert.match(orders, /enqueueOrderNotifications\(client/);
assert.ok(orders.indexOf("enqueueOrderNotifications(client") < orders.indexOf('client.query("COMMIT")'));
assert.doesNotMatch(orders, /sendTemplatedNotification|sendAdminRequestAlert/);
assert.match(outbox, /customer-email/);
assert.match(outbox, /admin-email/);
assert.match(worker, /isAuthorizedCronRequest\(req\)/);
const internalAuth = await read("src/lib/internal-auth.ts");
assert.match(internalAuth, /timingSafeEqual/);
assert.match(worker, /FOR UPDATE SKIP LOCKED/);
assert.match(worker, /attempts<8/);
assert.match(worker, /make_interval/);
assert.match(email, /notification was not sent/);
assert.match(config, /CRON_SECRET/);
assert.match(payment, /status: 410/);

const analyticsProvider = await read("src/components/AnalyticsProvider.tsx");
const analyticsLibrary = await read("src/lib/analytics.ts");
const rootLayout = await read("src/app/layout.tsx");
assert.ok(rootLayout.includes("gtmContainerId={gtmContainerId}"), "Root layout must pass the configured GTM container id to analytics.");
assert.match(rootLayout, /GA_MEASUREMENT_ID/, "Support the existing GA_MEASUREMENT_ID deployment variable when it contains a GTM id.");
assert.ok(analyticsProvider.includes("/^GTM-[A-Z0-9]+$/"), "GTM container ids must be validated.");
assert.match(analyticsProvider, /consent === "granted" && gtmId/, "GTM must load only after explicit analytics consent.");
assert.match(analyticsProvider, /google-tag-manager/, "Load the official GTM script.");
assert.ok(analyticsLibrary.includes("dataLayer.push"), "Ecommerce events must flow through GTM dataLayer.");
assert.ok(analyticsLibrary.includes("hasAnalyticsConsent()"), "Ecommerce tracking must require explicit analytics consent.");


const productImages = await read("src/lib/product-images.ts");
const publicCatalogApi = await read("src/app/api/catalog/route.ts");
const storeCatalog = await read("src/components/StoreCatalogExperience.tsx");
const productDetailPage = await read("src/app/store/[slug]/page.tsx");
const productDetailClient = await read("src/components/ProductDetailClient.tsx");
const resilientImage = await read("src/components/ResilientProductImage.tsx");

assert.ok(productImages.includes('"a2-bilona-ghee": "/images/lado-organics/Lado Organics Farm-Fresh Product Collection.webp"'), "Ghee must use an original image already uploaded to the repository");
assert.ok(productImages.includes('"tharparkar-dhoop": "/images/lado-organics/Lado Organics_ Pure Fragrance, Positive Vibes.webp"'), "Dhoop must use the selected original repository photo");
assert.ok(productImages.includes('"pure-kechua-khad": "/images/lado-organics/Lado Organics Farm-Fresh Product Collection.webp"'), "Vermicompost must use the original uploaded Lado collection photo");
await read("public/images/lado-organics/Lado Organics Farm-Fresh Product Collection.webp");
await read("public/images/lado-organics/Lado Organics_ Pure Fragrance, Positive Vibes.webp");
assert.doesNotMatch(home, /productImageFallback|fallbackSrc=/, "Homepage must use only each product catalogue image");
assert.match(resilientImage, /onError=\{\(\) => setFailed\(true\)\}/, "A failed original product photo must show a placeholder, not another image");
assert.match(storeCatalog, /products\.length === 0/);
assert.match(storeCatalog, /copy\.empty/);
assert.match(storeCatalog, /className="object-contain"/, "Store catalogue must show complete original packaging without cropping");
assert.ok(storeCatalog.includes("productImageFallback(product.slug)"), "Store catalogue must resolve the committed original image when the DB image URL is empty");
assert.ok(publicCatalogApi.includes("productImageFallback(String(product.slug))"), "Product API must resolve committed original photos when DB image URLs are empty");
assert.match(productDetailPage, /generateMetadata/, "PDP server route must provide SEO metadata");
assert.match(productDetailClient, /className="object-contain"/, "Product detail pages must show complete original packaging without cropping");

const agentWorker = await read("src/app/api/internal/agents/process/route.ts");
assert.ok(agentWorker.includes("a.status IN ('pending','approved') AND a.expires_at>NOW())"), "Tasks awaiting owner approval must not be cancelled by the worker");
assert.ok(agentWorker.includes("assigned_agent_key=$1 AND title=$2"), "Subtask duplicate check must bind the title");
const agentApprovalRoute = await read("src/app/api/admin/agents/route.ts");
const aiPermissionApproval = agentApprovalRoute.match(/if \(decision === "approved" && requestedAction === "use_ai_tokens"\) \{([\s\S]*?)\n        \}/)?.[1] || "";
assert.ok(aiPermissionApproval.includes("INSERT INTO public.local_ai_jobs"), "AI permission approval must queue a separate Local Gemma job");
assert.doesNotMatch(aiPermissionApproval, /attempts\s*=/, "AI permission approval must not count as a model execution attempt");
assert.match(await read("src/app/api/dashboard/profile/route.ts"), /resolution=ignore-duplicates/, "Loading a profile must not overwrite saved details");
assert.doesNotMatch(await read("src/app/api/community/posts/route.ts"), /body\.storagePath/, "Storage paths must not be taken from the client");

console.log("Full-roadmap contracts passed: migration 035, catalogue onboarding, empty-state UX, logo fallback, accessible homepage and 3D keyboard controls, transactional email outbox, worker security/retries, PDP SEO and payment gate.");
