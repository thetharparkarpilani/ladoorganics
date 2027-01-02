"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useLocale } from "@/context/LocaleContext";
import { useCart } from "@/context/CartContext";
import type { LocaleCode } from "@/types/domain";
import CartCheckoutDrawer from "@/components/CartCheckoutDrawer";
import { FARM_MAPS_URL } from "@/lib/farm-location";
import SocialLinks from "@/components/SocialLinks";
import AmbientSoundToggle from "@/components/AmbientSoundToggle";
import { isGlobalChromeHidden, normalizePathname } from "@/lib/pathname";

export default function GlobalSiteChrome() {
  const pathname = normalizePathname(usePathname());
  const { locale, setLocale } = useLocale();
  const { itemCount, setDrawerOpen } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const [headerLogoLoadFailed, setHeaderLogoLoadFailed] = useState(false);

  useEffect(() => { setMenuOpen(false); }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  // The homepage and 3D farm experience own their editorial header and footer; admin has a separate workspace shell.
  if (isGlobalChromeHidden(pathname)) return null;

  const labels = locale === "hi"
    ? { shop: "उत्पाद", blog: "ब्लॉग", knowledge: "ज्ञान केंद्र", community: "समुदाय", story: "हमारी कहानी", search: "खोजें", account: "मेरा खाता", contact: "संपर्क", bag: "बैग", menu: "मेन्यू", close: "बंद करें" }
    : locale === "ma"
      ? { shop: "सामान", blog: "ब्लॉग", knowledge: "ज्ञान केंद्र", community: "समुदाय", story: "म्हारी कहाणी", search: "खोज", account: "म्हारो खातो", contact: "संपर्क", bag: "थैली", menu: "मेन्यू", close: "बंद" }
      : { shop: "Shop", blog: "Blog", knowledge: "Knowledge", community: "Community", story: "Our story", search: "Search", account: "My account", contact: "Contact", bag: "Bag", menu: "Menu", close: "Close" };

  const closeMenu = () => setMenuOpen(false);
  const isCurrent = (href: string) => href === "/store"
    ? pathname === "/store" || pathname.startsWith("/store/")
    : pathname === href || pathname.startsWith(href + "/");

  return (
    <>
      <a href="#main-content" className="lado-skip-link">Skip to content</a>
      <header className="lado-global-header">
        <div className="lado-global-header-inner">
          <Link href="/" className="lado-global-brand" aria-label="Lado Organics home" onClick={closeMenu}>
            {headerLogoLoadFailed ? <span role="img" aria-label="Lado Organics — Lado Love Pure" className="flex flex-col leading-none"><strong className="font-serif text-xl">Lado</strong><small className="mt-1 text-[8px] font-bold tracking-[0.25em]">ORGANICS</small></span> : <Image src="/images/lado-organics/logo-ui.webp" alt="Lado Organics — Lado Love Pure" width={150} height={82} priority sizes="130px" onError={() => setHeaderLogoLoadFailed(true)} />}
          </Link>
          <button className="lado-global-menu-toggle" type="button" aria-expanded={menuOpen} aria-controls="lado-global-nav" onClick={() => setMenuOpen(value => !value)}>
            {menuOpen ? labels.close : labels.menu}
          </button>
          <nav id="lado-global-nav" className={menuOpen ? "lado-global-nav is-open" : "lado-global-nav"} aria-label="Primary navigation">
            <Link href="/store" aria-current={isCurrent("/store") ? "page" : undefined} onClick={closeMenu}>{labels.shop}</Link>
            <Link href="/experiences" aria-current={isCurrent("/experiences") ? "page" : undefined} onClick={closeMenu}>Experiences</Link>
            <Link href="/knowledge" aria-current={isCurrent("/knowledge") ? "page" : undefined} onClick={closeMenu}>{labels.knowledge}</Link>
            <Link href="/community" aria-current={isCurrent("/community") ? "page" : undefined} onClick={closeMenu}>{labels.community}</Link>
            <Link href="/our-story" aria-current={isCurrent("/our-story") ? "page" : undefined} onClick={closeMenu}>{labels.story}</Link>
            <Link href="/blog" aria-current={isCurrent("/blog") ? "page" : undefined} onClick={closeMenu}>{labels.blog}</Link>
            <Link href="/search" aria-current={isCurrent("/search") ? "page" : undefined} onClick={closeMenu}>{labels.search}</Link>
            <Link href="/experience-3d" className="lado-3d-nav-link" onClick={closeMenu}>Explore in 3D ↗</Link>
            <Link href="/contact" aria-current={isCurrent("/contact") ? "page" : undefined} onClick={closeMenu}>{labels.contact}</Link>
            <Link href="/connect" aria-current={isCurrent("/connect") ? "page" : undefined} onClick={closeMenu}>Connect Card</Link>
            <Link href="/dashboard" className="lado-global-mobile-account" aria-current={isCurrent("/dashboard") ? "page" : undefined} onClick={closeMenu}>{labels.account}</Link>
          </nav>
          <div className="lado-global-actions">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("lado:open-command-palette"))}
              className="lado-global-cmd-btn"
              aria-label="Open quick search"
              title="Quick Search (Ctrl+K)"
            >
              ⌘K
            </button>
            <label className="sr-only" htmlFor="lado-global-locale">Choose language</label>
            <select id="lado-global-locale" value={locale} onChange={event => setLocale(event.target.value as LocaleCode)}>
              <option value="en">EN</option><option value="hi">हिंदी</option><option value="ma">मारवाड़ी</option>
            </select>
            <Link className="lado-global-account" href="/dashboard" aria-current={isCurrent("/dashboard") ? "page" : undefined}>{labels.account}</Link>
            <button className="lado-global-bag" type="button" onClick={() => setDrawerOpen(true)}>{labels.bag}<span aria-hidden="true">{itemCount}</span><span className="sr-only">{itemCount} {itemCount === 1 ? "item" : "items"}</span></button>
          </div>
        </div>
      </header>
      <CartCheckoutDrawer />
    </>
  );
}

