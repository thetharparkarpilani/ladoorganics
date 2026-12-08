"use client";

import React, { useEffect, useRef } from "react";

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

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    let visible = true;
    let pageVisible = document.visibilityState !== "hidden";
    let width = 0;
    let height = 0;
    let dpr = 1;

    const particles: Particle[] = Array.from({ length: 42 }, (_, i) => ({
      x: (i * 73) % 100 / 100,
      y: 0.14 + ((i * 37) % 72) / 100,
      r: 1.1 + (i % 4) * 0.75,
      vx: ((i % 2 === 0 ? 1 : -1) * (0.008 + (i % 5) * 0.003)),
      vy: -(0.005 + (i % 3) * 0.004),
      phase: i * 0.85,
      alpha: 0.32 + (i % 5) * 0.12,
    }));

    const blades: GrassBlade[] = Array.from({ length: 165 }, (_, i) => {
      const layer = i % 3;
      return {
        xFrac: i / 164 + ((i % 7) - 3) * 0.0014,
        height: (layer === 0 ? 46 : layer === 1 ? 66 : 88) + (i % 9) * 5,
        width: layer === 2 ? 4.4 : 3.2,
        lean: ((i % 11) - 5) * 3.1,
        phase: i * 0.37,
        speed: 1.05 + (i % 5) * 0.18,
        layer,
      };
    });

    const updateCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (now: number) => {
      rafId = 0;
      if (!visible || !pageVisible) return;
      if (!width || !height) updateCanvasSize();
      const t = reducedMotion ? 0 : now * 0.001;
      const isNight = modeRef.current === "night";

      ctx.clearRect(0, 0, width, height);

      // Subtle volumetric sunbeams (morning) or moon glow / stars (night)
      if (!isNight) {
        const beamGrad = ctx.createRadialGradient(
          width * 0.14,
          height * 0.08,
          12,
          width * 0.18,
          height * 0.14,
          width * 0.65
        );
        beamGrad.addColorStop(0, "rgba(255, 241, 184, 0.34)");
        beamGrad.addColorStop(0.45, "rgba(255, 224, 140, 0.11)");
        beamGrad.addColorStop(1, "rgba(255, 224, 140, 0)");
        ctx.fillStyle = beamGrad;
        ctx.fillRect(0, 0, width, height);
      } else {
        // Moon glow orb on upper-left pasture sky
        const moonX = width * 0.24;
        const moonY = height * 0.21;
        const halo = ctx.createRadialGradient(moonX, moonY, 10, moonX, moonY, 150);
        halo.addColorStop(0, "rgba(244, 248, 255, 0.92)");
        halo.addColorStop(0.16, "rgba(218, 232, 255, 0.42)");
        halo.addColorStop(0.55, "rgba(116, 154, 224, 0.14)");
        halo.addColorStop(1, "rgba(20, 40, 80, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(moonX, moonY, 150, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "rgba(248, 251, 255, 0.95)";
        ctx.beginPath();
        ctx.arc(moonX, moonY, 22, 0, Math.PI * 2);
        ctx.fill();

        // Subtle star twinkle
        for (let i = 0; i < 28; i++) {
          const sx = ((i * 197 + 41) % 100) / 100 * width;
          const sy = ((i * 89 + 17) % 44) / 100 * height;
          const twinkle = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.4 + i));
          ctx.fillStyle = `rgba(235, 244, 255, ${twinkle.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, i % 3 === 0 ? 1.5 : 1.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Floating golden pollen (morning) or fireflies (night)
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const px = ((p.x + t * p.vx + Math.sin(t * 0.6 + p.phase) * 0.015) % 1 + 1) % 1 * width;
        const py = ((p.y + t * p.vy + Math.cos(t * 0.45 + p.phase) * 0.012) % 0.85 + 0.85) % 0.85 * height;
        const pulse = 0.45 + 0.55 * Math.sin(t * (isNight ? 2.4 : 1.5) + p.phase);
        const alpha = p.alpha * pulse;
        const radius = isNight ? p.r * 1.4 : p.r;

        if (isNight) {
          const glow = ctx.createRadialGradient(px, py, 0, px, py, radius * 5);
          glow.addColorStop(0, `rgba(255, 224, 118, ${Math.min(0.95, alpha * 1.4).toFixed(2)})`);
          glow.addColorStop(0.5, `rgba(246, 204, 90, ${(alpha * 0.42).toFixed(2)})`);
          glow.addColorStop(1, "rgba(246, 204, 90, 0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(px, py, radius * 5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(255, 242, 185, ${alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(px, py, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Bottom foreground swaying grass layers (creating depth over the hero floor)
      const pointerX = pointerRef.current.x * width;
      for (let l = 0; l < 3; l++) {
        const baseY = height + 4;
        if (isNight) {
          ctx.fillStyle = l === 0 ? "#092114" : l === 1 ? "#0e2c1b" : "#143a24";
        } else {
          ctx.fillStyle = l === 0 ? "#183e22" : l === 1 ? "#24552b" : "#357233";
        }
        for (let i = 0; i < blades.length; i++) {
          const b = blades[i];
          if (b.layer !== l) continue;
          const bx = b.xFrac * width;
          const dist = pointerRef.current.active ? bx - pointerX : 9999;
          const pointerPush = Math.abs(dist) < 120 ? (1 - Math.abs(dist) / 120) * (dist >= 0 ? 18 : -18) : 0;
          const sway = Math.sin(t * b.speed + b.phase) * (7 + l * 3) + b.lean + pointerPush;
          const tipX = bx + sway;
          const tipY = baseY - b.height;

          ctx.beginPath();
          ctx.moveTo(bx - b.width, baseY);
          ctx.quadraticCurveTo(bx + sway * 0.35, baseY - b.height * 0.55, tipX, tipY);
          ctx.quadraticCurveTo(bx + sway * 0.45 + b.width * 0.5, baseY - b.height * 0.5, bx + b.width, baseY);
          ctx.closePath();
          ctx.fill();
        }
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const schedule = () => {
      if (visible && pageVisible && !rafId) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointerRef.current = {
        x: Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width))),
        y: Math.max(0, Math.min(1, (event.clientY - rect.top) / Math.max(1, rect.height))),
        active: true,
      };
    };

    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };

    const observer = "IntersectionObserver" in window
      ? new IntersectionObserver((entries) => {
          visible = entries[0]?.isIntersecting ?? true;
          if (visible) schedule();
          else if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
          }
        }, { threshold: 0.01 })
      : null;

    const onVisibility = () => {
      pageVisible = document.visibilityState !== "hidden";
      if (pageVisible) schedule();
      else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const resizeObserver = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => {
          updateCanvasSize();
          schedule();
        })
      : null;

    const onWindowResize = () => {
      updateCanvasSize();
      schedule();
    };

    updateCanvasSize();
    observer?.observe(canvas);
    resizeObserver?.observe(canvas);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", onWindowResize);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerleave", onPointerLeave);
    schedule();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      observer?.disconnect();
      resizeObserver?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onWindowResize);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerleave", onPointerLeave);
    };
  }, []);

  return <canvas ref={canvasRef} className="lado-cine-stage-canvas" aria-hidden="true" />;
}
