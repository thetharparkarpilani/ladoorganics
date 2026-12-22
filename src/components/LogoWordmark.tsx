"use client";

import { motion } from "framer-motion";
import { springs } from "@/lib/motion-tokens";
import { motionConfig } from "@/lib/motion-config";

interface LogoWordmarkProps {
  style?: "elegant" | "bold" | "subtle";
  size?: "sm" | "md" | "lg";
  className?: string;
}

/** Elegant wordmark - letter-by-letter fade in with staggered effect */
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

  const textSize = {
    sm: "text-base",
    md: "text-2xl",
    lg: "text-4xl",
  }[size];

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

/** Inline sun orb SVG (used internally by PremiumLogo) */
function SunOrbSVG({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="sunGradientPW" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="60%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#B45309" />
        </radialGradient>
        <filter id="sunGlowPW" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="8" result="coloredBlur" />
          <feMerge>
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <circle cx="50" cy="50" r="24" fill="url(#sunGradientPW)" filter="url(#sunGlowPW)" />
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

/** Premium combined logo: icon rises + wordmark letters stagger in */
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