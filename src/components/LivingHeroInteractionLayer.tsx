"use client";

import { useEffect, useRef } from "react";
import { stepSpring } from "@/lib/hero-cow-springs";
import { createFarmSpriteAtlas, isConstrainedDevice } from "@/lib/hero-particle-engine";

type HeroAtmosphere = "morning" | "night";

interface StarParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  rot: number;
  vrot: number;
}

/**
 * Pooled, sprite-stamped 4-point golden starlight cursor glitter + spring-smoothed
 * hero parallax drift. Uses pre-rendered offscreen sprites so pointer bursts run
 * at locked 60/120fps with zero GC allocations. Kept separate from
 * CinematicHeroStage to preserve its pure passive background contract.
 */
export default function LivingHeroInteractionLayer({
  mode,
  spotlightIndex = 0,
}: {
  mode: HeroAtmosphere;
  spotlightIndex?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef<HeroAtmosphere>(mode);
  const targetGlanceRef = useRef(0);
  const burstTriggerRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    targetGlanceRef.current = ((spotlightIndex % 4) - 1.5) * 0.6;
    burstTriggerRef.current?.();
  }, [spotlightIndex]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motionMq.matches) return;
    let reduced = false;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const sprites = createFarmSpriteAtlas();
    const isMobile = window.innerWidth < 768;
    const lowPower = isConstrainedDevice();
    const poolSize = isMobile ? (lowPower ? 32 : 48) : lowPower ? 72 : 120;
    const pool: StarParticle[] = Array.from({ length: poolSize }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 16,
      life: 0,
      maxLife: 1,
      rot: 0,
      vrot: 0,
    }));

    let cursor = 0;
    let width = 1;
    let height = 1;
    let dpr = 1;
    let rafId = 0;
    let lastTime = performance.now();
    let lastSpawn = 0;
    let visible = document.visibilityState !== "hidden";
    let inView = true;

    const pxSpring = { value: 0, velocity: 0 };
    const pySpring = { value: 0, velocity: 0 };
    let targetPx = 0;
    let targetPy = 0;

    const ensureLoop = () => {
      if (!reduced && visible && inView && !rafId) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const spawn = (x: number, y: number, speedScale = 1) => {
      const p = pool[cursor];
      cursor = (cursor + 1) % poolSize;
      const angle = Math.random() * Math.PI * 2;
      const speed = (14 + Math.random() * 46) * speedScale;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 10;
      p.y = y + (Math.random() - 0.5) * 10;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 18;
      p.size = 12 + Math.random() * 18;
      p.life = 0;
      p.maxLife = 0.55 + Math.random() * 0.65;
      p.rot = Math.random() * Math.PI;
      p.vrot = (Math.random() - 0.5) * 2.8;
      ensureLoop();
    };

    burstTriggerRef.current = () => {
      if (!inView || !visible) return;
      const cx = width * 0.5;
      const cy = height * 0.48;
      for (let i = 0; i < (isMobile ? 6 : 12); i++) spawn(cx, cy, 1.5);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const host = canvas.parentElement;
    const onPointerMove = (e: PointerEvent) => {
      if (!inView || !visible) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (x < 0 || y < 0 || x > width || y > height) return;
      targetPx = (x / width - 0.5) * 2;
      targetPy = (y / height - 0.5) * 2;
      const now = performance.now();
      if (now - lastSpawn >= 22) {
        lastSpawn = now;
        spawn(x, y, 0.9);
      } else {
        ensureLoop();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!inView || !visible) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (x < 0 || y < 0 || x > width || y > height) return;
      const count = isMobile ? 8 : 14;
      for (let i = 0; i < count; i++) spawn(x, y, 1.6);
    };

    const tick = (now: number) => {
      if (!visible || !inView) {
        rafId = 0;
        return;
      }
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const goalX = targetPx + targetGlanceRef.current * 0.35;
      const sx = stepSpring(pxSpring, goalX, 16, 8, dt);
      const sy = stepSpring(pySpring, targetPy, 16, 8, dt);
      if (host) {
        host.style.setProperty("--lado-hero-px", sx.toFixed(4));
        host.style.setProperty("--lado-hero-py", sy.toFixed(4));
      }

      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";
      const isNight = modeRef.current === "night";
      const stamp = isNight ? sprites.starNight : sprites.starMorning;
      let hasActive = false;

      for (let i = 0; i < poolSize; i++) {
        const p = pool[i];
        if (!p.active) continue;
        hasActive = true;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.rot += p.vrot * dt;
        const progress = p.life / p.maxLife;
        const drawSize = p.size * (1 - progress * 0.35);
        const half = drawSize * 0.5;
        ctx.globalAlpha = Math.sin(progress * Math.PI) * (isNight ? 0.92 : 0.78);
        ctx.setTransform(
          dpr * Math.cos(p.rot),
          dpr * Math.sin(p.rot),
          -dpr * Math.sin(p.rot),
          dpr * Math.cos(p.rot),
          dpr * p.x,
          dpr * p.y
        );
        ctx.drawImage(stamp, -half, -half, drawSize, drawSize);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;

      const springMoving =
        Math.abs(pxSpring.value - goalX) > 0.002 ||
        Math.abs(pySpring.value - targetPy) > 0.002 ||
        Math.abs(pxSpring.velocity) > 0.002 ||
        Math.abs(pySpring.velocity) > 0.002;

      if (hasActive || springMoving) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const onVisibility = () => {
      visible = document.visibilityState !== "hidden";
      if (visible && inView) ensureLoop();
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        inView = Boolean(entry?.isIntersecting);
        if (inView && visible) ensureLoop();
      },
      { threshold: 0.02 }
    );

    const onMotionChange = (event: MediaQueryListEvent) => {
      reduced = event.matches;
      if (reduced && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
        ctx.clearRect(0, 0, width, height);
      } else if (!reduced && visible && inView) {
        ensureLoop();
      }
    };
    motionMq.addEventListener("change", onMotionChange);
    const ro = new ResizeObserver(resize);
    resize();
    ro.observe(canvas);
    io.observe(canvas);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    ensureLoop();

    return () => {
      burstTriggerRef.current = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      motionMq.removeEventListener("change", onMotionChange);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="lado-hero-glitter-canvas"
      aria-hidden="true"
    />
  );
}
