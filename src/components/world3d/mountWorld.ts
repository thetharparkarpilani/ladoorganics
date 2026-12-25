"use client";

import { mountLadoWorld } from "../LadoWorldEngine";
import { mountLadoThreeWorld } from "./LadoThreeEngine";
import type {
  LadoProductKind,
  LadoWorldAdapter,
  QualityPreset,
  WorldMountCallbacks,
} from "./types";

/**
 * Renderer-independent adapter factory for Lado Organics 3D Farm 2.0.
 * Never reuses a WebGL2-bound canvas for WebGL1: if Three.js fails to start
 * on a canvas, callers should remount a fresh <canvas> with preferLegacy=true.
 */
export function mountLadoWorldAdapter(
  canvas: HTMLCanvasElement,
  kind: LadoProductKind,
  quality: QualityPreset,
  callbacks: WorldMountCallbacks = {},
  preferLegacy = false
): LadoWorldAdapter {
  if (!preferLegacy) {
    return mountLadoThreeWorld(canvas, kind, quality, callbacks);
  }

  const legacy = mountLadoWorld(canvas, kind, callbacks.onFailure, callbacks.onHotspotsFrame);
  return {
    backend: "legacy-webgl1",
    setActivity: legacy.setActivity,
    setAtmosphere: legacy.setAtmosphere,
    setProductFocus: legacy.setProductFocus,
    setAutoTour: legacy.setAutoTour,
    enterThroughGate: legacy.enterThroughGate,
    triggerAction: legacy.triggerAction,
    zoomBy: legacy.zoomBy,
    resetView: legacy.resetView,
    dispose: legacy.dispose,
  };
}
