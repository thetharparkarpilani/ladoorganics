"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { watchMotion } from "@/lib/motion-pause";

// No decoration where people pay, sign in or manage an account.
const QUIET = ["/admin", "/auth", "/login", "/account", "/checkout", "/dashboard", "/api"];
const GOLDS = ["#fff3c0", "#f4d47c", "#e3b64a"];
const POOL = 120;

type Speck = { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; colour: string };

export default function GlitterCursor() {
  const pathname = usePathname() || "/";
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const quiet = QUIET.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || quiet) return;

    const specks: Speck[] = Array.from({ length: POOL }, () => ({ x: 0, y: 0, vx: 0, vy: 0, age: 1, life: 0, size: 0, colour: GOLDS[0] }));
    let next = 0;
    let frame = 0;
    let last = 0;
    let allowed = false;
    let previous: { x: number; y: number } | null = null;

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(window.innerWidth * ratio);
      canvas.height = Math.round(window.innerHeight * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const star = (speck: Speck, scale: number) => {
      const r = speck.size * scale;
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const angle = (i * Math.PI) / 4;
        const radius = i % 2 === 0 ? r : r * 0.28;
        const px = speck.x + Math.cos(angle) * radius;
        const py = speck.y + Math.sin(angle) * radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    };

    const draw = (now: number) => {
      const step = Math.min((now - last) / 1000, 0.05);
      last = now;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      let alive = 0;
      for (const speck of specks) {
        if (speck.age >= speck.life) continue;
        alive += 1;
        speck.age += step;
        speck.vy += 90 * step;
        speck.x += speck.vx * step;
        speck.y += speck.vy * step;
        const left = Math.max(0, 1 - speck.age / speck.life);
        ctx.globalAlpha = left * (0.75 + 0.25 * Math.sin(speck.age * 28));
        ctx.fillStyle = speck.colour;
        star(speck, 0.4 + left * 0.6);
      }
      frame = alive ? window.requestAnimationFrame(draw) : 0;
      if (!alive) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    };

    const spawn = (x: number, y: number, spread: number) => {
      const speck = specks[next];
      next = (next + 1) % POOL;
      speck.x = x + (Math.random() - 0.5) * 8;
      speck.y = y + (Math.random() - 0.5) * 8;
      speck.vx = (Math.random() - 0.5) * spread;
      speck.vy = (Math.random() - 0.7) * spread;
      speck.age = 0;
      speck.life = 0.6 + Math.random() * 0.4;
      speck.size = 2.5 + Math.random() * 4;
      speck.colour = GOLDS[Math.floor(Math.random() * GOLDS.length)];
      if (!frame) {
        last = performance.now();
        frame = window.requestAnimationFrame(draw);
      }
    };

    const onMove = (event: PointerEvent) => {
      if (!allowed || event.pointerType === "touch") return;
      const from = previous || { x: event.clientX, y: event.clientY };
      // Fill the gap between two events so fast movement leaves an unbroken trail.
      const count = Math.min(8, Math.max(1, Math.floor(Math.hypot(event.clientX - from.x, event.clientY - from.y) / 14)));
      for (let i = 1; i <= count; i += 1) {
        spawn(from.x + ((event.clientX - from.x) * i) / count, from.y + ((event.clientY - from.y) * i) / count, 60);
      }
      previous = { x: event.clientX, y: event.clientY };
    };

    const onDown = (event: PointerEvent) => {
      if (!allowed) return;
      for (let i = 0; i < 12; i += 1) spawn(event.clientX, event.clientY, 180);
    };

    const stopWatching = watchMotion((value) => {
      allowed = value;
    });
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });

    return () => {
      stopWatching();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      if (frame) window.cancelAnimationFrame(frame);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    };
  }, [quiet]);

  if (quiet) return null;
  return <canvas ref={canvasRef} className="lado-glitter" aria-hidden="true" />;
}
