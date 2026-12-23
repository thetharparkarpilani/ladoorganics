"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";

const EXCLUDED_PREFIXES = [
  "/admin",
  "/auth",
  "/login",
  "/checkout",
  "/dashboard",
  "/experience-3d",
];

export default function SitewideFarmAtmosphere() {
  const pathname = usePathname() || "/";

  // The homepage already owns the signature cinematic hero. The 3D farm,
  // checkout, account and admin workspaces have their own visual/performance
  // requirements and must not download a second decorative scene.
  if (
    pathname === "/" ||
    EXCLUDED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
  ) {
    return null;
  }

  return (
    <div className="lado-sitewide-atmosphere" aria-hidden="true">
      <Image
        src="/images/lado-organics/Lado Organics Rustic Farm Showcase.png"
        alt=""
        fill
        sizes="100vw"
        quality={60}
        loading="lazy"
        priority={false}
      />
    </div>
  );
}
