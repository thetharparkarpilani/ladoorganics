"use client";

/* ============================================================
   LADO ORGANICS — Logo Animation Components (single file)
   Stack: Next.js + Tailwind + motion/react (framer-motion)
   Copy-paste this one file into src/components/LogoAnimations.tsx
   ============================================================ */

import { motion } from "framer-motion";
import { useState, useEffect } from "react";

// ------------------------------------------------------------------
// 1. MOTION TOKENS  (Rule 5: all values from tokens)
// ------------------------------------------------------------------

export const motionTokens = {
  duration: {
    instant: 0.08,
    fast: 0.18,
    normal: 0.35,
    slow: 0.6,
    crawl: 1.0,
  },
  easing: {
    smooth: [0.22, 1, 0.36, 1],
    sharp: [0.4, 0, 0.2, 1],
    bounce: [0.34, 1.56, 0.64, 1],
    linear: [0, 0, 1, 1],
  },
  distance: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 48,
  },
  scale: {
    subtle: 0.98,
    press: 0.95,
    pop: 1.04,
  },
} as const;

export const springs = {
  snappy: { type: "spring", stiffness: 300, damping: 30 },
  gentle: { type: "spring", stiffness: 120, damping: 14 },
  bouncy: { type: "spring", stiffness: 400, damping: 10 },
  instant: { type: "spring", stiffness: 600, damping: 35 },
  release: { type: "spring", stiffness: 200, damping: 20, restDelta: 0.001 },
} as const;

// ------------------------------------------------------------------
// 2. MOTION CONFIG  (reduced-motion + low-end device gates)
// ------------------------------------------------------------------

export const motionConfig = {
  isLowEnd() {
    return (
      typeof navigator !== "undefined" &&
      navigator.hardwareConcurrency <= 4
    );
  },

  prefersReduced() {
    return (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  },

  shouldAnimate({ essential = false } = {}): boolean {
    if (this.prefersReduced()) return false;
    if (!essential && this.isLowEnd()) return false;
    return true;
  },

  duration() {
    return {
      duration:
        this.isLowEnd() || this.prefersReduced()
          ? motionTokens.duration.instant
          : motionTokens.duration.normal,
    };
  },
};

// ------------------------------------------------------------------
// 3. USE SAFE MOTION HOOK  (Rule 3: reduced-motion override)
// ------------------------------------------------------------------

export function useSafeMotion(fullY: number = 16) {
  const reduce =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  return {
    initial: { opacity: 0, y: reduce ? 0 : fullY },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: reduce ? 0 : -fullY },
  };
}

// ------------------------------------------------------------------
// 4. INLINE SVG BRAND MARKS  (no external icon dependencies)
// ------------------------------------------------------------------

function SunOrbSVG({ size = 80 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="sunGradientLado" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="60%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#B45309" />
        </radialGradient>
        <filter id="sunGlowLado" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="8" result="coloredBlur" />
          <feMerge>
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <circle cx="50" cy="50" r="24" fill="url(#sunGradientLado)" filter="url(#sunGlowLado)" />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => (
        <line
          key={i}
          x1="50"
          y1="16"
          x2="50"
          y2="30"
          stroke="#F59E0B"
          strokeWidth="3"
          strokeLinecap="round"
          transform={`rotate(${i * 30}, 50, 50)`}
        />
      ))}
    </svg>
  );
}

function MoonOrbSVG({ size = 80 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="moonGradientLado" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#E5E7EB" />
          <stop offset="100%" stopColor="#9CA3AF" />
        </radialGradient>
        <filter id="moonGlowLado" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" result="coloredBlur" />
          <feMerge>
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <circle cx="50" cy="50" r="24" fill="url(#moonGradientLado)" filter="url(#moonGlowLado)" />
      <path d="M 62 50 A 14 14 0 1 0 38 50 A 14 14 0 1 0 62 50" stroke="#D1D5DB" strokeWidth="3" fill="none" />
    </svg>
  );
}

function CrestSVG({ size = 80 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="crestGradientLado" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      <path d="M 50 12 Q 70 12 80 22 L 88 45 Q 90 60 78 75 L 50 88 L 22 75 Q 10 60 12 45 L 20 22 Q 30 12 50 12" fill="url(#crestGradientLado)" stroke="#92400E" strokeWidth="2" />
      <circle cx="50" cy="52" r="18" fill="none" stroke="#FFFFFF" strokeWidth="2" opacity="0.7" />
      <path d="M 38 42 Q 42 40 50 42 Q 58 40 62 42 L 62 50 Q 62 58 50 58 Q 38 58 38 50 Z" fill="#FFFFFF" opacity="0.8" />
    </svg>
  );
}

