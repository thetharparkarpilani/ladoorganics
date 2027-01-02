"use client";

import * as THREE from "three";
import {
  createFurrowSoilSet,
  createHerbSpriteTexture,
  createLippanFriezeTexture,
  createMustardSpriteTexture,
  createTharparkarCoatSet,
  createThatchReedSet,
  createWheatSpriteTexture,
} from "./realism-textures";

/**
 * Procedural PBR Material & Texture Library for Lado Organics 3D Farm 2.0.
 * Generates seamless CanvasTexture sets (albedo, bump/height, roughness)
 * with zero external texture downloads and tracks every GPU object for clean disposal.
 */

export interface MaterialLibrary {
  sandstone: THREE.MeshStandardMaterial;
  sandstoneCarved: THREE.MeshStandardMaterial;
  limePlaster: THREE.MeshStandardMaterial;
  bhungaMud: THREE.MeshStandardMaterial;
  lippanFrieze: THREE.MeshStandardMaterial;
  thatch: THREE.MeshStandardMaterial;
  teakWood: THREE.MeshStandardMaterial;
  darkTeak: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  compostSoil: THREE.MeshStandardMaterial;
  furrowSoil: THREE.MeshStandardMaterial;
  biogasDome: THREE.MeshStandardMaterial;
  stonePaving: THREE.MeshStandardMaterial;
  cowCoat: THREE.MeshStandardMaterial;
  cowCalfCoat: THREE.MeshStandardMaterial;
  cowMuzzle: THREE.MeshStandardMaterial;
  cowHoof: THREE.MeshStandardMaterial;
  cowHorn: THREE.MeshStandardMaterial;
  peacockBlue: THREE.MeshStandardMaterial;
  peacockEmerald: THREE.MeshStandardMaterial;
  leafDark: THREE.MeshStandardMaterial;
  leafLight: THREE.MeshStandardMaterial;
  trunk: THREE.MeshStandardMaterial;
  fodder: THREE.MeshStandardMaterial;
  marigold: THREE.MeshStandardMaterial;
  saffronPetal: THREE.MeshStandardMaterial;
  saffronStigma: THREE.MeshStandardMaterial;
  kurta: THREE.MeshStandardMaterial;
  sashRed: THREE.MeshStandardMaterial;
  safaSaffron: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  flame: THREE.MeshBasicMaterial;
  lanternGlass: THREE.MeshStandardMaterial;
  ivoryFrame: THREE.MeshStandardMaterial;
  plinthSlate: THREE.MeshStandardMaterial;
  cowEye: THREE.MeshPhysicalMaterial;
  leafCluster: THREE.MeshStandardMaterial;
  leafClusterSunlit: THREE.MeshStandardMaterial;
  herbSprig: THREE.MeshStandardMaterial;
  wheatSpriteTex: THREE.CanvasTexture;
  mustardSpriteTex: THREE.CanvasTexture;
  herbSpriteTex: THREE.CanvasTexture;
  contactShadowTex: THREE.CanvasTexture;
  gheeGlass: THREE.MeshPhysicalMaterial;
  milkBottle: THREE.MeshPhysicalMaterial;
  bannerTex: THREE.CanvasTexture;
  logoTex: THREE.Texture;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  return [c, ctx];
}

function configureTexture(
  tex: THREE.CanvasTexture,
  repeatX: number,
  repeatY: number,
  isColor: boolean
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Convert a grayscale heightfield canvas into a true OpenGL tangent-space Normal Map
 * using a Sobel filter so directional sunlight catches mortar joints, chiselled pores,
 * wood grain, and straw mud plaster with physical micro-relief.
 */
function heightToNormalCanvas(heightCanvas: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const size = heightCanvas.width;
  const hctx = heightCanvas.getContext("2d")!;
  const src = hctx.getImageData(0, 0, size, size).data;

  const nc = document.createElement("canvas");
  nc.width = size;
  nc.height = size;
  const nctx = nc.getContext("2d")!;
  const out = nctx.createImageData(size, size);

  const sample = (x: number, y: number) => {
    const wx = (x + size) % size;
    const wy = (y + size) % size;
    return src[(wy * size + wx) * 4] / 255;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * size + x) * 4;
      out.data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      out.data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      out.data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      out.data[idx + 3] = 255;
    }
  }
  nctx.putImageData(out, 0, 0);
  return nc;
}

