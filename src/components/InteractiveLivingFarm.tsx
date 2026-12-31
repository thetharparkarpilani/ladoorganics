"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { LocaleCode } from "@/types/domain";

const STALK_COUNT = 44;

export default function InteractiveLivingFarm({
  locale,
}: {
  locale: LocaleCode;
}) {
  const fieldRef = useRef<HTMLDivElement | null>(null);
  const stalkRefs = useRef<Array<HTMLDivElement | null>>([]);
  const bendRafRef = useRef<number>(0);
  const pendingClientXRef = useRef<number | null>(null);
  const [burstPos, setBurstPos] = useState<{ x: number; y: number; key: number } | null>(null);

  useEffect(() => () => {
    if (bendRafRef.current) window.cancelAnimationFrame(bendRafRef.current);
  }, []);

  const stalks = useMemo(
    () =>
      Array.from({ length: STALK_COUNT }, (_, i) => ({
        id: i,
        pos: (i + 0.5) / STALK_COUNT,
        height: 46 + ((i * 19) % 34),
        hasEar: i % 2 === 0,
      })),
    []
  );

  const promptText =
    locale === "hi"
      ? "फसल पर हाथ फेरिए · क्लिक/टैप करके देखिए"
      : locale === "ma"
        ? "फसल पर हाथ फेरियो · क्लिक/टैप करकै देखो"
        : "Brush across the Pilani harvest · Click or drag to interact";

  const applyBend = (norm: number | null) => {
    for (let i = 0; i < stalks.length; i++) {
      const el = stalkRefs.current[i];
      if (!el) continue;
      let bendDeg = 0;
      if (norm !== null) {
        const dist = stalks[i].pos - norm;
        if (Math.abs(dist) < 0.16) {
          const force = 1 - Math.abs(dist) / 0.16;
          bendDeg = (dist >= 0 ? 1 : -1) * force * 26;
        }
      }
      el.style.transform = `rotate(${bendDeg.toFixed(2)}deg)`;
    }
  };

  const scheduleBend = (clientX: number | null) => {
    pendingClientXRef.current = clientX;
    if (bendRafRef.current) return;
    bendRafRef.current = window.requestAnimationFrame(() => {
      bendRafRef.current = 0;
      const cx = pendingClientXRef.current;
      if (cx === null) {
        applyBend(null);
        return;
      }
      const rect = fieldRef.current?.getBoundingClientRect();
      if (!rect) return;
      const norm = Math.max(0, Math.min(1, (cx - rect.left) / Math.max(1, rect.width)));
      applyBend(norm);
    });
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    scheduleBend(event.clientX);
  };

  const handleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const rect = fieldRef.current?.getBoundingClientRect();
    if (!rect) return;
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
      onPointerLeave={() => scheduleBend(null)}
      onPointerCancel={() => scheduleBend(null)}
      onClick={handleClick}
    >
      <div className="lado-lf-prompt">{promptText}</div>

      <div className="lado-lf-sky" aria-hidden="true">
        <svg className="lado-lf-cloud is-1" viewBox="0 0 110 48" fill="none">
          <path
            d="M22 38h64c9 0 15-6 15-13.5S94 11 85.5 11.5C82 5.5 75.5 2 68 2c-9 0-16.5 5.5-19 13.5C45 13 40 12 35 14c-6 2.5-10 8-10 14.5 0 1 0 1.8.2 2.5C17 31.5 14 34.8 14 38h8Z"
            fill="#fffdf7"
            stroke="#1a472d"
            strokeOpacity="0.45"
            strokeWidth="1.6"
          />
        </svg>
        <svg className="lado-lf-cloud is-2" viewBox="0 0 90 40" fill="none">
          <path
            d="M16 33h55c7 0 12-5 12-11s-5.5-10.5-12-10C68 6.5 62.5 3.5 56 3.5c-7.5 0-13.8 4.8-15.8 11.4C37 13 32.5 12.2 28.5 14c-5 2.2-8.2 6.8-8.2 12.2 0 .8 0 1.4.2 2C13.8 28.8 11.5 31 11.5 33H16Z"
            fill="#fffdf7"
            stroke="#1a472d"
            strokeOpacity="0.4"
            strokeWidth="1.5"
          />
        </svg>
        <svg className="lado-lf-sun" viewBox="0 0 88 88" fill="none">
          <defs>
            <radialGradient id="ladoSunGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fff4be" />
              <stop offset="60%" stopColor="#f0cd6c" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#f0cd6c" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="44" cy="44" r="36" fill="url(#ladoSunGlow)" />
          <circle cx="44" cy="44" r="14" fill="#fffaf0" stroke="#9e7424" strokeWidth="1.8" />
          <g className="lado-lf-sun-rays" stroke="#9e7424" strokeOpacity="0.7" strokeWidth="1.8" strokeLinecap="round">
            <line x1="44" y1="8" x2="44" y2="19" />
            <line x1="44" y1="69" x2="44" y2="80" />
            <line x1="8" y1="44" x2="19" y2="44" />
            <line x1="69" y1="44" x2="80" y2="44" />
            <line x1="18" y1="18" x2="26" y2="26" />
            <line x1="62" y1="62" x2="70" y2="70" />
            <line x1="70" y1="18" x2="62" y2="26" />
            <line x1="26" y1="62" x2="18" y2="70" />
          </g>
        </svg>
      </div>

      {/* Heritage Tharparkar cow watercolor silhouette */}
      <svg className="lado-lf-cow" viewBox="0 0 92 98" fill="none" aria-hidden="true">
        <path d="M14 20C7 13 9 4 17 5c3 6 7 10 13 12" stroke="#163d26" strokeWidth="2.1" strokeLinecap="round" fill="#fffdf6" />
        <path d="M16 28c13-5 30 1 36 13 3 7 2 18-3 27-5 8-15 14-25 14H8V30l8-2Z" fill="#fffcf3" stroke="#163d26" strokeWidth="2.1" strokeLinejoin="round" />
        <path d="M18 33c7-1 14 4 17 11" stroke="#b68329" strokeOpacity="0.55" strokeWidth="1.8" strokeLinecap="round" />
        <ellipse cx="48" cy="43" rx="9" ry="5.5" transform="rotate(-16 48 43)" fill="#f6ebd3" stroke="#163d26" strokeWidth="1.9" />
        <circle cx="32" cy="38" r="2.7" fill="#163d26" />
        <ellipse cx="40" cy="61" rx="11" ry="7.5" fill="#ecdcc0" stroke="#163d26" strokeWidth="1.8" />
        <circle cx="43" cy="60" r="1.4" fill="#6f4d35" />
        <circle cx="37" cy="62" r="1.4" fill="#6f4d35" />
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
        {stalks.map((stalk, idx) => (
          <div
            key={stalk.id}
            ref={(el) => {
              stalkRefs.current[idx] = el;
            }}
            className="lado-lp"
            style={{
              height: `${stalk.height}px`,
            }}
          >
            <span className="lado-lp-stem" />
            {stalk.hasEar && <span className="lado-lp-ear" />}
            <span className="lado-lp-leaf is-l" />
            <span className="lado-lp-leaf is-r" />
          </div>
        ))}
      </div>

      <div className="lado-lf-soil" aria-hidden="true" />
    </section>
  );
}
