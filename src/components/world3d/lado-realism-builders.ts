"use client";

import * as THREE from "three";
import type { MaterialLibrary } from "./materials";
import { terrainHeight, type ResolvedQuality } from "./types";
import { makeSeeded } from "./lado-three-builders";

/**
 * High-realism architectural & botanical builders for Lado Organics 3D Farm:
 * - Authentic Rajasthani/Kutch Bhunga mud house (flared earthen Lathe wall,
 *   Lippan/Mandana lime frieze, carved recessed doorway, glowing arched windows,
 *   exposed radiating teak rafters, tiered overhanging thatch eaves, brass kalash)
 * - Cultivated Wheat/Bajra & Mustard (Sarson) crop fields with wind-wave shaders
 * - Detailed kitchen-garden herb clusters & multi-petal Kesar saffron blooms
 */

const CROP_VERT = /* glsl */ `
uniform float uTime;
uniform float uWindStrength;
uniform float uCropHeight;
varying vec2 vUv;
varying float vFogDepth;
void main() {
  vUv = uv;
  float h = clamp(position.y / max(0.1, uCropHeight), 0.0, 1.0);
  vec4 wp = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float phase = wp.x * 0.62 + wp.z * 0.54;
  float wave = sin(uTime * 1.55 + phase) + 0.42 * sin(uTime * 2.65 + phase * 1.6);
  vec3 pos = position;
  pos.x += wave * 0.14 * h * h * uWindStrength;
  pos.z += cos(uTime * 1.15 + phase * 0.8) * 0.06 * h * h * uWindStrength;
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(pos, 1.0);
  vFogDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const CROP_FRAG = /* glsl */ `
