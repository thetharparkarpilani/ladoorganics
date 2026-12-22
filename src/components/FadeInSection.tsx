"use client";

import { motion } from "framer-motion";
import { motionTokens, springs } from "@/lib/motion-tokens";
import { motionConfig } from "@/lib/motion-config";

interface FadeInSectionProps {
  className?: string;
  children: React.ReactNode;
  delay?: number;
}

export function FadeInSection({ className, children, delay = 0 }: FadeInSectionProps) {
  const shouldAnimate = motionConfig.shouldAnimate();

  return (
    <motion.section
      className={className}
      initial={shouldAnimate ? { opacity: 0, y: 20 } : { opacity: 1, y: 0 }}
      animate={shouldAnimate ? { opacity: 1, y: 0 } : { opacity: 1, y: 0 }}
      transition={{
        ...motionConfig.duration(),
        delay,
        ease: motionTokens.easing.smooth,
        type: "tween",
      }}
    >
      {children}
    </motion.section>
  );
}