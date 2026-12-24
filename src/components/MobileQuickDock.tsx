"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "@/context/CartContext";

const HIDDEN_PREFIXES = ["/admin", "/login", "/auth", "/checkout", "/experience-3d"];

/**
 * Fixed 5-slot mobile thumb navigation dock with elevated gold Quick Buy button.
 */
export default function MobileQuickDock() {
  const pathname = usePathname() || "/";
  const { itemCount, setDrawerOpen } = useCart();

  if (HIDDEN_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return null;
  }

  return (
    <nav className="lado-mobile-dock" aria-label="Mobile quick navigation">
      <Link href="/store" className={pathname.startsWith("/store") ? "is-active" : undefined} aria-current={pathname.startsWith("/store") ? "page" : undefined}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M4 7h16l-1.5 11h-13L4 7Z" />
          <path d="M8 7a4 4 0 0 1 8 0" />
        </svg>
        <span>Shop</span>
      </Link>
      <Link href="/experiences" className={pathname.startsWith("/experiences") ? "is-active" : undefined} aria-current={pathname.startsWith("/experiences") ? "page" : undefined}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M3 19h18M5 19l7-11 7 11" />
        </svg>
        <span>Farm</span>
      </Link>
      <button
        type="button"
        className="lado-mobile-dock-fab"
        aria-label={`Quick Buy bag (${itemCount} items)`}
        onClick={() => setDrawerOpen(true)}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
          <path d="M6 8h12l-1 11H7L6 8Z" />
          <path d="M9 8a3 3 0 0 1 6 0" />
        </svg>
        {itemCount > 0 && <span className="lado-mobile-dock-badge" aria-hidden="true">{itemCount}</span>}
      </button>
      <Link href="/trace" className={pathname.startsWith("/trace") ? "is-active" : undefined} aria-current={pathname.startsWith("/trace") ? "page" : undefined}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3h-3zM18 18h2v2h-2z" />
        </svg>
        <span>Trace</span>
      </Link>
      <Link href="/dashboard" className={pathname.startsWith("/dashboard") ? "is-active" : undefined} aria-current={pathname.startsWith("/dashboard") ? "page" : undefined}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20a8 8 0 0 1 16 0" />
        </svg>
        <span>Account</span>
      </Link>
    </nav>
  );
}
