"use client";

import * as THREE from "three";

/**
 * High-craft procedural CanvasTexture generators for Lado Organics 3D realism:
 * - Indigenous Tharparkar silver-white cattle coat (directional hair micro-relief)
 * - Rajasthani / Kutch Lippan & Mandana white-lime geometric frieze
 * - Layered sarkanda / bajra reed thatch roof bundles
 * - Tilled dark-loam furrowed crop soil
 * - Alpha-cutout golden wheat/bajra ears, mustard (sarson) sprays & tulsi/herb rosettes
 *
 * Zero external downloads; caller registers returned textures for GPU disposal.
 */

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function makeCanvas(w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

function toNormalCanvas(heightCanvas: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const size = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext("2d")!.getImageData(0, 0, size, h).data;
  const nc = document.createElement("canvas");
  nc.width = size;
  nc.height = h;
  const nctx = nc.getContext("2d")!;
  const out = nctx.createImageData(size, h);
  const sample = (x: number, y: number) =>
    src[(((y + h) % h) * size + ((x + size) % size)) * 4] / 255;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (sample(x + 1, y - 1) + 2 * sample(x + 1, y) + sample(x + 1, y + 1)
        - (sample(x - 1, y - 1) + 2 * sample(x - 1, y) + sample(x - 1, y + 1))) * strength;
      const dy = (sample(x - 1, y + 1) + 2 * sample(x, y + 1) + sample(x + 1, y + 1)
        - (sample(x - 1, y - 1) + 2 * sample(x, y - 1) + sample(x + 1, y - 1))) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      out.data[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      out.data[i + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      out.data[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      out.data[i + 3] = 255;
    }
  }
  nctx.putImageData(out, 0, 0);
  return nc;
}

function wrapTex(canvas: HTMLCanvasElement, rx: number, ry: number, srgb: boolean): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 4;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Indigenous Tharparkar coat: luminous pearl-ivory body with soft grey-silver shoulder/neck shading & fine directional hair strokes. */
export function createTharparkarCoatSet(size: number, seed: number, isCalf = false) {
  const rand = seededRand(seed);
  const [ac, actx] = makeCanvas(size);
  const [bc, bctx] = makeCanvas(size);

  const grad = actx.createLinearGradient(0, 0, 0, size);
  if (isCalf) {
    grad.addColorStop(0, "#e3dac8");
    grad.addColorStop(0.55, "#efe9dc");
    grad.addColorStop(1, "#d8ccb5");
  } else {
    // Subtle authentic Tharparkar silver-grey crest blending into warm pearl-ivory flanks (avoids clipped pure white)
    grad.addColorStop(0, "#bdb8ae");
    grad.addColorStop(0.3, "#ded8cc");
    grad.addColorStop(0.65, "#eae4d8");
    grad.addColorStop(1, "#cdc4b2");
  }
  actx.fillStyle = grad;
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#808080";
  bctx.fillRect(0, 0, size, size);

  // Soft natural skin mottling
  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = size * (0.06 + rand() * 0.14);
    const rg = actx.createRadialGradient(x, y, 0, x, y, r);
    const warm = rand() > 0.45;
    rg.addColorStop(0, warm ? "rgba(214,202,182,0.16)" : "rgba(182,178,170,0.16)");
    rg.addColorStop(1, "rgba(255,255,255,0)");
    actx.fillStyle = rg;
    actx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Fine directional hair-coat strokes
  const hairs = Math.floor(size * 7);
  actx.lineWidth = Math.max(1, size / 256);
  bctx.lineWidth = Math.max(1, size / 256);
  for (let i = 0; i < hairs; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = size * (0.025 + rand() * 0.045);
    const light = rand() > 0.42;
    actx.strokeStyle = light ? "rgba(255,252,244,0.28)" : "rgba(162,150,132,0.22)";
    actx.beginPath();
    actx.moveTo(x, y);
    actx.lineTo(x + (rand() - 0.5) * 4, y + len);
    actx.stroke();

    bctx.strokeStyle = light ? "rgba(175,175,175,0.45)" : "rgba(92,92,92,0.45)";
    bctx.beginPath();
    bctx.moveTo(x, y);
    bctx.lineTo(x + (rand() - 0.5) * 4, y + len);
    bctx.stroke();
  }

  return {
    map: wrapTex(ac, 1, 1, true),
    normalMap: wrapTex(toNormalCanvas(bc, 1.35), 1, 1, false),
  };
}

/** Authentic Rajasthani/Kutch Lippan & Mandana white-lime geometric frieze with mirror accents. */
export function createLippanFriezeTexture(size: number) {
  const [ac, actx] = makeCanvas(size * 2, Math.max(128, Math.floor(size * 0.5)));
  const w = ac.width;
  const h = ac.height;
  const [bc, bctx] = makeCanvas(w, h);

  actx.fillStyle = "#b5744a";
  actx.fillRect(0, 0, w, h);
  bctx.fillStyle = "#707070";
  bctx.fillRect(0, 0, w, h);

  // Subtle earthen plaster tooth
  const rand = seededRand(4411);
  for (let i = 0; i < w * 2; i++) {
    const x = rand() * w;
    const y = rand() * h;
    actx.fillStyle = rand() > 0.5 ? "rgba(255,235,205,0.12)" : "rgba(75,38,16,0.14)";
    actx.fillRect(x, y, 2, 2);
  }

  // Crisp white lime border rails
  const strokeWhite = (ctx: CanvasRenderingContext2D, lw: number) => {
    ctx.strokeStyle = "#faf3e4";
    ctx.lineWidth = lw;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  };
  strokeWhite(actx, Math.max(3, h * 0.045));
  strokeWhite(bctx, Math.max(3, h * 0.045));
  bctx.strokeStyle = "#e8e8e8";

  for (const ry of [h * 0.14, h * 0.86]) {
    actx.beginPath(); actx.moveTo(0, ry); actx.lineTo(w, ry); actx.stroke();
    bctx.beginPath(); bctx.moveTo(0, ry); bctx.lineTo(w, ry); bctx.stroke();
  }

  // Repeating diamond & lotus Mandana motif + reflective mirror dots
  const tiles = 8;
  const tw = w / tiles;
  const cy = h * 0.5;
  for (let i = 0; i < tiles; i++) {
    const cx = i * tw + tw * 0.5;
    const rx = tw * 0.34;
    const ry = h * 0.25;

    for (const ctx of [actx, bctx]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - ry);
      ctx.lineTo(cx + rx, cy);
      ctx.lineTo(cx, cy + ry);
      ctx.lineTo(cx - rx, cy);
      ctx.closePath();
      ctx.stroke();
      // Diagonal scalloped dots
      ctx.fillStyle = ctx === actx ? "#faf3e4" : "#ececec";
      for (const [ox, oy] of [[0, -ry * 0.52], [rx * 0.52, 0], [0, ry * 0.52], [-rx * 0.52, 0]]) {
        ctx.beginPath();
        ctx.arc(cx + ox, cy + oy, h * 0.025, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Center tiny mirror disc (abhla work) + clay bezel bump
    actx.fillStyle = "#e9e6d8";
    actx.beginPath();
    actx.arc(cx, cy, h * 0.06, 0, Math.PI * 2);
    actx.fill();
    actx.strokeStyle = "#faf3e4";
    actx.stroke();
    bctx.fillStyle = "#d8d8d8";
    bctx.beginPath();
    bctx.arc(cx, cy, h * 0.06, 0, Math.PI * 2);
    bctx.fill();
    bctx.strokeStyle = "#f2f2f2";
    bctx.stroke();

    // Small chevron flanking diamonds
    for (const side of [-1, 1]) {
      const mx = cx + side * tw * 0.5;
      actx.fillStyle = "#faf3e4";
      actx.beginPath();
      actx.moveTo(mx, cy - h * 0.08);
      actx.lineTo(mx + tw * 0.06, cy);
      actx.lineTo(mx, cy + h * 0.08);
      actx.lineTo(mx - tw * 0.06, cy);
      actx.closePath();
      actx.fill();
    }
  }

  return {
    map: wrapTex(ac, 5, 1, true),
    normalMap: wrapTex(toNormalCanvas(bc, 2.2), 5, 1, false),
  };
}

/** Layered golden-brown dry sarkanda/bajra reed thatch bundles with horizontal binding bands. */
export function createThatchReedSet(size: number) {
  const rand = seededRand(5522);
  const [ac, actx] = makeCanvas(size);
  const [bc, bctx] = makeCanvas(size);

  actx.fillStyle = "#7e5a32";
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#6c6c6c";
  bctx.fillRect(0, 0, size, size);

  // Horizontal overlapping reed tiers
  const tiers = 6;
  const tierH = size / tiers;
  for (let t = 0; t < tiers; t++) {
    const y0 = t * tierH;
    // Shadow line under tier lip
    actx.fillStyle = "rgba(38,24,10,0.45)";
    actx.fillRect(0, y0, size, Math.max(3, tierH * 0.14));
    bctx.fillStyle = "#2c2c2c";
    bctx.fillRect(0, y0, size, Math.max(3, tierH * 0.14));
    // Warm sunlit reed stalks
    for (let x = 0; x < size; x += 2) {
      const n = (rand() - 0.5) * 44;
      const r = Math.min(220, Math.max(78, 152 + n));
      const g = Math.min(182, Math.max(54, 112 + n * 0.8));
      const b = Math.min(108, Math.max(26, 60 + n * 0.55));
      actx.strokeStyle = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
      actx.lineWidth = 1.4 + rand() * 1.4;
      const sway = (rand() - 0.5) * 7;
      actx.beginPath();
      actx.moveTo(x, y0 + 2);
      actx.lineTo(x + sway, y0 + tierH + rand() * 4);
      actx.stroke();

      const bv = Math.round(135 + n * 1.9);
      bctx.strokeStyle = `rgb(${bv},${bv},${bv})`;
      bctx.lineWidth = 1.4;
      bctx.beginPath();
      bctx.moveTo(x, y0 + 2);
      bctx.lineTo(x + sway, y0 + tierH + rand() * 4);
      bctx.stroke();
    }
  }

  return {
    map: wrapTex(ac, 4, 2, true),
    normalMap: wrapTex(toNormalCanvas(bc, 2.8), 4, 2, false),
  };
}

/** Rich tilled dark-loam farm furrows for crop terraces. */
export function createFurrowSoilSet(size: number) {
  const rand = seededRand(6633);
  const [ac, actx] = makeCanvas(size);
  const [bc, bctx] = makeCanvas(size);

  const img = actx.createImageData(size, size);
  const bimg = bctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const furrow = Math.sin((x / size) * Math.PI * 10);
      const clod = (rand() - 0.5) * 26;
      const shade = furrow * 24 + clod;
      const i = (y * size + x) * 4;
      img.data[i] = Math.max(26, Math.min(118, 76 + shade));
      img.data[i + 1] = Math.max(18, Math.min(92, 55 + shade * 0.8));
      img.data[i + 2] = Math.max(12, Math.min(64, 34 + shade * 0.6));
      img.data[i + 3] = 255;
      const bv = Math.max(0, Math.min(255, 128 + furrow * 86 + clod * 1.4));
      bimg.data[i] = bv;
      bimg.data[i + 1] = bv;
      bimg.data[i + 2] = bv;
      bimg.data[i + 3] = 255;
    }
  }
  actx.putImageData(img, 0, 0);
  bctx.putImageData(bimg, 0, 0);

  return {
    map: wrapTex(ac, 2, 2, true),
    normalMap: wrapTex(toNormalCanvas(bc, 2.6), 2, 2, false),
  };
}

/** Alpha-cutout golden wheat / bajra stalk cluster sprite with plump grain heads & arched blades. */
export function createWheatSpriteTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 384);
  ctx.clearRect(0, 0, 256, 384);
  const rand = seededRand(7744);

  const stalks = [
    { x0: 82, x1: 52, top: 82, curve: -18 },
    { x0: 112, x1: 96, top: 44, curve: -10 },
    { x0: 132, x1: 138, top: 30, curve: 8 },
    { x0: 152, x1: 174, top: 56, curve: 16 },
    { x0: 174, x1: 204, top: 96, curve: 22 },
  ];

  // Lower arching green-gold blades
  for (const s of stalks) {
    for (const side of [-1, 1]) {
      ctx.strokeStyle = rand() > 0.45 ? "#7b8f38" : "#5e742b";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(s.x0, 355 - rand() * 55);
      ctx.quadraticCurveTo(s.x0 + side * 34, 240, s.x0 + side * (56 + rand() * 20), 212 + rand() * 24);
      ctx.stroke();
    }
  }

  // Main slender golden stems + plump kernel heads
  for (const s of stalks) {
    const grad = ctx.createLinearGradient(s.x0, 384, s.x1, s.top);
    grad.addColorStop(0, "#5c6d27");
    grad.addColorStop(0.55, "#b6983e");
    grad.addColorStop(1, "#e5bf5e");
    ctx.strokeStyle = grad;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(s.x0, 384);
    ctx.quadraticCurveTo(s.x0 + s.curve, 200, s.x1, s.top);
    ctx.stroke();

    // Wheat / Bajra grain spikelets
    const spikeLen = 78 + rand() * 22;
    for (let k = 0; k < 14; k++) {
      const f = k / 13;
      const gx = s.x1 + (s.x0 - s.x1) * (f * 0.22) + (k % 2 === 0 ? -9 : 9) * (1 - f * 0.35);
      const gy = s.top + f * spikeLen;
      ctx.fillStyle = k % 2 === 0 ? "#edd074" : "#c99b37";
      ctx.beginPath();
      ctx.ellipse(gx, gy, 9.5 * (1 - f * 0.22), 13 * (1 - f * 0.16), k % 2 === 0 ? -0.35 : 0.35, 0, Math.PI * 2);
      ctx.fill();
      // Fine golden awn bristles
      if (k < 6) {
        ctx.strokeStyle = "rgba(248,224,136,0.72)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(gx, gy - 8);
        ctx.lineTo(gx + (k % 2 === 0 ? -12 : 12), gy - 34);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Alpha-cutout Rajasthan yellow mustard (Sarson) branching blossom spray. */
export function createMustardSpriteTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 384);
  ctx.clearRect(0, 0, 256, 384);
  const rand = seededRand(8855);

  const branches = [
    { x0: 128, x1: 72, y1: 112 },
    { x0: 128, x1: 126, y1: 48 },
    { x0: 128, x1: 184, y1: 102 },
    { x0: 128, x1: 56, y1: 196 },
    { x0: 128, x1: 204, y1: 186 },
  ];

  // Broad lower green mustard leaves
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const lx = 128 + side * (28 + rand() * 34);
    const ly = 328 - i * 24;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(side * (0.45 + rand() * 0.45));
    ctx.fillStyle = i % 2 === 0 ? "#2f6b28" : "#3f8131";
    ctx.beginPath();
    ctx.ellipse(0, 0, 40, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Green branching stems + bright sunlit four-petal yellow blossom clusters
  for (const b of branches) {
    ctx.strokeStyle = "#3f7529";
    ctx.lineWidth = 6.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(b.x0, 380);
    ctx.quadraticCurveTo((b.x0 + b.x1) * 0.5, (380 + b.y1) * 0.45, b.x1, b.y1);
    ctx.stroke();

    for (let f = 0; f < 13; f++) {
      const fx = b.x1 + (rand() - 0.5) * 66;
      const fy = b.y1 + (rand() - 0.35) * 76;
      const r = 8 + rand() * 7;
      const palette = ["#ffd92e", "#f7be16", "#ffe566", "#e8a80c"];
      ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
      for (let p = 0; p < 4; p++) {
        const a = (p * Math.PI) / 2 + rand() * 0.3;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * r * 0.6, fy + Math.sin(a) * r * 0.6, r * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#b87408";
      ctx.beginPath();
      ctx.arc(fx, fy, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Alpha-cutout lush leafy Tulsi / organic herb rosette for vermicompost kitchen beds. */
export function createHerbSpriteTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  const rand = seededRand(9966);

  for (let i = 0; i < 16; i++) {
    const t = i / 16;
    const x0 = 128 + (rand() - 0.5) * 28;
    const ang = -Math.PI / 2 + (t - 0.5) * 2.05;
    const len = 82 + rand() * 98;
    const ex = x0 + Math.cos(ang) * len;
    const ey = 236 + Math.sin(ang) * len;

    ctx.strokeStyle = "#315f27";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x0, 248);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(ang + Math.PI / 2);
    ctx.fillStyle = i % 3 === 0 ? "#4c9638" : i % 3 === 1 ? "#36782a" : "#61ab43";
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.quadraticCurveTo(22, -4, 0, 24);
    ctx.quadraticCurveTo(-22, -4, 0, -24);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
