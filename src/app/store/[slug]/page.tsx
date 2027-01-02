import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { productImageFallback } from "@/lib/product-images";
import type { ProductDTO } from "@/types/domain";
import ProductDetailClient from "@/components/ProductDetailClient";
import { SITE_URL } from "@/lib/seo-metadata";

export const revalidate = 60;

type PageProps = {
  params: Promise<{ slug: string }>;
};

// null: no such active product. undefined: the database could not be asked.
const fetchProductBySlug = cache(async function fetchProductBySlug(slug: string): Promise<ProductDTO | null | undefined> {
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
    return undefined;
  }
});

/** Cut at a word boundary and say where the product comes from. */
function productMetaDescription(text: string): string {
  const suffix = " From Lado Organics, Pilani, Rajasthan.";
  const limit = 158 - suffix.length;
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= limit) return `${clean}${suffix}`;
  const cut = clean.slice(0, limit);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[,;:.—-]+$/, "")}…${suffix}`;
}

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const { slug } = await props.params;
  const product = await fetchProductBySlug(slug);
  if (product === null) {
    return {
      title: "Product Not Found | Lado Organics Pilani",
      description: "Explore pure A2 Bilona Ghee, Tharparkar Dhoop, vermicompost, and Bhunga farm stays crafted in Pilani, Rajasthan.",
      robots: { index: false, follow: true },
    };
  }
  if (product === undefined) {
    return {
      title: "Farm Store | Lado Organics Pilani",
      description: "Explore pure A2 Bilona Ghee, Tharparkar Dhoop, vermicompost, and Bhunga farm stays crafted in Pilani, Rajasthan.",
    };
  }

  const title = `${product.nameEn} | Lado Organics, Pilani`;
  const description = productMetaDescription(product.descriptionEn);
  const image = product.imageUrl || "/images/lado-organics/logo-schema.png";

  return {
    title,
    description,
    alternates: { canonical: `/store/${encodeURIComponent(slug)}` },
    openGraph: {
      title,
      description,
      type: "website",
      locale: "en_IN",
      url: `${SITE_URL}/store/${encodeURIComponent(slug)}`,
      images: [{ url: image, width: 1200, height: 630, alt: product.nameEn }],
    },
    twitter: {
      card: "summary_large_image",
      site: "@ladoorganics",
      title,
      description,
      images: [image],
    },
  };
}

export default async function ProductDetailPage(props: PageProps) {
  const { slug } = await props.params;
  const found = await fetchProductBySlug(slug);
  if (found === null) notFound();
  const initialProduct = found ?? null;
  const defaultVariant =
    initialProduct?.variants.find((v) => v.isDefault) || initialProduct?.variants[0];

  let ratingSummary: { count: number; avg: number } | null = null;
  if (initialProduct) {
    try {
      const reviewAgg = await db.query(
        "SELECT COUNT(*)::int AS cnt, ROUND(AVG(rating)::numeric, 2) AS avg FROM reviews WHERE product_slug = $1 AND is_approved = TRUE",
        [slug]
      );
      const cnt = Number(reviewAgg.rows[0]?.cnt || 0);
      const avg = Number(reviewAgg.rows[0]?.avg || 0);
      if (cnt > 0 && Number.isFinite(avg) && avg > 0) {
        ratingSummary = { count: cnt, avg };
      }
    } catch {
      // Non-fatal if reviews table is unavailable during SSR
    }
  }

  const canonicalUrl = `${SITE_URL}/store/${encodeURIComponent(slug)}`;
  const absoluteImageUrl = initialProduct?.imageUrl
    ? new URL(initialProduct.imageUrl, SITE_URL).toString()
    : undefined;
  const isExperience = slug === "deep-work-bhunga-stay";
  const policyDetails = isExperience
    ? {}
    : {
        hasMerchantReturnPolicy: {
          "@type": "MerchantReturnPolicy",
          applicableCountry: "IN",
          returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
          merchantReturnLink: `${SITE_URL}/policies/refunds`,
        },
        shippingDetails: {
          "@type": "OfferShippingDetails",
          shippingRate: {
            "@type": "MonetaryAmount",
            value: "0",
            currency: "INR",
          },
          shippingDestination: { "@type": "DefinedRegion", addressCountry: "IN" },
          deliveryTime: {
            "@type": "ShippingDeliveryTime",
            handlingTime: { "@type": "QuantitativeValue", minValue: 2, maxValue: 4, unitCode: "DAY" },
            transitTime: { "@type": "QuantitativeValue", minValue: 2, maxValue: 7, unitCode: "DAY" },
          },
        },
      };
  const prices = (initialProduct?.variants || [])
    .map((v) => Number(v.priceInr))
    .filter((n) => Number.isFinite(n) && n > 0);
  const inStockCount = (initialProduct?.variants || []).some((v) => Number(v.stockQty) > 0);

  const jsonLd = initialProduct
    ? {
        "@context": "https://schema.org",
        "@type": "Product",
        name: initialProduct.nameEn,
        description: initialProduct.descriptionEn,
        url: canonicalUrl,
        sku: defaultVariant?.sku || undefined,
        image: absoluteImageUrl,
        brand: { "@type": "Brand", name: "Lado Organics" },
        ...(ratingSummary
          ? {
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: ratingSummary.avg,
                reviewCount: ratingSummary.count,
                bestRating: 5,
                worstRating: 1,
              },
            }
          : {}),
        offers:
          initialProduct.variants.length > 1 && prices.length > 1
            ? {
                "@type": "AggregateOffer",
                priceCurrency: "INR",
                lowPrice: Math.min(...prices).toFixed(2),
                highPrice: Math.max(...prices).toFixed(2),
                offerCount: initialProduct.variants.length,
                availability: inStockCount ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
                url: canonicalUrl,
                offers: initialProduct.variants.map((variant) => ({
                  "@type": "Offer",
                  sku: variant.sku,
                  name: variant.label,
                  priceCurrency: "INR",
                  price: Number(variant.priceInr).toFixed(2),
                  priceValidUntil: new Date(Date.now() + 90 * 86400_000).toISOString().slice(0, 10),
                  availability: Number(variant.stockQty) > 0
                    ? "https://schema.org/InStock"
                    : "https://schema.org/OutOfStock",
                  seller: { "@id": `${SITE_URL}/#organization` },
                  url: canonicalUrl,
                  itemCondition: "https://schema.org/NewCondition",
                  ...policyDetails,
                })),
              }
            : defaultVariant
              ? {
                  "@type": "Offer",
                  name: defaultVariant.label,
                  priceCurrency: "INR",
                  price: Number(defaultVariant.priceInr).toFixed(2),
                  availability:
                    Number(defaultVariant.stockQty) > 0
                      ? "https://schema.org/InStock"
                      : "https://schema.org/OutOfStock",
                  seller: { "@id": `${SITE_URL}/#organization` },
                  url: canonicalUrl,
                  itemCondition: "https://schema.org/NewCondition",
                  ...policyDetails,
                }
              : undefined,
      }
    : null;

  const breadcrumbLd = initialProduct
    ? {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "Store", item: `${SITE_URL}/store` },
          { "@type": "ListItem", position: 3, name: initialProduct.nameEn, item: canonicalUrl },
        ],
      }
    : null;

  return (
    <>
      {breadcrumbLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, "\\u003c") }}
        />
      )}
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
