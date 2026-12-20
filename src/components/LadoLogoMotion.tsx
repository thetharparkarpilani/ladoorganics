"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

type LadoLogoMotionProps = {
  children: ReactNode;
  className?: string;
};

/**
 * Adds a restrained, ambient motion treatment around the approved Lado logo.
 * The source artwork remains untouched; the animation is entirely in the wrapper.
 */
export default function LadoLogoMotion({ children, className }: LadoLogoMotionProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.span
      className={className}
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        isolation: "isolate",
      }}
      animate={shouldReduceMotion ? { y: 0, scale: 1 } : { y: [0, -1, 0], scale: [1, 1.012, 1] }}
      transition={
        shouldReduceMotion
          ? { duration: 0 }
          : { duration: 6, repeat: Infinity, ease: "easeInOut" }
      }
    >
      <motion.span
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 2,
          zIndex: -1,
          border: "1px solid rgba(233, 199, 107, 0.62)",
          borderRadius: "50%",
          pointerEvents: "none",
        }}
        animate={
          shouldReduceMotion
            ? { opacity: 0, scale: 1 }
            : { opacity: [0.18, 0.5, 0.18], scale: [0.94, 1.04, 0.94] }
        }
        transition={
          shouldReduceMotion
            ? { duration: 0 }
            : { duration: 5.5, repeat: Infinity, ease: "easeInOut" }
        }
      />
      <span style={{ position: "relative", zIndex: 1, display: "inline-flex" }}>{children}</span>
    </motion.span>
  );
}
