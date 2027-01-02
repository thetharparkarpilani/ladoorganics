"use client";

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { MaterialLibrary } from "./materials";
import { makeSeeded } from "./lado-three-builders";
import { buildTaperedCurve } from "./guide-builder";
import { terrainHeight, type ResolvedQuality } from "./types";

/**
 * High-detail ez-tree inspired botanical Neem (Azadirachta indica) grove builder.
 * Generates:
 *  - Procedural deeply furrowed Neem bark PBR texture (albedo + OpenGL Sobel normal)
 *  - True compound pinnate Neem leaf spray texture (curved rachis + 13 falcate leaflets,
 *    alpha-bleed RGB so linear mipmapping never produces dark card borders)
 *  - Recursive branching skeleton (flared roots -> curved trunk -> primary limbs -> secondary boughs)
 *    merged into 1 single bark draw call across ALL 10 trees!
 *  - InstancedMesh contact shadows (1 draw call, zero leaks)
 *  - Dense layered InstancedMesh foliage clusters anchored directly at branch tips
 *    with wind-wave GLSL sway shader (2 draw calls total -> 4 draw calls for the ENTIRE grove!)
 */

const LEAF_VERT = /* glsl */ `
uniform float uTime;
uniform float uWindStrength;
varying vec2 vUv;
varying float vTip;
varying float vFogDepth;
varying float vShade;

void main() {
  vUv = uv;
  vTip = clamp(uv.y, 0.0, 1.0);
  vec4 wp = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vShade = clamp(0.68 + 0.36 * (wp.y * 0.22), 0.62, 1.15);
  float phase = wp.x * 0.72 + wp.z * 0.58 + wp.y * 0.35;
  float gust = sin(uTime * 1.45 + phase) * 0.075 + cos(uTime * 2.4 + phase * 1.5) * 0.028;
  vec3 pos = position;
  pos.x += gust * uWindStrength * (0.25 + 0.75 * vTip);
  pos.z += sin(uTime * 1.1 + phase) * 0.045 * uWindStrength * vTip;
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(pos, 1.0);
  vFogDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const LEAF_FRAG = /* glsl */ `
precision mediump float;
uniform sampler2D uMap;
uniform vec3 uSunColor;
uniform vec3 uFogColor;
uniform float uAmbient;
uniform float uFogDensity;
varying vec2 vUv;
varying float vTip;
varying float vFogDepth;
varying float vShade;

