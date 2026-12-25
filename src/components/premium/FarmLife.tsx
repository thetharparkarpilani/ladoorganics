"use client";

import { useEffect, useRef, useState } from "react";
import { watchMotion } from "@/lib/motion-pause";

type CowPhase = "walk" | "graze" | "stand";

/** A cow walks left hind, left front, right hind, right front, a quarter of a stride apart. */
function Leg({ x, offset, far, hind }: { x: number; offset: number; far?: boolean; hind?: boolean }) {
  const delay = { animationDelay: `calc(var(--stride) * ${offset - 1})` };
  const fill = far ? "#b9b2a3" : "#e4ded0";
  return (
    <g transform={`translate(${x} 112)`}>
      <g className="lado-cow-hip" style={delay}>
        <path d={hind ? "M-9 -10 Q 8 -8 7 14 L 3 34 L -6 34 Q -13 10 -9 -10 Z" : "M-8 -10 Q 9 -8 6 16 L 4 34 L -5 34 Q -10 8 -8 -10 Z"} fill={fill} />
        <g className="lado-cow-knee" style={delay}>
          <path d="M-5 30 L 4 30 L 3 58 L -4 58 Z" fill={fill} />
          <path d="M-5 56 L 5 56 L 7 66 L -5 66 Z" fill="#4a4036" />
        </g>
      </g>
    </g>
  );
}

/** Side view of a Tharparkar: white-grey coat, hump, dewlap and upturned horns. */
function Cow({ phase }: { phase: CowPhase }) {
  return (
    <svg viewBox="0 0 260 190" className={`lado-cow is-${phase}`} aria-hidden="true">
      <ellipse cx="130" cy="180" rx="98" ry="7" fill="#000" opacity="0.28" />
      <Leg x={80} offset={0.5} far hind />
      <Leg x={172} offset={0.75} far />
      <g className="lado-cow-body">
        <g transform="translate(52 76)">
          <g className="lado-cow-tail">
            <path d="M4 0 Q -16 16 -12 62" fill="none" stroke="#cfc8b8" strokeWidth="6" strokeLinecap="round" />
            <path d="M-12 56 Q -20 76 -11 88 Q -4 74 -8 56 Z" fill="#3d342c" />
          </g>
        </g>
        <path d="M52 76 Q 66 62 100 66 Q 130 70 148 62 Q 158 38 176 50 Q 186 60 194 72 Q 206 96 190 116 Q 174 132 150 130 Q 120 140 88 130 Q 56 126 52 104 Z" fill="#efeadc" />
        <path d="M60 112 Q 100 140 150 128 Q 176 130 190 114 Q 170 122 146 118 Q 108 128 60 112 Z" fill="#d5cdbb" />
        <g transform="translate(184 76)">
          <g className="lado-cow-neck">
            <path d="M-12 -8 Q 12 -20 30 -30 L 46 -10 Q 30 8 20 30 Q 6 52 -10 40 Z" fill="#efeadc" />
            <path d="M20 8 Q 14 38 -8 42 Q 12 26 8 8 Z" fill="#d5cdbb" />
            <g transform="translate(32 -24)">
              <path d="M2 -6 C -6 -22 0 -36 10 -44 C 8 -32 6 -22 12 -10 Z" fill="#6b5d4b" />
              <path d="M12 -8 C 16 -24 28 -30 38 -30 C 28 -22 24 -16 22 -4 Z" fill="#8a7a63" />
              <path d="M-2 -6 Q 16 -16 28 0 Q 40 14 46 30 Q 46 40 34 40 Q 24 38 16 24 Q 0 16 -2 -6 Z" fill="#f4f0e4" />
              <path d="M32 28 Q 44 24 46 32 Q 46 40 34 40 Q 28 36 32 28 Z" fill="#8c7f72" />
              <circle cx="39" cy="33" r="1.6" fill="#2b241e" />
              <ellipse className="lado-cow-eye" cx="19" cy="6" rx="2.8" ry="3.2" fill="#1f1a15" />
              <g className="lado-cow-ear">
                <path d="M4 2 Q -16 2 -22 16 Q -6 22 6 10 Z" fill="#ddd6c6" />
                <path d="M2 6 Q -10 8 -16 15 Q -4 16 4 9 Z" fill="#d9b3a3" />
              </g>
            </g>
          </g>
        </g>
      </g>
      <Leg x={70} offset={0} hind />
      <Leg x={160} offset={0.25} />
    </svg>
  );
}

function Bee() {
  return (
    <svg viewBox="0 0 40 30" width="34" height="26" aria-hidden="true">
      <g className="lado-bee-wings" fill="#ffffff" opacity="0.75">
        <ellipse cx="17" cy="8" rx="6" ry="8" transform="rotate(-25 17 8)" />
        <ellipse cx="25" cy="8" rx="5" ry="7" transform="rotate(20 25 8)" />
      </g>
      <ellipse cx="19" cy="18" rx="12" ry="8" fill="#f2b92d" />
      <path d="M14 11 Q 11 18 14 25 M21 10 Q 18 18 21 26" stroke="#2b2015" strokeWidth="3" fill="none" />
      <circle cx="32" cy="16" r="5" fill="#2b2015" />
      <path d="M34 12 q 3 -6 6 -5 M7 18 l -5 1" stroke="#2b2015" strokeWidth="1.2" fill="none" />
    </svg>
  );
}

