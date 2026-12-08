import type { Metadata } from "next";
import { db } from "@/lib/db";
import { productImageFallback } from "@/lib/product-images";
import type { ProductDTO } from "@/types/domain";
import ProductDetailClient from "@/components/ProductDetailClient";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

async function fetchProductBySlug(slug: string): Promise<ProductDTO | null> {
  try {
    const result = await db.query(
      `SELECT
         p.id,
         p.slug,
         p.name_en,
         p.name_hi,
         p.name_ma,
         p.description_en,
         p.image_url,
         p.sourcing_info,
         p.production_method,
         p.storage_instructions,
         COALESCE(
           jsonb_agg(
             jsonb_build_object(
               'id', pv.id,
               'sku', pv.sku,
               'label', pv.label,
               'priceInr', pv.price_inr,
               'stockQty', pv.stock_qty,
               'isDefault', pv.is_default
             ) ORDER BY pv.is_default DESC, pv.label ASC
           ) FILTER (WHERE pv.id IS NOT NULL),
           '[]'::jsonb
         ) AS variants
       FROM products p
       LEFT JOIN product_variants pv ON pv.product_id = p.id
      WHERE p.slug = $1 AND p.is_active = TRUE
      GROUP BY p.id
      LIMIT 1`,
      [slug]
    );
    const row = result.rows[0] as
      | {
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
          }>;
        }
      | undefined;

    if (!row) return null;
    return {
      id: row.id,
      slug: row.slug,
      nameEn: row.name_en,
      nameHi: row.name_hi,
      nameMa: row.name_ma,
      descriptionEn: row.description_en,
      imageUrl: row.image_url || productImageFallback(row.slug),
      sourcingInfo: row.sourcing_info,
      productionMethod: row.production_method,
      storageInstructions: row.storage_instructions,
      variants: (row.variants || []).map((variant) => ({
        id: variant.id,
        sku: variant.sku,
        label: variant.label,
        priceInr: Number(variant.priceInr || 0),
        stockQty: Number(variant.stockQty || 0),
        isDefault: Boolean(variant.isDefault),
      })),
    };
  } catch {
    return null;
  }
}

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const { slug } = await props.params;
  const product = await fetchProductBySlug(slug);
  if (!product) {
    return {
      title: "Farm Store | Lado Organics Pilani",
      description: "Explore pure A2 Bilona Ghee, Tharparkar Dhoop, vermicompost, and Bhunga farm stays crafted in Pilani, Rajasthan.",
    };
  }

  const defaultVariant = product.variants.find((v) => v.isDefault) || product.variants[0];
  const title = `${product.nameEn}${defaultVariant ? ` (₹${defaultVariant.priceInr.toLocaleString("en-IN")})` : ""} | Lado Organics`;
  const description = product.descriptionEn.slice(0, 158);
  const image = product.imageUrl || "/images/lado-organics/Ladologo.png";

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [{ url: image, alt: product.nameEn }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

export default async function ProductDetailPage(props: PageProps) {
  const { slug } = await props.params;
  const initialProduct = await fetchProductBySlug(slug);
  const defaultVariant =
    initialProduct?.variants.find((v) => v.isDefault) || initialProduct?.variants[0];

  const jsonLd = initialProduct
    ? {
        "@context": "https://schema.org",
        "@type": "Product",
        name: initialProduct.nameEn,
        description: initialProduct.descriptionEn,
        image: initialProduct.imageUrl || undefined,
        brand: { "@type": "Brand", name: "Lado Organics" },
        offers: defaultVariant
          ? {
              "@type": "Offer",
              priceCurrency: "INR",
              price: Number(defaultVariant.priceInr).toFixed(2),
              availability:
                Number(defaultVariant.stockQty) > 0
                  ? "https://schema.org/InStock"
                  : "https://schema.org/OutOfStock",
              url: `https://ladoorganics.in/store/${encodeURIComponent(slug)}`,
              itemCondition: "https://schema.org/NewCondition",
            }
          : undefined,
      }
    : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <ProductDetailClient slug={slug} initialProduct={initialProduct} />
    </>
  );
}
