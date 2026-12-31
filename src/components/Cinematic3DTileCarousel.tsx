"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import type { LocaleCode, ProductDTO } from "@/types/domain";

export interface TileItem {
  id: string;
  theme: "ghee" | "dhoop" | "soil" | "stay" | "story" | "trace" | "world" | "gift";
  title: string;
  subtitle: string;
  badge: string;
  image: string;
  isPackShot?: boolean;
  href: string;
  priceLabel?: string;
}

const CURATED_BASE_TILES: Record<LocaleCode, TileItem[]> = {
  en: [
    {
      id: "a2-bilona-ghee",
      theme: "ghee",
      title: "A2 Bilona Ghee",
      subtitle: "Hand-churned Tharparkar curd · Pilani",
      badge: "FOOD · DAIRY",
      image: "/images/lado-organics/Lado Organics Farm-Fresh Product Collection.webp",
      isPackShot: true,
      href: "/store/a2-bilona-ghee",
    },
    {
      id: "tharparkar-dhoop",
      theme: "dhoop",
      title: "Tharparkar Dhoop",
      subtitle: "Zero-charcoal cow dung & botanicals",
      badge: "NON-FOOD · SACRED",
      image: "/images/lado-organics/Lado Organics Natural Dhoop Serenity.webp",
      isPackShot: true,
      href: "/store/tharparkar-dhoop",
    },
    {
      id: "pure-kechua-khad",
      theme: "soil",
      title: "Pure Kechua Khad",
      subtitle: "Biogas-slurry enriched vermicompost",
      badge: "NON-FOOD · SOIL CARE",
      image: "/images/lado-organics/Lado Organics Farm-to-Table Collection.webp",
      isPackShot: true,
      href: "/store/pure-kechua-khad",
    },
    {
      id: "our-farm-herd",
      theme: "story",
      title: "Tharparkar Herd",
      subtitle: "Indigenous cattle & circular farm life",
      badge: "PILANI HERITAGE",
      image: "/images/lado-organics/Lado Organics Natural Heritage Collection.webp",
      href: "/our-story",
    },
    {
      id: "bhunga-stay",
      theme: "stay",
      title: "Bhunga Farm Stay",
      subtitle: "Rajasthani mud architecture retreat",
      badge: "EXPERIENCE",
      image: "/images/lado-organics/Lado Organics Rustic Farm Showcase.webp",
      href: "/store/deep-work-bhunga-stay",
    },
    {
      id: "batch-trace",
      theme: "trace",
      title: "Batch Traceability",
      subtitle: "Verify published Pilani batch records",
      badge: "TRANSPARENCY",
      image: "/images/lado-organics/Lado Organics Heritage Product Collection.webp",
      href: "/trace",
    },
    {
      id: "world-3d",
      theme: "world",
      title: "Interactive 3D Farm",
      subtitle: "Walk through our Pilani farm in 3D",
      badge: "3D WORLD",
      image: "/images/lado-organics/Lado Organics Pastoral Product Collection.webp",
      href: "/experience-3d",
    },
    {
      id: "corporate-gifting",
      theme: "gift",
      title: "Festive & Bulk Gifting",
      subtitle: "Custom enquiries for teams & occasions",
      badge: "ENQUIRE",
      image: "/images/lado-organics/Lado Organics Premium Product Collection.webp",
      href: "/corporate",
    },
  ],
  hi: [
    {
      id: "a2-bilona-ghee",
      theme: "ghee",
      title: "A2 बिलोना घी",
      subtitle: "पिलानी में देसी थारपारकर दही से मथा",
      badge: "खाद्य · डेयरी",
      image: "/images/lado-organics/Lado Organics Farm-Fresh Product Collection.webp",
      isPackShot: true,
      href: "/store/a2-bilona-ghee",
    },
    {
      id: "tharparkar-dhoop",
      theme: "dhoop",
      title: "थारपारकर धूप",
      subtitle: "चारकोल-रहित देसी गोबर और जड़ी-बूटियाँ",
      badge: "अखाद्य · पूजा",
      image: "/images/lado-organics/Lado Organics Natural Dhoop Serenity.webp",
      isPackShot: true,
      href: "/store/tharparkar-dhoop",
    },
    {
      id: "pure-kechua-khad",
      theme: "soil",
      title: "शुद्ध केंचुआ खाद",
      subtitle: "बायोगैस स्लरी से समृद्ध वर्मी कम्पोस्ट",
      badge: "अखाद्य · मिट्टी",
      image: "/images/lado-organics/Lado Organics Farm-to-Table Collection.webp",
      isPackShot: true,
      href: "/store/pure-kechua-khad",
    },
    {
      id: "our-farm-herd",
      theme: "story",
      title: "थारपारकर गौवंश",
      subtitle: "देसी गायें और चक्रीय खेत जीवन",
      badge: "पिलानी विरासत",
      image: "/images/lado-organics/Lado Organics Natural Heritage Collection.webp",
      href: "/our-story",
    },
    {
      id: "bhunga-stay",
      theme: "stay",
      title: "भुंगा फार्म स्टे",
      subtitle: "राजस्थानी मिट्टी वास्तुकला में ठहराव",
      badge: "खेत अनुभव",
      image: "/images/lado-organics/Lado Organics Rustic Farm Showcase.webp",
      href: "/store/deep-work-bhunga-stay",
    },
    {
      id: "batch-trace",
      theme: "trace",
      title: "बैच ट्रेसबिलिटी",
      subtitle: "प्रकाशित बैच रिकॉर्ड सत्यापित करें",
      badge: "पारदर्शिता",
      image: "/images/lado-organics/Lado Organics Heritage Product Collection.webp",
      href: "/trace",
    },
    {
      id: "world-3d",
      theme: "world",
      title: "3D खेत अनुभव",
      subtitle: "पिलानी खेत की 3D सैर",
      badge: "3D दुनिया",
      image: "/images/lado-organics/Lado Organics Pastoral Product Collection.webp",
      href: "/experience-3d",
    },
    {
      id: "corporate-gifting",
      theme: "gift",
      title: "कॉर्पोरेट उपहार",
      subtitle: "टीमों और आयोजनों के लिए पूछताछ",
      badge: "पूछताछ",
      image: "/images/lado-organics/Lado Organics Premium Product Collection.webp",
      href: "/corporate",
    },
  ],
  ma: [
    {
      id: "a2-bilona-ghee",
      theme: "ghee",
      title: "A2 बिलोना घी",
      subtitle: "पिलानी में देसी थारपारकर दही सूं मथ्यो",
      badge: "खाणो · दूध-घी",
      image: "/images/lado-organics/Lado Organics Farm-Fresh Product Collection.webp",
      isPackShot: true,
      href: "/store/a2-bilona-ghee",
    },
    {
      id: "tharparkar-dhoop",
      theme: "dhoop",
      title: "थारपारकर धूप",
      subtitle: "बिना कोयला, देसी गोबर अर वनस्पति",
      badge: "पूजा · अखाद्य",
      image: "/images/lado-organics/Lado Organics Natural Dhoop Serenity.webp",
      isPackShot: true,
      href: "/store/tharparkar-dhoop",
    },
    {
      id: "pure-kechua-khad",
      theme: "soil",
      title: "चोखी केंचुआ खाद",
      subtitle: "बायोगैस स्लरी सूं बणी जैविक खाद",
      badge: "माटी · अखाद्य",
      image: "/images/lado-organics/Lado Organics Farm-to-Table Collection.webp",
      isPackShot: true,
      href: "/store/pure-kechua-khad",
    },
    {
      id: "our-farm-herd",
      theme: "story",
      title: "थारपारकर गायां",
      subtitle: "देसी गाय अर चक्रीय खेत री बात",
      badge: "पिलानी परंपरा",
      image: "/images/lado-organics/Lado Organics Natural Heritage Collection.webp",
      href: "/our-story",
    },
    {
      id: "bhunga-stay",
      theme: "stay",
      title: "भुंगा ठहराव",
      subtitle: "राजस्थानी माटी रै घर में विश्राम",
      badge: "अनुभव",
      image: "/images/lado-organics/Lado Organics Rustic Farm Showcase.webp",
      href: "/store/deep-work-bhunga-stay",
    },
    {
      id: "batch-trace",
      theme: "trace",
      title: "बैच जांच",
      subtitle: "पक्का बैच रिकॉर्ड ऑनलाइन देखो",
      badge: "साफ बात",
      image: "/images/lado-organics/Lado Organics Heritage Product Collection.webp",
      href: "/trace",
    },
    {
      id: "world-3d",
      theme: "world",
      title: "3D खेत देखो",
      subtitle: "पिलानी खेत री 3D सैर",
      badge: "3D संसार",
      image: "/images/lado-organics/Lado Organics Pastoral Product Collection.webp",
      href: "/experience-3d",
    },
    {
      id: "corporate-gifting",
      theme: "gift",
      title: "खास भेंट",
      subtitle: "टीम अर उत्सव खातर पूछताछ",
      badge: "पूछताछ",
      image: "/images/lado-organics/Lado Organics Premium Product Collection.webp",
      href: "/corporate",
    },
  ],
};

