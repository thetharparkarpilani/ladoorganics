"use client";

export type LadoProductKind = "ghee" | "milk" | "dhoop" | "soil" | "kesar" | "generic";
export type FarmAtmosphere = "morning" | "golden" | "night";
export type FarmActivityId = "overview" | "gate" | "herd" | "bilona" | "biogas" | "soil" | "bhunga";

export interface ProjectedHotspot {
  id: Exclude<FarmActivityId, "overview">;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  visible: boolean;
}

export interface LadoWorldController {
  setActivity: (id: FarmActivityId) => void;
  setAtmosphere: (mode: FarmAtmosphere) => void;
  setAutoTour: (enabled: boolean) => void;
  triggerAction: (id: Exclude<FarmActivityId, "overview">) => void;
  zoomBy: (delta: number) => void;
  resetView: () => void;
  dispose: () => void;
}

type V3 = [number, number, number];
type C3 = [number, number, number];

const normalize = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

class Geometry {
  data: number[] = [];

  triangle(a: V3, b: V3, c: V3, color: C3) {
    const n = normalize(cross(sub(b, a), sub(c, a)));
    for (const p of [a, b, c]) this.data.push(...p, ...n, ...color);
  }

  quad(a: V3, b: V3, c: V3, d: V3, color: C3) {
    this.triangle(a, b, c, color);
    this.triangle(a, c, d, color);
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, c: C3) {
    const x0 = x - w / 2, x1 = x + w / 2;
    const y0 = y - h / 2, y1 = y + h / 2;
    const z0 = z - d / 2, z1 = z + d / 2;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], c);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], c);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], c);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], c);
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], c);
  }

  sphere(center: V3, scale: V3, color: C3, segments = 16, rings = 10) {
    for (let r = 0; r < rings; r++) {
      for (let s = 0; s < segments; s++) {
        const point = (u: number, v: number): V3 => [
          center[0] + Math.cos(v) * Math.sin(u) * scale[0],
          center[1] + Math.cos(u) * scale[1],
          center[2] + Math.sin(v) * Math.sin(u) * scale[2],
        ];
        const normal = (p: V3): V3 =>
          normalize([
            (p[0] - center[0]) / Math.max(0.0001, scale[0] * scale[0]),
            (p[1] - center[1]) / Math.max(0.0001, scale[1] * scale[1]),
            (p[2] - center[2]) / Math.max(0.0001, scale[2] * scale[2]),
          ]);
        const u0 = (Math.PI * r) / rings, u1 = (Math.PI * (r + 1)) / rings;
        const v0 = (Math.PI * 2 * s) / segments, v1 = (Math.PI * 2 * (s + 1)) / segments;
        const a = point(u0, v0), b = point(u0, v1), c = point(u1, v1), d = point(u1, v0);
        const tri = (p: V3, q: V3, t: V3) => {
          const n1 = normal(p), n2 = normal(q), n3 = normal(t);
          this.data.push(...p, ...n1, ...color, ...q, ...n2, ...color, ...t, ...n3, ...color);
        };
        tri(a, b, c);
        tri(a, c, d);
      }
    }
  }

  cylinder(start: V3, end: V3, radius: number, color: C3, segments = 14, endRadius = radius) {
    const axis = normalize(sub(end, start));
    const helper: V3 = Math.abs(axis[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
    const u = normalize(cross(axis, helper));
    const v = cross(axis, u);
    const point = (origin: V3, r: number, t: number): V3 => [
      origin[0] + r * (u[0] * Math.cos(t) + v[0] * Math.sin(t)),
      origin[1] + r * (u[1] * Math.cos(t) + v[1] * Math.sin(t)),
      origin[2] + r * (u[2] * Math.cos(t) + v[2] * Math.sin(t)),
    ];
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const b = ((i + 1) / segments) * Math.PI * 2;
      const p1 = point(start, radius, a), p2 = point(start, radius, b);
      const p3 = point(end, endRadius, b), p4 = point(end, endRadius, a);
      this.quad(p1, p2, p3, p4, color);
      this.triangle(start, p2, p1, color);
      this.triangle(end, p4, p3, color);
    }
  }
}

const terrainHeight = (x: number, z: number): number =>
  -0.16 + Math.sin(x * 0.17 + z * 0.11) * 0.15 + Math.cos(z * 0.22) * 0.11 + Math.sin(x * 0.08 - z * 0.14) * 0.09;

// Camera presets for every Pilani farm zone including the Grand Rajasthani Main Gate
const ACTIVITY_CAMERAS: Record<FarmActivityId, { target: V3; yaw: number; pitch: number; radius: number }> = {
  overview: { target: [0.0, 1.5, 1.2], yaw: -0.14, pitch: 0.35, radius: 17.4 },
  gate: { target: [0.0, 2.05, 6.2], yaw: 0.0, pitch: 0.16, radius: 6.4 },
  herd: { target: [-3.3, 0.95, 1.1], yaw: -0.52, pitch: 0.19, radius: 6.2 },
  bilona: { target: [-0.2, 1.05, -2.1], yaw: 0.18, pitch: 0.22, radius: 5.4 },
  biogas: { target: [4.8, 1.0, -2.5], yaw: 0.48, pitch: 0.24, radius: 6.2 },
  soil: { target: [4.4, 0.75, 2.8], yaw: 0.65, pitch: 0.26, radius: 6.0 },
  bhunga: { target: [-5.6, 1.35, -3.6], yaw: -0.45, pitch: 0.2, radius: 6.8 },
};

export const ACTIVITY_ANCHORS: Array<{ id: Exclude<FarmActivityId, "overview">; pos: V3 }> = [
  { id: "gate", pos: [0.0, 4.95, 6.2] },
  { id: "herd", pos: [-3.3, 2.15, 1.1] },
  { id: "bilona", pos: [-0.2, 2.25, -2.1] },
  { id: "biogas", pos: [4.9, 2.2, -2.5] },
  { id: "soil", pos: [4.4, 1.65, 2.8] },
  { id: "bhunga", pos: [-5.7, 3.15, -3.6] },
];

// Terracotta Diya positions lining the Rajasthani main path & gate
const DIYA_POSITIONS: Array<[number, number]> = [
  [-1.35, 5.1], [1.35, 5.1],
  [-1.05, 3.6], [1.05, 3.6],
  [-0.95, 2.0], [0.95, 2.0],
  [-0.9, 0.4], [0.9, 0.4],
  [-1.95, 6.45], [1.95, 6.45],
];

