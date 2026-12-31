"use client";

import { useEffect, useRef, useState } from "react";
import { motionConfig } from "@/lib/motion-config";
import { createFarmSpriteAtlas, isConstrainedDevice } from "@/lib/hero-particle-engine";

type HeroAtmosphere = "morning" | "night";

interface Particle {
  x: number;
  y: number;
  size: number;
  vx: number;
  vy: number;
  phase: number;
  speed: number;
  depth: number;
}

interface TwinkleStar {
  x: number;
  y: number;
  size: number;
  phase: number;
  speed: number;
}

interface GrassBlade {
  xFrac: number;
  height: number;
  width: number;
  lean: number;
  phase: number;
  gustSpeed: number;
  layer: 0 | 1; // 0 = far deep forest, 1 = near sunlit gold-tipped
}

export default function CinematicHeroStage({ mode }: { mode: HeroAtmosphere }) {
  const [mounted, setMounted] = useState(false);
  const [prefersReduced, setPrefersReduced] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef<HeroAtmosphere>(mode);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    setMounted(true);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReduced(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setPrefersReduced(event.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const shouldAnimate = motionConfig.shouldAnimate({ essential: true });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !mounted || prefersReduced || !shouldAnimate) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const sprites = createFarmSpriteAtlas();
    const isMobile = window.innerWidth < 768;
    const lowPower = isConstrainedDevice();

    let rafId = 0;
    let pageVisible = document.visibilityState !== "hidden";
    let isInViewport = true;
    let lastFrameAt = 0;
    const frameInterval = 1000 / 30;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const particleCount = isMobile ? (lowPower ? 14 : 20) : lowPower ? 24 : 36;
    const particles: Particle[] = Array.from({ length: particleCount }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: 0.14 + (((i * 53) % 82) / 100),
      size: 10 + (i % 4) * 5,
      vx: ((i % 2 === 0 ? 1 : -1) * (0.0054 + (i % 5) * 0.0015)),
      vy: -(0.003 + (i % 3) * 0.0018),
      phase: i * 1.17,
      speed: 0.7 + (i % 5) * 0.22,
      depth: 0.55 + (i % 3) * 0.25,
    }));

    const starCount = isMobile ? 22 : 44;
    const stars: TwinkleStar[] = Array.from({ length: starCount }, (_, i) => ({
      x: ((i * 97) % 100) / 100,
      y: 0.02 + ((i * 41) % 36) / 100,
      size: 4 + (i % 3) * 3,
      phase: i * 0.83,
      speed: 0.6 + (i % 4) * 0.35,
    }));

    const grassCount = isMobile ? (lowPower ? 22 : 34) : lowPower ? 42 : 68;
    const grassBlades: GrassBlade[] = Array.from({ length: grassCount }, (_, i) => {
      const layer: 0 | 1 = i % 3 === 0 ? 1 : 0;
      const spread = (i + ((i * 19) % 7) * 0.11) / grassCount;
      return {
        xFrac: spread,
        height: layer === 1 ? 52 + (i % 5) * 14 : 32 + (i % 4) * 12,
        width: layer === 1 ? 5 + (i % 3) * 2 : 4 + (i % 2) * 2,
        lean: ((i % 2 === 0 ? 1 : -1) * (10 + (i % 4) * 5)),
        phase: i * 0.41,
        gustSpeed: 0.55 + (i % 4) * 0.14,
        layer,
      };
    });

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.25 : 1.5);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawGrassLayer = (layer: 0 | 1, t: number, isNight: boolean) => {
      ctx.beginPath();
      for (let i = 0; i < grassBlades.length; i++) {
        const b = grassBlades[i];
        if (b.layer !== layer) continue;
        const baseX = b.xFrac * width;
        const baseY = height + 4;
        const wind = Math.sin(t * b.gustSpeed + b.phase) * 0.65 + Math.sin(t * 0.35 + baseX * 0.008) * 0.35;
        const tipX = baseX + b.lean + wind * (layer === 1 ? 14 : 9);
        const tipY = baseY - b.height;
        const midX = baseX + (tipX - baseX) * 0.38;
        const midY = baseY - b.height * 0.55;
        ctx.moveTo(baseX - b.width * 0.5, baseY);
        ctx.quadraticCurveTo(midX - b.width * 0.18, midY, tipX, tipY);
        ctx.quadraticCurveTo(midX + b.width * 0.28, midY, baseX + b.width * 0.5, baseY);
      }
      ctx.closePath();
      if (isNight) {
        ctx.fillStyle = layer === 0 ? "rgba(10, 28, 22, 0.72)" : "rgba(18, 48, 34, 0.62)";
      } else {
        ctx.fillStyle = layer === 0 ? "rgba(16, 52, 28, 0.66)" : "rgba(42, 92, 42, 0.56)";
      }
      ctx.fill();
    };

    const draw = (timestamp: number) => {
      if (!pageVisible || !isInViewport) {
        rafId = 0;
        return;
      }
      if (lastFrameAt > 0 && timestamp - lastFrameAt < frameInterval) {
        rafId = window.requestAnimationFrame(draw);
        return;
      }
      const dt = lastFrameAt > 0 ? Math.min((timestamp - lastFrameAt) / 1000, 0.08) : 0;
      lastFrameAt = timestamp;
      const t = timestamp * 0.001;
      const isNight = modeRef.current === "night";

      ctx.clearRect(0, 0, width, height);

      // Night twinkling canopy stars (pre-rendered sprite stamp)
      if (isNight) {
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          const twinkle = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
          ctx.globalAlpha = twinkle;
          const sx = s.x * width - s.size * 0.5;
          const sy = s.y * height - s.size * 0.5;
          ctx.drawImage(sprites.starNight, sx, sy, s.size, s.size);
        }
        ctx.globalCompositeOperation = "source-over";
      }

      // Ambient sprite-stamped golden pollen motes / glowing fireflies
      ctx.globalCompositeOperation = "lighter";
      const sprite = isNight ? sprites.firefly : sprites.pollen;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx * p.depth * dt;
        p.y += p.vy * p.depth * dt;
        if (p.x < -0.02) p.x = 1.02;
        else if (p.x > 1.02) p.x = -0.02;
        if (p.y < 0.08) p.y = 0.94;
        const swayX = Math.sin(t * 0.9 * p.speed + p.phase) * 14 * p.depth;
        const pulse = 0.5 + 0.5 * Math.sin(t * 1.4 * p.speed + p.phase);
        const alpha = isNight ? 0.28 + pulse * 0.68 : 0.24 + pulse * 0.5;
        const drawSize = p.size * (0.78 + pulse * 0.38);
        ctx.globalAlpha = alpha;
        ctx.drawImage(
          sprite,
          p.x * width + swayX - drawSize * 0.5,
          p.y * height - drawSize * 0.5,
          drawSize,
          drawSize
        );
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;

      // Two-plane swaying pasture grass & wheat silhouette (2 batched fill calls!)
      drawGrassLayer(0, t, isNight);
      drawGrassLayer(1, t + 0.8, isNight);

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
  }, [mounted, prefersReduced, shouldAnimate]);

  return (
    <canvas
      ref={canvasRef}
      className="lado-cine-stage-canvas"
      data-atmosphere={mode}
      aria-hidden="true"
    />
  );
}
