"use client";

export type LadoProductKind = "ghee" | "milk" | "dhoop" | "soil" | "kesar" | "generic";
export type FarmAtmosphere = "morning" | "golden" | "night";
export type FarmActivityId = "overview" | "herd" | "bilona" | "biogas" | "soil" | "bhunga";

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

  sphere(center: V3, scale: V3, color: C3, segments = 18, rings = 12) {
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
  -0.16 + Math.sin(x * 0.17 + z * 0.11) * 0.16 + Math.cos(z * 0.22) * 0.12 + Math.sin(x * 0.08 - z * 0.14) * 0.1;

// Camera presets for every Pilani farm activity
const ACTIVITY_CAMERAS: Record<FarmActivityId, { target: V3; yaw: number; pitch: number; radius: number }> = {
  overview: { target: [-0.2, 1.35, -0.3], yaw: -0.14, pitch: 0.28, radius: 14.8 },
  herd: { target: [-3.2, 0.95, 1.2], yaw: -0.52, pitch: 0.19, radius: 6.2 },
  bilona: { target: [-0.2, 1.05, -2.1], yaw: 0.18, pitch: 0.22, radius: 5.4 },
  biogas: { target: [4.8, 1.0, -2.5], yaw: 0.48, pitch: 0.24, radius: 6.2 },
  soil: { target: [4.4, 0.75, 2.8], yaw: 0.65, pitch: 0.26, radius: 6.0 },
  bhunga: { target: [-5.6, 1.35, -3.6], yaw: -0.45, pitch: 0.2, radius: 6.8 },
};

// 3D world positions of clickable activity pins
export const ACTIVITY_ANCHORS: Array<{ id: Exclude<FarmActivityId, "overview">; pos: V3 }> = [
  { id: "herd", pos: [-3.3, 2.15, 1.1] },
  { id: "bilona", pos: [-0.2, 2.1, -2.1] },
  { id: "biogas", pos: [4.9, 2.2, -2.5] },
  { id: "soil", pos: [4.4, 1.6, 2.8] },
  { id: "bhunga", pos: [-5.7, 3.05, -3.6] },
];

function buildStaticWorld(): Float32Array {
  const g = new Geometry();

  // Rolling Thar pasture + sunlit golden sandy paths
  const nx = 68, nz = 56, xMin = -21, xMax = 21, zMin = -17, zMax = 17;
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
      const distPath = Math.abs(xm - Math.sin(zm * 0.22) * 0.7);
      const isSandy = distPath < 1.1 && zm > -4 && zm < 8;
      const tint = ((ix * 17 + iz * 11) % 13) / 150;
      const col: C3 = isSandy
        ? [0.58 + tint, 0.49 + tint * 0.8, 0.34 + tint * 0.5]
        : [0.22 + tint, 0.36 + tint * 1.1, 0.19 + tint * 0.6];
      g.quad(a, b, c, d, col);
    }
  }

  // Distant Aravalli / Thar dune ridges
  g.sphere([-13, 0.85, -11], [9.5, 2.3, 3.0], [0.36, 0.42, 0.3], 22, 10);
  g.sphere([0, 1.0, -12.5], [12.5, 2.8, 3.4], [0.42, 0.45, 0.31], 24, 10);
  g.sphere([13, 0.9, -11], [9.5, 2.4, 3.0], [0.33, 0.4, 0.28], 22, 10);

  // 1) BHUNGA SANCTUARY (left-back circular Rajasthani mud architecture)
  const bx = -5.7, bz = -3.6, by = terrainHeight(bx, bz);
  g.cylinder([bx, by - 0.05, bz], [bx, by + 0.14, bz], 2.55, [0.56, 0.46, 0.33], 28); // plinth
  g.cylinder([bx, by + 0.14, bz], [bx, by + 1.85, bz], 1.85, [0.76, 0.61, 0.44], 28); // mud wall
  g.cylinder([bx, by + 1.72, bz], [bx, by + 1.88, bz], 1.89, [0.92, 0.89, 0.81], 28); // white lime trim
  g.cylinder([bx, by + 1.85, bz], [bx, by + 3.25, bz], 2.28, [0.49, 0.34, 0.19], 28, 0.16); // conical thatch roof
  g.sphere([bx, by + 3.3, bz], [0.22, 0.16, 0.22], [0.85, 0.67, 0.32], 12, 8); // brass kalash finial
  g.box(bx + 1.15, by + 0.85, bz + 1.45, 0.64, 1.15, 0.14, [0.23, 0.16, 0.11]); // carved wooden door
  g.sphere([bx + 1.38, by + 1.25, bz + 1.65], [0.12, 0.16, 0.12], [0.98, 0.78, 0.36], 10, 8); // doorway lantern glow

  // 2) TRADITIONAL BILONA CHURNING COURTYARD (center-back mud veranda + chulha hearth)
  const cx = -0.2, cz = -2.1, cy = terrainHeight(cx, cz);
  g.cylinder([cx, cy - 0.02, cz], [cx, cy + 0.16, cz], 2.25, [0.64, 0.52, 0.38], 24); // courtyard floor
  // Shade pavilion posts & woven canopy
  for (const [px, pz] of [[-1.5, -1.3], [1.5, -1.3], [-1.5, 1.3], [1.5, 1.3]]) {
    g.cylinder([cx + px, cy + 0.15, cz + pz], [cx + px, cy + 1.95, cz + pz], 0.08, [0.35, 0.23, 0.13], 10);
  }
  g.box(cx, cy + 2.02, cz, 3.3, 0.12, 2.9, [0.54, 0.38, 0.22]);
  // Clay matka pot for Bilona churning
  g.sphere([cx - 0.45, cy + 0.52, cz + 0.1], [0.46, 0.42, 0.46], [0.58, 0.32, 0.2], 18, 12);
  g.cylinder([cx - 0.45, cy + 0.84, cz + 0.1], [cx - 0.45, cy + 0.96, cz + 0.1], 0.28, [0.62, 0.36, 0.22], 16, 0.33);
  // Clay chulha & slow-simmer ghee handi
  g.cylinder([cx + 0.75, cy + 0.16, cz + 0.15], [cx + 0.75, cy + 0.52, cz + 0.15], 0.42, [0.48, 0.33, 0.24], 16, 0.36);
  g.sphere([cx + 0.75, cy + 0.65, cz + 0.15], [0.32, 0.24, 0.32], [0.76, 0.58, 0.24], 14, 10); // brass/ghee vessel

  // 3) BIOGAS DIGESTER & THARPARKAR DHOOP STATION (right-back)
  const gx = 4.9, gz = -2.5, gy = terrainHeight(gx, gz);
  g.cylinder([gx - 0.85, gy - 0.04, gz], [gx - 0.85, gy + 0.42, gz], 1.25, [0.42, 0.46, 0.38], 24);
  g.sphere([gx - 0.85, gy + 0.45, gz], [1.15, 0.82, 1.15], [0.28, 0.43, 0.33], 20, 12); // biogas dome
  g.cylinder([gx - 0.85, gy + 1.15, gz], [gx - 0.85, gy + 1.55, gz], 0.07, [0.78, 0.63, 0.31], 10); // valve pipe
  // Wooden Dhoop drying table & brass incense stand
  g.box(gx + 0.95, gy + 0.58, gz + 0.45, 1.5, 0.1, 1.0, [0.47, 0.33, 0.2]);
  for (const [lx, lz] of [[-0.6, -0.35], [0.6, -0.35], [-0.6, 0.35], [0.6, 0.35]]) {
    g.cylinder([gx + 0.95 + lx, gy, gz + 0.45 + lz], [gx + 0.95 + lx, gy + 0.55, gz + 0.45 + lz], 0.06, [0.34, 0.22, 0.12], 8);
  }
  for (let d = 0; d < 4; d++) {
    g.cylinder([gx + 0.45 + d * 0.32, gy + 0.64, gz + 0.45], [gx + 0.45 + d * 0.32, gy + 0.94, gz + 0.45], 0.09, [0.35, 0.22, 0.14], 10, 0.02);
  }

  // 4) LIVING SOIL & VERMICOMPOST BEDS + CROP ROWS (right-front)
  const sx = 4.4, sz = 2.8, sy = terrainHeight(sx, sz);
  for (let bed = 0; bed < 2; bed++) {
    const bzOff = (bed - 0.5) * 1.45;
    g.box(sx, sy + 0.18, sz + bzOff, 2.5, 0.36, 1.05, [0.54, 0.4, 0.26]); // brick/mud frame
    g.box(sx, sy + 0.36, sz + bzOff, 2.3, 0.12, 0.88, [0.22, 0.16, 0.11]); // dark rich vermicompost
    // Young seedlings sprouting in compost bed
    for (let k = -2; k <= 2; k++) {
      g.cylinder([sx + k * 0.42, sy + 0.4, sz + bzOff], [sx + k * 0.42, sy + 0.72, sz + bzOff], 0.03, [0.26, 0.52, 0.24], 6, 0.015);
      g.sphere([sx + k * 0.42, sy + 0.76, sz + bzOff], [0.14, 0.08, 0.11], [0.34, 0.63, 0.28], 8, 6);
    }
  }

  // 5) THARPARKAR GAUSHALA WATER TROUGH & Fodder Rack (left-front)
  const hx = -3.3, hz = 1.1, hy = terrainHeight(hx, hz);
  g.box(hx + 1.35, hy + 0.25, hz + 0.75, 1.35, 0.44, 0.62, [0.58, 0.53, 0.44]); // stone trough
  g.box(hx + 1.35, hy + 0.45, hz + 0.75, 1.18, 0.06, 0.46, [0.28, 0.56, 0.68]); // clean water surface
  g.cylinder([hx - 1.65, hy, hz - 0.8], [hx - 1.65, hy + 0.6, hz - 0.8], 0.55, [0.85, 0.72, 0.35], 14, 0.42); // golden fodder bale

  // Stone pathway stepping stones
  for (let i = 0; i < 14; i++) {
    const z = -2.2 + i * 0.74;
    const x = Math.sin(z * 0.22) * 0.7;
    g.sphere([x, terrainHeight(x, z) + 0.03, z], [0.34, 0.05, 0.42], [0.64, 0.57, 0.44], 8, 5);
  }

  // Neem & Khejri shade trees framing the farm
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
  tree(-10.5, 6.2, 1.15);

  // Wooden perimeter fence & lush grass tufts
  for (let i = 0; i < 14; i++) {
    const x = -11.5 + i * 1.85;
    const y = terrainHeight(x, 7.2);
    g.cylinder([x, y, 7.2], [x, y + 0.72, 7.2], 0.055, [0.4, 0.29, 0.18], 7, 0.045);
    if (i < 13) {
      const nx2 = x + 1.85;
      const ny2 = terrainHeight(nx2, 7.2);
      g.cylinder([x, y + 0.48, 7.2], [nx2, ny2 + 0.48, 7.2], 0.034, [0.5, 0.38, 0.24], 6);
    }
  }
  for (let i = 0; i < 210; i++) {
    const x = -16 + ((i * 37) % 320) / 10;
    const z = -9 + ((i * 53) % 190) / 10;
    const y = terrainHeight(x, z);
    const h = 0.14 + (i % 5) * 0.055;
    g.cylinder([x, y, z], [x + Math.sin(i) * 0.08, y + h, z + Math.cos(i) * 0.08], 0.02, [0.34, 0.48, 0.22], 5, 0.004);
  }

  return new Float32Array(g.data);
}