// ------------------------------------------------------------------
// 5. LOGO ANIMATION COMPONENTS
// ------------------------------------------------------------------

interface LogoAnimationProps {
  type?: "sun" | "moon" | "crest" | "pulse";
  size?: number;
  className?: string;
}

/** Sun orb — rises from horizon with gentle spring */
export function LogoSunAnimation({ type = "sun", size = 80, className }: LogoAnimationProps) {
  const shouldAnimate = motionConfig.shouldAnimate();

  return (
    <motion.div
      className={className + " relative inline-block"}
      initial={shouldAnimate ? { opacity: 0, y: 20, rotate: -20 } : { opacity: 1, y: 0, rotate: 0 }}
      animate={shouldAnimate ? { opacity: 1, y: 0, rotate: 0 } : { opacity: 1, y: 0, rotate: 0 }}
      transition={{ ...springs.gentle, delay: 0.1 }}
    >
      <SunOrbSVG size={size} />
    </motion.div>
  );
}

/** Moon orb — fade-in with snappy spring */
export function LogoMoonAnimation({ type = "moon", size = 80, className }: LogoAnimationProps) {
  const shouldAnimate = motionConfig.shouldAnimate();

  return (
    <motion.div
      className={className + " relative inline-block"}
      initial={shouldAnimate ? { opacity: 0, scale: 0.8 } : { opacity: 1, scale: 1 }}
      animate={shouldAnimate ? { opacity: 1, scale: 1 } : { opacity: 1, scale: 1 }}
      transition={{ ...springs.snappy }}
    >
      <MoonOrbSVG size={size} />
    </motion.div>
  );
}

/** Crest shield — bounces up */
export function LogoCrestAnimation({ type = "crest", size = 80, className }: LogoAnimationProps) {
  const shouldAnimate = motionConfig.shouldAnimate();

  return (
    <motion.div
      className={className + " relative inline-block"}
      initial={shouldAnimate ? { opacity: 0, scale: 0.5 } : { opacity: 1, scale: 1 }}
      animate={shouldAnimate ? { opacity: 1, scale: 1 } : { opacity: 1, scale: 1 }}
      transition={{ ...springs.bouncy, delay: 0.15 }}
    >
      <CrestSVG size={size} />
    </motion.div>
  );
}

/** Pulse — continuous subtle loop */
export function LogoPulseAnimation({ type = "pulse", size = 80, className }: LogoAnimationProps) {
  const shouldAnimate = motionConfig.shouldAnimate();

  return (
    <motion.div
      className={className + " relative inline-block"}
      initial={shouldAnimate ? { opacity: 0, scale: 0.9 } : { opacity: 1, scale: 1 }}
      animate={shouldAnimate ? { opacity: 1, scale: 1 } : { opacity: 1, scale: 1 }}
      transition={{ ...springs.gentle, repeat: Infinity, repeatDelay: 2 }}
    >
      <SunOrbSVG size={size} />
    </motion.div>
  );
}

/** Hero logo sequence — intro (rise) → pulse loop */
export function HeroLogoSequence() {
  const [stage, setStage] = useState<"intro" | "pulse">("intro");

  useEffect(() => {
    const timer = setTimeout(() => setStage("pulse"), 2500);
    return () => clearTimeout(timer);
  }, []);

  if (stage === "intro") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 30, rotate: -30 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ ...springs.gentle, duration: 1.2 }}
        className="relative inline-block"
      >
        <SunOrbSVG size={64} />
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 1, scale: 1 }}
      animate={{ opacity: 1, scale: 1.02 }}
      transition={{ repeat: Infinity, repeatDelay: 2, ease: "easeInOut" }}
      className="relative inline-block"
    >
      <SunOrbSVG size={64} />
    </motion.div>
  );
}

// ------------------------------------------------------------------
// 6. WORDMARK COMPONENTS
// ------------------------------------------------------------------

interface LogoWordmarkProps {
  style?: "elegant" | "bold" | "subtle";
  size?: "sm" | "md" | "lg";
  className?: string;
}

