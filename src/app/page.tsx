"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import type { ProductDTO, LocaleCode } from "@/types/domain";
import { useLocale } from "@/context/LocaleContext";
import { useCart } from "@/context/CartContext";
import { productImageFallback } from "@/lib/product-images";
import ResilientProductImage from "@/components/ResilientProductImage";
import FarmWorldSection from "@/components/FarmWorldSection";
import TrustAndProcessSection from "@/components/TrustAndProcessSection";
import EssentialsClubSection from "@/components/EssentialsClubSection";
import JournalLibrarySection from "@/components/JournalLibrarySection";
import CorporateGiftingSection from "@/components/CorporateGiftingSection";
import FarmExperienceSection from "@/components/FarmExperienceSection";
import BuildYourOwnExperience from "@/components/BuildYourOwnExperience";
import FarmCalculatorsSuite from "@/components/FarmCalculatorsSuite";
import GauSevaTransparencySection from "@/components/GauSevaTransparencySection";
import CartCheckoutDrawer from "@/components/CartCheckoutDrawer";

const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "";

const translations = {
  en: {
    announcement: "Rooted in Pilani, Rajasthan · Lado Love Pure",
    shop: "Shop collection", farm: "Our farm", story: "Our story", trace: "Traceability", search: "Search",
    account: "My account", bag: "Bag", headline: "A little closer to the farm. A little closer to what matters.",
    subhead: "Discover thoughtfully presented products and the living farm story behind Lado Organics, rooted in Pilani, Rajasthan.",
    explore: "Explore the collection", discover: "Discover our farm", collectionEyebrow: "THE LADO COLLECTION",
    collectionTitle: "Made with care. Shared with love.", collectionBody: "Explore the products currently listed by Lado. Product details, pack sizes and prices are shown from the live catalogue.",
    loading: "Bringing the current collection together…", unavailable: "The live collection is taking a short pause.",
    unavailableBody: "You can still browse the store catalogue. Current availability and prices are confirmed there.",
    browse: "Browse the store", noProducts: "The catalogue is being refreshed. Please check the store for current listings.",
    viewProduct: "Discover product", from: "From", farmTitle: "A story that begins in Pilani",
    farmBody: "Meet the place, the people and the traditional practices that shape the Lado story.",
    approach: "Our approach", traceTitle: "Know what you bring home",
    traceBody: "Explore available batch information and product details. We publish what can be verified.",
    traceAction: "Explore traceability", journal: "Stories, knowledge and updates",
    more: "More from Lado", moreBody: "Explore the wider Lado ecosystem at your own pace.",
    footer: "Rooted in tradition. Close to nature.", contact: "Contact", policies: "Policies",
    milk: "Milk", kesar: "Kesar", enquire: "Ask about availability", searchPlaceholder: "Search products and stories",
    pricePending: "Price shown on product page"
  },
  hi: {
    announcement: "पिलानी, राजस्थान से जुड़ी परंपरा · Lado Love Pure",
    shop: "उत्पाद", farm: "हमारा खेत", story: "हमारी कहानी", trace: "ट्रेसबिलिटी", search: "खोजें",
    account: "मेरा खाता", bag: "बैग", headline: "खेत से थोड़ा करीब। उन बातों से थोड़ा करीब जो मायने रखती हैं।",
    subhead: "पिलानी, राजस्थान से जुड़े Lado Organics के उत्पादों और खेत की कहानी को जानें।",
    explore: "उत्पाद देखें", discover: "हमारा खेत देखें", collectionEyebrow: "LADO संग्रह",
    collectionTitle: "देखभाल से तैयार। प्यार से साझा।", collectionBody: "Lado के वर्तमान कैटलॉग में उपलब्ध उत्पाद देखें।",
    loading: "वर्तमान संग्रह लोड हो रहा है…", unavailable: "लाइव संग्रह कुछ समय के लिए उपलब्ध नहीं है।",
    unavailableBody: "आप स्टोर कैटलॉग देख सकते हैं। उपलब्धता और कीमत की पुष्टि वहीं करें।",
    browse: "स्टोर देखें", noProducts: "कैटलॉग अपडेट हो रहा है। वर्तमान उत्पादों के लिए स्टोर देखें।",
    viewProduct: "उत्पाद देखें", from: "कीमत", farmTitle: "पिलानी से शुरू होती कहानी",
    farmBody: "Lado की कहानी से जुड़े स्थान, लोगों और पारंपरिक तरीकों को जानें।",
    approach: "हमारा तरीका", traceTitle: "जो घर लाएँ, उसे जानें",
    traceBody: "उपलब्ध बैच जानकारी और उत्पाद विवरण देखें। हम वही जानकारी साझा करते हैं जिसे सत्यापित किया जा सकता है।",
    traceAction: "ट्रेसबिलिटी देखें", journal: "कहानियाँ, जानकारी और अपडेट",
    more: "Lado की और बातें", moreBody: "Lado की अन्य सेवाएँ और अनुभव जानें।",
    footer: "परंपरा से जुड़ा। प्रकृति के करीब।", contact: "संपर्क", policies: "नीतियाँ",
    milk: "दूध", kesar: "केसर", enquire: "उपलब्धता पूछें", searchPlaceholder: "उत्पाद और कहानियाँ खोजें",
    pricePending: "कीमत उत्पाद पेज पर देखें"
  },
  ma: {
    announcement: "पिलानी, राजस्थान री परंपरा · Lado Love Pure",
    shop: "सामान", farm: "म्हारो खेत", story: "म्हारी कहाणी", trace: "बैच जांच", search: "खोज",
    account: "म्हारो खातो", bag: "थैली", headline: "खेत सूं थोड़ा नजदीक। जरूरी बातां सूं थोड़ा नजदीक।",
    subhead: "पिलानी, राजस्थान सूं जुड़्या Lado Organics रै सामान अर खेत री कहाणी जाणो।",
    explore: "संग्रह देखो", discover: "खेत देखो", collectionEyebrow: "LADO संग्रह",
    collectionTitle: "देखभाल सूं बण्या। प्यार सूं साझा।", collectionBody: "Lado री चालू उत्पाद सूची देखो।",
    loading: "चालू संग्रह आवै है…", unavailable: "लाइव संग्रह थोड़ी देर खातर उपलब्ध कोनी।",
    unavailableBody: "स्टोर सूची देख सको हो। उपलब्धता अर भाव री पुष्टि उथै करो।",
    browse: "स्टोर देखो", noProducts: "सूची अपडेट हो री है। चालू सामान खातर स्टोर देखो।",
    viewProduct: "सामान देखो", from: "भाव", farmTitle: "पिलानी सूं शुरू होवै कहाणी",
    farmBody: "Lado री कहाणी सूं जुड़्या ठिकाणा, लोग अर पुराणी रीति जाणो।",
    approach: "म्हारो तरीका", traceTitle: "घर लावो, तो जाण कै लावो",
    traceBody: "मौजूद बैच जानकारी अर उत्पाद विवरण देखो। पक्की जानकारी ही साझा करां।",
    traceAction: "बैच जांचो", journal: "कहाणी, जानकारी अर खबर",
    more: "Lado री और बातां", moreBody: "Lado रै बाकी अनुभव अर सेवा देखो।",
    footer: "परंपरा सूं जुड़्या। प्रकृति रै नजदीक।", contact: "संपर्क", policies: "नीति",
    milk: "दूध", kesar: "केसर", enquire: "उपलब्धता पूछो", searchPlaceholder: "सामान अर कहाणी खोजो",
    pricePending: "भाव उत्पाद पेज पर देखो"
  }
} satisfies Record<LocaleCode, Record<string, string>>;