void main() {
  vec4 tex = texture2D(uMap, vUv);
  if (tex.a < 0.42) discard;
  vec3 lit = mix(vec3(uAmbient * 0.78), uSunColor * 0.96, 0.42 + 0.22 * vTip);
  vec3 col = tex.rgb * lit * vShade;
  float ff = uFogDensity * vFogDepth;
  float fog = 1.0 - exp(-(ff * ff));
  gl_FragColor = vec4(mix(col, uFogColor, clamp(fog, 0.0, 0.82)), 1.0);
}
`;

function createNeemBarkSet(size: number) {
  const rand = makeSeeded(33445);
  const ac = document.createElement("canvas");
  ac.width = size;
  ac.height = size;
  const actx = ac.getContext("2d")!;
  const bc = document.createElement("canvas");
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext("2d")!;

  const aImg = actx.createImageData(size, size);
  const bImg = bctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Deep vertical interlocking bark plates characteristic of mature Neem trees
      const nx = x / size;
      const ny = y / size;
      const warp = Math.sin(ny * Math.PI * 6) * 0.06 + Math.cos(nx * Math.PI * 10 + ny * 4) * 0.03;
      const ridge =
        Math.sin((nx + warp) * Math.PI * 18) * 0.52 +
        Math.sin((nx - warp * 0.5) * Math.PI * 34) * 0.24 +
        Math.cos(ny * Math.PI * 12) * 0.14;
      const grain = (rand() - 0.5) * 0.22;
      const h = Math.max(0, Math.min(1, 0.5 + (ridge + grain) * 0.48));
      const idx = (y * size + x) * 4;
      // Rich grey-brown weathered Neem bark
      aImg.data[idx] = Math.round(52 + h * 58);
      aImg.data[idx + 1] = Math.round(38 + h * 46);
      aImg.data[idx + 2] = Math.round(28 + h * 34);
      aImg.data[idx + 3] = 255;

      const bv = Math.round(h * 255);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }
  actx.putImageData(aImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);

  // Sobel normal map
  const src = bImg.data;
  const nc = document.createElement("canvas");
  nc.width = size;
  nc.height = size;
  const nctx = nc.getContext("2d")!;
  const out = nctx.createImageData(size, size);
  const sample = (sx: number, sy: number) => src[(((sy + size) % size) * size + ((sx + size) % size)) * 4] / 255;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (sample(x + 1, y - 1) + 2 * sample(x + 1, y) + sample(x + 1, y + 1) - (sample(x - 1, y - 1) + 2 * sample(x - 1, y) + sample(x - 1, y + 1))) * 3.0;
      const dy = (sample(x - 1, y + 1) + 2 * sample(x, y + 1) + sample(x + 1, y + 1) - (sample(x - 1, y - 1) + 2 * sample(x, y - 1) + sample(x + 1, y - 1))) * 3.0;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      out.data[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      out.data[i + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255);
      out.data[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      out.data[i + 3] = 255;
    }
  }
  nctx.putImageData(out, 0, 0);

  const map = new THREE.CanvasTexture(ac);
  const normalMap = new THREE.CanvasTexture(nc);
  for (const t of [map, normalMap]) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1.5, 3.0);
    t.anisotropy = 4;
  }
  map.colorSpace = THREE.SRGBColorSpace;
  normalMap.colorSpace = THREE.NoColorSpace;
  return { map, normalMap };
}

/**
 * True compound pinnate Neem (Azadirachta indica) leaf spray texture:
 * Central curving woody twig bearing 3 diverging curved stems each holding 11–13
 * narrow falcate (sickle-shaped) serrated leaflets — flooded alpha RGB kills halo fringes.
 */
function createPinnateNeemSprayTexture(seed: number, sunlit: boolean): THREE.CanvasTexture {
  const size = 256;
  const rand = makeSeeded(seed);
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);

  const drawLeaflet = (x: number, y: number, ang: number, len: number, wid: number, toneShift: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    const r = Math.min(130, Math.max(22, (sunlit ? 68 : 40) + toneShift));
    const g = Math.min(176, Math.max(66, (sunlit ? 122 : 88) + toneShift));
    const b = Math.min(76, Math.max(20, (sunlit ? 38 : 28) + Math.floor(toneShift * 0.45)));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(wid * 1.15, -len * 0.42, wid * 0.22, -len);
    ctx.quadraticCurveTo(-wid * 0.72, -len * 0.48, 0, 0);
    ctx.closePath();
    ctx.fill();

    // Fine pale midrib
    ctx.strokeStyle = `rgba(182,216,120,${sunlit ? 0.42 : 0.24})`;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(wid * 0.14, -len * 0.88);
    ctx.stroke();
    ctx.restore();
  };

  // Three diverging curved pinnate fronds from the twig base
  const fronds = [
    { x0: 128, y0: 244, x1: 60, y1: 58, cx: 88, cy: 146, pairs: 6 },
    { x0: 128, y0: 244, x1: 128, y1: 18, cx: 122, cy: 130, pairs: 7 },
    { x0: 128, y0: 244, x1: 196, y1: 64, cx: 168, cy: 152, pairs: 6 },
  ];

  for (const fr of fronds) {
    ctx.strokeStyle = "#4c3b22";
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(fr.x0, fr.y0);
    ctx.quadraticCurveTo(fr.cx, fr.cy, fr.x1, fr.y1);
    ctx.stroke();

    for (let k = 1; k <= fr.pairs; k++) {
      const t = k / (fr.pairs + 0.5);
      const it = 1 - t;
      const px = it * it * fr.x0 + 2 * it * t * fr.cx + t * t * fr.x1;
      const py = it * it * fr.y0 + 2 * it * t * fr.cy + t * t * fr.y1;
      const dx = 2 * it * (fr.cx - fr.x0) + 2 * t * (fr.x1 - fr.cx);
      const dy = 2 * it * (fr.cy - fr.y0) + 2 * t * (fr.y1 - fr.cy);
      const stemAng = Math.atan2(dx, -dy);
      const len = (36 - t * 14) * (0.85 + rand() * 0.3);
      const wid = len * 0.28;
      drawLeaflet(px, py, stemAng - 1.05 + (rand() - 0.5) * 0.18, len, wid, Math.floor((rand() - 0.45) * 28 + t * 14));
      drawLeaflet(px, py, stemAng + 1.05 + (rand() - 0.5) * 0.18, len, wid, Math.floor((rand() - 0.45) * 28 + t * 14));
    }
    // Terminal leaflet
    drawLeaflet(fr.x1, fr.y1, Math.atan2(fr.x1 - fr.cx, fr.cy - fr.y1), 28, 8, sunlit ? 22 : 10);
  }

  // Zero-alpha RGB bleed pass kills dark bilinear fringes on GPU mipmaps
  const id = ctx.getImageData(0, 0, size, size);
  const d = id.data;
  const fillR = sunlit ? 68 : 44;
  const fillG = sunlit ? 114 : 86;
  const fillB = sunlit ? 38 : 30;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) {
      d[i] = fillR;
      d[i + 1] = fillG;
      d[i + 2] = fillB;
    }
  }
  ctx.putImageData(id, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export interface GroveResult {
  group: THREE.Group;
  leafMaterials: THREE.ShaderMaterial[];
  dispose: () => void;
}

/**
 * Builds the entire grove of recursive multi-level branching Neem trees
 * with twig-tip InstancedMesh compound pinnate foliage (only 2 canopy draw calls across ALL 10 trees!).
 */
export function buildNeemGrove(
  mats: MaterialLibrary,
  treeCoords: Array<[number, number, number]>,
  quality: ResolvedQuality
): GroveResult {
  const group = new THREE.Group();
  const rand = makeSeeded(70713);
  const localGeos: THREE.BufferGeometry[] = [];
  const localTexs: THREE.Texture[] = [];
  const localMats: THREE.Material[] = [];

  const barkTexSize = quality === "high" ? 256 : 128;
  const barkSet = createNeemBarkSet(barkTexSize);
  const leafDarkTex = createPinnateNeemSprayTexture(5101, false);
  const leafSunTex = createPinnateNeemSprayTexture(5202, true);
  localTexs.push(barkSet.map, barkSet.normalMap, leafDarkTex, leafSunTex);

  const barkMat = new THREE.MeshStandardMaterial({
    map: barkSet.map,
    normalMap: barkSet.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughness: 0.94,
    metalness: 0.01,
  });
  localMats.push(barkMat);

  const makeLeafMat = (tex: THREE.CanvasTexture) => {
    const m = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uWindStrength: { value: 1.0 },
        uMap: { value: tex },
        uSunColor: { value: new THREE.Color("#fff4dd") },
        uFogColor: { value: new THREE.Color("#9ebaa7") },
        uAmbient: { value: 0.72 },
        uFogDensity: { value: 0.017 },
      },
      vertexShader: LEAF_VERT,
      fragmentShader: LEAF_FRAG,
    });
    localMats.push(m);
    return m;
  };
  const leafDarkMat = makeLeafMat(leafDarkTex);
  const leafSunMat = makeLeafMat(leafSunTex);

  const darkMatrices: THREE.Matrix4[] = [];
  const sunMatrices: THREE.Matrix4[] = [];
  const shadowMatrices: THREE.Matrix4[] = [];
  const barkGeos: THREE.BufferGeometry[] = [];
  const dummy = new THREE.Object3D();

  const twigsPerBough = quality === "high" ? 3 : 2;
  const cardsPerTip = quality === "high" ? 6 : quality === "medium" ? 5 : 4;

  const pushSprayCluster = (tipWorld: THREE.Vector3, scale: number, outwardDir: THREE.Vector3) => {
    for (let c = 0; c < cardsPerTip; c++) {
      const yaw = (c / cardsPerTip) * Math.PI * 2 + rand() * 0.6;
      const spread = (0.14 + rand() * 0.34) * scale;
      dummy.position.set(
        tipWorld.x + Math.cos(yaw) * spread + outwardDir.x * 0.12 * scale,
        tipWorld.y + (rand() - 0.35) * 0.38 * scale,
        tipWorld.z + Math.sin(yaw) * spread + outwardDir.z * 0.12 * scale
      );
      dummy.rotation.set(
        0.35 + (rand() - 0.5) * 1.1,
        yaw + (rand() - 0.5) * 0.8,
        (rand() - 0.5) * 0.9
      );
      const s = (0.62 + rand() * 0.42) * scale;
      dummy.scale.set(s, s * (0.9 + rand() * 0.25), s);
      dummy.updateMatrix();
      if (dummy.position.y > tipWorld.y + 0.02 * scale || rand() > 0.46) {
        sunMatrices.push(dummy.matrix.clone());
      } else {
        darkMatrices.push(dummy.matrix.clone());
      }
    }
  };

  for (let ti = 0; ti < treeCoords.length; ti++) {
    const [tx, tz, scale] = treeCoords[ti];
    const ty = terrainHeight(tx, tz);
    const origin = new THREE.Vector3(tx, ty, tz);

    dummy.position.set(tx, ty + 0.018, tz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1.9 * scale, 1, 1.8 * scale);
    dummy.updateMatrix();
    shadowMatrices.push(dummy.matrix.clone());

    // Flared root buttresses anchoring trunk into Pilani earth
    for (let r = 0; r < 5; r++) {
      const a = (r / 5) * Math.PI * 2 + rand() * 0.4;
      const rc = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(a) * 0.08 * scale, 0.32 * scale, Math.sin(a) * 0.08 * scale),
        new THREE.Vector3(Math.cos(a) * 0.25 * scale, 0.11 * scale, Math.sin(a) * 0.25 * scale),
        new THREE.Vector3(Math.cos(a) * 0.44 * scale, -0.04 * scale, Math.sin(a) * 0.44 * scale),
      ]);
      const rg = buildTaperedCurve(rc, 6, 6, 0.072 * scale, 0.022 * scale);
      rg.translate(tx, ty, tz);
      barkGeos.push(rg);
    }

    // Level 0: gnarled curved main trunk
    const leanX = (rand() - 0.5) * 0.22 * scale;
    const leanZ = (rand() - 0.5) * 0.22 * scale;
    const trunkTop = new THREE.Vector3(leanX, 1.78 * scale, leanZ);
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.04 * scale, 0),
      new THREE.Vector3(leanX * 0.45, 0.65 * scale, -leanZ * 0.35),
      new THREE.Vector3(-leanX * 0.2, 1.25 * scale, leanZ * 0.6),
      trunkTop,
    ]);
    const trunkGeo = buildTaperedCurve(trunkCurve, 10, 9, 0.195 * scale, 0.095 * scale);
    trunkGeo.translate(tx, ty, tz);
    barkGeos.push(trunkGeo);

    // Level 1: 5 primary spreading limbs -> Level 2: secondary boughs
    const primaryCount = 5;
    for (let p = 0; p < primaryCount; p++) {
      const ang = (p / primaryCount) * Math.PI * 2 + (rand() - 0.5) * 0.45;
      const startT = 0.72 + rand() * 0.26;
      const p0 = trunkCurve.getPointAt(startT);
      const spreadR = (0.72 + rand() * 0.36) * scale;
      const pEnd = new THREE.Vector3(
        p0.x + Math.cos(ang) * spreadR,
        p0.y + (0.68 + rand() * 0.38) * scale,
        p0.z + Math.sin(ang) * spreadR
      );
      const pMid = p0.clone().lerp(pEnd, 0.5).add(new THREE.Vector3((rand() - 0.5) * 0.16 * scale, 0.14 * scale, (rand() - 0.5) * 0.16 * scale));
      const pCurve = new THREE.CatmullRomCurve3([p0, pMid, pEnd]);
      const pGeo = buildTaperedCurve(pCurve, 7, 6, 0.072 * scale, 0.028 * scale);
      pGeo.translate(tx, ty, tz);
      barkGeos.push(pGeo);

      const outDir = new THREE.Vector3(Math.cos(ang), 0.3, Math.sin(ang)).normalize();
      pushSprayCluster(pEnd.clone().add(origin), scale * 0.85, outDir);

      for (let b = 0; b < twigsPerBough; b++) {
        const bAng = ang + (b - (twigsPerBough - 1) * 0.5) * 0.78 + (rand() - 0.5) * 0.3;
        const bStart = pCurve.getPointAt(0.55 + rand() * 0.38);
        const bLen = (0.56 + rand() * 0.32) * scale;
        const bEnd = new THREE.Vector3(
          bStart.x + Math.cos(bAng) * bLen,
          bStart.y + (0.32 + rand() * 0.34) * scale,
          bStart.z + Math.sin(bAng) * bLen
        );
        const bCurve = new THREE.CatmullRomCurve3([
          bStart,
          bStart.clone().lerp(bEnd, 0.5).add(new THREE.Vector3(0, 0.08 * scale, 0)),
          bEnd,
        ]);
        const bGeo = buildTaperedCurve(bCurve, 5, 5, 0.028 * scale, 0.009 * scale);
        bGeo.translate(tx, ty, tz);
        barkGeos.push(bGeo);

        pushSprayCluster(
          bEnd.clone().add(origin),
          scale * 0.76,
          new THREE.Vector3(Math.cos(bAng), 0.28, Math.sin(bAng)).normalize()
        );
      }
    }

    // Crown leader apex cluster for natural rounded Neem dome
    pushSprayCluster(trunkTop.clone().add(new THREE.Vector3(tx, ty + 1.05 * scale, tz)), scale * 0.92, new THREE.Vector3(0, 1, 0));
  }

  // Merge all bark segments into ONE geometry (1 draw call for ALL 10 trunks/roots/limbs/boughs!)
  const mergedBark = mergeGeometries(barkGeos, false);
  for (const bg of barkGeos) bg.dispose();
  if (mergedBark) {
    localGeos.push(mergedBark);
    const barkMesh = new THREE.Mesh(mergedBark, barkMat);
    barkMesh.castShadow = quality !== "low";
    barkMesh.receiveShadow = true;
    group.add(barkMesh);
  }

  // Batch all 10 canopy contact shadows into ONE InstancedMesh (zero GPU leak!)
  const shadowGeo = new THREE.PlaneGeometry(2, 2);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: mats.contactShadowTex,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  localGeos.push(shadowGeo);
  localMats.push(shadowMat);
  const shadowInst = new THREE.InstancedMesh(shadowGeo, shadowMat, shadowMatrices.length);
  for (let i = 0; i < shadowMatrices.length; i++) shadowInst.setMatrixAt(i, shadowMatrices[i]);
  shadowInst.instanceMatrix.needsUpdate = true;
  shadowInst.renderOrder = 1;
  group.add(shadowInst);

  // Batched crossed-curved compound pinnate leaf card geometry (only 2 draw calls for ALL 10 trees!)
  const p1 = new THREE.PlaneGeometry(0.92, 0.88, 1, 2);
  p1.translate(0, 0.36, 0);
  const p1Pos = p1.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p1Pos.count; i++) {
    const py = p1Pos.getY(i);
    p1Pos.setZ(i, -Math.pow(py, 2) * 0.16);
  }
  const p2 = p1.clone();
  p2.rotateY(Math.PI * 0.48);

  const posA = p1.attributes.position.array as Float32Array;
  const posB = p2.attributes.position.array as Float32Array;
  const uvA = p1.attributes.uv.array as Float32Array;
  const uvB = p2.attributes.uv.array as Float32Array;
  const idxA = p1.index!.array;
  const idxB = p2.index!.array;
  const leafGeo = new THREE.BufferGeometry();
  const pos = new Float32Array(posA.length + posB.length);
  pos.set(posA, 0);
  pos.set(posB, posA.length);
  const uv = new Float32Array(uvA.length + uvB.length);
  uv.set(uvA, 0);
  uv.set(uvB, uvA.length);
  const vOff = posA.length / 3;
  const idx = new Uint16Array(idxA.length + idxB.length);
  idx.set(idxA, 0);
  for (let i = 0; i < idxB.length; i++) idx[idxA.length + i] = idxB[i] + vOff;
  leafGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  leafGeo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  leafGeo.setIndex(new THREE.BufferAttribute(idx, 1));
  p1.dispose();
  p2.dispose();
  localGeos.push(leafGeo);

  const darkInst = new THREE.InstancedMesh(leafGeo, leafDarkMat, darkMatrices.length);
  for (let i = 0; i < darkMatrices.length; i++) darkInst.setMatrixAt(i, darkMatrices[i]);
  darkInst.instanceMatrix.needsUpdate = true;
  darkInst.castShadow = false;
  const sunInst = new THREE.InstancedMesh(leafGeo, leafSunMat, sunMatrices.length);
  for (let i = 0; i < sunMatrices.length; i++) sunInst.setMatrixAt(i, sunMatrices[i]);
  sunInst.instanceMatrix.needsUpdate = true;
  sunInst.castShadow = false;
  group.add(darkInst, sunInst);

  return {
    group,
    leafMaterials: [leafDarkMat, leafSunMat],
    dispose: () => {
      for (const g of localGeos) g.dispose();
      for (const m of localMats) m.dispose();
      for (const t of localTexs) t.dispose();
    },
  };
}
