const PRODUCT_IMAGE_FALLBACKS: Record<string, string> = {
  "a2-bilona-ghee": "/images/lado-organics/Lado%20Organics%20Natural%20Heritage%20Collection.png",
  "tharparkar-dhoop": "/images/lado-organics/Lado%20Organics%20Tharparkar%20Dhoop.png",
  "pure-kechua-khad": "/images/lado-organics/Lado%20Organics%20Natural%20Heritage%20Collection.png",
  "deep-work-bhunga-stay": "/images/lado-organics/Lado%20Organics%20Rustic%20Farm%20Showcase.png",
};

export function productImageFallback(slug: string): string | undefined {
  return PRODUCT_IMAGE_FALLBACKS[slug];
}