function buildStaticWorld(): Float32Array {
  const g = new Geometry();

  // Rolling Thar pasture + sunlit golden sandy paths
  const nx = 70, nz = 58, xMin = -22, xMax = 22, zMin = -17, zMax = 18;
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const x0 = xMin + ((xMax - xMin) * ix) / nx;
      const x1 = xMin + ((xMax - xMin) * (ix + 1)) / nx;
      const z0 = zMin + ((zMax - zMin) * iz) / nz;
      const z1 = zMin + ((zMax - zMin) * (iz + 1)) / nz;
      const xm = (x0 + x1) * 0.5, zm = (z0 + z1) * 0.5;
      const a: V3 = [x0, terrainHeight(x0, z0), z0];
      const b: V3 = [x1, terrainHeight(x1, z0), z0];
      const c: V3 = [x1, terrainHeight(x1, z1), z1];
      const d: V3 = [x0, terrainHeight(x0, z1), z1];
      const distPath = Math.abs(xm - Math.sin(zm * 0.2) * 0.35);
      const isSandy = distPath < 1.25 && zm > -4 && zm < 10.5;
      const tint = ((ix * 17 + iz * 11) % 13) / 150;
      const col: C3 = isSandy
        ? [0.64 + tint, 0.53 + tint * 0.8, 0.36 + tint * 0.5]
        : [0.22 + tint, 0.36 + tint * 1.1, 0.19 + tint * 0.6];
      g.quad(a, b, c, d, col);
    }
  }

  // Distant Aravalli / Thar dune ridges
  g.sphere([-13, 0.85, -11.5], [9.5, 2.3, 3.0], [0.36, 0.42, 0.3], 22, 10);
  g.sphere([0, 1.0, -13], [12.5, 2.8, 3.4], [0.42, 0.45, 0.31], 24, 10);
  g.sphere([13, 0.9, -11.5], [9.5, 2.4, 3.0], [0.33, 0.4, 0.28], 22, 10);

  // =========================================================================
  // 0) GRAND RAJASTHANI MAIN GATE ("LADO ORGANICS HERITAGE POL") at z = 6.2
  // =========================================================================
  const gzGate = 6.2;
  const gY = terrainHeight(0, gzGate);
  const sandStone: C3 = [0.83, 0.65, 0.41];
  const sandCarved: C3 = [0.73, 0.52, 0.31];
  const limeTrim: C3 = [0.95, 0.91, 0.82];
  const goldBrass: C3 = [0.89, 0.71, 0.3];

  // Stone approach apron under gate
  g.box(0, gY + 0.04, gzGate, 6.2, 0.12, 2.4, [0.67, 0.54, 0.37]);

  // Twin carved sandstone Gate Towers (left & right) + Chhatri domes
  for (const side of [-1, 1]) {
    const px = side * 2.25;
    // Stepped plinth & main tower pillar
    g.box(px, gY + 0.35, gzGate, 1.18, 0.65, 1.18, sandCarved);
    g.box(px, gY + 1.8, gzGate, 0.96, 2.4, 0.96, sandStone);
    // Decorative jharokha ledge & white lime trim
    g.box(px, gY + 2.98, gzGate, 1.16, 0.16, 1.16, limeTrim);
    g.box(px, gY + 3.16, gzGate, 1.24, 0.18, 1.24, sandCarved);
    // 4 slender chhatri cupola columns
    for (const [cxOff, czOff] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) {
      g.cylinder([px + cxOff, gY + 3.24, gzGate + czOff], [px + cxOff, gY + 3.92, gzGate + czOff], 0.055, sandStone, 8);
    }
    // Chhatri eaves, ribbed dome & brass kalash finial
    g.cylinder([px, gY + 3.9, gzGate], [px, gY + 4.02, gzGate], 0.68, sandCarved, 16, 0.58);
    g.sphere([px, gY + 4.18, gzGate], [0.46, 0.38, 0.46], limeTrim, 16, 10);
    g.cylinder([px, gY + 4.54, gzGate], [px, gY + 4.86, gzGate], 0.06, goldBrass, 10, 0.015);
    g.sphere([px, gY + 4.65, gzGate], [0.09, 0.1, 0.09], goldBrass, 10, 8);

    // Warm hanging brass lantern on outer pillar face (above logo plaque)
    g.box(px, gY + 2.74, gzGate + 0.62, 0.18, 0.1, 0.26, sandCarved);
    g.sphere([px, gY + 2.54, gzGate + 0.72], [0.11, 0.16, 0.11], [0.99, 0.82, 0.38], 10, 8);

    // Invitingly open carved teakwood double door wings angled inward
    const doorBaseX = side * 1.62;
    g.box(doorBaseX - side * 0.42, gY + 1.35, gzGate - 0.55, 0.12, 2.35, 1.05, [0.34, 0.21, 0.12]);
    for (let r = 0; r < 3; r++) {
      g.sphere([doorBaseX - side * 0.42, gY + 0.7 + r * 0.6, gzGate - 0.55], [0.09, 0.06, 0.06], goldBrass, 8, 6);
    }
  }

  // Grand Cusped Mehrab Archway & Carved Lintel spanning between pillars
  g.box(0, gY + 3.1, gzGate, 3.8, 0.62, 0.78, sandStone);
  g.box(0, gY + 3.45, gzGate, 4.1, 0.16, 0.9, sandCarved);
  g.box(0, gY + 3.92, gzGate, 2.9, 0.85, 0.55, limeTrim); // Grand Torana Signboard Frame
  g.box(0, gY + 4.42, gzGate, 3.15, 0.16, 0.64, sandCarved);
  // Central Royal Crown & Kalash Finial atop the Gate Signboard
  g.sphere([0, gY + 4.68, gzGate], [0.34, 0.24, 0.34], goldBrass, 14, 10);
  g.cylinder([0, gY + 4.9, gzGate], [0, gY + 5.22, gzGate], 0.06, goldBrass, 10, 0.01);

  // Cusped Rajasthani arch corbels on left & right inner corners
  g.box(-1.35, gY + 2.55, gzGate, 0.78, 0.52, 0.66, sandCarved);
  g.box(1.35, gY + 2.55, gzGate, 0.78, 0.52, 0.66, sandCarved);
  g.sphere([-1.45, gY + 2.25, gzGate], [0.36, 0.28, 0.34], sandStone, 10, 8);
  g.sphere([1.45, gY + 2.25, gzGate], [0.36, 0.28, 0.34], sandStone, 10, 8);

  // Marigold & Mango-Leaf Toran Bunting draped across the Gate Arch
  for (let i = -7; i <= 7; i++) {
    const tx = i * 0.22;
    const sag = -0.22 * (1 - (i / 7) * (i / 7));
    const col: C3 = i % 2 === 0 ? [0.96, 0.64, 0.12] : [0.22, 0.52, 0.22];
    g.sphere([tx, gY + 2.75 + sag, gzGate + 0.42], [0.09, 0.11, 0.08], col, 8, 6);
  }

  // Compound perimeter mud-and-sandstone wall extending left & right from the Main Gate
  for (const side of [-1, 1]) {
    for (let seg = 0; seg < 4; seg++) {
      const wx = side * (3.6 + seg * 2.15);
      const wy = terrainHeight(wx, gzGate);
      g.box(wx, wy + 0.62, gzGate, 2.05, 1.25, 0.38, sandStone);
      g.box(wx, wy + 1.28, gzGate, 2.15, 0.14, 0.46, sandCarved);
      // Small decorative sandstone post finial
      g.sphere([wx + side * 0.98, wy + 1.44, gzGate], [0.16, 0.16, 0.16], limeTrim, 10, 8);
    }
  }

  // =========================================================================
  // Heritage Signposts with Logo Framing around the Courtyard
  // =========================================================================
  const signpost = (sx: number, sz: number, yawSign: number) => {
    const sy = terrainHeight(sx, sz);
    g.cylinder([sx, sy, sz], [sx, sy + 1.55, sz], 0.055, [0.35, 0.22, 0.12], 8);
    const dx = Math.cos(yawSign) * 0.52, dz = Math.sin(yawSign) * 0.52;
    g.box(sx, sy + 1.38, sz, Math.abs(dx) + 0.72, 0.42, Math.abs(dz) + 0.14, limeTrim);
    g.sphere([sx, sy + 1.65, sz], [0.09, 0.09, 0.09], goldBrass, 8, 6);
  };
  signpost(-1.6, 3.1, 0.2);
  signpost(1.7, 0.4, -0.2);

  // =========================================================================
  // 1) BHUNGA SANCTUARY (left-back circular Rajasthani mud architecture)
  // =========================================================================
  const bx = -5.7, bz = -3.6, by = terrainHeight(bx, bz);
  g.cylinder([bx, by - 0.05, bz], [bx, by + 0.14, bz], 2.55, [0.56, 0.46, 0.33], 28);
  g.cylinder([bx, by + 0.14, bz], [bx, by + 1.85, bz], 1.85, [0.76, 0.61, 0.44], 28);
  g.cylinder([bx, by + 1.72, bz], [bx, by + 1.88, bz], 1.89, [0.92, 0.89, 0.81], 28);
  g.cylinder([bx, by + 1.85, bz], [bx, by + 3.25, bz], 2.28, [0.49, 0.34, 0.19], 28, 0.16);
  g.sphere([bx, by + 3.3, bz], [0.22, 0.16, 0.22], goldBrass, 12, 8);
  g.box(bx + 1.15, by + 0.85, bz + 1.45, 0.64, 1.15, 0.14, [0.23, 0.16, 0.11]);
  g.sphere([bx + 1.38, by + 1.25, bz + 1.65], [0.12, 0.16, 0.12], [0.98, 0.78, 0.36], 10, 8);
  // Traditional earthen matka pots & Tulsi Vrindavan planter beside Bhunga
  g.sphere([bx + 2.1, by + 0.32, bz + 1.3], [0.24, 0.22, 0.24], [0.65, 0.36, 0.22], 12, 8);
  g.sphere([bx + 2.1, by + 0.66, bz + 1.3], [0.16, 0.15, 0.16], [0.72, 0.42, 0.26], 12, 8);
  g.box(bx + 2.4, by + 0.32, bz + 2.3, 0.54, 0.56, 0.54, sandStone); // Tulsi planter
  g.sphere([bx + 2.4, by + 0.76, bz + 2.3], [0.28, 0.24, 0.28], [0.22, 0.55, 0.24], 10, 8);

  // =========================================================================
  // 2) TRADITIONAL BILONA CHURNING COURTYARD (center-back pavilion + hearth)
  // =========================================================================
  const cx = -0.2, cz = -2.1, cy = terrainHeight(cx, cz);
  g.cylinder([cx, cy - 0.02, cz], [cx, cy + 0.16, cz], 2.35, [0.64, 0.52, 0.38], 24);
  for (const [px, pz] of [[-1.5, -1.3], [1.5, -1.3], [-1.5, 1.3], [1.5, 1.3]]) {
    g.cylinder([cx + px, cy + 0.15, cz + pz], [cx + px, cy + 1.98, cz + pz], 0.08, [0.35, 0.23, 0.13], 10);
  }
  g.box(cx, cy + 2.04, cz, 3.35, 0.12, 2.95, [0.54, 0.38, 0.22]);
  g.box(cx, cy + 2.16, cz + 1.48, 1.45, 0.48, 0.12, limeTrim); // Pavilion Lado crest headboard
  g.sphere([cx - 0.45, cy + 0.52, cz + 0.1], [0.46, 0.42, 0.46], [0.58, 0.32, 0.2], 18, 12);
  g.cylinder([cx - 0.45, cy + 0.84, cz + 0.1], [cx - 0.45, cy + 0.96, cz + 0.1], 0.28, [0.62, 0.36, 0.22], 16, 0.33);
  g.cylinder([cx + 0.75, cy + 0.16, cz + 0.15], [cx + 0.75, cy + 0.52, cz + 0.15], 0.42, [0.48, 0.33, 0.24], 16, 0.36);
  g.sphere([cx + 0.75, cy + 0.65, cz + 0.15], [0.32, 0.24, 0.32], [0.85, 0.66, 0.25], 14, 10);

  // =========================================================================
  // 3) BIOGAS DIGESTER & THARPARKAR DHOOP STATION (right-back)
  // =========================================================================
  const gx = 4.9, gz = -2.5, gy = terrainHeight(gx, gz);
  g.cylinder([gx - 0.85, gy - 0.04, gz], [gx - 0.85, gy + 0.42, gz], 1.25, [0.42, 0.46, 0.38], 24);
  g.sphere([gx - 0.85, gy + 0.45, gz], [1.15, 0.82, 1.15], [0.28, 0.43, 0.33], 20, 12);
  g.cylinder([gx - 0.85, gy + 1.15, gz], [gx - 0.85, gy + 1.55, gz], 0.07, goldBrass, 10);
  g.box(gx + 0.95, gy + 0.58, gz + 0.45, 1.5, 0.1, 1.0, [0.47, 0.33, 0.2]);
  for (const [lx, lz] of [[-0.6, -0.35], [0.6, -0.35], [-0.6, 0.35], [0.6, 0.35]]) {
    g.cylinder([gx + 0.95 + lx, gy, gz + 0.45 + lz], [gx + 0.95 + lx, gy + 0.55, gz + 0.45 + lz], 0.06, [0.34, 0.22, 0.12], 8);
  }
  for (let d = 0; d < 4; d++) {
    g.cylinder([gx + 0.45 + d * 0.32, gy + 0.64, gz + 0.45], [gx + 0.45 + d * 0.32, gy + 0.94, gz + 0.45], 0.09, [0.35, 0.22, 0.14], 10, 0.02);
  }

  // =========================================================================
  // 4) LIVING SOIL, VERMICOMPOST BEDS & KESAR SAFFRON PATCH (right-front)
  // =========================================================================
  const sx = 4.4, sz = 2.8, sy = terrainHeight(sx, sz);
  for (let bed = 0; bed < 2; bed++) {
    const bzOff = (bed - 0.5) * 1.45;
    g.box(sx, sy + 0.18, sz + bzOff, 2.5, 0.36, 1.05, [0.54, 0.4, 0.26]);
    g.box(sx, sy + 0.36, sz + bzOff, 2.3, 0.12, 0.88, [0.22, 0.16, 0.11]);
    for (let k = -2; k <= 2; k++) {
      g.cylinder([sx + k * 0.42, sy + 0.4, sz + bzOff], [sx + k * 0.42, sy + 0.72, sz + bzOff], 0.03, [0.26, 0.52, 0.24], 6, 0.015);
      g.sphere([sx + k * 0.42, sy + 0.76, sz + bzOff], [0.14, 0.08, 0.11], [0.34, 0.63, 0.28], 8, 6);
    }
  }
  // Kesar Saffron crocus bloom bed beside vermicompost
  g.box(sx + 2.1, sy + 0.14, sz + 0.2, 1.15, 0.28, 1.85, [0.49, 0.37, 0.24]);
  for (let k = -2; k <= 2; k++) {
    g.sphere([sx + 2.1, sy + 0.36, sz + 0.2 + k * 0.35], [0.12, 0.12, 0.12], [0.58, 0.26, 0.74], 8, 6);
    g.sphere([sx + 2.1, sy + 0.42, sz + 0.2 + k * 0.35], [0.04, 0.06, 0.04], [0.85, 0.16, 0.12], 6, 5);
  }

  // =========================================================================
  // 5) THARPARKAR GAUSHALA WATER KUND & FODDER BALING (left-front)
  // =========================================================================
  const hx = -3.3, hz = 1.1, hy = terrainHeight(hx, hz);
  g.box(hx + 1.35, hy + 0.25, hz + 0.75, 1.45, 0.44, 0.72, [0.62, 0.54, 0.42]);
  g.box(hx + 1.35, hy + 0.45, hz + 0.75, 1.26, 0.06, 0.54, [0.25, 0.57, 0.72]);
  g.cylinder([hx - 1.65, hy, hz - 0.8], [hx - 1.65, hy + 0.6, hz - 0.8], 0.55, [0.85, 0.72, 0.35], 14, 0.42);

  // Stone pathway stepping stones from outside the Main Gate straight into the courtyard
  for (let i = 0; i < 18; i++) {
    const z = -2.2 + i * 0.68;
    const x = Math.sin(z * 0.2) * 0.35;
    g.sphere([x, terrainHeight(x, z) + 0.03, z], [0.36, 0.05, 0.4], [0.68, 0.59, 0.45], 8, 5);
  }

  // Terracotta Diya bowls along the walkway
  for (const [dx, dz] of DIYA_POSITIONS) {
    const dy = terrainHeight(dx, dz);
    g.cylinder([dx, dy, dz], [dx, dy + 0.14, dz], 0.16, [0.68, 0.35, 0.2], 10, 0.2);
  }

  // Neem & Khejri shade trees
  const tree = (x: number, z: number, s = 1) => {
    const y = terrainHeight(x, z);
    g.cylinder([x, y, z], [x, y + 1.25 * s, z], 0.13 * s, [0.32, 0.21, 0.12], 10, 0.09 * s);
    g.sphere([x, y + 1.72 * s, z], [0.82 * s, 0.94 * s, 0.78 * s], [0.18, 0.34, 0.19], 14, 10);
    g.sphere([x - 0.35 * s, y + 1.94 * s, z + 0.1 * s], [0.58 * s, 0.66 * s, 0.54 * s], [0.24, 0.42, 0.22], 12, 8);
    g.sphere([x + 0.36 * s, y + 1.78 * s, z - 0.1 * s], [0.52 * s, 0.62 * s, 0.52 * s], [0.21, 0.38, 0.2], 12, 8);
  };
  tree(-9.4, -4.5, 1.35);
  tree(-8.2, 2.2, 1.05);
  tree(-2.6, -6.2, 1.25);
  tree(3.2, -6.6, 1.3);
  tree(8.8, -4.1, 1.2);
  tree(8.4, 2.4, 1.05);
  tree(-6.4, 8.2, 1.15);
  tree(6.4, 8.2, 1.12);

  // Lush desert grass tufts
  for (let i = 0; i < 230; i++) {
    const x = -16 + ((i * 37) % 320) / 10;
    const z = -9 + ((i * 53) % 210) / 10;
    const y = terrainHeight(x, z);
    const h = 0.14 + (i % 5) * 0.055;
    g.cylinder([x, y, z], [x + Math.sin(i) * 0.08, y + h, z + Math.cos(i) * 0.08], 0.02, [0.34, 0.48, 0.22], 5, 0.004);
  }

  return new Float32Array(g.data);
}

