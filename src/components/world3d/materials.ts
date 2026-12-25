"use client";

import * as THREE from "three";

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
  thatch: THREE.MeshStandardMaterial;
  teakWood: THREE.MeshStandardMaterial;
  darkTeak: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  compostSoil: THREE.MeshStandardMaterial;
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

  return {
    map: configureTexture(new THREE.CanvasTexture(ac), 1.5, 1.5, true),
    bumpMap: configureTexture(new THREE.CanvasTexture(bc), 1.5, 1.5, false),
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

  return {
    map: configureTexture(new THREE.CanvasTexture(ac), repeat, repeat, true),
    bumpMap: configureTexture(new THREE.CanvasTexture(bc), repeat, repeat, false),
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
  const thatch = createNoiseGrainSet(textureSize, [132, 94, 52], 34, true, 404, 3);
  const wood = createNoiseGrainSet(textureSize, [112, 74, 42], 24, true, 505, 2);
  const soil = createNoiseGrainSet(textureSize, [58, 42, 29], 28, false, 606, 2);
  const paving = createSandstoneSet(textureSize, "#b59164", "#7b6040", 707);
  const cowSkin = createNoiseGrainSet(textureSize, [232, 224, 206], 16, false, 808, 1);
  const terracottaSet = createNoiseGrainSet(textureSize, [168, 86, 52], 20, false, 909, 1);
  const plasterSet = createNoiseGrainSet(textureSize, [242, 234, 214], 12, false, 1010, 1);

  for (const set of [sand, sandCarved, mud, thatch, wood, soil, paving, cowSkin, terracottaSet, plasterSet]) {
    track(set.map);
    track(set.bumpMap);
  }

  const bannerTex = track(createGateBannerTexture());
  const loader = new THREE.TextureLoader();
  const logoTex = track(
    loader.load(
      "/images/lado-organics/Ladologo.png",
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
      bumpMap: sand.bumpMap,
      bumpScale: 0.045,
      roughness: 0.86,
      metalness: 0.04,
    })
  );
  const sandstoneCarved = track(
    new THREE.MeshStandardMaterial({
      map: sandCarved.map,
      bumpMap: sandCarved.bumpMap,
      bumpScale: 0.06,
      roughness: 0.82,
      metalness: 0.06,
    })
  );
  const limePlaster = track(
    new THREE.MeshStandardMaterial({
      map: plasterSet.map,
      bumpMap: plasterSet.bumpMap,
      bumpScale: 0.018,
      roughness: 0.78,
      metalness: 0.02,
    })
  );
  const bhungaMud = track(
    new THREE.MeshStandardMaterial({
      map: mud.map,
      bumpMap: mud.bumpMap,
      bumpScale: 0.055,
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  const thatchMat = track(
    new THREE.MeshStandardMaterial({
      map: thatch.map,
      bumpMap: thatch.bumpMap,
      bumpScale: 0.09,
      roughness: 0.96,
      metalness: 0.0,
    })
  );
  const teakWood = track(
    new THREE.MeshStandardMaterial({
      map: wood.map,
      bumpMap: wood.bumpMap,
      bumpScale: 0.032,
      roughness: 0.68,
      metalness: 0.05,
    })
  );
  const darkTeak = track(
    new THREE.MeshStandardMaterial({
      color: "#57361f",
      bumpMap: wood.bumpMap,
      bumpScale: 0.036,
      roughness: 0.64,
      metalness: 0.08,
    })
  );
  const brass = track(
    new THREE.MeshStandardMaterial({
      color: "#dfba5c",
      roughness: 0.24,
      metalness: 0.92,
      envMapIntensity: 1.35,
    })
  );
  const terracotta = track(
    new THREE.MeshStandardMaterial({
      map: terracottaSet.map,
      bumpMap: terracottaSet.bumpMap,
      bumpScale: 0.03,
      roughness: 0.84,
      metalness: 0.04,
    })
  );
  const compostSoil = track(
    new THREE.MeshStandardMaterial({
      map: soil.map,
      bumpMap: soil.bumpMap,
      bumpScale: 0.08,
      roughness: 0.98,
      metalness: 0.0,
    })
  );
  const biogasDome = track(
    new THREE.MeshStandardMaterial({
      color: "#2d6044",
      roughness: 0.36,
      metalness: 0.18,
      envMapIntensity: 0.9,
    })
  );
  const stonePaving = track(
    new THREE.MeshStandardMaterial({
      map: paving.map,
      bumpMap: paving.bumpMap,
      bumpScale: 0.04,
      roughness: 0.9,
      metalness: 0.03,
    })
  );
  const cowCoat = track(
    new THREE.MeshStandardMaterial({
      map: cowSkin.map,
      bumpMap: cowSkin.bumpMap,
      bumpScale: 0.012,
      roughness: 0.88,
      metalness: 0.0,
    })
  );
  const cowCalfCoat = track(
    new THREE.MeshStandardMaterial({
      color: "#f2ece0",
      map: cowSkin.map,
      roughness: 0.9,
      metalness: 0.0,
    })
  );
  const cowMuzzle = track(new THREE.MeshStandardMaterial({ color: "#6d4c3b", roughness: 0.55, metalness: 0.0 }));
  const cowHoof = track(new THREE.MeshStandardMaterial({ color: "#2c241d", roughness: 0.62, metalness: 0.05 }));
  const cowHorn = track(new THREE.MeshStandardMaterial({ color: "#b6a481", roughness: 0.48, metalness: 0.04 }));
  const peacockBlue = track(new THREE.MeshStandardMaterial({ color: "#124c94", roughness: 0.34, metalness: 0.42 }));
  const peacockEmerald = track(new THREE.MeshStandardMaterial({ color: "#168456", roughness: 0.32, metalness: 0.5 }));
  const leafDark = track(new THREE.MeshStandardMaterial({ color: "#27532a", roughness: 0.84, metalness: 0.0 }));
  const leafLight = track(new THREE.MeshStandardMaterial({ color: "#3d7434", roughness: 0.8, metalness: 0.0 }));
  const trunk = track(new THREE.MeshStandardMaterial({ color: "#4e3420", bumpMap: wood.bumpMap, bumpScale: 0.06, roughness: 0.94 }));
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
  const ivoryFrame = track(new THREE.MeshStandardMaterial({ color: "#fcf7eb", roughness: 0.6, metalness: 0.02 }));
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
    thatch: thatchMat,
    teakWood,
    darkTeak,
    brass,
    terracotta,
    compostSoil,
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
    gheeGlass,
    milkBottle,
    bannerTex,
    logoTex,
    dispose: () => {
      for (const item of disposables) item.dispose();
    },
  };
}
