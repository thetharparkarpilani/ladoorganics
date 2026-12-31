import { db } from "@/lib/db";
import StoreCatalogExperience, { type StoreCatalogItem } from "@/components/StoreCatalogExperience";
import { productImageFallback } from "@/lib/product-images";
import { SITE_URL, createPageMetadata } from "@/lib/seo-metadata";
import BreadcrumbJsonLd from "@/components/BreadcrumbJsonLd";

export const revalidate = 60;

export const metadata = createPageMetadata({
  title: "Shop A2 Bilona Ghee & Farm Products | Lado Organics",
  description: "Shop A2 Bilona Ghee, Tharparkar Dhoop, Pure Kechua Khad, and Bhunga stays direct from Lado Organics in Pilani, Rajasthan. Live prices and batch codes.",
  path: "/store",
});

type StoreProduct = {
  slug: string;
  name_en: string;
  name_hi?: string | null;
  name_ma?: string | null;
  description_en: string;
  sku: string;
  price_inr: number;
  label: string;
  image_url?: string | null;
};

// Last verified catalogue snapshot. This keeps the collection usable if the
// Preview/production PostgreSQL connection is temporarily unavailable.
const FALLBACK_PRODUCTS: StoreProduct[] = [
  {
    slug: "a2-bilona-ghee",
    name_en: "A2 Bilona Ghee",
    name_hi: "A2 बिलोना घी",
    name_ma: "A2 बिलोना घी",
    description_en: "Traditional Bilona ghee made from indigenous Tharparkar cow curd in Pilani, Rajasthan.",
    sku: "LO-GHEE-1L",
    price_inr: 5000,
    label: "1 Liter",
  },
  {
    slug: "tharparkar-dhoop",
    name_en: "Tharparkar Dhoop",
    name_hi: "थारपारकर धूप",
    name_ma: "थारपारकर धूप",
    description_en: "Traditional dhoop prepared in Pilani using desi cow dung and natural botanical ingredients.",
    sku: "LO-DHOOP-BOX",
    price_inr: 1000,
    label: "Box",
  },
  {
    slug: "pure-kechua-khad",
    name_en: "Pure Kechua Khad",
    name_hi: "शुद्ध केंचुआ खाद",
    name_ma: "चोखी केंचुआ खाद",
    description_en: "Vermicompost for home gardens, terraces and soil care.",
    sku: "LO-KHAD-5KG",
    price_inr: 2000,
    label: "5kg Bag",
  },
  {
    slug: "deep-work-bhunga-stay",
    name_en: '"Deep Work" Bhunga Stay',
    name_hi: '"डीप वर्क" भुंगा स्टे',
    name_ma: '"डीप वर्क" भुंगा ठहराव',
    description_en: "A traditional Rajasthani bhunga stay in Pilani. Confirm dates and availability with the team.",
    sku: "LO-STAY-NIGHT",
    price_inr: 4000,
    label: "Night",
  },
];

async function getProducts(): Promise<{ products: StoreProduct[]; catalogError: boolean }> {
  try {
    const result = await db.query(`
      SELECT DISTINCT ON (p.id)
        p.slug, p.name_en, p.name_hi, p.name_ma, p.description_en, p.image_url,
        v.sku, v.price_inr, v.label
      FROM products p
      JOIN product_variants v ON p.id = v.product_id AND v.stock_qty > 0
      WHERE p.is_active = TRUE
      ORDER BY p.id, v.is_default DESC, v.label ASC
    `);
    if (result.rows.length > 0) {
      return { products: result.rows as StoreProduct[], catalogError: false };
    }
    console.warn("Live store catalogue returned no in-stock rows; using verified catalogue snapshot.");
    return { products: FALLBACK_PRODUCTS, catalogError: true };
  } catch (error) {
    console.error("Live store catalogue unavailable; using verified catalogue snapshot:", error);
    return { products: FALLBACK_PRODUCTS, catalogError: true };
  }
}

const DESCRIPTION: Record<"hi" | "ma", Record<string, string>> = {
  hi: {
    "a2-bilona-ghee": "पिलानी, राजस्थान में देसी थारपारकर गाय के दही से पारंपरिक बिलोना विधि द्वारा तैयार घी।",
    "tharparkar-dhoop": "देसी थारपारकर गाय के गोबर और प्राकृतिक वनस्पति सामग्री से पिलानी में तैयार धूप।",
    "pure-kechua-khad": "केंचुओं की मदद से तैयार जैविक खाद। सही उपयोग और मात्रा के लिए उत्पाद का लेबल देखें।",
    "deep-work-bhunga-stay": "पिलानी में पारंपरिक राजस्थानी मिट्टी की वास्तुकला वाला भुंगा ठहराव। तारीख और उपलब्धता टीम से पक्की करें।",
  },
  ma: {
    "a2-bilona-ghee": "पिलानी में देसी थारपारकर गाय रै दही नै पुराणी लकड़ी री बिलोना सूं मथकै बणायो घी।",
    "tharparkar-dhoop": "देसी थारपारकर गाय रै गोबर अर कुदरती वनस्पति सूं पिलानी में बणाई धूप।",
    "pure-kechua-khad": "केंचुआ री मदद सूं बणाई जैविक खाद। सही उपयोग अर मात्रा खातर पैकेट रो लेबल देखो।",
    "deep-work-bhunga-stay": "पिलानी में राजस्थानी माटी री पुराणी बनावट वालो भुंगा ठहराव। तारीख अर जगह टीम सूं पक्की करो।",
  },
};

export default async function StoreCatalogPage() {
  const { products, catalogError } = await getProducts();
  const catalogItems: StoreCatalogItem[] = products.map((product) => ({
    slug: product.slug,
    name: product.name_en,
    nameHi: product.name_hi || product.name_en,
    nameMa: product.name_ma || product.name_en,
    description: product.description_en,
    descriptionHi: DESCRIPTION.hi[product.slug] || product.description_en,
    descriptionMa: DESCRIPTION.ma[product.slug] || product.description_en,
    sku: product.sku,
    priceInr: Number(product.price_inr),
    packLabel: product.label,
    imageUrl: product.image_url || productImageFallback(product.slug),
  }));

  const storeJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Lado Organics Store — Pilani, Rajasthan",
    url: `${SITE_URL}/store`,
    description:
      "Traditional Tharparkar A2 Bilona Ghee, Tharparkar Dhoop, Pure Kechua Khad, and Deep Work Bhunga Stays direct from Pilani, Rajasthan.",
    mainEntity: {
      "@type": "ItemList",
      itemListElement: catalogItems.map((item, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        item: {
          "@type": "Product",
          name: item.name,
          url: `${SITE_URL}/store/${item.slug}`,
          sku: item.sku,
          description: item.description,
          ...(item.imageUrl ? { image: new URL(item.imageUrl, SITE_URL).toString() } : {}),
          brand: { "@type": "Brand", name: "Lado Organics" },
          ...(!catalogError && item.priceInr > 0
            ? {
                offers: {
                  "@type": "Offer",
                  priceCurrency: "INR",
                  price: item.priceInr,
                  availability: "https://schema.org/InStock",
                  seller: { "@id": `${SITE_URL}/#organization` },
                  url: `${SITE_URL}/store/${item.slug}`,
                },
              }
            : {}),
        },
      })),
    },
  };

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", path: "/" },
          { name: "Store", path: "/store" },
        ]}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(storeJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <StoreCatalogExperience products={catalogItems} catalogError={catalogError} />
    </>
  );
}