// Articulated Tharparkar Cow Body, Head, Tail
function buildCowBody(scale = 1): Float32Array {
  const g = new Geometry();
  g.sphere([0, 0.91 * scale, 0], [0.92 * scale, 0.56 * scale, 0.46 * scale], [0.89, 0.86, 0.77], 18, 12);
  g.sphere([-0.32 * scale, 1.28 * scale, 0], [0.38 * scale, 0.48 * scale, 0.36 * scale], [0.88, 0.85, 0.75], 16, 10);
  for (const dx of [-0.55, 0.52]) {
    for (const dz of [-0.27, 0.27]) {
      g.cylinder([dx * scale, 0.64 * scale, dz * scale], [dx * scale, 0.07 * scale, dz * scale], 0.088 * scale, [0.81, 0.77, 0.68], 10, 0.062 * scale);
      g.sphere([dx * scale, 0.06 * scale, dz * scale], [0.095 * scale, 0.06 * scale, 0.095 * scale], [0.22, 0.19, 0.15], 8, 6);
    }
  }
  g.sphere([0.02 * scale, 0.43 * scale, 0], [0.19 * scale, 0.14 * scale, 0.19 * scale], [0.74, 0.63, 0.52], 10, 8);
  return new Float32Array(g.data);
}

function buildCowHead(scale = 1): Float32Array {
  const g = new Geometry();
  g.sphere([0.16 * scale, 0, 0], [0.3 * scale, 0.34 * scale, 0.28 * scale], [0.88, 0.85, 0.76], 16, 10);
  g.sphere([0.38 * scale, -0.18 * scale, 0], [0.22 * scale, 0.14 * scale, 0.2 * scale], [0.48, 0.34, 0.25], 12, 8);
  g.sphere([0.18 * scale, -0.02 * scale, -0.27 * scale], [0.22 * scale, 0.1 * scale, 0.1 * scale], [0.83, 0.78, 0.68], 10, 7);
  g.sphere([0.18 * scale, -0.02 * scale, 0.27 * scale], [0.22 * scale, 0.1 * scale, 0.1 * scale], [0.83, 0.78, 0.68], 10, 7);
  g.sphere([0.24 * scale, 0.08 * scale, -0.11 * scale], [0.045 * scale, 0.048 * scale, 0.04 * scale], [0.08, 0.08, 0.07], 8, 6);
  g.sphere([0.24 * scale, 0.08 * scale, 0.11 * scale], [0.045 * scale, 0.048 * scale, 0.04 * scale], [0.08, 0.08, 0.07], 8, 6);
  g.cylinder([0.05 * scale, 0.26 * scale, -0.17 * scale], [0.02 * scale, 0.55 * scale, -0.22 * scale], 0.05 * scale, [0.74, 0.68, 0.55], 8, 0.01 * scale);
  g.cylinder([0.05 * scale, 0.26 * scale, 0.17 * scale], [0.02 * scale, 0.55 * scale, 0.22 * scale], 0.05 * scale, [0.74, 0.68, 0.55], 8, 0.01 * scale);
  return new Float32Array(g.data);
}

