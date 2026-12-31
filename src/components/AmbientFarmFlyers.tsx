"use client";

import { useEffect, useRef } from "react";
import { lissajousOffset } from "@/lib/hero-cow-springs";

type HeroAtmosphere = "morning" | "night";

interface FlyerSeed {
  baseX: number;
  baseY: number;
  ampX: number;
  ampY: number;
  freqA: number;
  freqB: number;
  phase: number;
  scale: number;
  hue: string;
}

const FLYER_SEEDS: FlyerSeed[] = [
  { baseX: 0.82, baseY: 0.24, ampX: 68, ampY: 38, freqA: 0.62, freqB: 0.88, phase: 0.2, scale: 1.0, hue: "#f1d38a" },
  { baseX: 0.22, baseY: 0.34, ampX: 54, ampY: 34, freqA: 0.48, freqB: 0.72, phase: 1.9, scale: 0.86, hue: "#f8e296" },
  { baseX: 0.68, baseY: 0.56, ampX: 74, ampY: 32, freqA: 0.55, freqB: 0.94, phase: 3.1, scale: 0.92, hue: "#e6b85c" },
  { baseX: 0.36, baseY: 0.62, ampX: 60, ampY: 42, freqA: 0.44, freqB: 0.66, phase: 4.4, scale: 0.78, hue: "#ffe9a8" },
  { baseX: 0.88, baseY: 0.64, ampX: 46, ampY: 28, freqA: 0.58, freqB: 0.82, phase: 5.2, scale: 0.82, hue: "#d4ad55" },
];

/**
 * Ambient Tharparkar butterflies (Morning) / golden fireflies (Night) using
 * Lissajous orbits, CSS wingbeat fluttering, and 130px cursor repulsion.
 */
export default function AmbientFarmFlyers({ mode }: { mode: HeroAtmosphere }) {
  const nodesRef = useRef<Array<HTMLDivElement | null>>([]);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -9999,
    y: -9999,
    active: false,
  });

  useEffect(() => {
    const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = motionMq.matches;

    let isMobile = window.innerWidth < 768;
    let activeCount = isMobile ? 2 : FLYER_SEEDS.length;
    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let nearHero = window.scrollY < vh * 1.4;
    const offsets = FLYER_SEEDS.map(() => ({ rx: 0, ry: 0, prevX: 0, prevY: 0 }));
    let rafId = 0;
    let visible = document.visibilityState !== "hidden";
    let lastFrameAt = 0;
    const frameInterval = 1000 / 30;
    const startAt = performance.now();

    const shouldRun = () => !reduced && visible && (!isMobile || nearHero);

    const ensureLoop = () => {
      if (shouldRun() && !rafId) {
        lastFrameAt = 0;
        rafId = window.requestAnimationFrame(tick);
      } else if (!shouldRun() && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onResize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      isMobile = vw < 768;
      activeCount = isMobile ? 2 : FLYER_SEEDS.length;
      nearHero = window.scrollY < vh * 1.4;
      ensureLoop();
    };

    const onScroll = () => {
      if (!isMobile) return;
      const nextNear = window.scrollY < vh * 1.4;
      if (nextNear !== nearHero) {
        nearHero = nextNear;
        ensureLoop();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      pointerRef.current.x = e.clientX;
      pointerRef.current.y = e.clientY;
      pointerRef.current.active = true;
    };

    const tick = (now: number) => {
      if (!shouldRun()) {
        rafId = 0;
        return;
      }
      if (lastFrameAt > 0 && now - lastFrameAt < frameInterval) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      lastFrameAt = now;
      const t = (now - startAt) / 1000;
      const ptr = pointerRef.current;

      for (let i = 0; i < activeCount; i++) {
        const el = nodesRef.current[i];
        if (!el) continue;
        const seed = FLYER_SEEDS[i];
        const liss = lissajousOffset(t, seed.ampX, seed.ampY, seed.freqA, seed.freqB, seed.phase);
        const x0 = seed.baseX * vw + liss.dx;
        const y0 = seed.baseY * vh + liss.dy;

        const st = offsets[i];
        if (ptr.active) {
          const dx = x0 + st.rx - ptr.x;
          const dy = y0 + st.ry - ptr.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.1 && dist < 130) {
            const push = Math.pow(1 - dist / 130, 2) * 14;
            st.rx += (dx / dist) * push;
            st.ry += (dy / dist) * push;
          }
        }
        st.rx *= 0.94;
        st.ry *= 0.94;

        const fx = x0 + st.rx;
        const fy = y0 + st.ry;
        const vx = fx - st.prevX;
        const vy = fy - st.prevY;
        st.prevX = fx;
        st.prevY = fy;
        const angle = Math.abs(vx) + Math.abs(vy) > 0.05 ? Math.max(-28, Math.min(28, vx * 6)) : 0;

        el.style.transform = `translate3d(${fx.toFixed(1)}px, ${fy.toFixed(1)}px, 0) scale(${seed.scale}) rotate(${angle.toFixed(1)}deg)`;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      visible = document.visibilityState !== "hidden";
      ensureLoop();
    };

    const onMotionChange = (event: MediaQueryListEvent) => {
      reduced = event.matches;
      ensureLoop();
    };
    motionMq.addEventListener("change", onMotionChange);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    ensureLoop();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      motionMq.removeEventListener("change", onMotionChange);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, []);

  const isNight = mode === "night";

  return (
    <div className="lado-flyers-layer" aria-hidden="true" data-mode={mode}>
      {FLYER_SEEDS.map((seed, idx) => (
        <div
          key={idx}
          ref={(el) => {
            nodesRef.current[idx] = el;
          }}
          className={`lado-flyer ${isNight ? "is-firefly" : "is-butterfly"}`}
          style={{ ["--flyer-color" as string]: seed.hue }}
        >
          {isNight ? (
            <span className="lado-firefly-core" />
          ) : (
            <span className="lado-butterfly">
              <span className="lado-wing is-left" />
              <span className="lado-butterfly-body" />
              <span className="lado-wing is-right" />
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