precision mediump float;
uniform sampler2D uMap;
uniform vec3 uSunColor;
uniform vec3 uFogColor;
uniform float uAmbient;
uniform float uFogDensity;
varying vec2 vUv;
varying float vFogDepth;
void main() {
  vec4 tex = texture2D(uMap, vUv);
  if (tex.a < 0.38) discard;
  float tipLit = 0.72 + 0.48 * vUv.y;
  vec3 col = tex.rgb * mix(vec3(uAmbient), uSunColor, 0.45) * tipLit;
  float fogFactor = uFogDensity * vFogDepth;
  float fog = 1.0 - exp(-(fogFactor * fogFactor));
  gl_FragColor = vec4(mix(col, uFogColor, clamp(fog, 0.0, 0.82)), 1.0);
}
`;

export interface BhungaResult {
  group: THREE.Group;
  warmMaterials: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

export function buildRealisticBhunga(mats: MaterialLibrary, bx: number, bz: number): BhungaResult {
  const group = new THREE.Group();
  const by = terrainHeight(bx, bz);
  group.position.set(bx, by, bz);

  const warmMaterials: THREE.MeshStandardMaterial[] = [];
  const localGeos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => { localGeos.push(g); return g; };
  const trackMat = <T extends THREE.Material>(m: T): T => { localMats.push(m); return m; };

  // Two-step traditional sandstone & lime otla plinth (deep outer skirt prevents floating on slope)
  const outerPlinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.74, 2.86, 0.38, 36)), mats.stonePaving);
  outerPlinth.position.y = 0.02;
  outerPlinth.receiveShadow = true;
  outerPlinth.castShadow = true;
  const innerPlinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.38, 2.48, 0.2, 36)), mats.sandstoneCarved);
  innerPlinth.position.y = 0.28;
  innerPlinth.receiveShadow = true;
  group.add(outerPlinth, innerPlinth);

  // Flared hand-plastered earthen Bhunga wall (LatheGeometry with organic batter & lower skirt)
  const wallProfile = [
    new THREE.Vector2(1.99, 0.0),
    new THREE.Vector2(1.96, 0.24),
    new THREE.Vector2(1.91, 0.85),
    new THREE.Vector2(1.86, 1.55),
    new THREE.Vector2(1.91, 1.92),
    new THREE.Vector2(1.8, 1.98),
  ];
  const wall = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(wallProfile, 40)), mats.bhungaMud);
  wall.position.y = 0.34;
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  // Terracotta earthen dado skirt + hand-painted Lippan & Mandana white-lime geometric frieze
  const dado = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.975, 2.01, 0.36, 40, 1, true)), mats.terracotta);
  dado.position.y = 0.56;
  const frieze = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.925, 1.935, 0.52, 40, 1, true)), mats.lippanFrieze);
  frieze.position.y = 1.62;
  const upperRim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.96, 1.92, 0.16, 40)), mats.limePlaster);
  upperRim.position.y = 2.24;
  group.add(dado, frieze, upperRim);

  // Exposed radiating teakwood roof rafters (instanced = 1 draw call!) flush beneath roof eave slope
  const eaveSlope = Math.atan2(0.36, 0.67);
  const rafterGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.044, 0.96, 6));
  rafterGeo.rotateZ(Math.PI / 2 - eaveSlope);
  const rafterInst = new THREE.InstancedMesh(rafterGeo, mats.darkTeak, 20);
  const rDummy = new THREE.Object3D();
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    rDummy.position.set(Math.cos(a) * 2.08, 2.205, Math.sin(a) * 2.08);
    rDummy.rotation.set(0, -a, 0);
    rDummy.scale.setScalar(1);
    rDummy.updateMatrix();
    rafterInst.setMatrixAt(i, rDummy.matrix);
  }
  rafterInst.instanceMatrix.needsUpdate = true;
  rafterInst.castShadow = false;
  group.add(rafterInst);

  // Concave organic layered thatch conical roof (bottom-to-top Lathe profile -> outward normals!)
  const roofProfile = [
    new THREE.Vector2(2.68, -0.08),
    new THREE.Vector2(2.42, 0.08),
    new THREE.Vector2(1.75, 0.44),
    new THREE.Vector2(1.05, 0.88),
    new THREE.Vector2(0.45, 1.38),
    new THREE.Vector2(0.05, 1.85),
  ];
  const roof = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(roofProfile, 40)), mats.thatch);
  roof.position.y = 1.98;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  // Double-sided reed eaves skirts visible from underneath
  const skirtMat = trackMat(mats.thatch.clone());
  skirtMat.side = THREE.DoubleSide;
  for (const [yOff, rTop, rBot, hTier] of [
    [2.0, 2.28, 2.66, 0.24],
    [2.48, 1.56, 2.02, 0.22],
    [2.96, 0.86, 1.32, 0.2],
  ] as const) {
    const skirt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(rTop, rBot, hTier, 36, 1, true)), skirtMat);
    skirt.position.y = yOff;
    skirt.castShadow = false;
    group.add(skirt);
  }

  // Woven brass/rope collar & tiered kalash finial at roof peak
  const collar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.24, 0.045, 8, 20)), mats.darkTeak);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 3.76;
  const kalashBase = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 16, 12)), mats.brass);
  kalashBase.scale.y = 0.82;
  kalashBase.position.y = 3.9;
  const kalashMid = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.13, 14, 10)), mats.brass);
  kalashMid.position.y = 4.13;
  const kalashSpire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.055, 0.26, 10)), mats.brass);
  kalashSpire.position.y = 4.32;
  group.add(collar, kalashBase, kalashMid, kalashSpire);

  // Warm interior glow material (brightens smoothly at golden hour & night)
  const windowGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: "#ffcf7d",
      emissive: "#ff9b30",
      emissiveIntensity: 0.4,
      roughness: 0.35,
    })
  );
  warmMaterials.push(windowGlowMat);

  // Recessed timber-framed carved arched doorway facing the courtyard (+X, +Z), clear of mud wall flare
  const doorAngle = 0.62;
  const doorWrap = new THREE.Group();
  doorWrap.rotation.y = doorAngle;
  doorWrap.position.set(Math.sin(doorAngle) * 2.01, 0.38, Math.cos(doorAngle) * 2.01);

  const stepStone = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.16, 0.56)), mats.stonePaving);
  stepStone.position.set(0, -0.02, 0.2);
  const frameL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.13, 1.38, 0.28)), mats.darkTeak);
  frameL.position.set(-0.44, 0.69, -0.01);
  const frameR = frameL.clone();
  frameR.position.x = 0.44;
  const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 0.18, 0.32)), mats.sandstoneCarved);
  lintel.position.set(0, 1.4, 0.01);
  const archGlow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.76, 1.24)), windowGlowMat);
  archGlow.position.set(0, 0.66, -0.002);
  // Hinge-pivoted left wing swings outward to reveal warm interior glow cleanly
  const doorLHinge = new THREE.Group();
  doorLHinge.position.set(-0.375, 0.63, 0.03);
  doorLHinge.rotation.y = -0.45;
  const doorL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.37, 1.26, 0.085)), mats.teakWood);
  doorL.position.x = 0.185;
  const ringL = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.048, 0.012, 6, 14)), mats.brass);
  ringL.position.set(0.3, -0.01, 0.055);
  doorLHinge.add(doorL, ringL);

  const doorR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.37, 1.26, 0.085)), mats.teakWood);
  doorR.position.set(0.19, 0.63, 0.03);
  const ringR = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.048, 0.012, 6, 14)), mats.brass);
  ringR.position.set(0.08, 0.62, 0.085);
  const doorLantern = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.1, 10, 8)), mats.lanternGlass);
  doorLantern.scale.y = 1.32;
  doorLantern.position.set(0.62, 1.18, 0.24);
  doorWrap.add(stepStone, frameL, frameR, lintel, archGlow, doorLHinge, doorR, ringR, doorLantern);
  group.add(doorWrap);

  // Two arched mud-plaster jharokha windows with carved wooden mullions & warm interior glow
  for (const wAngle of [1.85, -0.78]) {
    const win = new THREE.Group();
    win.rotation.y = wAngle;
    win.position.set(Math.sin(wAngle) * 1.93, 1.22, Math.cos(wAngle) * 1.93);
    const sill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.66, 0.1, 0.24)), mats.limePlaster);
    sill.position.set(0, -0.26, 0.08);
    const wFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.56, 0.14)), mats.darkTeak);
    const pane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.42, 0.44)), windowGlowMat);
    pane.position.z = 0.075;
    const barV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.46, 0.04)), mats.darkTeak);
    barV.position.z = 0.09;
    const barH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 0.04, 0.04)), mats.darkTeak);
    barH.position.z = 0.09;
    const hood = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.36, 0.12, 12, 1, false, 0, Math.PI)), mats.sandstoneCarved);
    hood.rotation.z = Math.PI / 2;
    hood.rotation.y = Math.PI / 2;
    hood.position.set(0, 0.28, 0.06);
    win.add(sill, wFrame, pane, barV, barH, hood);
    group.add(win);
  }

  // Tulsi Vrindavan planter grounded at its own terrain elevation & matkas flush on outer otla plinth
  const tulsiLocalY = terrainHeight(bx + 2.42, bz + 2.28) - by;
  const tulsiBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.66, 0.56)), mats.sandstone);
  tulsiBase.position.set(2.42, tulsiLocalY + 0.25, 2.28);
  tulsiBase.castShadow = true;
  const tulsiRim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.66, 0.1, 0.66)), mats.sandstoneCarved);
  tulsiRim.position.set(2.42, tulsiLocalY + 0.6, 2.28);
  group.add(tulsiBase, tulsiRim);
  const tulsiSprig = trackGeo(new THREE.PlaneGeometry(0.68, 0.62));
  for (let i = 0; i < 3; i++) {
    const card = new THREE.Mesh(tulsiSprig, mats.herbSprig);
    card.position.set(2.42, tulsiLocalY + 0.88, 2.28);
    card.rotation.y = (i * Math.PI) / 3;
    group.add(card);
  }

  const potA = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 16, 12)), mats.terracotta);
  potA.position.set(2.26, 0.45, 1.38);
  potA.castShadow = true;
  const potB = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.16, 14, 10)), mats.terracotta);
  potB.position.set(2.26, 0.77, 1.38);
  potB.castShadow = true;
  group.add(potA, potB);

  return {
    group,
    warmMaterials,
    dispose: () => {
      for (const g of localGeos) g.dispose();
      for (const m of localMats) m.dispose();
    },
  };
}

export interface CropFieldsResult {
  group: THREE.Group;
  cropMaterials: THREE.ShaderMaterial[];
  dispose: () => void;
}

/** Builds realistic swaying Golden Wheat/Bajra and Yellow Mustard (Sarson) crop terraces + kitchen herb/saffron rows. */
export function buildFarmCropFields(mats: MaterialLibrary, quality: ResolvedQuality): CropFieldsResult {
  const group = new THREE.Group();
  const rand = makeSeeded(91427);
  const localGeos: THREE.BufferGeometry[] = [];
  const cropMaterials: THREE.ShaderMaterial[] = [];
  const dummy = new THREE.Object3D();

  const makeCropMat = (map: THREE.CanvasTexture, cropHeight: number) => {
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uWindStrength: { value: 1.0 },
        uCropHeight: { value: cropHeight },
        uMap: { value: map },
        uSunColor: { value: new THREE.Color("#fff4dd") },
        uFogColor: { value: new THREE.Color("#9ebaa7") },
        uAmbient: { value: 0.72 },
        uFogDensity: { value: 0.017 },
      },
      vertexShader: CROP_VERT,
      fragmentShader: CROP_FRAG,
    });
    cropMaterials.push(mat);
    return mat;
  };

  const wheatMat = makeCropMat(mats.wheatSpriteTex, 1.15);
  const mustardMat = makeCropMat(mats.mustardSpriteTex, 1.08);

  const scaleMult = quality === "high" ? 1.0 : quality === "medium" ? 0.65 : 0.4;
  const postMatrices: THREE.Matrix4[] = [];
  const railMatrices: THREE.Matrix4[] = [];

  // Build furrowed tilled soil bed (deep skirt, max-corner top prevents clipping on sloped terraces)
  const addFieldBed = (cx: number, cz: number, w: number, d: number): number => {
    const cornerMax = Math.max(
      terrainHeight(cx - w / 2, cz - d / 2),
      terrainHeight(cx + w / 2, cz - d / 2),
      terrainHeight(cx - w / 2, cz + d / 2),
      terrainHeight(cx + w / 2, cz + d / 2),
      terrainHeight(cx, cz)
    );
    const bedTop = cornerMax + 0.09;
    const bedGeo = new THREE.BoxGeometry(w, 0.48, d);
    localGeos.push(bedGeo);
    const bed = new THREE.Mesh(bedGeo, mats.furrowSoil);
    bed.position.set(cx, bedTop - 0.24, cz);
    bed.receiveShadow = true;
    group.add(bed);

    for (const sz of [-d / 2 - 0.08, d / 2 + 0.08]) {
      const fz = cz + sz;
      const yL = terrainHeight(cx - w / 2, fz);
      const yR = terrainHeight(cx + w / 2, fz);
      dummy.position.set(cx, (yL + yR) * 0.5 + 0.42, fz);
      dummy.rotation.set(0, 0, Math.atan2(yR - yL, w));
      dummy.scale.set(Math.hypot(w + 0.12, yR - yL), 1, 1);
      dummy.updateMatrix();
      railMatrices.push(dummy.matrix.clone());

      for (const sx of [-w / 2, 0, w / 2]) {
        dummy.position.set(cx + sx, terrainHeight(cx + sx, fz) + 0.24, fz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        postMatrices.push(dummy.matrix.clone());
      }
    }
    return bedTop;
  };

  // Crossed billboard geometry for volumetric crop tufts (2 intersecting planes per plant -> 1 draw call!)
  const makeCrossTuftGeo = (w: number, h: number) => {
    const p1 = new THREE.PlaneGeometry(w, h);
    p1.translate(0, h * 0.5, 0);
    const p2 = new THREE.PlaneGeometry(w, h);
    p2.rotateY(Math.PI * 0.5);
    p2.translate(0, h * 0.5, 0);

    const posA = p1.attributes.position.array as Float32Array;
    const posB = p2.attributes.position.array as Float32Array;
    const uvA = p1.attributes.uv.array as Float32Array;
    const uvB = p2.attributes.uv.array as Float32Array;
    const idxA = p1.index!.array;
    const idxB = p2.index!.array;

    const merged = new THREE.BufferGeometry();
    const pos = new Float32Array(posA.length + posB.length);
    pos.set(posA, 0);
    pos.set(posB, posA.length);
    const uv = new Float32Array(uvA.length + uvB.length);
    uv.set(uvA, 0);
    uv.set(uvB, uvA.length);
    const vertOff = posA.length / 3;
    const idx = new Uint16Array(idxA.length + idxB.length);
    idx.set(idxA, 0);
    for (let i = 0; i < idxB.length; i++) idx[idxA.length + i] = idxB[i] + vertOff;

    merged.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    merged.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    merged.setIndex(new THREE.BufferAttribute(idx, 1));
    p1.dispose();
    p2.dispose();
    localGeos.push(merged);
    return merged;
  };

  const wheatGeo = makeCrossTuftGeo(0.68, 1.15);
  const mustardGeo = makeCrossTuftGeo(0.72, 1.08);

  const wheatFields = [
    { cx: -5.6, cz: -9.2, w: 6.4, d: 3.4, rows: 5, cols: 11 }, // North-West Wheat / Bajra Terrace
    { cx: -6.4, cz: 3.9, w: 2.6, d: 2.0, rows: 3, cols: 5 },   // Foreground-Left Organic Bajra Patch
  ];
  const mustardFields = [
    { cx: 5.0, cz: -9.2, w: 6.4, d: 3.4, rows: 5, cols: 11 },  // North-East Rajasthan Sarson Terrace
    { cx: 8.5, cz: -0.4, w: 3.0, d: 2.2, rows: 3, cols: 5 },   // Foreground-Right Mustard Patch
  ];

  const populateCrop = (
    fields: Array<{ cx: number; cz: number; w: number; d: number; rows: number; cols: number }>,
    geo: THREE.BufferGeometry,
    mat: THREE.ShaderMaterial
  ) => {
    const matrices: THREE.Matrix4[] = [];
    for (const f of fields) {
      const bedTopY = addFieldBed(f.cx, f.cz, f.w, f.d);
      const rCount = Math.max(2, Math.round(f.rows * Math.sqrt(scaleMult)));
      const cCount = Math.max(3, Math.round(f.cols * Math.sqrt(scaleMult)));
      for (let r = 0; r < rCount; r++) {
        for (let c = 0; c < cCount; c++) {
          const x = f.cx - f.w * 0.44 + (c / Math.max(1, cCount - 1)) * f.w * 0.88 + (rand() - 0.5) * 0.22;
          const z = f.cz - f.d * 0.4 + (r / Math.max(1, rCount - 1)) * f.d * 0.8 + (rand() - 0.5) * 0.18;
          const y = Math.max(bedTopY - 0.03, terrainHeight(x, z) + 0.04);
          const sc = 0.82 + rand() * 0.36;
          dummy.position.set(x, y, z);
          dummy.rotation.set(0, rand() * Math.PI, (rand() - 0.5) * 0.08);
          dummy.scale.set(sc, sc * (0.88 + rand() * 0.26), sc);
          dummy.updateMatrix();
          matrices.push(dummy.matrix.clone());
        }
      }
    }
    const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
    for (let i = 0; i < matrices.length; i++) inst.setMatrixAt(i, matrices[i]);
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = false;
    group.add(inst);
  };

  populateCrop(wheatFields, wheatGeo, wheatMat);
  populateCrop(mustardFields, mustardGeo, mustardMat);

  // Batch all terrace fence posts & sloped rails into 2 draw calls total
  const postGeo = new THREE.CylinderGeometry(0.04, 0.048, 0.68, 6);
  const railGeo = new THREE.CylinderGeometry(0.025, 0.028, 1.0, 6);
  railGeo.rotateZ(Math.PI / 2);
  localGeos.push(postGeo, railGeo);
  const postsInst = new THREE.InstancedMesh(postGeo, mats.darkTeak, postMatrices.length);
  for (let i = 0; i < postMatrices.length; i++) postsInst.setMatrixAt(i, postMatrices[i]);
  postsInst.instanceMatrix.needsUpdate = true;
  postsInst.castShadow = quality === "high";
  const railsInst = new THREE.InstancedMesh(railGeo, mats.teakWood, railMatrices.length);
  for (let i = 0; i < railMatrices.length; i++) railsInst.setMatrixAt(i, railMatrices[i]);
  railsInst.instanceMatrix.needsUpdate = true;
  railsInst.castShadow = false;
  group.add(postsInst, railsInst);

  return {
    group,
    cropMaterials,
    dispose: () => {
      for (const g of localGeos) g.dispose();
      for (const m of cropMaterials) m.dispose();
    },
  };
}

export interface InstancedPlantResult {
  group: THREE.Group;
  dispose: () => void;
}

/** Batches all vermicompost herb rosettes into a single InstancedMesh draw call. */
export function buildHerbClustersInstanced(
  mats: MaterialLibrary,
  placements: Array<{ x: number; y: number; z: number; scale?: number }>
): InstancedPlantResult {
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(0.46, 0.44);
  geo.translate(0, 0.22, 0);
  const inst = new THREE.InstancedMesh(geo, mats.herbSprig, placements.length * 3);
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (const p of placements) {
    const sc = p.scale ?? 1;
    for (let i = 0; i < 3; i++) {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, (i * Math.PI) / 3, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      inst.setMatrixAt(idx++, dummy.matrix);
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.castShadow = false;
  group.add(inst);
  return { group, dispose: () => geo.dispose() };
}

/** Batches symmetric multi-petal Kesar saffron blooms into 3 InstancedMeshes (leaves, petals, stigmas). */
export function buildSaffronBloomsInstanced(
  mats: MaterialLibrary,
  placements: Array<{ x: number; y: number; z: number }>
): InstancedPlantResult {
  const group = new THREE.Group();
  const leafGeo = new THREE.BoxGeometry(0.012, 0.28, 0.038);
  leafGeo.translate(0, 0.14, 0);
  const petalGeo = new THREE.SphereGeometry(0.075, 8, 6);
  petalGeo.scale(0.18, 1.35, 0.58);
  const stigmaGeo = new THREE.CylinderGeometry(0.006, 0.01, 0.12, 5);
  stigmaGeo.translate(0, 0.06, 0);

  const leavesInst = new THREE.InstancedMesh(leafGeo, mats.leafLight, placements.length * 5);
  const petalsInst = new THREE.InstancedMesh(petalGeo, mats.saffronPetal, placements.length * 6);
  const stigmasInst = new THREE.InstancedMesh(stigmaGeo, mats.saffronStigma, placements.length * 3);

  const pivot = new THREE.Object3D();
  const child = new THREE.Object3D();
  pivot.add(child);
  let li = 0, pi = 0, si = 0;

  for (const p of placements) {
    pivot.position.set(p.x, p.y, p.z);
    for (let i = 0; i < 5; i++) {
      pivot.rotation.set(0, (i * Math.PI * 2) / 5, 0);
      child.position.set(0, 0, 0);
      child.rotation.set(0, 0, -(0.32 + (i % 2) * 0.15));
      pivot.updateMatrixWorld(true);
      leavesInst.setMatrixAt(li++, child.matrixWorld);
    }
    for (let i = 0; i < 6; i++) {
      pivot.rotation.set(0, (i * Math.PI * 2) / 6, 0);
      child.position.set(0.055, 0.21, 0);
      child.rotation.set(0, 0, -0.48);
      pivot.updateMatrixWorld(true);
      petalsInst.setMatrixAt(pi++, child.matrixWorld);
    }
    for (let i = 0; i < 3; i++) {
      pivot.rotation.set(0, (i * Math.PI * 2) / 3, 0);
      child.position.set(0.022, 0.21, 0);
      child.rotation.set(0, 0, -0.45);
      pivot.updateMatrixWorld(true);
      stigmasInst.setMatrixAt(si++, child.matrixWorld);
    }
  }
  leavesInst.instanceMatrix.needsUpdate = true;
  petalsInst.instanceMatrix.needsUpdate = true;
  stigmasInst.instanceMatrix.needsUpdate = true;
  group.add(leavesInst, petalsInst, stigmasInst);

  return {
    group,
    dispose: () => {
      leafGeo.dispose();
      petalGeo.dispose();
      stigmaGeo.dispose();
    },
  };
}
