/**
 * Use only original product photography already committed to the repository.
 * Collection photography is deliberately used only where no dedicated
 * individual package photo exists; source files are never transformed.
 */
const ORIGINAL_PRODUCT_IMAGES: Record<string, string> = {
  "a2-bilona-ghee": "/images/lado-organics/Lado Organics Farm-Fresh Product Collection.webp",
  "tharparkar-dhoop": "/images/lado-organics/Lado Organics_ Pure Fragrance, Positive Vibes.webp",
  "pure-kechua-khad": "/images/lado-organics/Lado Organics Farm-Fresh Product Collection.webp",
  "deep-work-bhunga-stay": "/images/lado-organics/Lado Organics Rustic Farm Showcase.webp",
};

export function productImageFallback(slug: string): string | undefined {
  return ORIGINAL_PRODUCT_IMAGES[slug];
}
