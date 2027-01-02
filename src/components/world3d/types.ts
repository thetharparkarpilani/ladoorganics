"use client";

export type LadoProductKind = "ghee" | "milk" | "dhoop" | "soil" | "kesar" | "generic";
export type FarmAtmosphere = "morning" | "golden" | "night";
export type FarmActivityId =
  | "overview"
  | "gate"
  | "herd"
  | "bilona"
  | "biogas"
  | "soil"
  | "bhunga";

export type QualityPreset = "auto" | "high" | "medium" | "low";
export type ResolvedQuality = "high" | "medium" | "low";
export type RendererBackend = "three-webgl2" | "legacy-webgl1";

export type V3 = [number, number, number];

export interface ProjectedHotspot {
  id: Exclude<FarmActivityId, "overview">;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  visible: boolean;
}

export interface EngineTelemetry {
  backend: RendererBackend;
  quality: ResolvedQuality;
  fps: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  dpr: number;
  cameraYawRad: number;
  cameraPos: V3;
}

export interface WorldMountCallbacks {
  onFailure?: (error: Error) => void;
  onHotspotsFrame?: (hotspots: ProjectedHotspot[]) => void;
  onTelemetry?: (stats: EngineTelemetry) => void;
  onContextStatus?: (status: "ok" | "lost" | "restored") => void;
}

export interface LadoWorldAdapter {
  readonly backend: RendererBackend;
  setActivity: (id: FarmActivityId) => void;
  setAtmosphere: (mode: FarmAtmosphere) => void;
  setProductFocus: (kind: LadoProductKind) => void;
  setAutoTour: (enabled: boolean) => void;
  setQuality?: (preset: QualityPreset) => void;
  enterThroughGate: () => void;
  triggerAction: (id: Exclude<FarmActivityId, "overview">) => void;
  zoomBy: (delta: number) => void;
  resetView: () => void;
  dispose: () => void;
}

/** Deterministic Pilani homestead terrain elevation in world metres. */
export function terrainHeight(x: number, z: number): number {
  const macro =
    -0.16 +
    Math.sin(x * 0.17 + z * 0.11) * 0.15 +
    Math.cos(z * 0.22) * 0.11 +
    Math.sin(x * 0.08 - z * 0.14) * 0.09;
  // Flatten the central courtyard and main gate threshold subtly so masonry sits flush.
  const courtyardDist = Math.hypot(x * 0.65, (z - 1.5) * 0.55);
  const flatFactor = Math.max(0, Math.min(1, (courtyardDist - 1.0) / 5.0));
  const flatBase = -0.14;
  // Gently lift distant Aravalli / Thar dune perimeter ridges.
  const radial = Math.hypot(x, z + 1.5);
  const duneLift = radial > 13 ? Math.pow((radial - 13) * 0.16, 1.45) * (z < 0 ? 1.35 : 0.7) : 0;
  return flatBase + (macro - flatBase) * flatFactor + Math.min(3.4, duneLift);
}

/** Pathway centerline X coordinate for sandy courtyard approach road. */
export function pathCenterX(z: number): number {
  return Math.sin(z * 0.2) * 0.35;
}

export const ACTIVITY_CAMERAS: Record<
  FarmActivityId,
  { target: V3; yaw: number; pitch: number; radius: number }
> = {
  overview: { target: [0.0, 1.55, 1.2], yaw: -0.18, pitch: 0.34, radius: 17.4 },
  gate: { target: [0.0, 2.05, 6.2], yaw: 0.06, pitch: 0.14, radius: 6.9 },
  herd: { target: [-3.1, 0.95, 1.15], yaw: -0.48, pitch: 0.18, radius: 6.4 },
  bilona: { target: [-0.15, 1.05, -2.0], yaw: 0.22, pitch: 0.2, radius: 5.7 },
  biogas: { target: [4.85, 1.0, -2.4], yaw: 0.45, pitch: 0.22, radius: 6.4 },
  soil: { target: [4.4, 0.72, 2.75], yaw: 0.56, pitch: 0.24, radius: 6.1 },
  bhunga: { target: [-5.5, 1.35, -3.5], yaw: -0.42, pitch: 0.18, radius: 7.0 },
};