type BeeState = { x: number; y: number; fromX: number; fromY: number; toX: number; toY: number; t: number; duration: number; rest: number; facing: number };

export default function FarmLife() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const beeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [allowed, setAllowed] = useState(false);
  const [phase, setPhase] = useState<CowPhase>("stand");
  const [arrived, setArrived] = useState(false);

  useEffect(() => watchMotion(setAllowed), []);

  // Walk in once, then alternate between grazing and standing.
  useEffect(() => {
    if (!allowed) {
      setArrived(true);
      setPhase("stand");
      return;
    }
    let timer = 0;
    const settle = (nextPhase: CowPhase) => {
      setPhase(nextPhase);
      timer = window.setTimeout(() => settle(nextPhase === "graze" ? "stand" : "graze"), nextPhase === "graze" ? 5200 : 4200);
    };
    if (arrived) settle("stand");
    else {
      setPhase("walk");
      timer = window.setTimeout(() => {
        setArrived(true);
      }, 6400);
    }
    return () => window.clearTimeout(timer);
  }, [allowed, arrived]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !allowed) return;

    let width = root.clientWidth;
    let height = root.clientHeight;
    let frame = 0;
    let last = performance.now();
    let visible = true;
    const pointer = { x: -999, y: -999 };

    const aim = (bee: BeeState) => {
      bee.fromX = bee.x;
      bee.fromY = bee.y;
      // Flowers sit along the sides and low down, away from the headline.
      bee.toX = Math.random() < 0.5 ? width * (0.02 + Math.random() * 0.2) : width * (0.76 + Math.random() * 0.2);
      bee.toY = height * (0.2 + Math.random() * 0.65);
      bee.t = 0;
      bee.duration = 1.8 + Math.random() * 1.8;
      bee.rest = 0.6 + Math.random() * 1.4;
      bee.facing = bee.toX >= bee.fromX ? 1 : -1;
    };

    const count = width < 700 ? 1 : 3;
    const bees: BeeState[] = Array.from({ length: count }, (_, i) => {
      const bee = { x: width * (i % 2 ? 0.9 : 0.08), y: height * (0.3 + i * 0.18) } as BeeState;
      aim(bee);
      return bee;
    });

    const draw = (now: number) => {
      const step = Math.min((now - last) / 1000, 0.05);
      last = now;
      bees.forEach((bee, i) => {
        const element = beeRefs.current[i];
        if (!element) return;
        if (bee.t < 1) bee.t = Math.min(1, bee.t + step / bee.duration);
        else if ((bee.rest -= step) <= 0) aim(bee);
        const eased = bee.t * bee.t * (3 - 2 * bee.t);
        const arc = Math.sin(eased * Math.PI) * -60;
        bee.x = bee.fromX + (bee.toX - bee.fromX) * eased;
        bee.y = bee.fromY + (bee.toY - bee.fromY) * eased + arc;
        const wobbleX = Math.sin(now / 110 + i * 2) * 3;
        const wobbleY = Math.cos(now / 90 + i * 3) * 4;
        // Step aside from the cursor.
        const dx = bee.x - pointer.x;
        const dy = bee.y - pointer.y;
        const distance = Math.hypot(dx, dy) || 1;
        const push = Math.max(0, 90 - distance) * 0.7;
        const tilt = bee.t < 1 ? Math.max(-22, Math.min(22, (bee.toY - bee.fromY) * 0.08)) : 0;
        element.style.transform = `translate3d(${bee.x + wobbleX + (dx / distance) * push}px, ${bee.y + wobbleY + (dy / distance) * push}px, 0) scaleX(${bee.facing}) rotate(${tilt}deg)`;
        element.style.opacity = "1";
      });
      frame = window.requestAnimationFrame(draw);
    };

    const run = () => {
      window.cancelAnimationFrame(frame);
      if (!visible || document.visibilityState === "hidden") return;
      last = performance.now();
      frame = window.requestAnimationFrame(draw);
    };

    const onPointer = (event: PointerEvent) => {
      const rect = root.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
    };
    const resize = new ResizeObserver(() => {
      width = root.clientWidth;
      height = root.clientHeight;
    });
    const seen = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      run();
    });
    resize.observe(root);
    seen.observe(root);
    document.addEventListener("visibilitychange", run);
    window.addEventListener("pointermove", onPointer, { passive: true });
    run();

    return () => {
      window.cancelAnimationFrame(frame);
      resize.disconnect();
      seen.disconnect();
      document.removeEventListener("visibilitychange", run);
      window.removeEventListener("pointermove", onPointer);
    };
  }, [allowed]);

  return (
    <div ref={rootRef} className={`lado-farmlife ${allowed ? "" : "is-still"}`} aria-hidden="true">
      <div className={`lado-cow-track ${arrived ? "is-arrived" : ""}`}>
        <Cow phase={phase} />
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="lado-bee" ref={(node) => { beeRefs.current[i] = node; }}>
          <Bee />
        </div>
      ))}
    </div>
  );
}
