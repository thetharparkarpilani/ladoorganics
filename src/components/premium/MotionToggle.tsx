"use client";

import { useEffect, useState } from "react";
import { isMotionPaused, setMotionPaused } from "@/lib/motion-pause";
import type { LocaleCode } from "@/types/domain";

const LABELS = {
  en: ["Pause motion", "Play motion"],
  hi: ["एनिमेशन रोकें", "एनिमेशन चलाएँ"],
  ma: ["एनिमेशन रोको", "एनिमेशन चलावो"],
} satisfies Record<LocaleCode, [string, string]>;

export default function MotionToggle({ locale }: { locale: LocaleCode }) {
  const [paused, setPaused] = useState(false);
  useEffect(() => setPaused(isMotionPaused()), []);
  return (
    <button
      type="button"
      className="lado-motion-toggle"
      aria-pressed={paused}
      onClick={() => {
        setMotionPaused(!paused);
        setPaused(!paused);
      }}
    >
      <span aria-hidden="true">{paused ? "▶" : "❚❚"}</span> {LABELS[locale][paused ? 1 : 0]}
    </button>
  );
}
