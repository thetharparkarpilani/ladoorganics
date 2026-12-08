"use client";

import React from "react";
import { MotionConfig } from "framer-motion";

export default function LadoMotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </MotionConfig>
  );
}
