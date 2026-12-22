"use client";

import { motion, type HTMLMotionProps } from "framer-motion";
import type { ReactNode } from "react";
import { motionTokens, springs } from "@/lib/motion-tokens";
import { motionConfig } from "@/lib/motion-config";

interface BtnPremiumProps extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md" | "lg";
  children: ReactNode;
}

export function BtnPremium({
  variant = "primary",
  size = "md",
  children,
  className = "",
  disabled,
  ...props
}: BtnPremiumProps) {
  const shouldAnimate = motionConfig.shouldAnimate();
  const baseClasses = `
    inline-flex items-center justify-center font-semibold rounded-lg
    transition-colors duration-200 ease-out
    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2
    disabled:opacity-50 disabled:cursor-not-allowed
  `;

  const variantClasses = {
    primary: "bg-terracotta text-white hover:bg-terracotta/90 focus-visible:ring-terracotta",
    secondary: "bg-forest text-white hover:bg-forest/90 focus-visible:ring-forest",
    ghost: "bg-transparent text-terracotta hover:bg-terracotta/10 focus-visible:ring-terracotta",
  };

  const sizeClasses = {
    sm: "px-3 py-1.5 text-sm gap-1.5",
    md: "px-5 py-2.5 text-base gap-2",
    lg: "px-8 py-4 text-lg gap-2.5",
  };

  return (
    <motion.button
      className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      disabled={disabled}
      whileHover={!disabled && shouldAnimate ? { scale: 1.02 } : undefined}
      whileTap={!disabled && shouldAnimate ? { scale: motionTokens.scale.press } : undefined}
      transition={springs.snappy}
      style={{ willChange: "transform" }}
      {...props}
    >
      {children}
    </motion.button>
  );
}
