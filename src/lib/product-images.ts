/**
 * Only map a product to a dedicated original image that matches that product.
 * Multi-product collages are not used as single-product pack shots.
 * Source files are preserved exactly as uploaded.
 */
const ORIGINAL_PRODUCT_IMAGES: Record<string, string> = {
  "tharparkar-dhoop": "/images/lado-organics/Lado Organics Tharparkar Dhoop Heritage Display.png",
};

export function productImageFallback(slug: string): string | undefined {
  return ORIGINAL_PRODUCT_IMAGES[slug];
}
