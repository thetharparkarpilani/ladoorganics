"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import type { CSSProperties } from "react";

interface ResilientProductImageProps {
  src: string;
  alt: string;
  sizes?: string;
  className?: string;
  style?: CSSProperties;
  priority?: boolean;
}

export default function ResilientProductImage({
  src,
  alt,
  sizes,
  className,
  style,
  priority = false,
}: ResilientProductImageProps) {
  const [activeSrc, setActiveSrc] = useState(src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setActiveSrc(src);
    setFailed(false);
  }, [src]);

  if (failed) {
    return (
      <div
        className="absolute inset-0 flex items-center justify-center bg-[#f3efe5] px-5 text-center text-xs font-semibold text-[#686354]"
        role="img"
        aria-label={alt}
      >
        {alt}
      </div>
    );
  }

  // Repository photos and Supabase uploads are resized by Next.js. The originals are not changed.
  // Other hosts are not in next.config's remotePatterns, so they are loaded as they are.
  const optimizable =
    activeSrc.startsWith("/") || /^https:\/\/[^/]+\.supabase\.co\//.test(activeSrc);
  // Public files with a comma in the name are only found when it is sent as %2C, also by the optimiser.
  const safeSrc = activeSrc.startsWith("/") ? activeSrc.replace(/,/g, "%2C") : activeSrc;

  return (
    <Image
      src={safeSrc}
      alt={alt}
      fill
      sizes={sizes}
      className={className}
      style={style}
      priority={priority}
      unoptimized={!optimizable}
      onError={() => setFailed(true)}
    />
  );
}
