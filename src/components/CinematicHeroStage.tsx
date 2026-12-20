"use client";

import { motion } from "motion/react";
import { useState, useEffect } from "react";
import { PilaniSunOrbIcon } from "@/components/CinematicSvgIcons";
import { useSafeMotion } from "@/hooks/use-reduced-motion";
import { motionConfig } from "@/lib/motion-config";
import { motionTokens } from "@/lib/motion-tokens";

export function CinematicHeroStage() {
  const [mounted, setMounted] = useState(false);

  // SSR guard - initial state must match server output
  useEffect(() => setMounted(true), []);

  const safeMotion = useSafeMotion(motionTokens.distance.md);

  if (!mounted || !motionConfig.shouldAnimate()) {
    return (
      <div className="relative w-full h-[650px] overflow-hidden">
        <div className="absolute inset-0 z-0" />
        <div className="flex flex-col items-center justify-center h-full pt-32 z-20">
          <div className="relative inline-flex items-center gap-4">
            <PilaniSunOrbIcon size={20} className="text-gold-light" />
            <span className="text-3xl font-bold text-gold-light tracking-widest uppercase">
              Lado Organics
            </span>
          </div>
          <p className="mt-4 text-sm text-muted tracking-widest uppercase opacity-90">
            Traditional Farm-to-Table Dairy from Pilani, Rajasthan
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-[650px] overflow-hidden">
      <div className="absolute inset-0 z-0" />
      <motion.div
        initial={safeMotion.initial}
        animate={safeMotion.animate}
        exit={safeMotion.exit}
        className="flex flex-col items-center justify-center h-full pt-32 z-20"
        transition={{
          ...motionConfig.duration(),
          ease: motionTokens.easing.smooth,
        }}
      >
        <div className="relative inline-flex items-center gap-4">
          <PilaniSunOrbIcon size={20} className="text-gold-light" />
          <span className="text-3xl font-bold text-gold-light tracking-widest uppercase">
            Lado Organics
          </span>
        </div>
        <p className="mt-4 text-sm text-muted tracking-widest uppercase opacity-90">
          Traditional Farm-to-Table Dairy from Pilani, Rajasthan
        </p>
      </motion.div>
    </div>
  );
}