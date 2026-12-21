"use client";

import React, { useEffect, useRef, useState } from "react";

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
  
  // SSR guard - initial state must match server output
  useEffect(() => setMounted(true), []);

  const safeMotion = useSafeMotion(motionTokens.distance.md);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const shouldAnimate = safeMotion.shouldAnimate({ essential: true });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef<HeroAtmosphere>(mode);
  const pointerRef = useRef({ x: 0.5, y: 0.5, active: false });

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let visible = true;
    let pageVisible = document.visibilityState !== "hidden";
    let width = 0;
    let height = 0;
    let dpr = 1;

    const particles: Particle[] = Array.from({ length: 42 }, (_, i) => ({
      x: (i * 73) % 100 / 100,
      y: (i * 53) % 100 / 100,
      r: 1.5 + Math.random() * 2,
      vx: (Math.random() - 0.5) * 0.5,
      vy: (Math.random() - 0.5) * 0.5,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.5 + Math.random() * 0.5,
    }));

    const grassBlades: GrassBlade[] = Array.from({ length: 15 }, (_, i) => ({
      xFrac: i * 0.1,
      height: 20 + Math.random() * 10,
      width: 1 + Math.random() * 3,
      lean: (Math.random() - 0.5) * 0.5,
      phase: i * 0.3,
      speed: 0.1 + Math.random() * 0.2,
      layer: i,
    }));

    const resizeObserver = new ResizeObserver(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      width = Math.floor(rect.width * dpr);
      height = Math.floor(rect.height * dpr);
      dpr = canvas.width / width || 1;
    });

    const onPointerMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      pointerRef.current.x = (e.clientX - rect.left) / rect.width;
      pointerRef.current.y = (e.clientY - rect.top) / rect.height;
      pointerRef.current.active = true;
    };

    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };

    const onVisibility = () => {
      pageVisible = document.visibilityState !== "hidden";
    };

    const onWindowResize = () => {
      resizeObserver.disconnect();
      resizeObserver.observe(canvasRef.current);
    };

    const schedule = () => {
      if (!pageVisible || reducedMotion || !shouldAnimate || !mounted) return;
      const animationFrame = requestAnimationFrame(draw);
      if (rafId) cancelAnimationFrame(rafId);
      rafId = animationFrame;
    };

    const draw = () => {
      if (!visible || !pageVisible || !mounted || !shouldAnimate) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Draw particles
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.alpha = Math.sin(Date.now() * 0.001 + p.phase) * 0.5 + 0.5;
        if (p.alpha > 1) p.alpha = 1;
        if (p.alpha < 0) p.alpha = 0;
        
        ctx.beginPath();
        ctx.arc(p.x * canvas.width, p.y * canvas.height, p.r * dpr, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 215, 0, ${p.alpha})`;
        ctx.fill();
      });

      // Draw grass blades
      grassBlades.forEach(blade => {
        const x = blade.xFrac * canvas.width;
        const y = canvas.height - blade.height * dpr;
        const width = blade.width * dpr;
        const height = blade.height * dpr;
        const lean = blade.lean * width;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(lean);
        ctx.fillStyle = "rgba(34, 139, 34, 0.6)";
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      });

      if (rafId) {
        requestAnimationFrame(draw);
      }
    };

    const observer = new MutationObserver(() => {
      visible = canvasRef.current?.offsetWidth > 0 && canvasRef.current?.offsetHeight > 0;
    });

    observer.observe(canvasRef.current, { attributes: true, childList: true, subtree: true });
    resizeObserver.observe(canvasRef.current);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", onWindowResize);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerleave", onPointerLeave);

    schedule();
  }, [mode, mounted, shouldAnimate, reducedMotion]);

  return <canvas ref={canvasRef} className="lado-cine-stage-canvas" aria-hidden="true" />;
}