export default function Cinematic3DTileCarousel({
  locale,
  products,
}: {
  locale: LocaleCode;
  products: ProductDTO[];
}) {
  const [activeIndex, setActiveIndex] = useState(1);
  const prefersReducedMotion = useReducedMotion();
  const dragStartX = useRef<number | null>(null);
  const tiltRafRef = useRef<number>(0);
  const pendingTiltRef = useRef<{ el: HTMLDivElement; clientX: number; clientY: number } | null>(null);

  useEffect(() => () => {
    if (tiltRafRef.current) window.cancelAnimationFrame(tiltRafRef.current);
  }, []);

  const tiles = useMemo(() => {
    const base = CURATED_BASE_TILES[locale] || CURATED_BASE_TILES.en;
    return base.map((tile) => {
      const liveMatch = products.find((p) => p.slug === tile.id);
      if (!liveMatch) return tile;
      const variant = liveMatch.variants.find((v) => v.isDefault) || liveMatch.variants[0];
      const localizedTitle =
        (locale === "hi" ? liveMatch.nameHi : locale === "ma" ? liveMatch.nameMa : liveMatch.nameEn) ||
        liveMatch.nameEn;
      return {
        ...tile,
        title: localizedTitle,
        image: liveMatch.imageUrl || tile.image,
        priceLabel: variant && variant.priceInr > 0 ? `₹${variant.priceInr.toLocaleString("en-IN")} · ${variant.label}` : undefined,
      };
    });
  }, [locale, products]);

  const headings = locale === "hi"
    ? { title: "हमारा कैटलॉग", hint: "आगे बढ़ने के लिए स्वाइप या क्लिक करें", explore: "देखें" }
    : locale === "ma"
      ? { title: "म्हारो कैटलॉग", hint: "आगै जावण खातर स्वाइप या क्लिक करो", explore: "देखो" }
      : { title: "The Lado Catalogue", hint: "Drag or swipe to explore", explore: "Explore" };

  const step = (delta: number) => {
    setActiveIndex((prev) => (prev + delta + tiles.length) % tiles.length);
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    dragStartX.current = event.clientX;
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartX.current === null) return;
    const dx = event.clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(dx) > 36) {
      step(dx < 0 ? 1 : -1);
    }
  };

  const handlePointerCancel = () => {
    dragStartX.current = null;
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    }
  };

  return (
    <section className="lado-cine-band" aria-label={headings.title}>
      <div className="lado-cine-band-head">
        <div>
          <h2>{headings.title}</h2>
          <p>{headings.hint}</p>
        </div>
        <div className="lado-cine-band-arrows">
          <button
            type="button"
            className="lado-cine-circle-btn"
            onClick={() => step(-1)}
            aria-label="Previous 3D tile"
          >
            ‹
          </button>
          <button
            type="button"
            className="lado-cine-circle-btn"
            onClick={() => step(1)}
            aria-label="Next 3D tile"
          >
            ›
          </button>
        </div>
      </div>

      <div
        className="lado-cine-tile-stage"
        tabIndex={0}
        role="region"
        aria-roledescription="3D carousel"
        aria-label={`${headings.title}. Use left and right arrow keys to browse.`}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
      >
        <div className="lado-cine-tile-row">
          {tiles.map((tile, idx) => {
            // Circular shortest signed offset from activeIndex
            let offset = idx - activeIndex;
            const half = Math.floor(tiles.length / 2);
            if (offset > half) offset -= tiles.length;
            if (offset < -half) offset += tiles.length;

            const abs = Math.abs(offset);
            const isCenter = offset === 0;
            const tx = offset * 238;
            const tz = isCenter ? 12 : -Math.min(180, abs * 48);
            const rotY = Math.max(-42, Math.min(42, -offset * 15.5));
            const scale = isCenter ? 1.03 : Math.max(0.76, 1 - abs * 0.085);
            const opacity = abs > 3 ? 0 : Math.max(0.45, 1 - abs * 0.16);
            const zIndex = 30 - abs * 4;

            return (
              <div
                key={tile.id}
                aria-hidden={abs > 3 ? "true" : undefined}
                className={`lado-cine-tile lado-tile--${tile.theme} ${isCenter ? "is-center" : ""}`}
                style={{
                  transform: `translate3d(${tx}px, 0px, ${tz}px) rotateY(calc(${rotY}deg + var(--ry, 0deg))) rotateX(var(--rx, 0deg)) scale(${scale})`,
                  zIndex,
                  opacity,
                  pointerEvents: abs > 3 ? "none" : "auto",
                  ["--gx" as string]: "50%",
                  ["--gy" as string]: "28%",
                }}
                onPointerMove={(e) => {
                  if (prefersReducedMotion) return;
                  if (e.pointerType === "touch") return;
                  pendingTiltRef.current = { el: e.currentTarget, clientX: e.clientX, clientY: e.clientY };
                  if (tiltRafRef.current) return;
                  tiltRafRef.current = window.requestAnimationFrame(() => {
                    tiltRafRef.current = 0;
                    const pending = pendingTiltRef.current;
                    if (!pending) return;
                    const r = pending.el.getBoundingClientRect();
                    const px = (pending.clientX - r.left) / Math.max(1, r.width);
                    const py = (pending.clientY - r.top) / Math.max(1, r.height);
                    pending.el.style.setProperty("--rx", `${((0.5 - py) * 10).toFixed(2)}deg`);
                    pending.el.style.setProperty("--ry", `${((px - 0.5) * 12).toFixed(2)}deg`);
                    pending.el.style.setProperty("--gx", `${Math.round(px * 100)}%`);
                    pending.el.style.setProperty("--gy", `${Math.round(py * 100)}%`);
                  });
                }}
                onPointerLeave={(e) => {
                  if (pendingTiltRef.current?.el === e.currentTarget) {
                    pendingTiltRef.current = null;
                  }
                  e.currentTarget.style.setProperty("--rx", "0deg");
                  e.currentTarget.style.setProperty("--ry", "0deg");
                  e.currentTarget.style.setProperty("--gx", "50%");
                  e.currentTarget.style.setProperty("--gy", "28%");
                }}
                onClick={(e) => {
                  if (!isCenter) {
                    e.preventDefault();
                    setActiveIndex(idx);
                  }
                }}
              >
                <div className="lado-tile-glare" aria-hidden="true" />
                <div className="lado-tile-shimmer" aria-hidden="true" />
                <span className="lado-tile-badge">{tile.badge}</span>

                <div className={`lado-tile-pop ${tile.isPackShot ? "is-pack" : "is-scene"}`}>
                  <Image
                    src={tile.image}
                    alt={tile.title}
                    fill
                    sizes="240px"
                    className={tile.isPackShot ? "object-contain" : "object-cover"}
                  />
                </div>

                <div className="lado-tile-foot">
                  <strong>{tile.title}</strong>
                  <small>{tile.priceLabel || tile.subtitle}</small>
                  <Link
                    href={tile.href || "/store"}
                    tabIndex={abs > 3 ? -1 : undefined}
                    className="lado-tile-cta"
                  >
                    {headings.explore} <span aria-hidden="true">→</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