/** Elegant wordmark — letter-by-letter staggered fade-in */
export function LogoWordmark({
  style = "elegant",
  size = "md",
  className,
}: LogoWordmarkProps) {
  const shouldAnimate = motionConfig.shouldAnimate();

  const textStyle = {
    elegant: "text-gold-light italic font-serif tracking-widest",
    bold: "text-terracotta font-extrabold uppercase tracking-tight",
    subtle: "text-text-muted font-medium tracking-normal",
  }[style];

  const textSize = { sm: "text-base", md: "text-2xl", lg: "text-4xl" }[size];

  const letters = "LADO ORGANICS".split("");

  return (
    <motion.div
      className={className + " inline-block"}
      initial={shouldAnimate ? { opacity: 0 } : { opacity: 1 }}
      animate={shouldAnimate ? { opacity: 1 } : { opacity: 1 }}
      transition={{ ...springs.snappy }}
    >
      <div className={`flex items-center gap-1 ${textSize} ${textStyle}`}>
        {letters.map((letter, i) =>
          letter === " " ? (
            <span key={i} className="w-2" />
          ) : (
            <motion.span
              key={i}
              className="inline-block"
              initial={shouldAnimate ? { opacity: 0, y: 8 } : { opacity: 1, y: 0 }}
              animate={shouldAnimate ? { opacity: 1, y: 0 } : { opacity: 1, y: 0 }}
              transition={{
                duration: 0.4,
                delay: i * 0.06,
                ease: [0.25, 0.8, 0.25, 1],
              }}
            >
              {letter}
            </motion.span>
          )
        )}
      </div>
    </motion.div>
  );
}

/** Premium combined logo — icon rises + wordmark letters stagger in */
export function PremiumLogo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const shouldAnimate = motionConfig.shouldAnimate();

  const iconSize = size === "lg" ? 80 : size === "md" ? 64 : 48;
  const textSize = size === "lg" ? "text-4xl" : size === "md" ? "text-2xl" : "text-base";

  return (
    <motion.div
      className="flex flex-col items-center justify-center gap-4"
      initial={shouldAnimate ? { opacity: 0, y: 20 } : { opacity: 1, y: 0 }}
      animate={shouldAnimate ? { opacity: 1, y: 0 } : { opacity: 1, y: 0 }}
      transition={{ ...springs.gentle }}
    >
      <motion.div
        initial={shouldAnimate ? { opacity: 0, scale: 0.7 } : { opacity: 1, scale: 1 }}
        animate={shouldAnimate ? { opacity: 1, scale: 1 } : { opacity: 1, scale: 1 }}
        transition={{ ...springs.bouncy, delay: 0.2 }}
        className="relative inline-block"
      >
        <SunOrbSVG size={iconSize} />
      </motion.div>

      <motion.div
        className="flex items-center gap-1"
        initial={shouldAnimate ? { opacity: 0, y: 10 } : { opacity: 1, y: 0 }}
        animate={shouldAnimate ? { opacity: 1, y: 0 } : { opacity: 1, y: 0 }}
        transition={{ ...springs.snappy, delay: 0.5 }}
      >
        <span className={`inline-block ${textSize} text-gold-light italic font-serif tracking-widest`}>
          LADO
        </span>
        <span className={`inline-block ${textSize} text-terracotta font-extrabold uppercase tracking-tight`}>
          ORGANICS
        </span>
      </motion.div>
    </motion.div>
  );
}

// ------------------------------------------------------------------
// 7. LOGO VIDEO (looping animated logo)
// ------------------------------------------------------------------

interface LogoVideoProps {
  type?: "sun" | "crest" | "moon";
  duration?: number;
  className?: string;
  autoPlay?: boolean;
}

/** Animated logo "video" — enter → idle → pulse cycle */
export function LogoVideo({
  type = "sun",
  duration = 4,
  className,
  autoPlay = true,
}: LogoVideoProps) {
  const shouldAnimate = motionConfig.shouldAnimate();

  return (
    <motion.div
      className={className + " relative inline-block overflow-hidden"}
      initial={false}
      animate={shouldAnimate ? { opacity: 1 } : { opacity: 1 }}
      transition={springs.instant}
    >
      <motion.div
        key="logo"
        initial={{ opacity: 0, scale: 0.8, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.8, ease: [0.25, 0.8, 0.25, 1] }}
      >
        {type === "sun" && <SunOrbSVG size={64} />}
        {type === "crest" && <CrestSVG size={64} />}
        {type === "moon" && <MoonOrbSVG size={64} />}
      </motion.div>

      {type === "sun" && (
        <motion.div className="absolute inset-0 pointer-events-none" animate={{ scale: [1, 1.02, 1], opacity: [1, 0.9, 1] }} transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}>
          <div className="w-full h-full rounded-full" style={{ background: "radial-gradient(circle, rgba(245, 158, 11, 0.2) 0%, transparent 70%)" }} />
        </motion.div>
      )}
    </motion.div>
  );
}

// ------------------------------------------------------------------
// 8. RECOMMENDED TAILWIND UTILITIES (add to globals.css / tailwind config)
// ------------------------------------------------------------------
/*
@layer components {
  .text-gold-light    { color: #F59E0B; }
  .text-terracotta    { color: #C95C3C; }
  .text-text-muted    { color: #6B7280; }
}
*/
