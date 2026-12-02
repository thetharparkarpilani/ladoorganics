/**
 * Product photography must come from the product's own catalogue image URL.
 * Never substitute generic brand artwork or another product's packaging.
 * Keep this helper for compatibility with any older callers; it intentionally
 * returns no fallback image.
 */
export function productImageFallback(_slug: string): string | undefined {
  return undefined;
}
