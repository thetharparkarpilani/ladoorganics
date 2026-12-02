import type { ProductDTO } from "@/types/domain";
import { productImageFallback } from "@/lib/product-images";

export type FallbackStoreProduct = {
  slug: string;
  name_en: string;
  name_hi: string;
  name_ma: string;
  description_en: string;
  sku: string;
  price_inr: number;
  label: string;
  image_url?: string | null;
};

// Public display snapshot only. These prices and pack labels must never be
// treated as live stock or checkout authority while PostgreSQL is unavailable.
const SNAPSHOT: Omit<FallbackStoreProduct, "image_url">[] = [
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
    name_en: "\"Deep Work\" Bhunga Stay",
    name_hi: "\"डीप वर्क\" भुंगा स्टे",
    name_ma: "\"डीप वर्क\" भुंगा ठहराव",
    description_en: "A traditional Rajasthani bhunga stay in Pilani. Confirm dates and availability with the team.",
    sku: "LO-STAY-NIGHT",
    price_inr: 4000,
    label: "Night",
  },
];

export const FALLBACK_PRODUCTS: FallbackStoreProduct[] = SNAPSHOT.map((product) => ({
  ...product,
  image_url: productImageFallback(product.slug) || null,
}));

const FALLBACK_PRODUCT_DETAILS: ProductDTO[] = FALLBACK_PRODUCTS.map((product) => ({
  id: `snapshot-${product.slug}`,
  slug: product.slug,
  nameEn: product.name_en,
  nameHi: product.name_hi,
  nameMa: product.name_ma,
  descriptionEn: product.description_en,
  imageUrl: product.image_url,
  sourcingInfo: null,
  productionMethod: null,
  storageInstructions: null,
  // No price or stock is represented as live while the database is unavailable.
  variants: [],
}));

export function getFallbackProductBySlug(slug: string): ProductDTO | undefined {
  const product = FALLBACK_PRODUCT_DETAILS.find((item) => item.slug === slug);
  return product ? { ...product, variants: [] } : undefined;
}
