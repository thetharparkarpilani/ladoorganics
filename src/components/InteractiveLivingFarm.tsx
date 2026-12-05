"use client";

import React, { useMemo, useRef, useState } from "react";
import type { LocaleCode } from "@/types/domain";

const STALK_COUNT = 44;

export default function InteractiveLivingFarm({
  locale,
  onInteractSound,
}: {
  locale: LocaleCode;
  onInteractSound?: () => void;
}) {
  const fieldRef = useRef<HTMLDivElement | null>(null);
  const [pointerNorm, setPointerNorm] = useState<number | null>(null);
  const [burstPos, setBurstPos] = useState<{ x: number; y: number; key: number } | null>(null);

  const stalks = useMemo(
    () =>
      Array.from({ length: STALK_COUNT }, (_, i) => ({
        id: i,
        pos: (i + 0.5) / STALK_COUNT,
        height: 44 + ((i * 19) % 34),
        hueOffset: (i % 3) * 4,
        hasEar: i % 2 === 0,
      })),
    []
  );

  const promptText =
    locale === "hi"
      ? "फसल पर हाथ फेरिए · क्लिक/टैप करके देखिए"
      : locale === "ma"
        ? "फसल पर हाथ फेरियो · क्लिक/टैप करकै देखो"
        : "Brush across the crops · Click or drag to interact";

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = fieldRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPointerNorm(Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width))));
  };

  const handleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const rect = fieldRef.current?.getBoundingClientRect();
    if (!rect) return;
    onInteractSound?.();
    setBurstPos({
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      key: Date.now(),
    });
  };

  return (
    <section
      className="lado-lf"
      aria-label="Interactive Pilani farm field illustration"
      ref={fieldRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setPointerNorm(null)}
      onClick={handleClick}
    >
      <div className="lado-lf-prompt">{promptText}</div>

      <div className="lado-lf-sky" aria-hidden="true">
        <svg className="lado-lf-cloud is-1" viewBox="0 0 110 48" fill="none">
          <path
            d="M22 38h64c9 0 15-6 15-13.5S94 11 85.5 11.5C82 5.5 75.5 2 68 2c-9 0-16.5 5.5-19 13.5C45 13 40 12 35 14c-6 2.5-10 8-10 14.5 0 1 0 1.8.2 2.5C17 31.5 14 34.8 14 38h8Z"
            fill="#fffdf7"
            stroke="#133822"
            strokeWidth="2.2"
          />
        </svg>
        <svg className="lado-lf-cloud is-2" viewBox="0 0 90 40" fill="none">
          <path
            d="M16 33h55c7 0 12-5 12-11s-5.5-10.5-12-10C68 6.5 62.5 3.5 56 3.5c-7.5 0-13.8 4.8-15.8 11.4C37 13 32.5 12.2 28.5 14c-5 2.2-8.2 6.8-8.2 12.2 0 .8 0 1.4.2 2C13.8 28.8 11.5 31 11.5 33H16Z"
            fill="#fffdf7"
            stroke="#133822"
            strokeWidth="2"
          />
        </svg>
        <svg className="lado-lf-sun" viewBox="0 0 88 88" fill="none">
          <circle cx="44" cy="44" r="15" fill="#fffdf7" stroke="#133822" strokeWidth="2.5" />
          <g className="lado-lf-sun-rays" stroke="#133822" strokeWidth="2.4" strokeLinecap="round">
            <line x1="44" y1="6" x2="44" y2="18" />
            <line x1="44" y1="70" x2="44" y2="82" />
            <line x1="6" y1="44" x2="18" y2="44" />
            <line x1="70" y1="44" x2="82" y2="44" />
            <line x1="17" y1="17" x2="25.5" y2="25.5" />
            <line x1="62.5" y1="62.5" x2="71" y2="71" />
            <line x1="71" y1="17" x2="62.5" y2="25.5" />
            <line x1="25.5" y1="62.5" x2="17" y2="71" />
          </g>
        </svg>
      </div>

      {/* Peeking indigenous Tharparkar cow line illustration */}
      <svg className="lado-lf-cow" viewBox="0 0 84 96" fill="none" aria-hidden="true">
        <path d="M12 18C6 12 8 4 15 4c2 6 6 10 12 12" stroke="#133822" strokeWidth="2.6" strokeLinecap="round" fill="#fffdf7" />
        <path d="M14 26c12-4 28 2 34 12 3 6 2 18-3 26-5 8-14 14-24 14H8V28l6-2Z" fill="#fffdf7" stroke="#133822" strokeWidth="2.6" strokeLinejoin="round" />
        <ellipse cx="44" cy="42" rx="9" ry="5.5" transform="rotate(-18 44 42)" fill="#fffdf7" stroke="#133822" strokeWidth="2.4" />
        <circle cx="29" cy="36" r="2.8" fill="#133822" />
        <ellipse cx="38" cy="60" rx="11" ry="8" fill="#f7eed7" stroke="#133822" strokeWidth="2.2" />
      </svg>

      {burstPos && (
        <div
          key={burstPos.key}
          className="lado-lf-burst"
          style={{ left: `${burstPos.x}px`, top: `${burstPos.y}px` }}
          aria-hidden="true"
        />
      )}

      <div className="lado-lf-plants" aria-hidden="true">
        {stalks.map((stalk) => {
          let bendDeg = 0;
          if (pointerNorm !== null) {
            const dist = stalk.pos - pointerNorm;
            if (Math.abs(dist) < 0.16) {
              const force = 1 - Math.abs(dist) / 0.16;
              bendDeg = (dist >= 0 ? 1 : -1) * force * 28;
            }
          }
          return (
            <div
              key={stalk.id}
              className="lado-lp"
              style={{
                height: `${stalk.height}px`,
                transform: `rotate(${bendDeg.toFixed(1)}deg)`,
              }}
            >
              <span className="lado-lp-stem" />
              {stalk.hasEar && <span className="lado-lp-ear" />}
              <span className="lado-lp-leaf is-l" />
              <span className="lado-lp-leaf is-r" />
            </div>
          );
        })}
      </div>

      <div className="lado-lf-soil" aria-hidden="true" />
    </section>
  );
}