// Articulated Tharparkar Cow Body & Moving Head/Tail builders
function buildCowBody(scale = 1): Float32Array {
  const g = new Geometry();
  g.sphere([0, 0.91 * scale, 0], [0.92 * scale, 0.56 * scale, 0.46 * scale], [0.89, 0.86, 0.77], 18, 12); // barrel
  g.sphere([-0.32 * scale, 1.28 * scale, 0], [0.38 * scale, 0.48 * scale, 0.36 * scale], [0.88, 0.85, 0.75], 16, 10); // Tharparkar hump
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
  g.sphere([0.16 * scale, 0, 0], [0.3 * scale, 0.34 * scale, 0.28 * scale], [0.88, 0.85, 0.76], 16, 10); // skull
  g.sphere([0.38 * scale, -0.18 * scale, 0], [0.22 * scale, 0.14 * scale, 0.2 * scale], [0.48, 0.34, 0.25], 12, 8); // muzzle
  g.sphere([0.18 * scale, -0.02 * scale, -0.27 * scale], [0.22 * scale, 0.1 * scale, 0.1 * scale], [0.83, 0.78, 0.68], 10, 7); // L ear
  g.sphere([0.18 * scale, -0.02 * scale, 0.27 * scale], [0.22 * scale, 0.1 * scale, 0.1 * scale], [0.83, 0.78, 0.68], 10, 7); // R ear
  g.sphere([0.24 * scale, 0.08 * scale, -0.11 * scale], [0.045 * scale, 0.048 * scale, 0.04 * scale], [0.08, 0.08, 0.07], 8, 6); // L eye
  g.sphere([0.24 * scale, 0.08 * scale, 0.11 * scale], [0.045 * scale, 0.048 * scale, 0.04 * scale], [0.08, 0.08, 0.07], 8, 6); // R eye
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

function buildBilonaChurner(): Float32Array {
  const g = new Geometry();
  g.cylinder([0, -0.45, 0], [0, 0.88, 0], 0.045, [0.52, 0.34, 0.17], 10); // wooden shaft
  g.box(0, -0.42, 0, 0.34, 0.08, 0.08, [0.58, 0.39, 0.2]); // churn paddle cross A
  g.box(0, -0.42, 0, 0.08, 0.08, 0.34, [0.58, 0.39, 0.2]); // churn paddle cross B
  g.cylinder([-0.14, 0.72, 0], [0.14, 0.72, 0], 0.032, [0.85, 0.68, 0.34], 8); // handle crossbar
  return new Float32Array(g.data);
}

function buildFloatingOrb(color: C3, radius: number): Float32Array {
  const g = new Geometry();
  g.sphere([0, 0, 0], [radius, radius * 1.15, radius], color, 10, 8);
  return new Float32Array(g.data);
}

function buildButterflies(): Float32Array {
  const g = new Geometry();
  g.quad([0, 0, 0], [0.12, 0.07, -0.06], [0.11, 0.05, 0.08], [0, 0, 0.02], [0.95, 0.75, 0.28]);
  g.quad([0, 0, 0], [-0.12, 0.07, -0.06], [-0.11, 0.05, 0.08], [0, 0, 0.02], [0.95, 0.75, 0.28]);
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

  const vertexSource = `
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
    }`;

  const fragmentSource = `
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
      // Warm glow from the Bilona chulha hearth and Bhunga doorway lantern
      float dHearth = length(vWorldPos - vec3(0.55, 0.55, -1.95));
      float dBhunga = length(vWorldPos - vec3(-4.35, 1.15, -1.95));
      float hearthGlow = exp(-dHearth * 0.68) * (0.45 + 0.55 * uLantern);
      float bhungaGlow = exp(-dBhunga * 0.55) * uLantern;
      vec3 lit = vColor * (uAmbient + 0.62 * diffuse * uSunColor + 0.16 * bounce)
        + uSunColor * 0.11 * rim
        + vec3(1.0, 0.58, 0.2) * (hearthGlow * 0.55 + bhungaGlow * 0.45);
      gl_FragColor = vec4(mix(lit, uSkyHaze, smoothstep(0.45, 0.99, vFog) * 0.58), 1.0);
    }`;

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

  const vs = compile(gl.VERTEX_SHADER, vertexSource);
  const fs = compile(gl.FRAGMENT_SHADER, fragmentSource);
  if (!vs || !fs) throw new Error("Unable to compile WebGL shaders");
  const program = gl.createProgram();
  if (!program) throw new Error("Unable to create WebGL program");
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) || "WebGL program link failed");
  }
  gl.useProgram(program);

  const createMesh = (data: Float32Array) => {
    const buffer = gl.createBuffer();
    if (!buffer) throw new Error("Unable to allocate WebGL buffer");
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return { buffer, count: data.length / 9 };
  };

  const staticWorld = createMesh(buildStaticWorld());
  const cowBodyBig = createMesh(buildCowBody(1.0));
  const cowHeadBig = createMesh(buildCowHead(1.0));
  const cowTailBig = createMesh(buildCowTail(1.0));
  const cowBodyCalf = createMesh(buildCowBody(0.68));
  const cowHeadCalf = createMesh(buildCowHead(0.68));
  const cowTailCalf = createMesh(buildCowTail(0.68));
  const churnerMesh = createMesh(buildBilonaChurner());
  const smokeMesh = createMesh(buildFloatingOrb([0.92, 0.9, 0.84], 0.085));
  const fireflyMesh = createMesh(buildFloatingOrb([1.0, 0.86, 0.42], 0.05));
  const sunOrbMesh = createMesh(buildFloatingOrb([1.0, 0.91, 0.62], 1.15));
  const moonOrbMesh = createMesh(buildFloatingOrb([0.92, 0.96, 1.0], 0.85));
  const butterflyMesh = createMesh(buildButterflies());
  const plinthMesh = createMesh(buildProductPlinth(kind));

  const meshesToFree = [
    staticWorld, cowBodyBig, cowHeadBig, cowTailBig,
    cowBodyCalf, cowHeadCalf, cowTailCalf,
    churnerMesh, smokeMesh, fireflyMesh, sunOrbMesh, moonOrbMesh, butterflyMesh, plinthMesh,
  ];

  const aPos = gl.getAttribLocation(program, "aPosition");
  const aNorm = gl.getAttribLocation(program, "aNormal");
  const aCol = gl.getAttribLocation(program, "aColor");
  const uViewProj = gl.getUniformLocation(program, "uViewProj");
  const uModel = gl.getUniformLocation(program, "uModel");
  const uTime = gl.getUniformLocation(program, "uTime");
  const uSway = gl.getUniformLocation(program, "uSway");
  const uSunDir = gl.getUniformLocation(program, "uSunDir");
  const uSunColor = gl.getUniformLocation(program, "uSunColor");
  const uSkyHaze = gl.getUniformLocation(program, "uSkyHaze");
  const uAmbient = gl.getUniformLocation(program, "uAmbient");
  const uLantern = gl.getUniformLocation(program, "uLantern");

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

  const initCam = ACTIVITY_CAMERAS.overview;
  let yaw = initCam.yaw, pitch = initCam.pitch, radius = initCam.radius;
  let targetYaw = yaw, targetPitch = pitch, targetRadius = radius;
  const focus: V3 = [...initCam.target];
  const targetFocus: V3 = [...initCam.target];
  let atmosphere: FarmAtmosphere = "morning";
  let autoTour = false;
  let tourIndex = 0;
  let tourElapsed = 0;
  const tourOrder: FarmActivityId[] = ["herd", "bilona", "biogas", "soil", "bhunga", "overview"];

  const schedule = () => {
    if (!disposed && visible && pageVisible && !frame) {
      frame = requestAnimationFrame(draw);
    }
  };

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
    targetRadius = Math.max(4.6, Math.min(18.5, targetRadius + e.deltaY * 0.008));
    schedule();
  };

  const keyDown = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 0.22 : 0.12;
    if (event.key === "ArrowLeft") targetYaw -= step;
    else if (event.key === "ArrowRight") targetYaw += step;
    else if (event.key === "ArrowUp") targetPitch = Math.max(0.06, targetPitch - step * 0.65);
    else if (event.key === "ArrowDown") targetPitch = Math.min(0.68, targetPitch + step * 0.65);
    else if (event.key === "+" || event.key === "=") targetRadius = Math.max(4.6, targetRadius - 0.8);
    else if (event.key === "-") targetRadius = Math.min(18.5, targetRadius + 0.8);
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
      if (tourElapsed > 5.5) {
        tourElapsed = 0;
        tourIndex = (tourIndex + 1) % tourOrder.length;
        applyPreset(tourOrder[tourIndex]);
      }
      targetYaw += elapsed * 0.1;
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
    const projection = perspective(Math.PI / 3.2, canvas.width / Math.max(1, canvas.height), 0.1, 110);
    const vp = multiply(projection, view);

    // Atmosphere parameters
    const isNight = atmosphere === "night";
    const isGolden = atmosphere === "golden";
    if (isNight) {
      gl.clearColor(0.07, 0.12, 0.18, 1);
      gl.uniform3f(uSunDir, 0.35, 0.72, 0.45);
      gl.uniform3f(uSunColor, 0.45, 0.58, 0.85);
      gl.uniform3f(uSkyHaze, 0.09, 0.16, 0.24);
      gl.uniform1f(uAmbient, 0.28);
      gl.uniform1f(uLantern, 1.0);
    } else if (isGolden) {
      gl.clearColor(0.68, 0.48, 0.3, 1);
      gl.uniform3f(uSunDir, -0.78, 0.42, 0.32);
      gl.uniform3f(uSunColor, 1.0, 0.76, 0.44);
      gl.uniform3f(uSkyHaze, 0.74, 0.56, 0.38);
      gl.uniform1f(uAmbient, 0.42);
      gl.uniform1f(uLantern, 0.65);
    } else {
      gl.clearColor(0.32, 0.45, 0.38, 1);
      gl.uniform3f(uSunDir, -0.45, 0.84, 0.35);
      gl.uniform3f(uSunColor, 1.0, 0.94, 0.82);
      gl.uniform3f(uSkyHaze, 0.44, 0.55, 0.47);
      gl.uniform1f(uAmbient, 0.48);
      gl.uniform1f(uLantern, 0.15);
    }

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(uViewProj, false, vp);
    gl.uniform1f(uTime, t);

    // 1. Sky orb (Sun in morning/golden, glowing Moon at night) + static farm terrain
    if (isNight) {
      bindAndDraw(moonOrbMesh, translate(5.2, 8.6, -15.5));
    } else if (isGolden) {
      bindAndDraw(sunOrbMesh, translate(-8.5, 5.2, -14.5));
    } else {
      bindAndDraw(sunOrbMesh, translate(-7.5, 8.8, -15.0));
    }
    bindAndDraw(staticWorld, identity(), true);

    // 2. Product Showcase Plinth (gently rotating product on courtyard display)
    const plinthX = 1.9, plinthZ = 2.0, plinthY = terrainHeight(plinthX, plinthZ);
    bindAndDraw(plinthMesh, multiply(translate(plinthX, plinthY, plinthZ), rotateY(t * 0.45)), false);

    // 3. Articulated Grazing Tharparkar Cows (Mother cow, Grazing cow, Calf)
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
      // Grazing head nod
      const grazeAngle = -0.32 + Math.sin(t * 1.6 + c.phase) * 0.14;
      const headMat = multiply(
        bodyMat,
        multiply(translate(0.62 * s, 1.05 * s, 0), rotateZ(grazeAngle))
      );
      bindAndDraw(c.calf ? cowHeadCalf : cowHeadBig, headMat);
      // Swishing tail
      const tailMat = multiply(
        bodyMat,
        multiply(translate(-0.85 * s, 0.98 * s, 0), rotateY(Math.sin(t * 3.1 + c.phase) * 0.28))
      );
      bindAndDraw(c.calf ? cowTailCalf : cowTailBig, tailMat);
    }

    // 4. Live Bilona Wooden Mathani Churner (oscillating back & forth inside the clay pot)
    const bx = -0.65, bz = -2.0, by = terrainHeight(bx, bz);
    const churnSpin = Math.sin(t * 3.2) * 1.35;
    const churnBob = Math.sin(t * 6.4) * 0.04;
    bindAndDraw(
      churnerMesh,
      multiply(translate(bx, by + 1.06 + churnBob, bz), rotateY(churnSpin))
    );

    // 5. Rising Dhoop Smoke & Bilona Hearth Steam Particles
    for (let i = 0; i < 6; i++) {
      const cycle = ((t * 0.45 + i * 0.17) % 1);
      // Dhoop smoke over drying table
      const dx = 5.85 + Math.sin(t * 1.8 + i) * 0.12;
      const dz = -2.05 + Math.cos(t * 1.5 + i) * 0.08;
      const dy = terrainHeight(5.85, -2.05) + 0.95 + cycle * 1.35;
      bindAndDraw(smokeMesh, translate(dx, dy, dz));

      // Bilona steam over slow-simmer handi
      const sx = 0.55 + Math.sin(t * 2.1 + i * 1.3) * 0.09;
      const sz = -1.95 + Math.cos(t * 1.9 + i) * 0.09;
      const sy = terrainHeight(0.55, -1.95) + 0.8 + cycle * 1.05;
      bindAndDraw(smokeMesh, translate(sx, sy, sz));
    }

    // 6. Butterflies (morning/golden) or Fireflies (night) orbiting the living soil & herd
    for (let i = 0; i < 7; i++) {
      const ang = t * (0.42 + (i % 3) * 0.12) + i * 0.9;
      const fx = 2.0 + Math.cos(ang) * (2.6 + (i % 2) * 1.4);
      const fz = 1.2 + Math.sin(ang * 1.2) * (2.2 + (i % 3) * 0.9);
      const fy = terrainHeight(fx, fz) + 1.15 + Math.sin(t * 2.4 + i) * 0.35;
      if (isNight) {
        bindAndDraw(fireflyMesh, translate(fx, fy, fz));
      } else {
        bindAndDraw(butterflyMesh, multiply(translate(fx, fy, fz), rotateY(-ang)));
      }
    }

    // Project clickable 3D hotspots to screen percentages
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
    zoomBy: (delta) => {
      targetRadius = Math.max(4.6, Math.min(18.5, targetRadius + delta));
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
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    },
  };
}
