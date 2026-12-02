"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";

export default function GlobalSiteFooter() {
  const pathname = usePathname();
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);

  if (pathname.startsWith("/admin")) return null;

  return (
    <footer className="lado-global-footer">
      <div className="lado-global-footer-inner">
        <Link href="/" aria-label="Lado Organics home" className="lado-footer-logo-box">
          {logoLoadFailed
            ? <span role="img" aria-label="Lado Organics" className="lado-brand-wordmark">Lado <small>ORGANICS</small></span>
            : <Image src="/lado-organics-logo.svg" alt="Lado Organics — Lado Love Pure" width={150} height={100} className="lado-footer-logo-image" onError={() => setLogoLoadFailed(true)} />}
        </Link>
        <p>Lado Love Pure · Rooted in tradition. Close to nature.</p>
        <nav aria-label="Footer navigation">
          <Link href="/store">Shop</Link><Link href="/our-story">Our story</Link><Link href="/search">Search</Link><Link href="/trace">Batch traceability</Link><Link href="/dashboard">My account</Link><Link href="/contact">Contact</Link><Link href="/policies">Policies</Link>
        </nav>
      </div>
      <div className="lado-global-footer-bottom"><span>© {new Date().getFullYear()} Lado Organics</span><span>Pilani, Rajasthan, India</span></div>
    </footer>
  );
}
