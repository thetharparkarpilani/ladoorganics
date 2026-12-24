"use client";

import { useEffect, useRef, useState } from "react";
import { motionConfig } from "@/lib/motion-config";

type HeroAtmosphere = "morning" | "night";

interface Particle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  alpha: number;
}

interface GrassBlade {
  xFrac: number;
  height: number;
  width: number;
  lean: number;
  phase: number;
  speed: number;
  layer: number;
}

export default function CinematicHeroStage({ mode }: { mode: HeroAtmosphere }) {
  const [mounted, setMounted] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => setMounted(true), []);

  // These helpers are SSR-safe; browser APIs are only used inside effects.
  const reducedMotion = motionConfig.prefersReduced();
  const shouldAnimate = motionConfig.shouldAnimate({ essential: true });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !mounted || reducedMotion || !shouldAnimate) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let pageVisible = document.visibilityState !== "hidden";
    let isInViewport = true;
    let lastFrameAt = 0;
    const frameInterval = 1000 / 30;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const particles: Particle[] = Array.from({ length: window.innerWidth < 768 ? 18 : 30 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 53) % 100) / 100,
      r: 1.5 + Math.random() * 2,
      vx: (Math.random() - 0.5) * 0.0005,
      vy: (Math.random() - 0.5) * 0.0005,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.5 + Math.random() * 0.5,
    }));

    const grassBlades: GrassBlade[] = Array.from({ length: window.innerWidth < 768 ? 7 : 12 }, (_, i) => ({
      xFrac: i * 0.1,
      height: 20 + Math.random() * 10,
      width: 1 + Math.random() * 3,
      lean: (Math.random() - 0.5) * 0.5,
      phase: i * 0.3,
      speed: 0.1 + Math.random() * 0.2,
      layer: i,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.25 : 1.5);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (timestamp: number) => {
      if (!pageVisible || !isInViewport) return;
      if (timestamp - lastFrameAt < frameInterval) {
        rafId = window.requestAnimationFrame(draw);
        return;
      }
      lastFrameAt = timestamp;

      ctx.clearRect(0, 0, width, height);

      particles.forEach((particle) => {
        particle.x += particle.vx;
        particle.y += particle.vy;
        if (particle.x < 0 || particle.x > 1) particle.vx *= -1;
        if (particle.y < 0 || particle.y > 1) particle.vy *= -1;
        particle.alpha = Math.sin(Date.now() * 0.001 + particle.phase) * 0.25 + 0.5;

        ctx.beginPath();
        ctx.arc(particle.x * width, particle.y * height, particle.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 215, 0, ${particle.alpha})`;
        ctx.fill();
      });

      grassBlades.forEach((blade) => {
        const x = blade.xFrac * width;
        const bladeHeight = blade.height;
        const y = height - bladeHeight;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(blade.lean * Math.sin(Date.now() * 0.001 * blade.speed + blade.phase));
        ctx.fillStyle = "rgba(34, 139, 34, 0.6)";
        ctx.fillRect(0, 0, blade.width, bladeHeight);
        ctx.restore();
      });

      rafId = window.requestAnimationFrame(draw);
    };

    const onVisibilityChange = () => {
      pageVisible = document.visibilityState !== "hidden";
      if (pageVisible && isInViewport) {
        if (rafId) window.cancelAnimationFrame(rafId);
        rafId = window.requestAnimationFrame(draw);
      } else if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const resizeObserver = new ResizeObserver(resize);
    const visibilityObserver = new IntersectionObserver(
      ([entry]) => {
        isInViewport = Boolean(entry?.isIntersecting);
        if (isInViewport && pageVisible && !rafId) {
          lastFrameAt = 0;
          rafId = window.requestAnimationFrame(draw);
        } else if (!isInViewport && rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { rootMargin: "120px" }
    );

    resize();
    resizeObserver.observe(canvas);
    visibilityObserver.observe(canvas);
    document.addEventListener("visibilitychange", onVisibilityChange);

    if (pageVisible && isInViewport) rafId = window.requestAnimationFrame(draw);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [mounted, reducedMotion, shouldAnimate]);

  return (
    <canvas
      ref={canvasRef}
      className="lado-cine-stage-canvas"
      data-atmosphere={mode}
      aria-hidden="true"
    />
  );
}
