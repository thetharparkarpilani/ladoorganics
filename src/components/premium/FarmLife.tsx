"use client";

import { useEffect, useState } from "react";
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

export default function FarmLife() {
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

  return (
    <div className={`lado-farmlife ${allowed ? "" : "is-still"}`} aria-hidden="true">
      <div className={`lado-cow-track ${arrived ? "is-arrived" : ""}`}>
        <Cow phase={phase} />
      </div>
    </div>
  );
}
