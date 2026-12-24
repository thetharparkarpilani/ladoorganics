"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Muted-by-default subtle farm ambient drone/breeze synthesized via Web Audio API.
 * Never loads external MP3 files and never autoplays before explicit user click.
 */
export default function AmbientSoundToggle() {
  const [enabled, setEnabled] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const stopAudio = (immediate = false) => {
    clearCloseTimer();
    const ctx = ctxRef.current;
    const master = masterRef.current;
    ctxRef.current = null;
    masterRef.current = null;
    if (!ctx) return;

    if (immediate || !master) {
      ctx.close().catch(() => undefined);
      return;
    }

    try {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
      master.gain.linearRampToValueAtTime(0.0001, now + 0.22);
    } catch {
      // Ignore closed context
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      ctx.close().catch(() => undefined);
    }, 260);
  };

  useEffect(() => {
    return () => {
      stopAudio(true);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = async () => {
    if (enabled) {
      stopAudio();
      setEnabled(false);
      return;
    }

    stopAudio(true);

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    let ctx: AudioContext | null = null;
    try {
      ctx = new AudioCtx();
      ctxRef.current = ctx;

      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      if (ctx.state !== "running") {
        stopAudio(true);
        setEnabled(false);
        return;
      }

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.gain.linearRampToValueAtTime(0.045, ctx.currentTime + 0.5);
      master.connect(ctx.destination);
      masterRef.current = master;

      const oscLow = ctx.createOscillator();
      oscLow.type = "sine";
      oscLow.frequency.value = 146.83;

      const oscFifth = ctx.createOscillator();
      oscFifth.type = "triangle";
      oscFifth.frequency.value = 220.0;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 420;

      const gainLow = ctx.createGain();
      gainLow.gain.value = 0.65;
      const gainFifth = ctx.createGain();
      gainFifth.gain.value = 0.25;

      oscLow.connect(gainLow);
      oscFifth.connect(gainFifth);
      gainLow.connect(filter);
      gainFifth.connect(filter);
      filter.connect(master);

      oscLow.start();
      oscFifth.start();

      setEnabled(true);
    } catch {
      if (ctx) {
        ctx.close().catch(() => undefined);
      }
      ctxRef.current = null;
      masterRef.current = null;
      setEnabled(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void toggle()}
      aria-pressed={enabled}
      className="lado-sound-toggle"
      title={enabled ? "Mute ambient farm sound" : "Play gentle ambient farm sound"}
    >
      <span aria-hidden="true">{enabled ? "♪" : "🔇"}</span>
      <span>{enabled ? "Farm Sound: On" : "Farm Sound: Off"}</span>
    </button>
  );
}