function buildCowTail(scale = 1): Float32Array {
  const g = new Geometry();
  g.cylinder([0, 0, 0], [-0.26 * scale, -0.52 * scale, 0.04 * scale], 0.034 * scale, [0.74, 0.68, 0.56], 8, 0.018 * scale);
  g.sphere([-0.27 * scale, -0.55 * scale, 0.04 * scale], [0.075 * scale, 0.13 * scale, 0.075 * scale], [0.24, 0.19, 0.14], 8, 6);
  return new Float32Array(g.data);
}

// Rajasthani Peacock ("Mor") perched proudly by the courtyard
function buildPeacock(): Float32Array {
  const g = new Geometry();
  const royalBlue: C3 = [0.11, 0.34, 0.66];
  const emerald: C3 = [0.12, 0.55, 0.35];
  g.sphere([0, 0.38, 0], [0.18, 0.14, 0.14], royalBlue, 12, 8); // body
  g.cylinder([0.1, 0.44, 0], [0.22, 0.72, 0], 0.05, royalBlue, 8, 0.04); // neck
  g.sphere([0.24, 0.75, 0], [0.065, 0.065, 0.06], royalBlue, 8, 6); // head
  g.cylinder([0.29, 0.74, 0], [0.38, 0.72, 0], 0.02, [0.85, 0.68, 0.26], 6, 0.004); // beak
  g.cylinder([0, 0.26, -0.05], [0, 0.0, -0.05], 0.02, [0.72, 0.56, 0.28], 6); // leg L
  g.cylinder([0, 0.26, 0.05], [0, 0.0, 0.05], 0.02, [0.72, 0.56, 0.28], 6); // leg R
  // Fanned ornamental tail plumes
  for (let i = -3; i <= 3; i++) {
    const zOff = i * 0.11;
    const yOff = 0.55 - Math.abs(i) * 0.05;
    g.cylinder([-0.12, 0.4, 0], [-0.58, yOff, zOff], 0.025, emerald, 6, 0.06);
    g.sphere([-0.6, yOff, zOff], [0.04, 0.05, 0.05], [0.92, 0.74, 0.25], 6, 5);
  }
  return new Float32Array(g.data);
}

// Swinging Brass Gate Bell ("Ghanta")
function buildBrassBell(): Float32Array {
  const g = new Geometry();
  g.cylinder([0, 0, 0], [0, -0.22, 0], 0.015, [0.75, 0.6, 0.24], 6);
  g.cylinder([0, -0.22, 0], [0, -0.44, 0], 0.08, [0.92, 0.74, 0.28], 14, 0.19);
  g.sphere([0, -0.45, 0], [0.045, 0.045, 0.045], [0.55, 0.35, 0.12], 8, 6);
  return new Float32Array(g.data);
}

function buildBilonaChurner(): Float32Array {
  const g = new Geometry();
  g.cylinder([0, -0.45, 0], [0, 0.88, 0], 0.045, [0.52, 0.34, 0.17], 10);
  g.box(0, -0.42, 0, 0.34, 0.08, 0.08, [0.58, 0.39, 0.2]);
  g.box(0, -0.42, 0, 0.08, 0.08, 0.34, [0.58, 0.39, 0.2]);
  g.cylinder([-0.14, 0.72, 0], [0.14, 0.72, 0], 0.032, [0.85, 0.68, 0.34], 8);
  return new Float32Array(g.data);
}

function buildFloatingOrb(color: C3, radius: number): Float32Array {
  const g = new Geometry();
  g.sphere([0, 0, 0], [radius, radius * 1.15, radius], color, 10, 8);
  return new Float32Array(g.data);
}

function buildButterflies(color: C3 = [0.95, 0.75, 0.28]): Float32Array {
  const g = new Geometry();
  g.quad([0, 0, 0], [0.14, 0.08, -0.07], [0.12, 0.05, 0.08], [0, 0, 0.02], color);
  g.quad([0, 0, 0], [-0.14, 0.08, -0.07], [-0.12, 0.05, 0.08], [0, 0, 0.02], color);
  return new Float32Array(g.data);
}

