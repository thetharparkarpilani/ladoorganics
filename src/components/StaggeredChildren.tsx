"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { springs } from "@/lib/motion-tokens";
import { motionConfig } from "@/lib/motion-config";

interface StaggeredChildrenProps {
  children: React.ReactNode;
  className?: string;
  staggerDelay?: number;
  direction?: "vertical" | "horizontal";
}

export function StaggeredChildren({
  children,
  className,
  staggerDelay = 0.08,
  direction = "vertical",
}: StaggeredChildrenProps) {
  const shouldAnimate = motionConfig.shouldAnimate();

  return (
    <motion.div
      className={className}
      initial={shouldAnimate ? { opacity: 0 } : { opacity: 1 }}
      animate={shouldAnimate ? { opacity: 1 } : { opacity: 1 }}
      transition={{
        staggerChildren: staggerDelay,
        delayChildren: 0.1,
      }}
    >
      {React.Children.map(children, (child, index) => {
        if (!React.isValidElement(child)) return child;
        return React.cloneElement(child as React.ReactElement<Record<string, unknown>>, {
          initial: shouldAnimate
            ? { opacity: 0, y: direction === "vertical" ? 16 : 0, x: direction === "horizontal" ? 16 : 0 }
            : { opacity: 1, y: 0, x: 0 },
          animate: shouldAnimate
            ? { opacity: 1, y: 0, x: 0 }
            : { opacity: 1, y: 0, x: 0 },
          transition: {
            ...springs.gentle,
            delay: index * staggerDelay,
          },
        } as Partial<Record<string, unknown>>);
      })}
    </motion.div>
  );
}