/** Derive a roughness map from height: recessed crevices stay rougher/matte, raised edges slightly smoother. */
function heightToRoughnessCanvas(
  heightCanvas: HTMLCanvasElement,
  minRough: number,
  maxRough: number
): HTMLCanvasElement {
  const size = heightCanvas.width;
  const src = heightCanvas.getContext("2d")!.getImageData(0, 0, size, size).data;
  const rc = document.createElement("canvas");
  rc.width = size;
  rc.height = size;
  const rctx = rc.getContext("2d")!;
  const out = rctx.createImageData(size, size);
  for (let i = 0; i < src.length; i += 4) {
    const h = src[i] / 255;
    const rough = maxRough - h * (maxRough - minRough);
    const v = Math.round(Math.max(0, Math.min(255, rough * 255)));
    out.data[i] = v;
    out.data[i + 1] = v;
    out.data[i + 2] = v;
    out.data[i + 3] = 255;
  }
  rctx.putImageData(out, 0, 0);
  return rc;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = makeCanvas(size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, "rgba(18, 13, 8, 0.52)");
  grad.addColorStop(0.45, "rgba(18, 13, 8, 0.28)");
  grad.addColorStop(0.78, "rgba(18, 13, 8, 0.08)");
  grad.addColorStop(1.0, "rgba(18, 13, 8, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Painted alpha-cutout neem / khejri leaf cluster sprig texture so trees read as
 * airy, organic branching canopies with sky filtering through real leaves.
 */
function createLeafClusterTexture(seed: number, sunlit: boolean): THREE.CanvasTexture {
  const size = 256;
  const rand = seededRand(seed);
  const [c, ctx] = makeCanvas(size);
  ctx.clearRect(0, 0, size, size);

  // Subtle branching twig backbone
  ctx.strokeStyle = "#4b3822";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.96);
  ctx.quadraticCurveTo(size * 0.48, size * 0.55, size * 0.52, size * 0.14);
  ctx.stroke();

  const leafCount = 46;
  for (let i = 0; i < leafCount; i++) {
    const t = i / leafCount;
    const angle = (rand() - 0.5) * Math.PI * 1.45;
    const dist = (0.14 + Math.pow(rand(), 0.72) * 0.34) * size;
    const cx = size * 0.5 + Math.cos(angle - Math.PI / 2) * dist * 1.08;
    const cy = size * 0.52 + Math.sin(angle - Math.PI / 2) * dist * 0.92;
    const len = size * (0.09 + rand() * 0.075);
    const wid = len * (0.34 + rand() * 0.14);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle + (rand() - 0.5) * 0.8);

    const gShift = Math.floor((rand() - 0.5) * 28 + (sunlit ? 22 : 0) + t * 14);
    const rCol = Math.max(24, Math.min(132, (sunlit ? 74 : 46) + Math.floor(gShift * 0.65)));
    const gCol = Math.max(68, Math.min(176, (sunlit ? 124 : 88) + gShift));
    const bCol = Math.max(24, Math.min(82, (sunlit ? 42 : 34) + Math.floor(gShift * 0.32)));
    ctx.fillStyle = `rgb(${rCol},${gCol},${bCol})`;

    ctx.beginPath();
    ctx.moveTo(0, -len * 0.5);
    ctx.quadraticCurveTo(wid, 0, 0, len * 0.5);
    ctx.quadraticCurveTo(-wid, 0, 0, -len * 0.5);
    ctx.closePath();
    ctx.fill();

    // Central vein highlight
    ctx.strokeStyle = `rgba(195,220,130,${sunlit ? 0.38 : 0.22})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -len * 0.4);
    ctx.lineTo(0, len * 0.42);
    ctx.stroke();

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createSandstoneSet(size: number, baseHex: string, mortarHex: string, seed: number) {
  const rand = seededRand(seed);
  const [ac, actx] = makeCanvas(size);
  const [bc, bctx] = makeCanvas(size);

  actx.fillStyle = baseHex;
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#c8c8c8";
  bctx.fillRect(0, 0, size, size);

  // Block courses
  const rows = 4;
  const rowH = size / rows;
  actx.strokeStyle = mortarHex;
  actx.lineWidth = Math.max(2, Math.floor(size / 128));
  bctx.strokeStyle = "#484848";
  bctx.lineWidth = Math.max(2, Math.floor(size / 128));

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const cols = 2;
    const colW = size / cols;
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let k = -1; k <= cols; k++) {
      const x = k * colW + offset;
      const shade = Math.floor((rand() - 0.5) * 18);
      actx.fillStyle = `rgba(${shade > 0 ? 255 : 60}, ${shade > 0 ? 235 : 40}, ${shade > 0 ? 195 : 20}, ${Math.abs(shade) / 110})`;
      actx.fillRect(x, y, colW, rowH);
      actx.strokeRect(x, y, colW, rowH);
      bctx.strokeRect(x, y, colW, rowH);
    }
  }

  // Chiselled desert sandstone pores & mineral flecks
  const grainCount = Math.floor(size * 6);
  for (let i = 0; i < grainCount; i++) {
    const gx = rand() * size;
    const gy = rand() * size;
    const gs = 1 + rand() * (size / 160);
    const bright = rand() > 0.5;
    actx.fillStyle = bright ? "rgba(255,244,218,0.16)" : "rgba(92,58,28,0.16)";
    actx.fillRect(gx, gy, gs, gs);
    bctx.fillStyle = bright ? "rgba(245,245,245,0.22)" : "rgba(70,70,70,0.25)";
    bctx.fillRect(gx, gy, gs, gs);
  }

  const normalCanvas = heightToNormalCanvas(bc, 2.35);
  const roughCanvas = heightToRoughnessCanvas(bc, 0.72, 0.96);

  return {
    map: configureTexture(new THREE.CanvasTexture(ac), 1.5, 1.5, true),
    normalMap: configureTexture(new THREE.CanvasTexture(normalCanvas), 1.5, 1.5, false),
    roughnessMap: configureTexture(new THREE.CanvasTexture(roughCanvas), 1.5, 1.5, false),
  };
}

function createNoiseGrainSet(
  size: number,
  baseRgb: [number, number, number],
  spread: number,
  streakVertical: boolean,
  seed: number,
  repeat = 2
) {
  const rand = seededRand(seed);
  const [ac, actx] = makeCanvas(size);
  const [bc, bctx] = makeCanvas(size);
  const img = actx.createImageData(size, size);
  const bimg = bctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const band = streakVertical ? 0 : Math.sin(y * 0.24) * 0.45 + Math.sin(y * 0.08) * 0.35;
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const vBand = streakVertical
        ? Math.sin(x * 0.35) * 0.5 + Math.sin(x * 1.15 + Math.sin(y * 0.05) * 2.0) * 0.35
        : band;
      const n = (rand() - 0.5) * 2;
      const delta = (n * 0.65 + vBand * 0.35) * spread;
      img.data[idx] = Math.max(0, Math.min(255, baseRgb[0] + delta));
      img.data[idx + 1] = Math.max(0, Math.min(255, baseRgb[1] + delta * 0.92));
      img.data[idx + 2] = Math.max(0, Math.min(255, baseRgb[2] + delta * 0.8));
      img.data[idx + 3] = 255;

      const b = Math.max(0, Math.min(255, 128 + delta * 1.8));
      bimg.data[idx] = b;
      bimg.data[idx + 1] = b;
      bimg.data[idx + 2] = b;
      bimg.data[idx + 3] = 255;
    }
  }
  actx.putImageData(img, 0, 0);
  bctx.putImageData(bimg, 0, 0);

  const normalCanvas = heightToNormalCanvas(bc, streakVertical ? 2.1 : 1.75);
  const roughCanvas = heightToRoughnessCanvas(bc, 0.68, 0.96);

  return {
    map: configureTexture(new THREE.CanvasTexture(ac), repeat, repeat, true),
    normalMap: configureTexture(new THREE.CanvasTexture(normalCanvas), repeat, repeat, false),
    roughnessMap: configureTexture(new THREE.CanvasTexture(roughCanvas), repeat, repeat, false),
  };
}

function createGateBannerTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 320;
  const ctx = c.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 1024, 320);
  grad.addColorStop(0, "#0b2416");
  grad.addColorStop(0.5, "#194329");
  grad.addColorStop(1, "#0b2416");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 320);

  // Subtle heritage filigree corner diamonds
  ctx.strokeStyle = "#e9c76b";
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 996, 292);
  ctx.lineWidth = 3;
  ctx.strokeRect(30, 30, 964, 260);

  ctx.fillStyle = "#fff4cb";
  ctx.textAlign = "center";
  ctx.font = "bold 88px Georgia, serif";
  ctx.fillText("LADO ORGANICS", 512, 148);

  ctx.fillStyle = "#e9c76b";
  ctx.font = "bold 36px Arial, sans-serif";
  ctx.fillText("LADO LOVE PURE  ·  PILANI, RAJASTHAN", 512, 234);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createMaterialLibrary(
  textureSize: number,
  onLogoLoaded?: () => void
): MaterialLibrary {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  const sand = createSandstoneSet(textureSize, "#d8a86b", "#966b3c", 101);
  const sandCarved = createSandstoneSet(textureSize, "#bc864c", "#744c26", 202);
  const mud = createNoiseGrainSet(textureSize, [196, 158, 114], 26, false, 303, 2);
  const lippan = createLippanFriezeTexture(textureSize);
  const thatch = createThatchReedSet(textureSize);
  const wood = createNoiseGrainSet(textureSize, [112, 74, 42], 24, true, 505, 2);
  const soil = createNoiseGrainSet(textureSize, [58, 42, 29], 28, false, 606, 2);
  const furrow = createFurrowSoilSet(textureSize);
  const paving = createSandstoneSet(textureSize, "#b59164", "#7b6040", 707);
  const cowSkin = createTharparkarCoatSet(textureSize, 808, false);
  const calfSkin = createTharparkarCoatSet(Math.max(128, Math.floor(textureSize * 0.5)), 819, true);
  const terracottaSet = createNoiseGrainSet(textureSize, [168, 86, 52], 20, false, 909, 1);
  const plasterSet = createNoiseGrainSet(textureSize, [242, 234, 214], 12, false, 1010, 1);

  const slate = createNoiseGrainSet(Math.max(128, Math.floor(textureSize * 0.5)), [28, 34, 30], 14, false, 1111, 1);

  for (const set of [sand, sandCarved, mud, wood, soil, paving, terracottaSet, plasterSet, slate]) {
    track(set.map);
    track(set.normalMap);
    track(set.roughnessMap);
  }
  for (const set of [lippan, thatch, furrow, cowSkin, calfSkin]) {
    track(set.map);
    track(set.normalMap);
  }

  const contactShadowTex = track(createContactShadowTexture());
  const leafTexDark = track(createLeafClusterTexture(1212, false));
  const leafTexLight = track(createLeafClusterTexture(1313, true));
  const wheatSpriteTex = track(createWheatSpriteTexture());
  const mustardSpriteTex = track(createMustardSpriteTexture());
  const herbSpriteTex = track(createHerbSpriteTexture());

  const bannerTex = track(createGateBannerTexture());
  const loader = new THREE.TextureLoader();
  const logoTex = track(
    loader.load(
      "/images/lado-organics/logo-schema.png",
      () => {
        logoTex.colorSpace = THREE.SRGBColorSpace;
        logoTex.anisotropy = 4;
        onLogoLoaded?.();
      },
      undefined,
      (err) => {
        console.warn("Unable to load Lado Organics logo texture for 3D scene:", err);
      }
    )
  );
  logoTex.colorSpace = THREE.SRGBColorSpace;

  const sandstone = track(
    new THREE.MeshStandardMaterial({
      map: sand.map,
      normalMap: sand.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: sand.roughnessMap,
      roughness: 0.92,
      metalness: 0.03,
    })
  );
  const sandstoneCarved = track(
    new THREE.MeshStandardMaterial({
      map: sandCarved.map,
      normalMap: sandCarved.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: sandCarved.roughnessMap,
      roughness: 0.88,
      metalness: 0.04,
    })
  );
  const limePlaster = track(
    new THREE.MeshStandardMaterial({
      map: plasterSet.map,
      normalMap: plasterSet.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: plasterSet.roughnessMap,
      roughness: 0.84,
      metalness: 0.01,
    })
  );
  const bhungaMud = track(
    new THREE.MeshStandardMaterial({
      map: mud.map,
      normalMap: mud.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: mud.roughnessMap,
      roughness: 0.96,
      metalness: 0.01,
    })
  );
  const lippanFrieze = track(
    new THREE.MeshStandardMaterial({
      map: lippan.map,
      normalMap: lippan.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughness: 0.84,
      metalness: 0.06,
      side: THREE.DoubleSide,
    })
  );
  const thatchMat = track(
    new THREE.MeshStandardMaterial({
      map: thatch.map,
      normalMap: thatch.normalMap,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughness: 0.96,
      metalness: 0.0,
    })
  );
  const teakWood = track(
    new THREE.MeshStandardMaterial({
      map: wood.map,
      normalMap: wood.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: wood.roughnessMap,
      roughness: 0.72,
      metalness: 0.04,
    })
  );
  const darkTeak = track(
    new THREE.MeshStandardMaterial({
      color: "#57361f",
      normalMap: wood.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: wood.roughnessMap,
      roughness: 0.66,
      metalness: 0.06,
    })
  );
  const brass = track(
    new THREE.MeshStandardMaterial({
      color: "#dfba5c",
      normalMap: plasterSet.normalMap,
      normalScale: new THREE.Vector2(0.14, 0.14),
      roughness: 0.24,
      metalness: 0.94,
      envMapIntensity: 1.45,
    })
  );
  const terracotta = track(
    new THREE.MeshStandardMaterial({
      map: terracottaSet.map,
      normalMap: terracottaSet.normalMap,
      normalScale: new THREE.Vector2(0.72, 0.72),
      roughnessMap: terracottaSet.roughnessMap,
      roughness: 0.86,
      metalness: 0.03,
    })
  );
  const compostSoil = track(
    new THREE.MeshStandardMaterial({
      map: soil.map,
      normalMap: soil.normalMap,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughnessMap: soil.roughnessMap,
      roughness: 0.98,
      metalness: 0.0,
    })
  );
  const furrowSoil = track(
    new THREE.MeshStandardMaterial({
      map: furrow.map,
      normalMap: furrow.normalMap,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughness: 0.98,
      metalness: 0.0,
    })
  );
  const biogasDome = track(
    new THREE.MeshStandardMaterial({
      color: "#2d6044",
      normalMap: plasterSet.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.36,
      metalness: 0.18,
      envMapIntensity: 0.95,
    })
  );
  const stonePaving = track(
    new THREE.MeshStandardMaterial({
      map: paving.map,
      normalMap: paving.normalMap,
      normalScale: new THREE.Vector2(0.88, 0.88),
      roughnessMap: paving.roughnessMap,
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  const cowCoat = track(
    new THREE.MeshStandardMaterial({
      map: cowSkin.map,
      normalMap: cowSkin.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.84,
      metalness: 0.0,
    })
  );
  const cowCalfCoat = track(
    new THREE.MeshStandardMaterial({
      map: calfSkin.map,
      normalMap: calfSkin.normalMap,
      normalScale: new THREE.Vector2(0.38, 0.38),
      roughness: 0.88,
      metalness: 0.0,
    })
  );
  const cowMuzzle = track(new THREE.MeshStandardMaterial({ color: "#6d4c3b", roughness: 0.42, metalness: 0.0 }));
  const cowHoof = track(new THREE.MeshStandardMaterial({ color: "#2c241d", roughness: 0.62, metalness: 0.05 }));
  const cowHorn = track(new THREE.MeshStandardMaterial({ color: "#b6a481", roughness: 0.44, metalness: 0.04 }));
  const cowEye = track(
    new THREE.MeshPhysicalMaterial({
      color: "#120e0b",
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.5,
    })
  );
  const peacockBlue = track(new THREE.MeshStandardMaterial({ color: "#124c94", roughness: 0.34, metalness: 0.42 }));
  const peacockEmerald = track(new THREE.MeshStandardMaterial({ color: "#168456", roughness: 0.32, metalness: 0.5 }));
  const leafDark = track(new THREE.MeshStandardMaterial({ color: "#27532a", roughness: 0.84, metalness: 0.0 }));
  const leafLight = track(new THREE.MeshStandardMaterial({ color: "#3d7434", roughness: 0.8, metalness: 0.0 }));
  const leafCluster = track(
    new THREE.MeshStandardMaterial({
      map: leafTexDark,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.78,
      metalness: 0.0,
    })
  );
  const leafClusterSunlit = track(
    new THREE.MeshStandardMaterial({
      map: leafTexLight,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0.0,
    })
  );
  const herbSprig = track(
    new THREE.MeshStandardMaterial({
      map: herbSpriteTex,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.76,
      metalness: 0.0,
    })
  );
  const trunk = track(
    new THREE.MeshStandardMaterial({
      color: "#4e3420",
      normalMap: wood.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: wood.roughnessMap,
      roughness: 0.94,
    })
  );
  const fodder = track(new THREE.MeshStandardMaterial({ color: "#d5b04d", roughness: 0.95 }));
  const marigold = track(new THREE.MeshStandardMaterial({ color: "#f39d1b", roughness: 0.72 }));
  const saffronPetal = track(new THREE.MeshStandardMaterial({ color: "#8f45b5", roughness: 0.65 }));
  const saffronStigma = track(new THREE.MeshStandardMaterial({ color: "#d8261e", roughness: 0.5 }));
  const kurta = track(new THREE.MeshStandardMaterial({ color: "#f7f1e3", roughness: 0.88 }));
  const sashRed = track(new THREE.MeshStandardMaterial({ color: "#bc3226", roughness: 0.8 }));
  const safaSaffron = track(new THREE.MeshStandardMaterial({ color: "#ee7420", roughness: 0.78 }));
  const skin = track(new THREE.MeshStandardMaterial({ color: "#c28c68", roughness: 0.72 }));
  const flame = track(new THREE.MeshBasicMaterial({ color: "#ffbd4a" }));
  const lanternGlass = track(
    new THREE.MeshStandardMaterial({
      color: "#ffd98a",
      emissive: "#ffaa33",
      emissiveIntensity: 1.5,
      roughness: 0.18,
      metalness: 0.1,
    })
  );
  const ivoryFrame = track(new THREE.MeshStandardMaterial({ color: "#fcf7eb", roughness: 0.56, metalness: 0.02 }));
  const plinthSlate = track(
    new THREE.MeshStandardMaterial({
      map: slate.map,
      normalMap: slate.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: slate.roughnessMap,
      roughness: 0.72,
      metalness: 0.08,
    })
  );
  const gheeGlass = track(
    new THREE.MeshPhysicalMaterial({
      color: "#e6a42b",
      roughness: 0.14,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      reflectivity: 0.9,
      envMapIntensity: 1.25,
    })
  );
  const milkBottle = track(
    new THREE.MeshPhysicalMaterial({
      color: "#f6f8f1",
      roughness: 0.16,
      metalness: 0.0,
      clearcoat: 0.85,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.15,
    })
  );

  return {
    sandstone,
    sandstoneCarved,
    limePlaster,
    bhungaMud,
    lippanFrieze,
    thatch: thatchMat,
    teakWood,
    darkTeak,
    brass,
    terracotta,
    compostSoil,
    furrowSoil,
    biogasDome,
    stonePaving,
    cowCoat,
    cowCalfCoat,
    cowMuzzle,
    cowHoof,
    cowHorn,
    peacockBlue,
    peacockEmerald,
    leafDark,
    leafLight,
    trunk,
    fodder,
    marigold,
    saffronPetal,
    saffronStigma,
    kurta,
    sashRed,
    safaSaffron,
    skin,
    flame,
    lanternGlass,
    ivoryFrame,
    plinthSlate,
    cowEye,
    leafCluster,
    leafClusterSunlit,
    herbSprig,
    wheatSpriteTex,
    mustardSpriteTex,
    herbSpriteTex,
    contactShadowTex,
    gheeGlass,
    milkBottle,
    bannerTex,
    logoTex,
    dispose: () => {
      for (const item of disposables) item.dispose();
    },
  };
}