function ProductCard({ product, locale, labels, onAdd }: {
  product: ProductDTO;
  locale: LocaleCode;
  labels: Record<string, string>;
  onAdd: (product: ProductDTO) => void;
}) {
  const title = (locale === "hi" ? product.nameHi : locale === "ma" ? product.nameMa : product.nameEn) || product.nameEn;
  const image = product.imageUrl || productImageFallback(product.slug);
  const imageCropPosition = product.slug === "a2-bilona-ghee" ? "25% 75%" : product.slug === "pure-kechua-khad" ? "75% 25%" : undefined;
  const variant = product.variants.find((item) => item.isDefault) || product.variants[0];

  return (
    <article className="lado-v2-product-card">
      <Link href={`/store/${product.slug}`} className="lado-v2-product-link" aria-label={`${labels.viewProduct}: ${title}`}>
        <div className="lado-v2-product-image">
          {image ? (
            <ResilientProductImage src={image} fallbackSrc={productImageFallback(product.slug)} alt={title} sizes="(max-width: 680px) 88vw, (max-width: 1050px) 44vw, 30vw" className={imageCropPosition ? "object-cover lado-product-crop" : "object-cover"} style={imageCropPosition ? { transformOrigin: imageCropPosition } : undefined} />
          ) : (
            <div className="lado-v2-product-art" aria-hidden="true">
              <span>LADO ORGANICS · PILANI</span><strong>{title}</strong><small>LADO LOVE PURE</small>
            </div>
          )}
          <span className="lado-v2-product-index">LADO · {product.slug.split("-").slice(0, 2).join(" ").toUpperCase()}</span>
        </div>
        <div className="lado-v2-product-copy">
          <h3>{title}</h3>
          <p>{product.descriptionEn}</p>
          <div className="lado-v2-product-meta">
            <span>{variant ? variant.label : labels.pricePending}</span>
            <strong>{variant && variant.priceInr > 0 ? `₹${variant.priceInr.toLocaleString("en-IN")}` : labels.pricePending}</strong>
          </div>
          <span className="lado-v2-text-link">{labels.viewProduct} <span aria-hidden="true">↗</span></span>
        </div>
      </Link>
      <button type="button" className="lado-v2-home-add" onClick={() => onAdd(product)} disabled={!variant || variant.stockQty <= 0}>
        {variant && variant.stockQty > 0 ? "Add to bag +" : "Currently unavailable"}
      </button>
    </article>
  );
}

