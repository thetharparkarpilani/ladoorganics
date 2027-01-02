/**
 * Next.js ISR background revalidation on Vercel can return "/index" (or empty)
 * from usePathname() for the root route "/". Normalizing avoids SSR/client
 * mismatches that otherwise leak inner-page chrome onto the homepage and leave
 * duplicate headers orphaned in the DOM after client navigation.
 */
export function normalizePathname(pathname: string | null | undefined): string {
  if (!pathname || pathname === "/index") return "/";
  const trimmed = pathname.length > 1 && pathname.endsWith("/")
    ? pathname.slice(0, -1)
    : pathname;
  return trimmed === "/index" ? "/" : trimmed || "/";
}

export function isHomePath(pathname: string | null | undefined): boolean {
  return normalizePathname(pathname) === "/";
}

export function isGlobalChromeHidden(pathname: string | null | undefined): boolean {
  const normalized = normalizePathname(pathname);
  return (
    normalized === "/" ||
    normalized === "/experience-3d" ||
    normalized.startsWith("/experience-3d/") ||
    normalized === "/admin" ||
    normalized.startsWith("/admin/")
  );
}
