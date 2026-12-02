/**
 * Original repository product photography.
 * Use the dedicated Dhoop pack image and the original multi-product collection
 * artwork for Ghee and Vermicompost; never alter or crop source packaging.
 */
const ORIGINAL_PRODUCT_IMAGES: Record<string, string> = {
  "a2-bilona-ghee": "/images/lado-organics/Lado Organics Natural Heritage Collection.png",
  "tharparkar-dhoop": "/images/lado-organics/Lado Organics Tharparkar Dhoop Heritage Display.png",
  "pure-kechua-khad": "/images/lado-organics/Lado Organics Natural Heritage Collection.png",
};

export function productImageFallback(slug: string): string | undefined {
  return ORIGINAL_PRODUCT_IMAGES[slug];
}