export function GlobalSiteFooter() {
  const pathname = normalizePathname(usePathname());
  const [footerLogoLoadFailed, setFooterLogoLoadFailed] = useState(false);

  if (isGlobalChromeHidden(pathname)) return null;

  return (
    <footer className="lado-global-footer">
      <div className="lado-global-footer-ornament" aria-hidden="true">
        <span />
        <small>PILANI HERITAGE FARM · RAJASTHAN · 28.3670° N</small>
        <span />
      </div>
      <div className="lado-global-footer-inner">
        <Link href="/" aria-label="Lado Organics home" className="lado-footer-logo-box">{footerLogoLoadFailed ? <span role="img" aria-label="Lado Organics" className="flex flex-col items-center justify-center leading-none"><strong className="font-serif text-xl">Lado</strong><small className="mt-1 text-[8px] font-bold tracking-[0.25em]">ORGANICS</small></span> : <Image src="/images/lado-organics/logo-ui.webp" alt="Lado Organics" width={180} height={100} sizes="180px" className="lado-footer-logo-image" onError={() => setFooterLogoLoadFailed(true)} />}</Link>
        <p>Lado Love Pure · Rooted in Rajasthani tradition. Close to nature.</p>
        <nav aria-label="Footer navigation">
          <Link href="/store">Shop</Link><Link href="/experiences">Experiences</Link><Link href="/essentials-club">Essentials Club</Link><Link href="/blog">Blog</Link><Link href="/knowledge">Knowledge</Link><Link href="/community">Community</Link><Link href="/experience-3d">3D Farm</Link><Link href="/our-story">Our story</Link><Link href="/trace">Batch traceability</Link><Link href="/corporate">Corporate</Link><Link href="/connect">Connect Card</Link><Link href="/dashboard/rewards">Rewards &amp; Refer</Link><Link href="/dashboard">My account</Link><Link href="/contact">Contact</Link><a href={FARM_MAPS_URL} target="_blank" rel="noopener noreferrer">📍 Farm location</a><Link href="/policies">Policies</Link><button type="button" onClick={() => window.dispatchEvent(new CustomEvent("lado:open-consent"))} className="bg-transparent border-0 p-0 text-inherit cursor-pointer underline-offset-4 hover:underline">Privacy &amp; cookies</button>
        </nav>
      </div>
      <SocialLinks variant="global" />
      <div className="lado-global-footer-bottom"><span suppressHydrationWarning>© {new Date().getFullYear()} Lado Organics · Lado Love Pure</span><AmbientSoundToggle /><span>Pilani, Jhunjhunu, Rajasthan, India</span></div>
    </footer>
  );
}