function buildProductPlinth(kind: LadoProductKind): Float32Array {
  const g = new Geometry();
  g.cylinder([0, 0.02, 0], [0, 0.28, 0], 1.15, [0.15, 0.22, 0.16], 36);
  g.cylinder([0, 0.28, 0], [0, 0.38, 0], 1.04, [0.76, 0.59, 0.32], 36);
  g.cylinder([0, 0.38, 0], [0, 0.46, 0], 0.96, [0.27, 0.37, 0.25], 36);
  const productColor: C3 =
    kind === "ghee" ? [0.86, 0.58, 0.19] :
    kind === "milk" ? [0.92, 0.94, 0.88] :
    kind === "dhoop" ? [0.36, 0.23, 0.15] :
    kind === "soil" ? [0.4, 0.29, 0.19] :
    kind === "kesar" ? [0.68, 0.24, 0.14] : [0.78, 0.67, 0.42];
  if (kind === "dhoop") {
    g.box(0, 0.95, 0, 0.46, 0.95, 0.28, [0.86, 0.76, 0.55]);
    g.cylinder([0.36, 0.47, 0.1], [0.36, 0.78, 0.1], 0.14, [0.76, 0.6, 0.26], 14, 0.08);
  } else if (kind === "soil") {
    g.cylinder([0, 0.47, 0], [0, 1.38, 0], 0.52, productColor, 24, 0.42);
    g.cylinder([0, 1.38, 0], [0, 1.48, 0], 0.44, [0.25, 0.4, 0.24], 24);
  } else {
    g.cylinder([0, 0.47, 0], [0, 1.24, 0], 0.4, productColor, 28, 0.38);
    g.cylinder([0, 1.24, 0], [0, 1.44, 0], 0.24, productColor, 24, 0.24);
    g.cylinder([0, 1.44, 0], [0, 1.56, 0], 0.27, [0.82, 0.65, 0.28], 24, 0.27);
  }
  return new Float32Array(g.data);
}

// Double-sided textured quad for Lado Organics 3D Logo Plaques & Heritage Banners
function buildTexturedQuad(width: number, height: number): Float32Array {
  const hw = width / 2, hh = height / 2;
  return new Float32Array([
    // Front (+Z)
    -hw, -hh, 0, 0, 1,
     hw, -hh, 0, 1, 1,
     hw,  hh, 0, 1, 0,
    -hw, -hh, 0, 0, 1,
     hw,  hh, 0, 1, 0,
    -hw,  hh, 0, 0, 0,
    // Back (-Z)
     hw, -hh, -0.02, 0, 1,
    -hw, -hh, -0.02, 1, 1,
    -hw,  hh, -0.02, 1, 0,
     hw, -hh, -0.02, 0, 1,
    -hw,  hh, -0.02, 1, 0,
     hw,  hh, -0.02, 0, 0,
  ]);
}

function createGateBannerCanvasTexture(gl: WebGLRenderingContext): WebGLTexture | null {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createLinearGradient(0, 0, 512, 160);
  grad.addColorStop(0, "#102d1b");
  grad.addColorStop(0.5, "#194329");
  grad.addColorStop(1, "#0d2516");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = "#e9c76b";
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, 480, 128);

  ctx.fillStyle = "#fff3c0";
  ctx.textAlign = "center";
  ctx.font = "bold 44px Georgia, serif";
  ctx.fillText("LADO ORGANICS", 256, 74);

  ctx.fillStyle = "#e9c76b";
  ctx.font = "bold 20px Arial, sans-serif";
  ctx.fillText("LADO LOVE PURE  ·  PILANI, RAJASTHAN", 256, 118);

  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  return tex;
}

function loadImageTexture(gl: WebGLRenderingContext, src: string, onLoaded: () => void): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  // 1x1 warm ivory pixel placeholder until image loads
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([252, 247, 232, 255]));
  const img = new window.Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    onLoaded();
  };
  img.src = src;
  return tex;
}

// Matrix math helpers
function identity(): Float32Array {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}
function translate(x: number, y: number, z: number): Float32Array {
  const m = identity();
  m[12] = x; m[13] = y; m[14] = z;
  return m;
}
function rotateY(a: number): Float32Array {
  const c = Math.cos(a), s = Math.sin(a);
  return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
}
function rotateZ(a: number): Float32Array {
  const c = Math.cos(a), s = Math.sin(a);
  return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}
function perspective(fov: number, aspect: number, near: number, far: number): Float32Array {
  const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}
function lookAt(eye: V3, center: V3, up: V3): Float32Array {
  const z = normalize(sub(eye, center)), x = normalize(cross(up, z)), y = cross(z, x);
  return new Float32Array([
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -(x[0] * eye[0] + x[1] * eye[1] + x[2] * eye[2]),
    -(y[0] * eye[0] + y[1] * eye[1] + y[2] * eye[2]),
    -(z[0] * eye[0] + z[1] * eye[1] + z[2] * eye[2]),
    1,
  ]);
}
function multiply(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[r] * b[c * 4] +
        a[4 + r] * b[c * 4 + 1] +
        a[8 + r] * b[c * 4 + 2] +
        a[12 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

function projectToScreen(vp: Float32Array, p: V3): { x: number; y: number; visible: boolean } {
  const x = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12];
  const y = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13];
  const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
  if (w <= 0.1) return { x: -100, y: -100, visible: false };
  const nx = x / w;
  const ny = y / w;
  return {
    x: (nx * 0.5 + 0.5) * 100,
    y: (-ny * 0.5 + 0.5) * 100,
    visible: nx >= -0.95 && nx <= 0.95 && ny >= -0.9 && ny <= 0.9,
  };
}

