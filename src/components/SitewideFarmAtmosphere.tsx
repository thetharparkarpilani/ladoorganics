"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";

const EXCLUDED_PREFIXES = [
  "/admin",
  "/auth",
  "/login",
  "/account",
  "/checkout",
  "/dashboard",
  "/experience-3d",
  "/connect",
  "/community",
  "/api",
];

export default function SitewideFarmAtmosphere() {
  const pathname = usePathname() || "/";

  // The homepage and interactive 3D farm already have dedicated cinematic
  // scenes. Private, transactional and API routes must stay distraction-free.
  if (
    pathname === "/" ||
    EXCLUDED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )
  ) {
    return null;
  }

  return (
    <div className="lado-sitewide-atmosphere" aria-hidden="true" data-lado-farm-atmosphere>
      <Image
        src="/images/lado-organics/Lado Organics Rustic Farm Showcase.png"
        alt=""
        fill
        sizes="100vw"
        quality={58}
        loading="lazy"
        priority={false}
      />
    </div>
  );
}
