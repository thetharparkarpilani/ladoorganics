"use client";

import { usePathname } from "next/navigation";
import { isHomePath, normalizePathname } from "@/lib/pathname";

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

/**
 * Pure GPU-composited living botanical atmosphere for public inner pages.
 * Replaces the static packaging-photo wallpaper with drifting volumetric
 * sunbeams, delicate swaying neem/wheat corner silhouettes, subtle organic
 * paper grain, and ambient golden pollen glints — zero image downloads and
 * zero backdrop-filter scroll thrash.
 */
export default function SitewideFarmAtmosphere() {
  const pathname = normalizePathname(usePathname());

  // The homepage and interactive 3D farm already have dedicated cinematic
  // scenes. Private, transactional and API routes must stay distraction-free.
  if (
    isHomePath(pathname) ||
    EXCLUDED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )
  ) {
    return null;
  }

  return (
    <div
      className="lado-sitewide-atmosphere"
      aria-hidden="true"
      data-lado-farm-atmosphere
    >
      {/* Drifting golden volumetric sunbeams */}
      <div className="lado-atmo-beam lado-atmo-beam-a" />
      <div className="lado-atmo-beam lado-atmo-beam-b" />

      {/* Organic whisper-subtle botanical silhouettes swaying via transform only */}
      <svg
        className="lado-atmo-botanical lado-atmo-botanical-left"
        viewBox="0 0 280 420"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M12 418C38 308 76 218 148 134C186 90 226 52 268 18"
          stroke="rgba(233,199,107,0.34)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M52 332C18 306 10 264 38 242C56 268 62 300 52 332ZM84 268C122 252 150 268 158 296C128 302 100 294 84 268ZM118 206C82 184 74 146 98 122C118 148 126 178 118 206ZM158 148C194 132 224 146 232 174C202 180 176 172 158 148ZM196 96C166 78 160 44 182 24C198 48 204 72 196 96Z"
          fill="rgba(164,206,142,0.16)"
          stroke="rgba(233,199,107,0.2)"
          strokeWidth="1"
        />
      </svg>

      <svg
        className="lado-atmo-botanical lado-atmo-botanical-right"
        viewBox="0 0 280 420"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M268 418C242 312 198 220 128 132C90 84 52 48 14 20"
          stroke="rgba(233,199,107,0.32)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M226 328C262 304 268 262 240 238C222 264 216 296 226 328ZM194 262C156 246 128 262 120 290C150 296 178 288 194 262ZM158 200C194 178 202 140 178 116C158 142 150 172 158 200ZM118 140C82 124 52 138 44 166C74 172 100 164 118 140ZM82 90C112 72 118 38 96 18C80 42 74 66 82 90Z"
          fill="rgba(233,199,107,0.13)"
          stroke="rgba(233,199,107,0.18)"
          strokeWidth="1"
        />
      </svg>

      {/* Soft ambient pollen glints (pure CSS transform + opacity) */}
      <span className="lado-atmo-mote lado-atmo-mote-1" />
      <span className="lado-atmo-mote lado-atmo-mote-2" />
      <span className="lado-atmo-mote lado-atmo-mote-3" />
      <span className="lado-atmo-mote lado-atmo-mote-4" />
      <span className="lado-atmo-mote lado-atmo-mote-5" />
      <span className="lado-atmo-mote lado-atmo-mote-6" />

      {/* Organic handmade-paper grain texture */}
      <div className="lado-atmo-grain" />
    </div>
  );
}