export function mountLadoWorld(
  canvas: HTMLCanvasElement,
  kind: LadoProductKind,
  onFailure?: (error: Error) => void,
  onHotspotsFrame?: (hotspots: ProjectedHotspot[]) => void
): LadoWorldController {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: true, powerPreference: "high-performance" });
  if (!gl) throw new Error("WebGL is not available");

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader) || "Shader compilation failed";
      gl.deleteShader(shader);
      throw new Error(message);
    }
    return shader;
  };

  const linkProg = (vsSrc: string, fsSrc: string) => {
    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) throw new Error("Unable to compile WebGL shaders");
    const prog = gl.createProgram();
    if (!prog) throw new Error("Unable to create WebGL program");
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(prog) || "WebGL program link failed");
    }
    return { prog, vs, fs };
  };

  // Program 1: Lit vertex-colored 3D farm architecture & wildlife
  const lit = linkProg(
    `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec3 aColor;
    uniform mat4 uViewProj;
    uniform mat4 uModel;
    uniform float uTime;
    uniform float uSway;
    varying vec3 vColor;
    varying vec3 vNormal;
    varying float vFog;
    varying vec3 vWorldPos;
    void main() {
      vec4 world = uModel * vec4(aPosition, 1.0);
      if (uSway > 0.5) {
        float foliage = step(0.11, aColor.g - aColor.r) * step(0.32, aPosition.y);
        world.x += sin(uTime * 1.35 + world.x * 1.5 + world.z * 0.8) * foliage * 0.048;
        world.z += cos(uTime * 1.05 + world.z * 1.3) * foliage * 0.024;
      }
      vec4 clip = uViewProj * world;
      gl_Position = clip;
      vColor = aColor;
      vNormal = mat3(uModel) * aNormal;
      vWorldPos = world.xyz;
      vFog = clamp((clip.z / max(0.001, clip.w) + 1.0) * 0.5, 0.0, 1.0);
    }`,
    `
    precision mediump float;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform vec3 uSkyHaze;
    uniform float uAmbient;
    uniform float uLantern;
    varying vec3 vColor;
    varying vec3 vNormal;
    varying float vFog;
    varying vec3 vWorldPos;
    void main() {
      vec3 n = normalize(vNormal);
      float diffuse = max(dot(n, normalize(uSunDir)), 0.0);
      float bounce = max(dot(n, normalize(vec3(-uSunDir.x, 0.35, -uSunDir.z))), 0.0);
      float rim = pow(1.0 - max(dot(n, normalize(vec3(0.08, 0.45, 1.0))), 0.0), 2.2);
      float dHearth = length(vWorldPos - vec3(0.55, 0.55, -1.95));
      float dBhunga = length(vWorldPos - vec3(-4.35, 1.15, -1.95));
      float dGateL = length(vWorldPos - vec3(-2.25, 2.0, 6.8));
      float dGateR = length(vWorldPos - vec3(2.25, 2.0, 6.8));
      float warmGlow =
        exp(-dHearth * 0.68) * (0.45 + 0.55 * uLantern) +
        exp(-dBhunga * 0.55) * uLantern +
        (exp(-dGateL * 0.58) + exp(-dGateR * 0.58)) * uLantern * 0.85;
      vec3 lit = vColor * (uAmbient + 0.62 * diffuse * uSunColor + 0.16 * bounce)
        + uSunColor * 0.11 * rim
        + vec3(1.0, 0.6, 0.22) * warmGlow * 0.52;
      gl_FragColor = vec4(mix(lit, uSkyHaze, smoothstep(0.46, 0.99, vFog) * 0.56), 1.0);
    }`
  );

  // Program 2: Textured 3D Logo Plaques & Heritage Gate Banners
  const texProg = linkProg(
    `
    attribute vec3 aPosition;
    attribute vec2 aUv;
    uniform mat4 uViewProj;
    uniform mat4 uModel;
    varying vec2 vUv;
    void main() {
      gl_Position = uViewProj * uModel * vec4(aPosition, 1.0);
      vUv = aUv;
    }`,
    `
    precision mediump float;
    uniform sampler2D uSampler;
    uniform float uTint;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(uSampler, vUv);
      if (c.a < 0.08) discard;
      gl_FragColor = vec4(c.rgb * uTint, c.a);
    }`
  );

  const createMesh = (data: Float32Array, floatPerVert = 9) => {
    const buffer = gl.createBuffer();
    if (!buffer) throw new Error("Unable to allocate WebGL buffer");
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return { buffer, count: data.length / floatPerVert };
  };

  const staticWorld = createMesh(buildStaticWorld());
  const cowBodyBig = createMesh(buildCowBody(1.0));
  const cowHeadBig = createMesh(buildCowHead(1.0));
  const cowTailBig = createMesh(buildCowTail(1.0));
  const cowBodyCalf = createMesh(buildCowBody(0.68));
  const cowHeadCalf = createMesh(buildCowHead(0.68));
  const cowTailCalf = createMesh(buildCowTail(0.68));
  const peacockMesh = createMesh(buildPeacock());
  const bellMesh = createMesh(buildBrassBell());
  const churnerMesh = createMesh(buildBilonaChurner());
  const smokeMesh = createMesh(buildFloatingOrb([0.92, 0.9, 0.84], 0.085));
  const flameMesh = createMesh(buildFloatingOrb([1.0, 0.72, 0.22], 0.06));
  const fireflyMesh = createMesh(buildFloatingOrb([1.0, 0.86, 0.42], 0.05));
  const sunOrbMesh = createMesh(buildFloatingOrb([1.0, 0.91, 0.62], 1.15));
  const moonOrbMesh = createMesh(buildFloatingOrb([0.92, 0.96, 1.0], 0.85));
  const butterflyMesh = createMesh(buildButterflies());
  const birdMesh = createMesh(buildButterflies([0.96, 0.95, 0.92]));
  const plinthMesh = createMesh(buildProductPlinth(kind));

  const bannerQuad = createMesh(buildTexturedQuad(2.72, 0.78), 5);
  const logoBadgeQuad = createMesh(buildTexturedQuad(1.05, 0.68), 5);
  const logoSmallQuad = createMesh(buildTexturedQuad(0.66, 0.44), 5);

  const meshesToFree = [
    staticWorld, cowBodyBig, cowHeadBig, cowTailBig,
    cowBodyCalf, cowHeadCalf, cowTailCalf, peacockMesh, bellMesh,
    churnerMesh, smokeMesh, flameMesh, fireflyMesh, sunOrbMesh, moonOrbMesh,
    butterflyMesh, birdMesh, plinthMesh, bannerQuad, logoBadgeQuad, logoSmallQuad,
  ];

  // Uniform & attribute locations
  const aPos = gl.getAttribLocation(lit.prog, "aPosition");
  const aNorm = gl.getAttribLocation(lit.prog, "aNormal");
  const aCol = gl.getAttribLocation(lit.prog, "aColor");
  const uViewProj = gl.getUniformLocation(lit.prog, "uViewProj");
  const uModel = gl.getUniformLocation(lit.prog, "uModel");
  const uTime = gl.getUniformLocation(lit.prog, "uTime");
  const uSway = gl.getUniformLocation(lit.prog, "uSway");
  const uSunDir = gl.getUniformLocation(lit.prog, "uSunDir");
  const uSunColor = gl.getUniformLocation(lit.prog, "uSunColor");
  const uSkyHaze = gl.getUniformLocation(lit.prog, "uSkyHaze");
  const uAmbient = gl.getUniformLocation(lit.prog, "uAmbient");
  const uLantern = gl.getUniformLocation(lit.prog, "uLantern");

  const tPos = gl.getAttribLocation(texProg.prog, "aPosition");
  const tUv = gl.getAttribLocation(texProg.prog, "aUv");
  const tViewProj = gl.getUniformLocation(texProg.prog, "uViewProj");
  const tModel = gl.getUniformLocation(texProg.prog, "uModel");
  const tSampler = gl.getUniformLocation(texProg.prog, "uSampler");
  const tTint = gl.getUniformLocation(texProg.prog, "uTint");

  const bindAndDraw = (mesh: { buffer: WebGLBuffer; count: number }, model: Float32Array, sway = false) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
    const stride = 36;
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(aNorm);
    gl.vertexAttribPointer(aNorm, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(aCol);
    gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, stride, 24);
    gl.uniformMatrix4fv(uModel, false, model);
    gl.uniform1f(uSway, sway ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  };

  const drawTextured = (
    mesh: { buffer: WebGLBuffer; count: number },
    texture: WebGLTexture | null,
    model: Float32Array,
    tint: number
  ) => {
    if (!texture) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
    const stride = 20;
    gl.enableVertexAttribArray(tPos);
    gl.vertexAttribPointer(tPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(tUv);
    gl.vertexAttribPointer(tUv, 2, gl.FLOAT, false, stride, 12);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(tSampler, 0);
    gl.uniformMatrix4fv(tModel, false, model);
    gl.uniform1f(tTint, tint);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  };

  gl.enable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let frame = 0;
  let visible = true;
  let pageVisible = document.visibilityState !== "hidden";
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let lastTime = 0;
  let disposed = false;

  const schedule = () => {
    if (!disposed && visible && pageVisible && !frame) {
      frame = requestAnimationFrame(draw);
    }
  };

  const gateBannerTex = createGateBannerCanvasTexture(gl);
  const ladoLogoTex = loadImageTexture(gl, "/images/lado-organics/Ladologo.png", schedule);

  const initCam = ACTIVITY_CAMERAS.overview;
  let yaw = initCam.yaw, pitch = initCam.pitch, radius = initCam.radius;
  let targetYaw = yaw, targetPitch = pitch, targetRadius = radius;
  const focus: V3 = [...initCam.target];
  const targetFocus: V3 = [...initCam.target];
  let atmosphere: FarmAtmosphere = "morning";
  let autoTour = false;
  let tourIndex = 0;
  let tourElapsed = 0;
  const tourOrder: FarmActivityId[] = ["gate", "herd", "bilona", "biogas", "soil", "bhunga", "overview"];

  // Interactive fun timers (bell swing, fast churn, herd excitement, dhoop boost, diyas toggle)
  let bellPulseEnd = 0;
  let fastChurnEnd = 0;
  let herdCallEnd = 0;
  let dhoopBoostEnd = 0;
  let diyasForceOn = false;

  const applyPreset = (id: FarmActivityId) => {
    const preset = ACTIVITY_CAMERAS[id] || ACTIVITY_CAMERAS.overview;
    targetFocus[0] = preset.target[0];
    targetFocus[1] = preset.target[1];
    targetFocus[2] = preset.target[2];
    targetYaw = preset.yaw;
    targetPitch = preset.pitch;
    targetRadius = preset.radius;
    schedule();
  };

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.55);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };

  const down = (e: PointerEvent) => {
    dragging = true;
    autoTour = false;
    lastX = e.clientX;
    lastY = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* Optional */ }
  };

  const move = (e: PointerEvent) => {
    if (!dragging) return;
    targetYaw += (e.clientX - lastX) * 0.005;
    targetPitch = Math.max(0.06, Math.min(0.68, targetPitch + (e.clientY - lastY) * 0.003));
    lastX = e.clientX;
    lastY = e.clientY;
    schedule();
  };

  const up = () => { dragging = false; };

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    targetRadius = Math.max(4.6, Math.min(19.5, targetRadius + e.deltaY * 0.008));
    schedule();
  };

  const keyDown = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 0.22 : 0.12;
    if (event.key === "ArrowLeft") targetYaw -= step;
    else if (event.key === "ArrowRight") targetYaw += step;
    else if (event.key === "ArrowUp") targetPitch = Math.max(0.06, targetPitch - step * 0.65);
    else if (event.key === "ArrowDown") targetPitch = Math.min(0.68, targetPitch + step * 0.65);
    else if (event.key === "+" || event.key === "=") targetRadius = Math.max(4.6, targetRadius - 0.8);
    else if (event.key === "-") targetRadius = Math.min(19.5, targetRadius + 0.8);
    else if (event.key === "Home") applyPreset("overview");
    else return;
    autoTour = false;
    event.preventDefault();
    schedule();
  };

  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("keydown",keyDown);

  const observer = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
        visible = entries[0]?.isIntersecting ?? true;
        if (visible) schedule();
        else if (frame) { cancelAnimationFrame(frame); frame = 0; }
      }, { threshold: 0.01 })
    : null;
  observer?.observe(canvas);

  const onPageVisibility = () => {
    pageVisible = document.visibilityState !== "hidden";
    if (pageVisible) schedule();
    else if (frame) { cancelAnimationFrame(frame); frame = 0; }
  };

  const onContextLost = (event: Event) => {
    event.preventDefault();
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
    onFailure?.(new Error("The browser lost the WebGL graphics context. Refresh this page to restart the 3D scene."));
  };

  canvas.addEventListener("webglcontextlost", onContextLost, false);
  document.addEventListener("visibilitychange", onPageVisibility);
  const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => { resize(); schedule(); }) : null;
  resizeObserver?.observe(canvas);

  const draw = (now: number) => {
    frame = 0;
    if (!visible) return;
    resize();

    const elapsed = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
    lastTime = now;
    const t = reduced ? 0 : now * 0.001;

    if (autoTour && !reduced) {
      tourElapsed += elapsed;
      if (tourElapsed > 5.2) {
        tourElapsed = 0;
        tourIndex = (tourIndex + 1) % tourOrder.length;
        applyPreset(tourOrder[tourIndex]);
      }
      targetYaw += elapsed * 0.09;
    } else if (!reduced && !dragging) {
      targetYaw += Math.sin(t * 0.25) * 0.00018;
    }

    const damp = Math.min(1, elapsed * 4.2);
    yaw += (targetYaw - yaw) * damp;
    pitch += (targetPitch - pitch) * damp;
    radius += (targetRadius - radius) * damp;
    focus[0] += (targetFocus[0] - focus[0]) * damp;
    focus[1] += (targetFocus[1] - focus[1]) * damp;
    focus[2] += (targetFocus[2] - focus[2]) * damp;

    const eye: V3 = [
      focus[0] + Math.sin(yaw) * Math.cos(pitch) * radius,
      focus[1] + Math.sin(pitch) * radius,
      focus[2] + Math.cos(yaw) * Math.cos(pitch) * radius,
    ];
    const view = lookAt(eye, focus, [0, 1, 0]);
    const projection = perspective(Math.PI / 3.2, canvas.width / Math.max(1, canvas.height), 0.1, 115);
    const vp = multiply(projection, view);

    const isNight = atmosphere === "night";
    const isGolden = atmosphere === "golden";
    const lanternStrength = isNight ? 1.0 : isGolden || diyasForceOn ? 0.72 : 0.18;

    gl.useProgram(lit.prog);
    if (isNight) {
      gl.clearColor(0.07, 0.12, 0.19, 1);
      gl.uniform3f(uSunDir, 0.35, 0.72, 0.45);
      gl.uniform3f(uSunColor, 0.46, 0.6, 0.88);
      gl.uniform3f(uSkyHaze, 0.09, 0.16, 0.25);
      gl.uniform1f(uAmbient, 0.3);
    } else if (isGolden) {
      gl.clearColor(0.68, 0.48, 0.3, 1);
      gl.uniform3f(uSunDir, -0.78, 0.42, 0.32);
      gl.uniform3f(uSunColor, 1.0, 0.76, 0.44);
      gl.uniform3f(uSkyHaze, 0.74, 0.56, 0.38);
      gl.uniform1f(uAmbient, 0.42);
    } else {
      gl.clearColor(0.32, 0.46, 0.39, 1);
      gl.uniform3f(uSunDir, -0.45, 0.84, 0.35);
      gl.uniform3f(uSunColor, 1.0, 0.94, 0.82);
      gl.uniform3f(uSkyHaze, 0.44, 0.55, 0.47);
      gl.uniform1f(uAmbient, 0.48);
    }
    gl.uniform1f(uLantern, lanternStrength);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(uViewProj, false, vp);
    gl.uniform1f(uTime, t);

    // 1. Sky orb + Static Farm World + Grand Rajasthani Main Gate
    if (isNight) bindAndDraw(moonOrbMesh, translate(5.2, 8.6, -15.5));
    else if (isGolden) bindAndDraw(sunOrbMesh, translate(-8.5, 5.2, -14.5));
    else bindAndDraw(sunOrbMesh, translate(-7.5, 8.8, -15.0));
    bindAndDraw(staticWorld, identity(), true);

    // Swinging Brass Bell in the Rajasthani Gate Archway
    const gateY = terrainHeight(0, 6.2);
    const bellActive = now < bellPulseEnd;
    const bellSwing = bellActive
      ? Math.sin(t * 14) * 0.42
      : Math.sin(t * 1.4) * 0.06;
    bindAndDraw(bellMesh, multiply(translate(0, gateY + 2.75, 6.2), rotateZ(bellSwing)));

    // Flickering Diya Flames along the Main Gate & Walkway (evening/night or user toggled)
    if (isNight || isGolden || diyasForceOn) {
      for (let i = 0; i < DIYA_POSITIONS.length; i++) {
        const [dx, dz] = DIYA_POSITIONS[i];
        const dy = terrainHeight(dx, dz) + 0.19 + Math.sin(t * 11 + i) * 0.015;
        bindAndDraw(flameMesh, translate(dx, dy, dz));
      }
    }

    // 2. Product Showcase Plinth (rotating)
    const plinthX = 1.9, plinthZ = 2.0, plinthY = terrainHeight(plinthX, plinthZ);
    bindAndDraw(plinthMesh, multiply(translate(plinthX, plinthY, plinthZ), rotateY(t * 0.45)));

    // 3. Articulated Grazing Tharparkar Cows (with interactive call-herd reaction!)
    const herdExcited = now < herdCallEnd;
    const cows: Array<{ x: number; z: number; yaw: number; phase: number; calf?: boolean }> = [
      { x: -3.8, z: 1.4, yaw: 0.42, phase: 0 },
      { x: -2.4, z: 0.35, yaw: -2.1, phase: 1.7 },
      { x: -2.75, z: 2.05, yaw: 0.9, phase: 2.9, calf: true },
    ];
    for (const c of cows) {
      const cy = terrainHeight(c.x, c.z);
      const s = c.calf ? 0.68 : 1.0;
      const bodyMat = multiply(translate(c.x, cy + Math.sin(t * 1.4 + c.phase) * 0.012, c.z), rotateY(c.yaw));
      bindAndDraw(c.calf ? cowBodyCalf : cowBodyBig, bodyMat);
      const grazeAngle = herdExcited ? 0.12 + Math.sin(t * 5.2 + c.phase) * 0.16 : -0.32 + Math.sin(t * 1.6 + c.phase) * 0.14;
      const headMat = multiply(bodyMat, multiply(translate(0.62 * s, 1.05 * s, 0), rotateZ(grazeAngle)));
      bindAndDraw(c.calf ? cowHeadCalf : cowHeadBig, headMat);
      const tailMat = multiply(bodyMat, multiply(translate(-0.85 * s, 0.98 * s, 0), rotateY(Math.sin(t * 3.1 + c.phase) * 0.28)));
      bindAndDraw(c.calf ? cowTailCalf : cowTailBig, tailMat);
    }

    // 4. Rajasthani Peacock ("Mor") nodding near the Bhunga & courtyard
    const px = -3.8, pz = -3.2, py = terrainHeight(px, pz);
    bindAndDraw(peacockMesh, multiply(translate(px, py, pz), rotateY(0.55 + Math.sin(t * 0.9) * 0.14)));

    // 5. Live Bilona Wooden Mathani Churner (speeds up when user triggers churn!)
    const churnSpeed = now < fastChurnEnd ? 7.2 : 3.2;
    const bx = -0.65, bz = -2.0, by = terrainHeight(bx, bz);
    const churnSpin = Math.sin(t * churnSpeed) * 1.45;
    const churnBob = Math.sin(t * churnSpeed * 2) * 0.045;
    bindAndDraw(churnerMesh, multiply(translate(bx, by + 1.06 + churnBob, bz), rotateY(churnSpin)));

    // 6. Rising Dhoop Smoke & Bilona Hearth Steam
    const smokeCount = now < dhoopBoostEnd ? 10 : 6;
    for (let i = 0; i < smokeCount; i++) {
      const cycle = ((t * 0.45 + i * (1 / smokeCount)) % 1);
      const dx = 5.85 + Math.sin(t * 1.8 + i) * 0.14;
      const dz = -2.05 + Math.cos(t * 1.5 + i) * 0.09;
      const dy = terrainHeight(5.85, -2.05) + 0.95 + cycle * 1.45;
      bindAndDraw(smokeMesh, translate(dx, dy, dz));

      if (i < 6) {
        const sx = 0.55 + Math.sin(t * 2.1 + i * 1.3) * 0.09;
        const sz = -1.95 + Math.cos(t * 1.9 + i) * 0.09;
        const sy = terrainHeight(0.55, -1.95) + 0.8 + ((t * 0.45 + i * 0.17) % 1) * 1.05;
        bindAndDraw(smokeMesh, translate(sx, sy, sz));
      }
    }

    // 7. Butterflies / Fireflies & Soaring Farm Doves overhead
    for (let i = 0; i < 7; i++) {
      const ang = t * (0.42 + (i % 3) * 0.12) + i * 0.9;
      const fx = 2.0 + Math.cos(ang) * (2.6 + (i % 2) * 1.4);
      const fz = 1.2 + Math.sin(ang * 1.2) * (2.2 + (i % 3) * 0.9);
      const fy = terrainHeight(fx, fz) + 1.15 + Math.sin(t * 2.4 + i) * 0.35;
      bindAndDraw(isNight ? fireflyMesh : butterflyMesh, multiply(translate(fx, fy, fz), rotateY(-ang)));
    }
    for (let b = 0; b < 4; b++) {
      const ang = t * 0.28 + b * 1.57;
      const bx2 = Math.cos(ang) * 6.2;
      const bz2 = Math.sin(ang) * 4.8 - 1.0;
      const by2 = 4.6 + Math.sin(t * 2.2 + b) * 0.28;
      bindAndDraw(birdMesh, multiply(translate(bx2, by2, bz2), rotateY(-ang)));
    }

    // 8. TEXTURED 3D LADO ORGANICS LOGOS & GATE HERITAGE SIGNAGE ALL AROUND!
    gl.useProgram(texProg.prog);
    gl.uniformMatrix4fv(tViewProj, false, vp);
    const texTint = isNight ? 0.85 : isGolden ? 1.02 : 1.0;

    // 8a. Main Gate "LADO ORGANICS · LADO LOVE PURE · PILANI" Carved Banner (front & back!)
    drawTextured(bannerQuad, gateBannerTex, translate(0, gateY + 3.92, 6.49), texTint);
    drawTextured(bannerQuad, gateBannerTex, multiply(translate(0, gateY + 3.92, 5.91), rotateY(Math.PI)), texTint);

    // 8b. Twin Real `Ladologo.png` Crest Medallions on the Main Gate Towers!
    drawTextured(logoBadgeQuad, ladoLogoTex, translate(-2.25, gateY + 1.48, 6.72), texTint);
    drawTextured(logoBadgeQuad, ladoLogoTex, translate(2.25, gateY + 1.48, 6.72), texTint);

    // 8c. Bilona Churning Pavilion `Ladologo.png` Crest Headboard
    drawTextured(logoBadgeQuad, ladoLogoTex, translate(-0.2, terrainHeight(-0.2, -2.1) + 2.16, -0.55), texTint);

    // 8d. Rotating Courtyard Plinth floating `Ladologo.png` Badge
    drawTextured(logoSmallQuad, ladoLogoTex, multiply(translate(plinthX, plinthY + 2.05, plinthZ), rotateY(t * 0.45)), texTint);

    // 8e. Heritage Signpost `Ladologo.png` plaques along the pathway
    drawTextured(logoSmallQuad, ladoLogoTex, multiply(translate(-1.6, terrainHeight(-1.6, 3.1) + 1.38, 3.2), rotateY(0.2)), texTint);
    drawTextured(logoSmallQuad, ladoLogoTex, multiply(translate(1.7, terrainHeight(1.7, 0.4) + 1.38, 0.5), rotateY(-0.2)), texTint);

    if (onHotspotsFrame) {
      const projected: ProjectedHotspot[] = ACTIVITY_ANCHORS.map((anchor) => {
        const res = projectToScreen(vp, anchor.pos);
        return { id: anchor.id, x: res.x, y: res.y, visible: res.visible };
      });
      onHotspotsFrame(projected);
    }

    if (!reduced) schedule();
  };

  schedule();
  const onResize = () => { resize(); schedule(); };
  window.addEventListener("resize", onResize);

  return {
    setActivity: (id) => {
      autoTour = false;
      applyPreset(id);
    },
    setAtmosphere: (mode) => {
      atmosphere = mode;
      schedule();
    },
    setAutoTour: (enabled) => {
      autoTour = enabled;
      if (enabled) {
        tourElapsed = 0;
        applyPreset(tourOrder[tourIndex]);
      }
      schedule();
    },
    triggerAction: (id) => {
      const nowMs = performance.now();
      if (id === "gate") bellPulseEnd = nowMs + 2800;
      else if (id === "bilona") fastChurnEnd = nowMs + 4200;
      else if (id === "herd") herdCallEnd = nowMs + 3500;
      else if (id === "biogas") dhoopBoostEnd = nowMs + 4500;
      else if (id === "bhunga") diyasForceOn = !diyasForceOn;
      else if (id === "soil") dhoopBoostEnd = nowMs + 3000;
      schedule();
    },
    zoomBy: (delta) => {
      targetRadius = Math.max(4.6, Math.min(19.5, targetRadius + delta));
      schedule();
    },
    resetView: () => {
      autoTour = false;
      applyPreset("overview");
    },
    dispose: () => {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      observer?.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onPageVisibility);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("keydown",keyDown);
      for (const m of meshesToFree) gl.deleteBuffer(m.buffer);
      if (gateBannerTex) gl.deleteTexture(gateBannerTex);
      if (ladoLogoTex) gl.deleteTexture(ladoLogoTex);
      gl.deleteProgram(lit.prog);
      gl.deleteShader(lit.vs);
      gl.deleteShader(lit.fs);
      gl.deleteProgram(texProg.prog);
      gl.deleteShader(texProg.vs);
      gl.deleteShader(texProg.fs);
    },
  };
}
