import HomePageClient from "@/components/HomePageClient";
import { db } from "@/lib/db";
import { productImageFallback } from "@/lib/product-images";
import { createPageMetadata } from "@/lib/seo-metadata";
import type { ProductDTO, ProductVariantDTO } from "@/types/domain";

export const revalidate = 60;

export const metadata = createPageMetadata({
  title: "Lado Organics | A2 Bilona Ghee & Tharparkar Farm, Pilani",
  description: "Discover Lado Organics, rooted in Pilani, Rajasthan. Explore traditional A2 Bilona Ghee, indigenous Tharparkar farm heritage, farm products and our story.",
  path: "/",
});

type CatalogRow = {
  id: string;
  slug: string;
  name_en: string;
  name_hi: string | null;
  name_ma: string | null;
  description_en: string;
  image_url: string | null;
  sourcing_info: string | null;
  production_method: string | null;
  storage_instructions: string | null;
  variants: Array<{
    id: string;
    sku: string;
    label: string;
    priceInr: number | string;
    stockQty: number | string;
    isDefault: boolean;
  }> | null;
};

async function loadInitialProducts(): Promise<{ products: ProductDTO[]; error: boolean }> {
  try {
    const result = await db.query(
      `SELECT p.id, p.slug, p.name_en, p.name_hi, p.name_ma, p.description_en,
              p.image_url, p.sourcing_info, p.production_method, p.storage_instructions,
              COALESCE(
                jsonb_agg(
                  jsonb_build_object(
                    'id', pv.id, 'sku', pv.sku, 'label', pv.label,
                    'priceInr', pv.price_inr, 'stockQty', pv.stock_qty, 'isDefault', pv.is_default
                  ) ORDER BY pv.is_default DESC, pv.label ASC
                ) FILTER (WHERE pv.id IS NOT NULL),
                '[]'::jsonb
              ) AS variants
         FROM public.products p
         LEFT JOIN public.product_variants pv ON pv.product_id = p.id AND pv.stock_qty > 0
        WHERE p.is_active = TRUE
        GROUP BY p.id
        ORDER BY p.created_at ASC`
    );
    const products: ProductDTO[] = (result.rows as CatalogRow[]).map((p) => ({
      id: String(p.id),
      slug: String(p.slug),
      nameEn: String(p.name_en),
      nameHi: p.name_hi,
      nameMa: p.name_ma,
      descriptionEn: String(p.description_en || ""),
      imageUrl: p.image_url || productImageFallback(String(p.slug)),
      sourcingInfo: p.sourcing_info,
      productionMethod: p.production_method,
      storageInstructions: p.storage_instructions,
      variants: (p.variants || []).map((v): ProductVariantDTO => ({
        id: String(v.id),
        sku: String(v.sku),
        label: String(v.label),
        priceInr: Number(v.priceInr),
        stockQty: Number(v.stockQty),
        isDefault: Boolean(v.isDefault),
      })),
    }));
    return { products, error: false };
  } catch {
    return { products: [], error: true };
  }
}

export default async function HomePage() {
  const { products, error } = await loadInitialProducts();
  return <HomePageClient initialProducts={products} initialCatalogError={error} />;
}
