"use client";

import React from "react";
import Link from "next/link";
import { parseLadoLinkSegments } from "@/lib/lado-internal-links";

/**
 * Safely renders plain text with clickable internal Lado Organics links ONLY.
 * External URLs are neutralized to "[External Link Removed]" and never become <a> tags.
 * Zero dangerouslySetInnerHTML.
 */
export default function LadoLinkedText({
  text,
  className = "",
  linkClassName = "font-semibold text-[#14532d] underline decoration-[#c9a66b] underline-offset-2 hover:text-[#8a5e19]",
}: {
  text: string;
  className?: string;
  linkClassName?: string;
}) {
  const segments = parseLadoLinkSegments(text || "");
  return (
    <span className={className}>
      {segments.map((seg, i) =>
        seg.kind === "link" ? (
          <Link key={i} href={seg.href} className={linkClassName}>
            {seg.text}
          </Link>
        ) : (
          <React.Fragment key={i}>{seg.text}</React.Fragment>
        )
      )}
    </span>
  );
}