export default function HomePage() {
  const { locale, setLocale } = useLocale();
  const { itemCount, setDrawerOpen, addToCart } = useCart();
  const copy = translations[locale] || translations.en;
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [catalogState, setCatalogState] = useState<"loading" | "ready" | "error">("loading");
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/catalog", { cache: "no-store", signal: controller.signal })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Catalogue unavailable")))
      .then((data) => {
        if (!Array.isArray(data?.catalog)) throw new Error("Invalid catalogue response");
        setProducts(data.catalog);
        setCatalogState("ready");
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setCatalogState("error");
      });
    return () => controller.abort();
  }, []);

  const visibleProducts = useMemo(() => products.filter((product) => product.slug !== "deep-work-bhunga-stay").slice(0, 6), [products]);
  const fallbackProducts = [
    { slug: "a2-bilona-ghee", name: "A2 Bilona Ghee", pack: "1 Liter", price: 5000, description: "Traditional Bilona ghee made from indigenous Tharparkar cow curd in Pilani, Rajasthan." },
    { slug: "tharparkar-dhoop", name: "Tharparkar Dhoop", pack: "Box", price: 1000, description: "Traditional dhoop prepared in Pilani using desi cow dung and natural botanical ingredients." },
    { slug: "pure-kechua-khad", name: "Pure Kechua Khad", pack: "5kg Bag", price: 2000, description: "Vermicompost for home gardens, terraces and soil care." },
  ];
  const orderFallbackProduct = (product: typeof fallbackProducts[number]) => {
    if (!whatsappNumber) return;
    const message = `Namaste Lado Organics! I would like to order ${product.name} ( ${product.pack} ) at the listed price ₹${product.price.toLocaleString("en-IN")}. Please confirm current stock, delivery and payment details.`;
    window.open(`https://wa.me/${whatsappNumber.replace(/\\D/g, "")}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  };
  const addHomeProduct = (product: ProductDTO) => {
    const variant = product.variants.find((item) => item.isDefault) || product.variants[0];
    if (!variant || variant.stockQty <= 0) return;
    addToCart({ variantId: variant.id, sku: variant.sku, title: `${product.nameEn} (${variant.label})`, priceInr: variant.priceInr, quantity: 1, maxStock: variant.stockQty });
  };

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = search.trim();
    window.location.href = value ? `/search?q=${encodeURIComponent(value)}` : "/search";
  };

  return (
    <div className="lado-home-v2">
      <a href="#main-content" className="lado-v2-skip">Skip to content</a>
      <div className="lado-v2-announcement">{copy.announcement}</div>
      <header className="lado-v2-header">
        <div className="lado-v2-header-inner">
          <Link href="/" className="lado-v2-brand" aria-label="Lado Organics home">
            {logoLoadFailed ? <span className="lado-v2-logo-fallback" role="img" aria-label="Lado Organics — Lado Love Pure"><strong>Lado</strong><small>ORGANICS</small></span> : <Image src="/images/lado-organics/Ladologo.png" alt="Lado Organics — Lado Love Pure" width={158} height={86} priority unoptimized onError={() => setLogoLoadFailed(true)} />}
          </Link>
          <button className="lado-v2-menu-button" type="button" aria-expanded={menuOpen} aria-controls="lado-v2-navigation" onClick={() => setMenuOpen((open) => !open)}>
            {menuOpen ? "Close" : "Menu"}
          </button>
          <nav id="lado-v2-navigation" className={menuOpen ? "lado-v2-nav is-open" : "lado-v2-nav"} aria-label="Main navigation">
            <Link href="#collection" onClick={() => setMenuOpen(false)}>{copy.shop}</Link>
            <Link href="#farm-world" onClick={() => setMenuOpen(false)}>{copy.farm}</Link>
            <Link href="/our-story" onClick={() => setMenuOpen(false)}>{copy.story}</Link>
            <Link href="/trace" onClick={() => setMenuOpen(false)}>{copy.trace}</Link>
            <Link href="/search" onClick={() => setMenuOpen(false)}>{copy.search}</Link>
            <Link href="/experience-3d" className="lado-v2-3d-link" onClick={() => setMenuOpen(false)}>Explore in 3D ↗</Link>
            <Link href="/contact" onClick={() => setMenuOpen(false)}>{copy.contact}</Link>
          </nav>
          <div className="lado-v2-actions">
            <label className="sr-only" htmlFor="lado-v2-locale">Choose language</label>
            <select id="lado-v2-locale" value={locale} onChange={(event) => setLocale(event.target.value as LocaleCode)}>
              <option value="en">EN</option><option value="hi">हिंदी</option><option value="ma">मारवाड़ी</option>
            </select>
            <Link href="/dashboard" className="lado-v2-account">{copy.account}</Link>
            <button type="button" className="lado-v2-bag" onClick={() => setDrawerOpen(true)} aria-label={`${copy.bag}, ${itemCount} items`}>{copy.bag}<span>{itemCount}</span></button>
          </div>
        </div>
      </header>

      <main id="home-main-content">
        <section className="lado-v2-hero" aria-labelledby="lado-v2-hero-title">
          <Image
            src="/images/lado-organics/Lado%20Organics_%20Pure%20Farm%20Traditions.png"
            alt="Lado Organics farm traditions in Pilani, Rajasthan"
            fill priority sizes="100vw" className="lado-v2-hero-image"
          />
          <div className="lado-v2-hero-shade" />
          <div className="lado-v2-hero-content">
            <p className="lado-v2-eyebrow">LADO ORGANICS <span>·</span> PILANI, RAJASTHAN</p>
            <h1 id="lado-v2-hero-title">{copy.headline}</h1>
            <p>{copy.subhead}</p>
            <div className="lado-v2-hero-actions">
              <Link href="/store" className="lado-v2-button is-primary">{copy.explore} <span aria-hidden="true">↗</span></Link>
              <Link href="#farm-world" className="lado-v2-button is-light">{copy.discover} <span aria-hidden="true">↓</span></Link>
            </div>
            <div className="lado-v2-hero-signature"><span className="lado-v2-seal">L</span><span><strong>Lado Love Pure</strong><small>Rooted in Pilani · Rajasthan · India</small></span></div>
          </div>
          <div className="lado-v2-hero-bottom"><span>01 / THE LADO STORY</span><span>SCROLL TO EXPLORE ↓</span></div>
        </section>

        <section className="lado-v2-promise" aria-label="Lado Organics values">
          <div><span>01</span><strong>Rooted in Pilani</strong><small>A real place and a living farm story.</small></div>
          <div><span>02</span><strong>Tradition with care</strong><small>Traditional methods, clearly explained.</small></div>
          <div><span>03</span><strong>Know what you buy</strong><small>Product information customers can check.</small></div>
        </section>

        <span id="collection" className="lado-v2-anchor" aria-hidden="true" />
        <section id="store" className="lado-v2-section lado-v2-collection">
          <div className="lado-v2-section-heading">
            <div><p className="lado-v2-eyebrow">{copy.collectionEyebrow}</p><h2>{copy.collectionTitle}</h2></div>
            <p>{copy.collectionBody}</p>
          </div>
          <form className="lado-v2-search" onSubmit={handleSearch} role="search">
            <label className="sr-only" htmlFor="lado-v2-product-search">{copy.search}</label>
            <input id="lado-v2-product-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={copy.searchPlaceholder} />
            <button type="submit" aria-label={copy.search}>⌕</button>
          </form>
          {catalogState === "loading" ? (
            <div className="lado-v2-state" role="status"><span className="lado-v2-loader" />{copy.loading}</div>
          ) : catalogState === "error" ? (
            <div className="lado-v2-product-grid" aria-label="Lado products available to order">
              {fallbackProducts.map((product) => (
                <article className="lado-v2-product-card" key={product.slug}>
                  <Link href={`/store/${product.slug}`} className="lado-v2-product-link">
                    <div className="lado-v2-product-image">
                      <ResilientProductImage src={productImageFallback(product.slug) || "/images/lado-organics/Lado%20Organics%20Natural%20Heritage%20Collection.png"} fallbackSrc="/images/lado-organics/Lado%20Organics%20Farm-Fresh%20Product%20Collection.png" alt={product.name} sizes="(max-width: 680px) 88vw, (max-width: 1050px) 44vw, 30vw" className="object-cover" />
                      <span className="lado-v2-product-index">LADO · PILANI</span>
                    </div>
                    <div className="lado-v2-product-copy">
                      <h3>{product.name}</h3><p>{product.description}</p>
                      <div className="lado-v2-product-meta"><span>{product.pack}</span><strong>₹{product.price.toLocaleString("en-IN")}</strong></div>
                    </div>
                  </Link>
                  <button type="button" className="lado-v2-home-add" onClick={() => orderFallbackProduct(product)}>Order on WhatsApp ↗</button>
                </article>
              ))}
            </div>
          ) : visibleProducts.length ? (
            <div className="lado-v2-product-grid">
              {visibleProducts.map((product) => <ProductCard key={product.id} product={product} locale={locale} labels={copy} onAdd={addHomeProduct} />)}
            </div>
          ) : (
            <div className="lado-v2-state lado-v2-state-error"><p>{copy.noProducts}</p><Link href="/store" className="lado-v2-button is-primary">{copy.browse} ↗</Link></div>
          )}
          <div className="lado-v2-collection-footer"><Link href="/store">{copy.browse} <span aria-hidden="true">↗</span></Link></div>
        </section>

        <section className="lado-v2-story-band">
          <div className="lado-v2-story-copy"><p className="lado-v2-eyebrow">{copy.approach}</p><h2>{copy.farmTitle}</h2><p>{copy.farmBody}</p><Link href="/our-story" className="lado-v2-text-link">{copy.discover} ↗</Link></div>
          <div className="lado-v2-story-image"><Image src="/images/lado-organics/Lado%20Organics_%20Pure%20Farm%20Traditions.png" alt="The Lado Organics farm story" fill sizes="(max-width: 760px) 100vw, 50vw" /></div>
        </section>

        <FarmWorldSection />
        <TrustAndProcessSection whatsappNumber={whatsappNumber} />
        <EssentialsClubSection />

        <section className="lado-v2-trace-band">
          <div><p className="lado-v2-eyebrow">{copy.trace}</p><h2>{copy.traceTitle}</h2><p>{copy.traceBody}</p></div>
          <Link href="/trace" className="lado-v2-button is-primary">{copy.traceAction} ↗</Link>
        </section>

        <section className="lado-v2-journal-heading"><p className="lado-v2-eyebrow">{copy.journal}</p><h2>Notes from the farm, the craft and the everyday.</h2></section>
        <JournalLibrarySection locale={locale} />
        <CorporateGiftingSection whatsappNumber={whatsappNumber} />

        <section className="lado-v2-more">
          <div><p className="lado-v2-eyebrow">{copy.more}</p><h2>There is more to discover.</h2><p>{copy.moreBody}</p></div>
          <div className="lado-v2-more-links">
            <Link href="/contact?topic=milk">{copy.milk} · {copy.enquire} ↗</Link>
            <Link href="/contact?topic=kesar">{copy.kesar} · {copy.enquire} ↗</Link>
            <Link href="/dashboard">Customer account ↗</Link>
            <Link href="/policies">{copy.policies} ↗</Link>
          </div>
        </section>

        <details className="lado-v2-explore-more">
          <summary>{copy.more} — explore farm experiences, tools and community</summary>
          <div className="lado-v2-extra-modules">
            <FarmExperienceSection whatsappNumber={whatsappNumber} />
            <BuildYourOwnExperience whatsappNumber={whatsappNumber} />
            <FarmCalculatorsSuite locale={locale} />
            <GauSevaTransparencySection />
          </div>
        </details>
      </main>

      <footer className="lado-v2-footer">
        <div className="lado-v2-footer-main">
          <Link href="/" aria-label="Lado Organics home">{logoLoadFailed ? <span className="lado-v2-logo-fallback is-footer" role="img" aria-label="Lado Organics"><strong>Lado</strong><small>ORGANICS</small></span> : <Image src="/images/lado-organics/Ladologo.png" alt="Lado Organics" width={170} height={92} unoptimized onError={() => setLogoLoadFailed(true)} />}</Link>
          <p>{copy.footer}<br />Lado Love Pure · Pilani, Rajasthan</p>
          <nav aria-label="Footer navigation"><Link href="/store">{copy.shop}</Link><Link href="/our-story">{copy.story}</Link><Link href="/trace">{copy.trace}</Link><Link href="/contact">{copy.contact}</Link><Link href="/experience-3d">Explore in 3D</Link><Link href="/policies">{copy.policies}</Link><Link href="/dashboard">{copy.account}</Link></nav>
        </div>
        <div className="lado-v2-footer-bottom"><span>© {new Date().getFullYear()} Lado Organics</span><span>Made with care in Pilani, Rajasthan, India</span><span>Lado Love Pure</span></div>
      </footer>
      <CartCheckoutDrawer />
    </div>
  );
}
