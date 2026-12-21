"use client";

import { motion } from "framer-motion";
import { springs } from "@/lib/motion-tokens";
import { motionConfig } from "@/lib/motion-config";

interface LogoVideoProps {
  type?: "sun" | "crest" | "moon";
  duration?: number;
  className?: string;
  autoPlay?: boolean;
}

/** Animated logo "video" - cycles through intro → idle → pulse */
export function LogoVideo({
  type = "sun",
  duration = 4,
  className,
  autoPlay = true,
}: LogoVideoProps) {
  const shouldAnimate = motionConfig.shouldAnimate();

  // Sequence of animation states
  const states = [
    { name: "enter", duration: 0.8 },
    { name: "idle", duration: duration },
    { name: "pulse", duration: duration },
  ];

  return (
    <motion.div
      className={className + " relative inline-block overflow-hidden"}
      initial={false}
      animate={shouldAnimate ? { opacity: 1 } : { opacity: 1 }}
      transition={springs.instant}
    >
      {/* Main animated logo */}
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

      {/* Continuous pulse overlay for sun */}
      {type === "sun" && (
        <motion.div
          className="absolute inset-0 pointer-events-none"
          animate={{
            scale: [1, 1.02, 1],
            opacity: [1, 0.9, 1],
          }}
          transition={{
            duration: 2,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        >
          {/* Glow effect */}
          <div
            className="w-full h-full rounded-full"
            style={{
              background: "radial-gradient(circle, rgba(245, 158, 11, 0.2) 0%, transparent 70%)",
            }}
          />
        </motion.div>
      )}
    </motion.div>
  );
}

/* Inline SVGs (same as LogoAnimation) */
function SunOrbSVG({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="vSun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="24" fill="url(#vSun)" />
    </svg>
  );
}

function MoonOrbSVG({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="50" cy="50" r="24" fill="#9CA3AF" />
    </svg>
  );
}

function CrestSVG({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M 50 12 Q 70 12 80 22 L 88 45 Q 90 60 78 75 L 50 88 L 22 75 Q 10 60 12 45 L 20 22 Q 30 12 50 12"
        fill="#B45309"
      />
    </svg>
  );
}