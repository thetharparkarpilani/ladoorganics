"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import type { CSSProperties } from "react";

interface ResilientProductImageProps {
  src: string;
  fallbackSrc?: string;
  alt: string;
  sizes?: string;
  className?: string;
  style?: CSSProperties;
  priority?: boolean;
}

export default function ResilientProductImage({
  src,
  fallbackSrc,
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

  return (
    <Image
      src={activeSrc}
      alt={alt}
      fill
      sizes={sizes}
      className={className}
      style={style}
      priority={priority}
      unoptimized
      onError={() => {
        if (fallbackSrc && activeSrc !== fallbackSrc) {
          setActiveSrc(fallbackSrc);
          return;
        }
        setFailed(true);
      }}
    />
  );
}
