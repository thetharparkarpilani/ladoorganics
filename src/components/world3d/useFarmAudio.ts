"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { LocaleCode } from "@/types/domain";
import type { FarmAtmosphere } from "./types";

const STORAGE_KEY = "lado_3d_audio_prefs_v1";

interface AudioPrefs {
  muted: boolean;
  volume: number;
}

function loadPrefs(): AudioPrefs {
  if (typeof window === "undefined") return { muted: true, volume: 0.45 };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { muted: true, volume: 0.45 };
    const parsed = JSON.parse(raw) as Partial<AudioPrefs>;
    return {
      muted: parsed.muted !== false,
      volume: typeof parsed.volume === "number" ? Math.max(0, Math.min(1, parsed.volume)) : 0.45,
    };
  } catch {
    return { muted: true, volume: 0.45 };
  }
}

/**
 * Optional, zero-autoplay ambient Web Audio soundscape + guided Web Speech narration.
 * Audio never starts until the user explicitly clicks Enable/Unmute.
 */
export function useFarmAudio(atmosphere: FarmAtmosphere, locale: LocaleCode) {
  const [enabled, setEnabled] = useState(false);
  const [volume, setVolumeState] = useState(0.45);
  const [speaking, setSpeaking] = useState(false);

  const ctxRef = useRef<AudioContext | null>(null);
  const sfxCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const ambientTimerRef = useRef<number | null>(null);
  const atmosphereRef = useRef<FarmAtmosphere>(atmosphere);
  const enabledRef = useRef(false);

  useEffect(() => {
    atmosphereRef.current = atmosphere;
  }, [atmosphere]);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  // Restore saved volume (always stays muted on fresh page load so audio never autoplays).
  useEffect(() => {
    const prefs = loadPrefs();
    setVolumeState(prefs.volume);
  }, []);

  const persistPrefs = useCallback((nextMuted: boolean, nextVolume: number) => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ muted: nextMuted, volume: nextVolume })
      );
    } catch {
      // localStorage optional
    }
  }, []);

  const stopAmbientLoop = useCallback(() => {
    if (ambientTimerRef.current !== null) {
      window.clearInterval(ambientTimerRef.current);
      ambientTimerRef.current = null;
    }
    if (ctxRef.current) {
      ctxRef.current.close().catch(() => undefined);
      ctxRef.current = null;
      masterGainRef.current = null;
    }
  }, []);

  const playChirp = useCallback(() => {
    const ctx = ctxRef.current;
    const master = masterGainRef.current;
    if (!ctx || !master || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();

    if (atmosphereRef.current === "night") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(3400 + Math.random() * 450, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.018, now + 0.04);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(env);
      env.connect(master);
      osc.start(now);
      osc.stop(now + 0.18);
    } else {
      const f0 = 1650 + Math.random() * 600;
      osc.type = "sine";
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.28, now + 0.09);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.92, now + 0.22);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.028, now + 0.03);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      osc.connect(env);
      env.connect(master);
      osc.start(now);
      osc.stop(now + 0.26);
    }
  }, []);

  const startAmbient = useCallback(
    (vol: number) => {
      try {
        stopAmbientLoop();
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        void ctx.resume().catch(() => undefined);
        const master = ctx.createGain();
        master.gain.value = vol;
        master.connect(ctx.destination);

        const bufferSize = ctx.sampleRate * 3;
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        let last = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          last = (last + 0.02 * white) / 1.02;
          data[i] = last * 2.4;
        }
        const source = ctx.createBufferSource();
        source.buffer = noiseBuffer;
        source.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = 340;
        filter.Q.value = 0.7;

        const windGain = ctx.createGain();
        windGain.gain.value = 0.24;

        source.connect(filter);
        filter.connect(windGain);
        windGain.connect(master);
        source.start();

        ctxRef.current = ctx;
        masterGainRef.current = master;

        ambientTimerRef.current = window.setInterval(() => {
          if (Math.random() < 0.48) playChirp();
        }, 2800);
      } catch {
        // Optional audio
      }
    },
    [playChirp, stopAmbientLoop]
  );

  // Side effects intentionally live outside the state updater (React 19 StrictMode safe).
  const toggleAmbient = useCallback(() => {
    const next = !enabledRef.current;
    enabledRef.current = next;
    setEnabled(next);
    if (next) startAmbient(volume);
    else stopAmbientLoop();
    persistPrefs(!next, volume);
  }, [persistPrefs, startAmbient, stopAmbientLoop, volume]);

  const setVolume = useCallback(
    (nextVol: number) => {
      const clamped = Math.max(0, Math.min(1, nextVol));
      setVolumeState(clamped);
      if (masterGainRef.current && ctxRef.current) {
        masterGainRef.current.gain.setTargetAtTime(clamped, ctxRef.current.currentTime, 0.08);
      }
      persistPrefs(!enabledRef.current, clamped);
    },
    [persistPrefs]
  );

  const playBell = useCallback(() => {
    if (volume <= 0) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = ctxRef.current || sfxCtxRef.current || new AudioCtx();
      if (!ctxRef.current) sfxCtxRef.current = ctx;
      void ctx.resume().catch(() => undefined);

      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume * 0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
      gain.connect(ctx.destination);

      for (const [freq, amp] of [
        [784, 0.7],
        [1568, 0.3],
        [2352, 0.12],
      ]) {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.992, now + 1.05);
        const partial = ctx.createGain();
        partial.gain.value = amp;
        osc.connect(partial);
        partial.connect(gain);
        osc.start(now);
        osc.stop(now + 1.18);
      }
    } catch {
      // Optional audio
    }
  }, [volume]);

  const stopNarration = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  const narrate = useCallback(
    (text: string) => {
      if (volume <= 0 || typeof window === "undefined" || !("speechSynthesis" in window)) return;
      const clean = text.replace(/[“”"]/g, "").trim();
      if (!clean) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = locale === "en" ? "en-IN" : "hi-IN";
      utterance.rate = 0.95;
      utterance.volume = volume;
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(utterance);
    },
    [locale, volume]
  );

  useEffect(() => {
    return () => {
      stopAmbientLoop();
      if (sfxCtxRef.current) {
        sfxCtxRef.current.close().catch(() => undefined);
        sfxCtxRef.current = null;
      }
      stopNarration();
    };
  }, [stopAmbientLoop, stopNarration]);

  return {
    enabled,
    volume,
    speaking,
    toggleAmbient,
    setVolume,
    playBell,
    narrate,
    stopNarration,
  };
}