export const GUIDE_SPOTS: Record<FarmActivityId, { x: number; z: number; faceYaw: number }> = {
  overview: { x: 0.92, z: 5.1, faceYaw: 0.15 },
  gate: { x: 0.88, z: 7.45, faceYaw: 0.0 },
  herd: { x: -1.52, z: 1.48, faceYaw: -0.95 },
  bilona: { x: 1.05, z: -0.58, faceYaw: 2.35 },
  biogas: { x: 3.15, z: -1.45, faceYaw: 1.95 },
  soil: { x: 2.45, z: 2.45, faceYaw: 1.35 },
  bhunga: { x: -3.2, z: -2.05, faceYaw: -1.15 },
};

export const ACTIVITY_ANCHORS: Array<{ id: Exclude<FarmActivityId, "overview">; pos: V3 }> = [
  { id: "gate", pos: [0.0, 5.25, 6.2] },
  { id: "herd", pos: [-3.3, 2.25, 1.1] },
  { id: "bilona", pos: [-0.2, 2.75, -2.1] },
  { id: "biogas", pos: [4.9, 2.35, -2.5] },
  { id: "soil", pos: [4.4, 1.65, 2.8] },
  { id: "bhunga", pos: [-5.7, 4.65, -3.6] },
];

export const DIYA_POSITIONS: Array<[number, number]> = [
  [-1.35, 5.1],
  [1.35, 5.1],
  [-1.05, 3.6],
  [1.05, 3.6],
  [-0.95, 2.0],
  [0.95, 2.0],
  [-0.9, 0.4],
  [0.9, 0.4],
  [-1.95, 6.45],
  [1.95, 6.45],
  [-3.18, -1.92],
  [-3.75, -0.78],
];

export const QUALITY_PROFILES: Record<
  ResolvedQuality,
  {
    maxDpr: number;
    shadows: boolean;
    shadowMapSize: number;
    bloom: boolean;
    grassCount: number;
    pollenCount: number;
    smokeCount: number;
    pebbleCount: number;
    marigoldCount: number;
    textureSize: number;
    terrainSegments: number;
    starCount: number;
    telemetryIntervalMs: number;
  }
> = {
  high: {
    maxDpr: 2.0,
    shadows: true,
    shadowMapSize: 2048,
    bloom: true,
    grassCount: 2200,
    pollenCount: 160,
    smokeCount: 24,
    pebbleCount: 160,
    marigoldCount: 90,
    textureSize: 512,
    terrainSegments: 96,
    starCount: 900,
    telemetryIntervalMs: 350,
  },
  medium: {
    maxDpr: 1.5,
    shadows: true,
    shadowMapSize: 1024,
    bloom: false,
    grassCount: 900,
    pollenCount: 80,
    smokeCount: 14,
    pebbleCount: 80,
    marigoldCount: 48,
    textureSize: 256,
    terrainSegments: 64,
    starCount: 450,
    telemetryIntervalMs: 500,
  },
  low: {
    maxDpr: 1.15,
    shadows: false,
    shadowMapSize: 512,
    bloom: false,
    grassCount: 300,
    pollenCount: 32,
    smokeCount: 8,
    pebbleCount: 32,
    marigoldCount: 24,
    textureSize: 128,
    terrainSegments: 40,
    starCount: 200,
    telemetryIntervalMs: 750,
  },
};

export function detectQualityProfile(preset: QualityPreset): ResolvedQuality {
  if (preset !== "auto") return preset;
  if (typeof window === "undefined") return "medium";
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion) return "medium";
  const nav = navigator as Navigator & { deviceMemory?: number };
  const mem = nav.deviceMemory ?? 4;
  const cores = navigator.hardwareConcurrency ?? 4;
  const isSmall = window.innerWidth < 768;
  const isCoarse = window.matchMedia?.("(pointer: coarse)").matches;
  if (mem <= 2 || cores <= 2) return "low";
  if (isSmall || isCoarse || mem <= 4 || cores <= 4) return "medium";
  return "high";
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
