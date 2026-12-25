"use client";

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { createMaterialLibrary, type MaterialLibrary } from "./materials";
import { createEstateAssetLoader, type EstateAssetSlot } from "./loaders";
import {
  FLAG_FRAGMENT_SHADER,
  FLAG_VERTEX_SHADER,
  GRASS_FRAGMENT_SHADER,
  GRASS_VERTEX_SHADER,
  PARTICLE_FRAGMENT_SHADER,
  PARTICLE_VERTEX_SHADER,
  SKY_FRAGMENT_SHADER,
  SKY_VERTEX_SHADER,
  WATER_FRAGMENT_SHADER,
  WATER_VERTEX_SHADER,
} from "./shaders";
import {
  ACTIVITY_ANCHORS,
  ACTIVITY_CAMERAS,
  DIYA_POSITIONS,
  GUIDE_SPOTS,
  QUALITY_PROFILES,
  clamp,
  detectQualityProfile,
  pathCenterX,
  terrainHeight,
  type FarmActivityId,
  type FarmAtmosphere,
  type LadoProductKind,
  type LadoWorldAdapter,
  type ProjectedHotspot,
  type QualityPreset,
  type ResolvedQuality,
  type WorldMountCallbacks,
} from "./types";

interface AtmospherePreset {
  sunDir: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  fogColor: string;
  fogDensity: number;
  zenith: string;
  horizon: string;
  ground: string;
  cloud: string;
  cloudCoverage: number;
  stars: number;
  ambientGrass: number;
  exposure: number;
  lanternIntensity: number;
  waterDeep: string;
  waterShallow: string;
}

const ATMOSPHERES: Record<FarmAtmosphere, AtmospherePreset> = {
  morning: {
    sunDir: [-12, 18, 10],
    sunColor: "#fff4dd",
    sunIntensity: 2.35,
    hemiSky: "#a7d0ea",
    hemiGround: "#6f5b3a",
    hemiIntensity: 0.92,
    fogColor: "#9ebaa7",
    fogDensity: 0.017,
    zenith: "#2c6ea1",
    horizon: "#c9dfcf",
    ground: "#485942",
    cloud: "#fff9ec",
    cloudCoverage: 0.56,
    stars: 0.0,
    ambientGrass: 0.72,
    exposure: 1.06,
    lanternIntensity: 0.35,
    waterDeep: "#1e596e",
    waterShallow: "#4d9ca8",
  },
  golden: {
    sunDir: [-22, 6.5, 6],
    sunColor: "#ffc06d",
    sunIntensity: 2.65,
    hemiSky: "#f2aa6b",
    hemiGround: "#5e3e27",
    hemiIntensity: 0.72,
    fogColor: "#c98b55",
    fogDensity: 0.021,
    zenith: "#354b7c",
    horizon: "#efab63",
    ground: "#4e3322",
    cloud: "#ffcf94",
    cloudCoverage: 0.52,
    stars: 0.12,
    ambientGrass: 0.58,
    exposure: 1.02,
    lanternIntensity: 1.65,
    waterDeep: "#2c4654",
    waterShallow: "#b08452",
  },
  night: {
    sunDir: [10, 16, -12],
    sunColor: "#8fb4ff",
    sunIntensity: 0.72,
    hemiSky: "#1a2f52",
    hemiGround: "#151d17",
    hemiIntensity: 0.42,
    fogColor: "#0e1a2b",
    fogDensity: 0.025,
    zenith: "#040b18",
    horizon: "#162943",
    ground: "#070c12",
    cloud: "#20334f",
    cloudCoverage: 0.64,
    stars: 1.0,
    ambientGrass: 0.28,
    exposure: 0.94,
    lanternIntensity: 3.1,
    waterDeep: "#091b28",
    waterShallow: "#183b4f",
  },
};

interface CowRig {
  root: THREE.Group;
  headPivot: THREE.Group;
  tailPivot: THREE.Group;
  ears: [THREE.Mesh, THREE.Mesh];
  phase: number;
  baseY: number;
}

interface GuideRig {
  root: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  x: number;
  z: number;
  yaw: number;
  goalX: number;
  goalZ: number;
  goalYaw: number;
}

interface SmokePuff {
  origin: THREE.Vector3;
  phase: number;
  speed: number;
  maxRise: number;
  driftX: number;
  driftZ: number;
}

function makeSeeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function buildProceduralEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  const skyGeo = new THREE.SphereGeometry(20, 16, 12);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {},
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      precision mediump float;
      varying vec3 vP;
      void main() {
        float h = clamp(vP.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 bottom = vec3(0.18, 0.14, 0.09);
        vec3 horizon = vec3(0.95, 0.87, 0.68);
        vec3 top = vec3(0.36, 0.58, 0.78);
        vec3 col = h < 0.5 ? mix(bottom, horizon, h * 2.0) : mix(horizon, top, (h - 0.5) * 2.0);
        float sun = pow(max(dot(vP, normalize(vec3(-0.5, 0.65, 0.45))), 1e-4), 18.0);
        col += vec3(1.2, 0.98, 0.68) * sun;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const envMesh = new THREE.Mesh(skyGeo, skyMat);
  envScene.add(envMesh);

  const target = pmrem.fromScene(envScene, 0.04);
  skyGeo.dispose();
  skyMat.dispose();
  pmrem.dispose();
  return target.texture;
}

function createTerrainMesh(segments: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(54, 54, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const grassA = new THREE.Color("#3b5f2d");
  const grassB = new THREE.Color("#567739");
  const sandPath = new THREE.Color("#bf9966");
  const courtyard = new THREE.Color("#c9a574");
  const dampEarth = new THREE.Color("#4e4230");
  const duneCol = new THREE.Color("#9f8356");
  const cliffRock = new THREE.Color("#8d6747");

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = terrainHeight(x, z);
    pos.setY(i, y);

    const pDist = Math.abs(x - pathCenterX(z));
    const onPath = z > -3.5 && z < 15 ? Math.max(0, 1 - pDist / 1.45) : 0;
    const courtMask =
      z > -3.6 && z < 4.5 && Math.abs(x) < 2.2
        ? Math.max(0, 1 - Math.hypot(x * 0.55, (z - 0.5) * 0.25))
        : 0;
    const duneBlend = clamp((Math.hypot(x, z + 1.5) - 12.5) / 8.5, 0, 1);
    const rockSlope = clamp((y - 1.2) / 3.6, 0, 1);
    const dampZone = Math.max(
      0,
      1 - Math.hypot(x - -1.95, z - 1.85) / 2.2
    );

    const patch = 0.5 + 0.5 * Math.sin(x * 0.42 + Math.cos(z * 0.35) * 1.6);
    const micro = 0.5 + 0.5 * Math.sin(x * 1.7 + z * 1.3);
    c.copy(grassA).lerp(grassB, patch * 0.78 + micro * 0.22);
    c.lerp(sandPath, onPath * 0.9);
    c.lerp(courtyard, courtMask * 0.65);
    c.lerp(dampEarth, dampZone * 0.42);
    c.lerp(duneCol, duneBlend * 0.74);
    c.lerp(cliffRock, rockSlope * 0.62);

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.015,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = "pilani-terrain";
  return mesh;
}

function buildProductShowcase(kind: LadoProductKind, mats: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = "product-showcase";

  if (kind === "dhoop") {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.92, 0.28), mats.ivoryFrame);
    box.position.y = 0.94;
    box.castShadow = true;
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.22, 0.29), mats.biogasDome);
    band.position.y = 0.76;
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.3, 18), mats.brass);
    holder.position.set(0.36, 0.62, 0.08);
    holder.castShadow = true;
    group.add(box, band, holder);
  } else if (kind === "soil") {
    const bag = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.5, 0.88, 22), mats.compostSoil);
    bag.position.y = 0.92;
    bag.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.39, 0.12, 22), mats.sandstoneCarved);
    cuff.position.y = 1.38;
    group.add(bag, cuff);
  } else if (kind === "kesar") {
    const vial = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.55, 24), mats.saffronStigma);
    vial.position.y = 0.75;
    vial.castShadow = true;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 24), mats.brass);
    lid.position.y = 1.07;
    group.add(vial, lid);
  } else {
    const mat = kind === "milk" ? mats.milkBottle : mats.gheeGlass;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.4, 0.76, 28), mat);
    body.position.y = 0.86;
    body.castShadow = true;
    const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.38, 0.2, 28), mat);
    shoulder.position.y = 1.34;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 0.16, 24), mat);
    neck.position.y = 1.5;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.12, 28), mats.brass);
    lid.position.y = 1.63;
    lid.castShadow = true;
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(0.398, 0.408, 0.36, 28, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
      new THREE.MeshBasicMaterial({ map: mats.logoTex, transparent: true })
    );
    label.position.y = 0.88;
    group.add(body, shoulder, neck, lid, label);
  }

  return group;
}

function buildCowRig(mats: MaterialLibrary, scale: number, phase: number): CowRig {
  const coat = scale < 0.8 ? mats.cowCalfCoat : mats.cowCoat;
  const root = new THREE.Group();

  // Barrel torso (authentic Tharparkar white-cream rounded build)
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 14), coat);
  torso.scale.set(1.82, 1.08, 0.92);
  torso.position.set(0, 0.91 * scale, 0);
  torso.scale.multiplyScalar(scale);
  torso.castShadow = true;
  torso.receiveShadow = true;
  root.add(torso);

  // Iconic indigenous Tharparkar shoulder hump
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.32 * scale, 16, 12), coat);
  hump.scale.set(1.12, 1.32, 0.96);
  hump.position.set(0.38 * scale, 1.3 * scale, 0);
  hump.castShadow = true;
  root.add(hump);

  // Dewlap fold beneath throat
  const dewlap = new THREE.Mesh(new THREE.BoxGeometry(0.52 * scale, 0.34 * scale, 0.14 * scale), coat);
  dewlap.position.set(0.68 * scale, 0.84 * scale, 0);
  dewlap.rotation.z = -0.35;
  root.add(dewlap);

  // 4 slender legs with dark hooves
  for (const dx of [-0.55, 0.5]) {
    for (const dz of [-0.26, 0.26]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088 * scale, 0.062 * scale, 0.62 * scale, 10),
        coat
      );
      leg.position.set(dx * scale, 0.36 * scale, dz * scale);
      leg.castShadow = true;
      const hoof = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065 * scale, 0.082 * scale, 0.09 * scale, 10),
        mats.cowHoof
      );
      hoof.position.set(dx * scale, 0.045 * scale, dz * scale);
      root.add(leg, hoof);
    }
  }

  // Udder on adult cows
  if (scale > 0.85) {
    const udder = new THREE.Mesh(new THREE.SphereGeometry(0.18 * scale, 12, 10), mats.cowMuzzle);
    udder.scale.set(1.0, 0.72, 0.95);
    udder.position.set(-0.26 * scale, 0.44 * scale, 0);
    root.add(udder);
  }

  // Articulated neck & head pivot (grazing / lift / alert states)
  const headPivot = new THREE.Group();
  headPivot.position.set(0.72 * scale, 1.06 * scale, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.27 * scale, 16, 12), coat);
  skull.scale.set(1.12, 1.24, 0.96);
  skull.position.set(0.18 * scale, 0.02 * scale, 0);
  skull.castShadow = true;
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.17 * scale, 14, 10), mats.cowMuzzle);
  muzzle.scale.set(1.18, 0.78, 0.95);
  muzzle.position.set(0.4 * scale, -0.15 * scale, 0);

  const earGeo = new THREE.SphereGeometry(0.16 * scale, 10, 8);
  earGeo.scale(0.55, 1.25, 0.36);
  const earL = new THREE.Mesh(earGeo, coat);
  earL.position.set(0.12 * scale, 0.04 * scale, -0.25 * scale);
  earL.rotation.x = 0.65;
  const earR = new THREE.Mesh(earGeo, coat);
  earR.position.set(0.12 * scale, 0.04 * scale, 0.25 * scale);
  earR.rotation.x = -0.65;

  const eyeGeo = new THREE.SphereGeometry(0.036 * scale, 10, 8);
  const eyeL = new THREE.Mesh(eyeGeo, mats.cowEye);
  eyeL.position.set(0.28 * scale, 0.1 * scale, -0.12 * scale);
  const eyeR = new THREE.Mesh(eyeGeo, mats.cowEye);
  eyeR.position.set(0.28 * scale, 0.1 * scale, 0.12 * scale);

  // Curved lyre-shaped Tharparkar horns
  const hornGeo = new THREE.CylinderGeometry(0.012 * scale, 0.044 * scale, 0.36 * scale, 8);
  const hornL = new THREE.Mesh(hornGeo, mats.cowHorn);
  hornL.position.set(0.1 * scale, 0.34 * scale, -0.16 * scale);
  hornL.rotation.set(-0.32, 0, -0.22);
  const hornR = new THREE.Mesh(hornGeo, mats.cowHorn);
  hornR.position.set(0.1 * scale, 0.34 * scale, 0.16 * scale);
  hornR.rotation.set(0.32, 0, -0.22);

  headPivot.add(skull, muzzle, earL, earR, eyeL, eyeR, hornL, hornR);
  root.add(headPivot);

  // Articulated swishing tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(-0.88 * scale, 0.96 * scale, 0);
  const tailStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028 * scale, 0.016 * scale, 0.56 * scale, 8),
    coat
  );
  tailStem.position.set(-0.1 * scale, -0.26 * scale, 0);
  tailStem.rotation.z = -0.28;
  const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.075 * scale, 8, 6), mats.cowHoof);
  tuft.scale.set(0.9, 1.5, 0.9);
  tuft.position.set(-0.19 * scale, -0.56 * scale, 0);
  tailPivot.add(tailStem, tuft);
  root.add(tailPivot);

  return { root, headPivot, tailPivot, ears: [earL, earR], phase, baseY: 0 };
}

function buildGuideRig(mats: MaterialLibrary): GuideRig {
  const root = new THREE.Group();

  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.36, 14), mats.kurta);
  skirt.position.y = 0.7;
  skirt.castShadow = true;
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.18, 0.48, 14), mats.kurta);
  chest.position.y = 1.1;
  chest.castShadow = true;
  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 14), mats.sashRed);
  sash.position.y = 0.88;
  const goldBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.208, 0.208, 0.03, 14), mats.brass);
  goldBelt.position.y = 0.88;
  const shawl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.36), mats.sashRed);
  shawl.position.set(0.11, 1.15, 0.02);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 12), mats.skin);
  head.position.y = 1.56;
  head.castShadow = true;
  const moustache = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 8), mats.cowHoof);
  moustache.rotation.z = Math.PI / 2;
  moustache.position.set(0, 1.49, 0.135);
  const safa = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.16, 16), mats.safaSaffron);
  safa.position.set(0, 1.71, -0.01);
  safa.castShadow = true;
  const patti = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.038, 16), mats.brass);
  patti.position.set(0, 1.72, -0.01);
  const kalgi = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), mats.brass);
  kalgi.scale.set(0.75, 1.35, 0.5);
  kalgi.position.set(0.09, 1.84, 0.04);
  const turra = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.4, 0.04), mats.safaSaffron);
  turra.position.set(-0.06, 1.44, -0.18);

  const makeLeg = (xOff: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOff, 0.56, 0);
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.056, 0.52, 10), mats.kurta);
    calf.position.y = -0.26;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.2), mats.terracotta);
    shoe.position.set(0, -0.53, 0.05);
    pivot.add(calf, shoe);
    return pivot;
  };
  const makeArm = (xOff: number, withStaff: boolean) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOff, 1.24, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.046, 0.34, 10), mats.kurta);
    sleeve.position.y = -0.17;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), mats.skin);
    hand.position.y = -0.36;
    pivot.add(sleeve, hand);
    if (withStaff) {
      const lathi = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 1.12, 8), mats.teakWood);
      lathi.position.set(0, -0.32, 0.08);
      lathi.castShadow = true;
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), mats.brass);
      tip.position.set(0, 0.24, 0.08);
      pivot.add(lathi, tip);
    }
    return pivot;
  };

  const leftLeg = makeLeg(-0.085);
  const rightLeg = makeLeg(0.085);
  const leftArm = makeArm(-0.24, false);
  const rightArm = makeArm(0.24, true);

  root.add(skirt, chest, sash, goldBelt, shawl, head, moustache, safa, patti, kalgi, turra, leftLeg, rightLeg, leftArm, rightArm);

  const spot = GUIDE_SPOTS.overview;
  root.position.set(spot.x, terrainHeight(spot.x, spot.z), spot.z);
  return {
    root,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    x: spot.x,
    z: spot.z,
    yaw: spot.faceYaw,
    goalX: spot.x,
    goalZ: spot.z,
    goalYaw: spot.faceYaw,
  };
}

function buildContactShadow(
  tex: THREE.CanvasTexture,
  rx: number,
  rz: number,
  opacity = 0.62
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(rx * 2, rz * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const decal = new THREE.Mesh(geo, mat);
  decal.position.y = 0.015;
  decal.renderOrder = 1;
  return decal;
}

function buildNeemTree(mats: MaterialLibrary, x: number, z: number, scale: number): THREE.Group {
  const g = new THREE.Group();
  const y = terrainHeight(x, z);
  g.position.set(x, y, z);

  // Subtle grounded canopy shadow decal
  const shadow = buildContactShadow(mats.contactShadowTex, 1.55 * scale, 1.45 * scale, 0.5);
  g.add(shadow);

  // Organic tapered trunk + angled primary branches
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085 * scale, 0.165 * scale, 1.58 * scale, 10),
    mats.trunk
  );
  trunk.position.y = 0.78 * scale;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const branches: Array<[number, number, number, number, number, number]> = [
    [-0.24, 1.55, 0.08, 0.2, 0.0, 0.52],
    [0.26, 1.48, -0.08, -0.18, 0.4, -0.48],
    [0.02, 1.62, -0.22, -0.46, 0.2, 0.08],
    [-0.08, 1.64, 0.24, 0.48, -0.15, 0.12],
  ];
  for (const [bxPos, byPos, bzPos, rx, ry, rz] of branches) {
    const b = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032 * scale, 0.068 * scale, 0.92 * scale, 7),
      mats.trunk
    );
    b.position.set(bxPos * scale, byPos * scale, bzPos * scale);
    b.rotation.set(rx, ry, rz);
    b.castShadow = true;
    g.add(b);
  }

  // Layered crossed alpha-cutout botanical leaf sprig cards (replaces solid blob spheres)
  const cardGeo = new THREE.PlaneGeometry(1.42 * scale, 1.38 * scale);
  const sprays: Array<[number, number, number, number, number, boolean]> = [
    [0, 2.02, 0, 0.0, 0.1, false],
    [0, 2.05, 0, Math.PI / 2, -0.12, true],
    [-0.58, 1.88, 0.22, 0.65, 0.28, true],
    [0.62, 1.82, -0.18, -0.58, -0.24, false],
    [0.12, 2.42, 0.06, 0.3, 0.52, true],
    [-0.18, 1.72, -0.54, 1.12, 0.22, false],
    [0.25, 1.75, 0.52, -0.95, 0.3, true],
    [-0.42, 2.26, -0.28, 2.1, -0.32, true],
  ];
  for (const [cxPos, cyPos, czPos, yaw, tilt, sunlit] of sprays) {
    const card = new THREE.Mesh(cardGeo, sunlit ? mats.leafClusterSunlit : mats.leafCluster);
    card.position.set(cxPos * scale, cyPos * scale, czPos * scale);
    card.rotation.set(tilt, yaw, (tilt * 0.4));
    card.castShadow = true;
    card.receiveShadow = true;
    g.add(card);
  }
  return g;
}

export function mountLadoThreeWorld(
  canvas: HTMLCanvasElement,
  initialKind: LadoProductKind,
  initialQuality: QualityPreset = "auto",
  callbacks: WorldMountCallbacks = {}
): LadoWorldAdapter {
  let quality: ResolvedQuality = detectQualityProfile(initialQuality);
  let profile = QUALITY_PROFILES[quality];

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: quality !== "low",
    alpha: false,
    powerPreference: "high-performance",
  });
  if (!renderer.capabilities.isWebGL2) {
    renderer.dispose();
    throw new Error("WebGL2 unavailable — falling back to legacy engine.");
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.maxDpr));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = ATMOSPHERES.morning.exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = profile.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(ATMOSPHERES.morning.fogColor, ATMOSPHERES.morning.fogDensity);
  scene.fog = fog;

  let envTex = buildProceduralEnvMap(renderer);
  scene.environment = envTex;
  const assetLoader = createEstateAssetLoader(renderer);
  const loadedHdrEnvs: Partial<Record<FarmAtmosphere, THREE.Texture>> = {};
  const loadedModelSlots = new Set<EstateAssetSlot>();

  const camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.15, 160);
  const initCam = ACTIVITY_CAMERAS.overview;
  camera.position.set(
    initCam.target[0] + Math.sin(initCam.yaw) * Math.cos(initCam.pitch) * initCam.radius,
    initCam.target[1] + Math.sin(initCam.pitch) * initCam.radius,
    initCam.target[2] + Math.cos(initCam.yaw) * Math.cos(initCam.pitch) * initCam.radius
  );

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.minDistance = 4.2;
  controls.maxDistance = 24.0;
  controls.maxPolarAngle = Math.PI * 0.475;
  controls.minPolarAngle = 0.16;
  controls.target.set(...initCam.target);
  controls.update();

  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  let frame = 0;
  let disposed = false;
  let visible = true;
  let pageVisible = document.visibilityState !== "hidden";
  let lastNow = performance.now();
  let lastTelemetryAt = 0;
  let fpsAccumFrames = 0;
  let fpsAccumTime = 0;
  let smoothedFps = 60;
  let lowFpsStreak = 0;

  let activePreset: QualityPreset = initialQuality;
  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  const disposeComposer = () => {
    if (!composer) return;
    for (const pass of composer.passes) {
      const disposable = pass as { dispose?: () => void };
      if (typeof disposable.dispose === "function") disposable.dispose();
    }
    composer.dispose();
    composer = null;
    bloomPass = null;
  };
  const setupComposer = () => {
    disposeComposer();
    const width = Math.max(1, canvas.clientWidth || 1);
    const height = Math.max(1, canvas.clientHeight || 1);
    const dpr = Math.min(window.devicePixelRatio || 1, profile.maxDpr);
    renderer.setPixelRatio(dpr);
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(dpr);
    composer.setSize(width, height);
    composer.addPass(new RenderPass(scene, camera));
    // Keep OutputPass active on ALL tiers so ShaderMaterials always get ACES tone mapping + sRGB encoding.
    if (profile.bloom) {
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.18, // subtle filmic highlight bloom (zero foggy glow)
        0.36,
        1.32 // reserved for diya flames, hearth embers, and sun speculars
      );
      composer.addPass(bloomPass);
    }
    composer.addPass(new OutputPass());
  };

  const mats = createMaterialLibrary(profile.textureSize, () => schedule());

  // -------------------------------------------------------------------------
  // LIGHTING & ATMOSPHERIC SKY DOME
  // -------------------------------------------------------------------------
  const sunLight = new THREE.DirectionalLight("#fff4dd", 2.35);
  sunLight.position.set(...ATMOSPHERES.morning.sunDir);
  sunLight.castShadow = profile.shadows;
  sunLight.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 55;
  const shadowExtent = 14.5;
  sunLight.shadow.camera.left = -shadowExtent;
  sunLight.shadow.camera.right = shadowExtent;
  sunLight.shadow.camera.top = shadowExtent;
  sunLight.shadow.camera.bottom = -shadowExtent;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.018;
  sunLight.shadow.radius = 2.4;
  scene.add(sunLight);

  const hemiLight = new THREE.HemisphereLight("#a7d0ea", "#6f5b3a", 0.92);
  scene.add(hemiLight);

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(...ATMOSPHERES.morning.sunDir).normalize() },
      uZenithColor: { value: new THREE.Color(ATMOSPHERES.morning.zenith) },
      uHorizonColor: { value: new THREE.Color(ATMOSPHERES.morning.horizon) },
      uGroundColor: { value: new THREE.Color(ATMOSPHERES.morning.ground) },
      uSunColor: { value: new THREE.Color(ATMOSPHERES.morning.sunColor) },
      uCloudColor: { value: new THREE.Color(ATMOSPHERES.morning.cloud) },
      uStarIntensity: { value: 0 },
      uCloudCoverage: { value: ATMOSPHERES.morning.cloudCoverage },
    },
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(95, 32, 20), skyMat);
  scene.add(skyDome);

  // Practical warm lights (gate lanterns, Bilona slow hearth, Bhunga sanctuary)
  const gateY = terrainHeight(0, 6.2);
  const lanternLights: THREE.PointLight[] = [
    new THREE.PointLight("#ffaa44", 0.35, 9, 2),
    new THREE.PointLight("#ffaa44", 0.35, 9, 2),
    new THREE.PointLight("#ff8c2c", 0.65, 8, 2),
    new THREE.PointLight("#ffaa44", 0.35, 9, 2),
  ];
  lanternLights[0].position.set(-2.95, gateY + 2.35, 6.2);
  lanternLights[1].position.set(2.95, gateY + 2.35, 6.2);
  lanternLights[2].position.set(0.55, terrainHeight(0.55, -1.95) + 0.85, -1.95);
  lanternLights[3].position.set(-4.32, terrainHeight(-4.32, -2.0) + 1.32, -2.0);
  for (const pl of lanternLights) scene.add(pl);

  // -------------------------------------------------------------------------
  // TERRAIN + INSTANCED GRASS, PEBBLES, MARIGOLDS & TREES
  // -------------------------------------------------------------------------
  const terrain = createTerrainMesh(profile.terrainSegments);
  scene.add(terrain);

  const rand = makeSeeded(283670);

  // Instanced Grass Blades with custom wind GLSL shader
  const bladeGeo = new THREE.PlaneGeometry(0.065, 0.38, 1, 2);
  bladeGeo.translate(0, 0.19, 0);
  const grassCount = profile.grassCount;
  const grassColors = new Float32Array(grassCount * 3);
  const grassMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uWindStrength: { value: 1.0 },
      uSunColor: { value: new THREE.Color(ATMOSPHERES.morning.sunColor) },
      uFogColor: { value: new THREE.Color(ATMOSPHERES.morning.fogColor) },
      uAmbient: { value: ATMOSPHERES.morning.ambientGrass },
      uFogDensity: { value: ATMOSPHERES.morning.fogDensity },
    },
    vertexShader: GRASS_VERTEX_SHADER,
    fragmentShader: GRASS_FRAGMENT_SHADER,
  });
  const grassInst = new THREE.InstancedMesh(bladeGeo, grassMat, grassCount);
  const dummy = new THREE.Object3D();
  let placed = 0;
  let attempts = 0;
  while (placed < grassCount && attempts < grassCount * 6) {
    attempts++;
    const x = (rand() - 0.5) * 34;
    const z = (rand() - 0.5) * 32;
    const onPath = Math.abs(x - pathCenterX(z)) < 1.3 && z > -3.5 && z < 11.8;
    const insideBilona = Math.hypot(x + 0.2, z + 2.1) < 2.55;
    const insideBhunga = Math.hypot(x + 5.7, z + 3.6) < 2.75;
    const insideGate = Math.abs(x) < 3.4 && Math.abs(z - 6.2) < 1.4;
    const insideSoil = x > 2.8 && x < 7.2 && z > 1.2 && z < 4.5;
    if (onPath || insideBilona || insideBhunga || insideGate || insideSoil) continue;
    const y = terrainHeight(x, z);
    const sc = 0.72 + rand() * 0.95;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, (rand() - 0.5) * 0.2);
    dummy.scale.set(sc, sc * (0.85 + rand() * 0.65), sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(placed, dummy.matrix);
    const tone = rand();
    grassColors[placed * 3] = 0.24 + tone * 0.14;
    grassColors[placed * 3 + 1] = 0.4 + tone * 0.18;
    grassColors[placed * 3 + 2] = 0.16 + tone * 0.08;
    placed++;
  }
  grassInst.count = placed;
  bladeGeo.setAttribute("aInstanceColor", new THREE.InstancedBufferAttribute(grassColors, 3));
  grassInst.instanceMatrix.needsUpdate = true;
  scene.add(grassInst);

  // Instanced Aravalli rocks & sandy pathway edging stones
  const pebbleGeo = new THREE.DodecahedronGeometry(0.14, 0);
  const pebbles = new THREE.InstancedMesh(pebbleGeo, mats.stonePaving, profile.pebbleCount);
  pebbles.castShadow = profile.shadows;
  pebbles.receiveShadow = true;
  for (let i = 0; i < profile.pebbleCount; i++) {
    const alongPath = i < profile.pebbleCount * 0.5;
    const z = alongPath ? -2 + rand() * 13 : (rand() - 0.5) * 28;
    const side = rand() > 0.5 ? 1 : -1;
    const x = alongPath ? pathCenterX(z) + side * (1.28 + rand() * 0.35) : (rand() - 0.5) * 32;
    const y = terrainHeight(x, z) + 0.02;
    const s = alongPath ? 0.55 + rand() * 0.65 : 0.7 + rand() * 1.4;
    dummy.position.set(x, y, z);
    dummy.rotation.set(rand(), rand() * Math.PI, rand());
    dummy.scale.set(s * 1.25, s * 0.52, s);
    dummy.updateMatrix();
    pebbles.setMatrixAt(i, dummy.matrix);
  }
  pebbles.instanceMatrix.needsUpdate = true;
  scene.add(pebbles);

  // Neem trees framing the Pilani estate
  const treeCoords: Array<[number, number, number]> = [
    [-9.4, -4.5, 1.38],
    [-8.2, 2.2, 1.08],
    [-2.6, -6.2, 1.26],
    [3.2, -6.6, 1.32],
    [8.8, -4.1, 1.22],
    [8.4, 2.4, 1.08],
    [-6.6, 8.4, 1.18],
    [6.6, 8.4, 1.14],
    [-11.8, 0.8, 1.42],
    [11.4, -0.6, 1.35],
  ];
  const trees: THREE.Group[] = [];
  for (const [tx, tz, ts] of treeCoords) {
    const t = buildNeemTree(mats, tx, tz, ts);
    trees.push(t);
    scene.add(t);
  }

  // -------------------------------------------------------------------------
  // ZONE 0: GRAND RAJASTHANI MAIN GATE ("LADO ORGANICS HERITAGE POL")
  // -------------------------------------------------------------------------
  const gateGroup = new THREE.Group();
  gateGroup.position.set(0, gateY, 6.2);
  scene.add(gateGroup);

  const threshold = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.14, 2.45), mats.stonePaving);
  threshold.position.y = 0.04;
  threshold.receiveShadow = true;
  gateGroup.add(threshold);

  for (const side of [-1, 1]) {
    const px = side * 2.25;
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.68, 1.22), mats.sandstoneCarved);
    base.position.set(px, 0.34, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.98, 2.4, 0.98), mats.sandstone);
    shaft.position.set(px, 1.82, 0);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    const corniceA = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.16, 1.18), mats.limePlaster);
    corniceA.position.set(px, 2.98, 0);
    const corniceB = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.18, 1.26), mats.sandstoneCarved);
    corniceB.position.set(px, 3.16, 0);
    gateGroup.add(base, shaft, corniceA, corniceB);

    // Chhatri cupola (4 columns + carved cornice + white lime dome + brass kalash)
    for (const [ox, oz] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.72, 10), mats.sandstone);
      col.position.set(px + ox, 3.58, oz);
      col.castShadow = true;
      gateGroup.add(col);
    }
    const chhajja = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.72, 0.14, 16), mats.sandstoneCarved);
    chhajja.position.set(px, 3.96, 0);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 12), mats.limePlaster);
    dome.scale.y = 0.84;
    dome.position.set(px, 4.18, 0);
    dome.castShadow = true;
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.06, 0.34, 10), mats.brass);
    spire.position.set(px, 4.7, 0);
    const kalash = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 8), mats.brass);
    kalash.position.set(px, 4.65, 0);
    gateGroup.add(chhajja, dome, spire, kalash);

    // Gold-framed real Ladologo.png plaque (front face proud of pillar)
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.82, 0.07), mats.brass);
    frame.position.set(px, 1.62, 0.51);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.74, 0.05), mats.ivoryFrame);
    back.position.set(px, 1.62, 0.53);
    const logoPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.04, 0.69),
      new THREE.MeshBasicMaterial({ map: mats.logoTex, transparent: true })
    );
    logoPlane.position.set(px, 1.62, 0.565);
    gateGroup.add(frame, back, logoPlane);

    // Outer hanging brass lantern
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.14), mats.sandstoneCarved);
    bracket.position.set(px + side * 0.58, 2.52, 0);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), mats.lanternGlass);
    globe.scale.y = 1.38;
    globe.position.set(px + side * 0.7, 2.32, 0);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.1, 10), mats.brass);
    cap.position.set(px + side * 0.7, 2.48, 0);
    gateGroup.add(bracket, globe, cap);

    // Open carved teakwood double door wings angled inward
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.35, 1.08), mats.darkTeak);
    door.position.set(side * 1.24, 1.35, -0.58);
    door.castShadow = true;
    gateGroup.add(door);
    for (let r = 0; r < 3; r++) {
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mats.brass);
      stud.position.set(side * 1.18, 0.72 + r * 0.58, -0.58);
      gateGroup.add(stud);
    }
  }

  // Grand archway lintel, banner front/back, cusped corbels & marigold toran
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.62, 0.8), mats.sandstone);
  lintel.position.y = 3.1;
  lintel.castShadow = true;
  const lintelCap = new THREE.Mesh(new THREE.BoxGeometry(4.15, 0.16, 0.92), mats.sandstoneCarved);
  lintelCap.position.y = 3.45;
  const signboard = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.88, 0.56), mats.limePlaster);
  signboard.position.y = 3.92;
  signboard.castShadow = true;
  const signboardCap = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 0.65), mats.sandstoneCarved);
  signboardCap.position.y = 4.42;
  const crestOrb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), mats.brass);
  crestOrb.scale.y = 0.82;
  crestOrb.position.y = 4.68;
  const crestSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.055, 0.34, 10), mats.brass);
  crestSpire.position.y = 5.02;
  gateGroup.add(lintel, lintelCap, signboard, signboardCap, crestOrb, crestSpire);

  const bannerFront = new THREE.Mesh(
    new THREE.PlaneGeometry(2.78, 0.8),
    new THREE.MeshBasicMaterial({ map: mats.bannerTex })
  );
  bannerFront.position.set(0, 3.92, 0.29);
  const bannerBack = bannerFront.clone();
  bannerBack.position.z = -0.29;
  bannerBack.rotation.y = Math.PI;
  gateGroup.add(bannerFront, bannerBack);

  for (const side of [-1, 1]) {
    const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.52, 0.66), mats.sandstoneCarved);
    corbel.position.set(side * 1.38, 2.55, 0);
    const cusped = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), mats.sandstone);
    cusped.position.set(side * 1.44, 2.26, 0);
    gateGroup.add(corbel, cusped);
  }

  // Instanced marigold & mango-leaf toran across gate arch
  const toranGeo = new THREE.SphereGeometry(0.095, 8, 6);
  const toran = new THREE.InstancedMesh(toranGeo, mats.marigold, 17);
  for (let i = -8; i <= 8; i++) {
    const tx = i * 0.2;
    const sag = -0.24 * (1 - (i / 8) * (i / 8));
    dummy.position.set(tx, 2.75 + sag, 0.42);
    dummy.scale.set(0.95, 1.1, 0.85);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    toran.setMatrixAt(i + 8, dummy.matrix);
    toran.setColorAt(i + 8, new THREE.Color(i % 2 === 0 ? "#f4a11a" : "#2e7c33"));
  }
  toran.instanceMatrix.needsUpdate = true;
  if (toran.instanceColor) toran.instanceColor.needsUpdate = true;
  gateGroup.add(toran);

  // Swinging Brass Welcome Bell
  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, 2.76, 0);
  const bellChain = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 6), mats.brass);
  bellChain.position.y = -0.12;
  const bellBody = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.2, 0.24, 18), mats.brass);
  bellBody.position.y = -0.34;
  bellBody.castShadow = true;
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), mats.darkTeak);
  clapper.position.y = -0.46;
  bellPivot.add(bellChain, bellBody, clapper);
  gateGroup.add(bellPivot);

  // Compound perimeter sandstone walls flanking the gate
  for (const side of [-1, 1]) {
    for (let seg = 0; seg < 4; seg++) {
      const wx = side * (3.65 + seg * 2.15);
      const wy = terrainHeight(wx, 6.2);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(2.06, 1.24, 0.4), mats.sandstone);
      wall.position.set(wx, wy + 0.62, 6.2);
      wall.castShadow = true;
      wall.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.14, 0.48), mats.sandstoneCarved);
      cap.position.set(wx, wy + 1.28, 6.2);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), mats.limePlaster);
      finial.position.set(wx + side * 0.98, wy + 1.44, 6.2);
      scene.add(wall, cap, finial);
    }
  }

  // Waving Cloth Heritage Flag anchored cleanly at outer brass flagpole (GLSL vertex shader!)
  const flagX = -4.35, flagZ = 6.95, flagY = terrainHeight(flagX, flagZ);
  const flagPlinth = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.28, 0.5), mats.sandstoneCarved);
  flagPlinth.position.set(flagX, flagY + 0.14, flagZ);
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 3.7, 12), mats.brass);
  flagPole.position.set(flagX, flagY + 2.05, flagZ);
  flagPole.castShadow = true;
  const flagTip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), mats.brass);
  flagTip.position.set(flagX, flagY + 3.94, flagZ);
  const flagGeo = new THREE.PlaneGeometry(1.06, 0.7, 20, 10);
  flagGeo.translate(0.58, 0, 0);
  const flagMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uMap: { value: mats.logoTex },
      uTint: { value: 1.0 },
    },
    vertexShader: FLAG_VERTEX_SHADER,
    fragmentShader: FLAG_FRAGMENT_SHADER,
  });
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(flagX, flagY + 3.42, flagZ);
  scene.add(flagPlinth, flagPole, flagTip, flagMesh);

  // Pathway Heritage Signposts
  for (const [sx, sz] of [[-1.6, 3.1], [1.7, 0.4]]) {
    const sy = terrainHeight(sx, sz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.62, 10), mats.darkTeak);
    post.position.set(sx, sy + 0.81, sz);
    post.castShadow = true;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.58, 0.1), mats.brass);
    frame.position.set(sx, sy + 1.42, sz);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.5),
      new THREE.MeshBasicMaterial({ map: mats.logoTex, transparent: true })
    );
    face.position.set(sx, sy + 1.42, sz + 0.056);
    const faceBack = face.clone();
    faceBack.position.z = sz - 0.056;
    faceBack.rotation.y = Math.PI;
    scene.add(post, frame, face, faceBack);
  }

  // -------------------------------------------------------------------------
  // ZONE 1: THARPARKAR HERD + ANIMATED GLSL WATER KUND
  // -------------------------------------------------------------------------
  const hx = -3.3, hz = 1.1, hy = terrainHeight(hx, hz);
  const kundOuter = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.44, 0.82), mats.stonePaving);
  kundOuter.position.set(hx + 1.35, hy + 0.22, hz + 0.75);
  kundOuter.castShadow = true;
  kundOuter.receiveShadow = true;
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(...ATMOSPHERES.morning.sunDir).normalize() },
      uSunColor: { value: new THREE.Color(ATMOSPHERES.morning.sunColor) },
      uSkyColor: { value: new THREE.Color(ATMOSPHERES.morning.horizon) },
      uDeepColor: { value: new THREE.Color(ATMOSPHERES.morning.waterDeep) },
      uShallowColor: { value: new THREE.Color(ATMOSPHERES.morning.waterShallow) },
    },
    vertexShader: WATER_VERTEX_SHADER,
    fragmentShader: WATER_FRAGMENT_SHADER,
  });
  const waterGeo = new THREE.PlaneGeometry(1.32, 0.6, 28, 14);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(hx + 1.35, hy + 0.445, hz + 0.75);
  const fodderMound = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 0.56, 16), mats.fodder);
  fodderMound.position.set(hx - 1.65, hy + 0.28, hz - 0.8);
  fodderMound.castShadow = true;
  scene.add(kundOuter, waterMesh, fodderMound);

  const cows: CowRig[] = [
    (() => {
      const rig = buildCowRig(mats, 1.0, 0);
      rig.baseY = terrainHeight(-3.8, 1.4);
      rig.root.position.set(-3.8, rig.baseY, 1.4);
      rig.root.rotation.y = 0.42;
      return rig;
    })(),
    (() => {
      const rig = buildCowRig(mats, 1.0, 1.85);
      rig.baseY = terrainHeight(-2.4, 0.35);
      rig.root.position.set(-2.4, rig.baseY, 0.35);
      rig.root.rotation.y = -2.1;
      return rig;
    })(),
    (() => {
      const rig = buildCowRig(mats, 0.68, 3.1);
      rig.baseY = terrainHeight(-2.75, 2.05);
      rig.root.position.set(-2.75, rig.baseY, 2.05);
      rig.root.rotation.y = 0.9;
      return rig;
    })(),
  ];
  for (const c of cows) {
    const sc = c === cows[2] ? 0.68 : 1.0;
    c.root.add(buildContactShadow(mats.contactShadowTex, 1.05 * sc, 0.56 * sc, 0.58));
    scene.add(c.root);
  }

  // -------------------------------------------------------------------------
  // ZONE 2: BILONA DAIRY PAVILION & LIVE WOODEN MATHANI
  // -------------------------------------------------------------------------
  const cx = -0.2, cz = -2.1, cy = terrainHeight(cx, cz);
  const bilonaBase = new THREE.Mesh(new THREE.CylinderGeometry(2.38, 2.48, 0.2, 28), mats.stonePaving);
  bilonaBase.position.set(cx, cy + 0.08, cz);
  bilonaBase.receiveShadow = true;
  scene.add(bilonaBase);

  for (const [px, pz] of [[-1.5, -1.3], [1.5, -1.3], [-1.5, 1.3], [1.5, 1.3]]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 1.9, 12), mats.darkTeak);
    col.position.set(cx + px, cy + 1.1, cz + pz);
    col.castShadow = true;
    scene.add(col);
  }
  const bilonaRoof = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.16, 3.08), mats.thatch);
  bilonaRoof.position.set(cx, cy + 2.08, cz);
  bilonaRoof.castShadow = true;
  const bilonaFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.78, 0.1), mats.brass);
  bilonaFrame.position.set(cx, cy + 2.34, cz + 1.5);
  const bilonaLogo = new THREE.Mesh(
    new THREE.PlaneGeometry(1.08, 0.72),
    new THREE.MeshBasicMaterial({ map: mats.logoTex, transparent: true })
  );
  bilonaLogo.position.set(cx, cy + 2.34, cz + 1.56);
  scene.add(bilonaRoof, bilonaFrame, bilonaLogo);

  const matka = new THREE.Mesh(new THREE.SphereGeometry(0.46, 20, 14), mats.terracotta);
  matka.scale.y = 0.88;
  matka.position.set(cx - 0.45, cy + 0.52, cz + 0.1);
  matka.castShadow = true;
  const matkaRim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.25, 0.16, 18), mats.terracotta);
  matkaRim.position.set(cx - 0.45, cy + 0.9, cz + 0.1);
  scene.add(matka, matkaRim);

  const churnerPivot = new THREE.Group();
  churnerPivot.position.set(cx - 0.45, cy + 1.12, cz + 0.1);
  const shaftMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 1.32, 10), mats.teakWood);
  const paddleA = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.08), mats.darkTeak);
  paddleA.position.y = -0.44;
  const paddleB = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.34), mats.darkTeak);
  paddleB.position.y = -0.44;
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.32, 8), mats.brass);
  handle.rotation.z = Math.PI / 2;
  handle.position.y = 0.58;
  churnerPivot.add(shaftMesh, paddleA, paddleB, handle);
  scene.add(churnerPivot);

  const hearth = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.45, 0.38, 18), mats.bhungaMud);
  hearth.position.set(cx + 0.75, cy + 0.34, cz + 0.15);
  hearth.castShadow = true;
  const gheeVessel = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 12), mats.brass);
  gheeVessel.scale.y = 0.76;
  gheeVessel.position.set(cx + 0.75, cy + 0.66, cz + 0.15);
  gheeVessel.castShadow = true;
  const hearthGlow = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mats.flame);
  hearthGlow.position.set(cx + 0.75, cy + 0.38, cz + 0.48);
  scene.add(hearth, gheeVessel, hearthGlow);

  // -------------------------------------------------------------------------
  // ZONE 3: BIOGAS DIGESTER & THARPARKAR DHOOP TABLE
  // -------------------------------------------------------------------------
  const gx = 4.9, gz = -2.5, gy = terrainHeight(gx, gz);
  const bioRing = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.32, 0.46, 28), mats.stonePaving);
  bioRing.position.set(gx - 0.85, gy + 0.2, gz);
  bioRing.castShadow = true;
  const bioDome = new THREE.Mesh(new THREE.SphereGeometry(1.16, 28, 16), mats.biogasDome);
  bioDome.scale.y = 0.74;
  bioDome.position.set(gx - 0.85, gy + 0.44, gz);
  bioDome.castShadow = true;
  const bioValve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.44, 12), mats.brass);
  bioValve.position.set(gx - 0.85, gy + 1.36, gz);
  scene.add(bioRing, bioDome, bioValve);

  const dhoopTable = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.1, 1.04), mats.teakWood);
  dhoopTable.position.set(gx + 0.95, gy + 0.58, gz + 0.45);
  dhoopTable.castShadow = true;
  scene.add(dhoopTable);
  for (const [lx, lz] of [[-0.6, -0.35], [0.6, -0.35], [-0.6, 0.35], [0.6, 0.35]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.58, 8), mats.darkTeak);
    leg.position.set(gx + 0.95 + lx, gy + 0.29, gz + 0.45 + lz);
    scene.add(leg);
  }
  for (let d = 0; d < 4; d++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.3, 12), mats.darkTeak);
    cone.position.set(gx + 0.45 + d * 0.32, gy + 0.78, gz + 0.45);
    cone.castShadow = true;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), mats.flame);
    tip.position.set(gx + 0.45 + d * 0.32, gy + 0.93, gz + 0.45);
    scene.add(cone, tip);
  }

  // -------------------------------------------------------------------------
  // ZONE 4: VERMICOMPOST BEDS & KESAR SAFFRON PATCH
  // -------------------------------------------------------------------------
  const sx = 4.4, sz = 2.8, sy = terrainHeight(sx, sz);
  for (let bed = 0; bed < 2; bed++) {
    const bzOff = (bed - 0.5) * 1.48;
    const rim = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.38, 1.08), mats.sandstoneCarved);
    rim.position.set(sx, sy + 0.19, sz + bzOff);
    rim.castShadow = true;
    rim.receiveShadow = true;
    const compost = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.12, 0.88), mats.compostSoil);
    compost.position.set(sx, sy + 0.38, sz + bzOff);
    compost.receiveShadow = true;
    scene.add(rim, compost);
    for (let k = -2; k <= 2; k++) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.028, 0.34, 6), mats.leafDark);
      stem.position.set(sx + k * 0.42, sy + 0.58, sz + bzOff);
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mats.leafLight);
      leaf.scale.set(1.25, 0.55, 0.95);
      leaf.position.set(sx + k * 0.42, sy + 0.78, sz + bzOff);
      scene.add(stem, leaf);
    }
  }
  const kesarBed = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 1.88), mats.sandstoneCarved);
  kesarBed.position.set(sx + 2.1, sy + 0.14, sz + 0.2);
  kesarBed.castShadow = true;
  scene.add(kesarBed);
  for (let k = -2; k <= 2; k++) {
    const bloom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12, 0), mats.saffronPetal);
    bloom.position.set(sx + 2.1, sy + 0.38, sz + 0.2 + k * 0.35);
    const stigma = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5), mats.saffronStigma);
    stigma.position.set(sx + 2.1, sy + 0.46, sz + 0.2 + k * 0.35);
    scene.add(bloom, stigma);
  }

  // -------------------------------------------------------------------------
  // ZONE 5: CIRCULAR MUD BHUNGA, TULSI VRINDAVAN, PEACOCK & DIYAS
  // -------------------------------------------------------------------------
  const bx = -5.7, bz = -3.6, by = terrainHeight(bx, bz);
  const bhungaBase = new THREE.Mesh(new THREE.CylinderGeometry(2.58, 2.66, 0.2, 32), mats.stonePaving);
  bhungaBase.position.set(bx, by + 0.08, bz);
  bhungaBase.receiveShadow = true;
  const bhungaWall = new THREE.Mesh(new THREE.CylinderGeometry(1.88, 1.88, 1.72, 32), mats.bhungaMud);
  bhungaWall.position.set(bx, by + 1.02, bz);
  bhungaWall.castShadow = true;
  bhungaWall.receiveShadow = true;
  const lippanBand = new THREE.Mesh(new THREE.CylinderGeometry(1.91, 1.91, 0.16, 32), mats.limePlaster);
  lippanBand.position.set(bx, by + 1.78, bz);
  const bhungaRoof = new THREE.Mesh(new THREE.ConeGeometry(2.38, 1.5, 32), mats.thatch);
  bhungaRoof.position.set(bx, by + 2.58, bz);
  bhungaRoof.castShadow = true;
  const bhungaKalash = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), mats.brass);
  bhungaKalash.scale.y = 0.85;
  bhungaKalash.position.set(bx, by + 3.36, bz);
  const bhungaDoor = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.18, 0.14), mats.darkTeak);
  bhungaDoor.position.set(bx + 1.15, by + 0.84, bz + 1.44);
  bhungaDoor.rotation.y = 0.65;
  const doorLantern = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mats.lanternGlass);
  doorLantern.scale.y = 1.3;
  doorLantern.position.set(bx + 1.38, by + 1.32, bz + 1.62);
  const tulsiBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.56), mats.sandstone);
  tulsiBase.position.set(bx + 2.4, by + 0.3, bz + 2.3);
  tulsiBase.castShadow = true;
  const tulsiPlant = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), mats.leafLight);
  tulsiPlant.position.set(bx + 2.4, by + 0.78, bz + 2.3);
  const potA = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), mats.terracotta);
  potA.position.set(bx + 2.1, by + 0.32, bz + 1.3);
  const potB = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), mats.terracotta);
  potB.position.set(bx + 2.1, by + 0.66, bz + 1.3);
  scene.add(bhungaBase, bhungaWall, lippanBand, bhungaRoof, bhungaKalash, bhungaDoor, doorLantern, tulsiBase, tulsiPlant, potA, potB);

  // Peacock ("Mor") near Tulsi Courtyard
  const peacockGroup = new THREE.Group();
  const px = -3.85, pz = -3.2, py = terrainHeight(px, pz);
  peacockGroup.position.set(px, py, pz);
  const pBody = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mats.peacockBlue);
  pBody.scale.set(1.2, 0.9, 0.9);
  pBody.position.y = 0.38;
  const pNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.34, 10), mats.peacockBlue);
  pNeck.position.set(0.14, 0.56, 0);
  pNeck.rotation.z = -0.3;
  const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), mats.peacockBlue);
  pHead.position.set(0.23, 0.74, 0);
  const pBeak = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.09, 6), mats.brass);
  pBeak.rotation.z = -Math.PI / 2;
  pBeak.position.set(0.32, 0.73, 0);
  peacockGroup.add(pBody, pNeck, pHead, pBeak);
  for (let i = -3; i <= 3; i++) {
    const feather = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.022, 0.56, 8), mats.peacockEmerald);
    feather.position.set(-0.34, 0.49 - Math.abs(i) * 0.045, i * 0.095);
    feather.rotation.z = 1.25 - Math.abs(i) * 0.08;
    const eyeSpot = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), mats.brass);
    eyeSpot.position.set(-0.56, 0.58 - Math.abs(i) * 0.05, i * 0.125);
    peacockGroup.add(feather, eyeSpot);
  }
  scene.add(peacockGroup);

  // Evening Terracotta Diyas
  const diyaFlames: THREE.Mesh[] = [];
  for (const [dx, dz] of DIYA_POSITIONS) {
    const dy = terrainHeight(dx, dz);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.12, 12), mats.terracotta);
    bowl.position.set(dx, dy + 0.06, dz);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 8), mats.flame);
    fl.position.set(dx, dy + 0.18, dz);
    fl.visible = false;
    diyaFlames.push(fl);
    scene.add(bowl, fl);
  }

  // -------------------------------------------------------------------------
  // ZONE 6: ROTATING PRODUCT SHOWROOM PLINTH
  // -------------------------------------------------------------------------
  const plinthX = 1.9, plinthZ = 2.0, plinthY = terrainHeight(plinthX, plinthZ);
  const plinthGroup = new THREE.Group();
  plinthGroup.position.set(plinthX, plinthY, plinthZ);
  const plinthShadow = buildContactShadow(mats.contactShadowTex, 1.38, 1.38, 0.62);
  const tierA = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.18, 0.24, 40), mats.biogasDome);
  tierA.position.y = 0.12;
  tierA.receiveShadow = true;
  tierA.castShadow = true;
  const tierB = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.06, 0.09, 40), mats.brass);
  tierB.position.y = 0.285;
  const tierC = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.94, 0.12, 40), mats.ivoryFrame);
  tierC.position.y = 0.39;
  tierC.receiveShadow = true;
  const slateTop = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.86, 0.03, 40), mats.plinthSlate);
  slateTop.position.y = 0.455;
  slateTop.receiveShadow = true;
  const showroomKey = new THREE.PointLight("#fff2d2", 0.95, 5.5, 2);
  showroomKey.position.set(0.45, 2.35, 1.15);
  let productMesh = buildProductShowcase(initialKind, mats);
  const floatLogo = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.5),
    new THREE.MeshBasicMaterial({ map: mats.logoTex, transparent: true })
  );
  floatLogo.position.y = 2.15;
  plinthGroup.add(plinthShadow, tierA, tierB, tierC, slateTop, showroomKey, productMesh, floatLogo);
  scene.add(plinthGroup);

  // -------------------------------------------------------------------------
  // ARTICULATED KAKA JI TOUR GUIDE
  // -------------------------------------------------------------------------
  const guide = buildGuideRig(mats);
  guide.root.add(buildContactShadow(mats.contactShadowTex, 0.48, 0.44, 0.55));
  scene.add(guide.root);

  // -------------------------------------------------------------------------
  // GPU PARTICLE SYSTEMS (POLLEN / FIREFLIES + DHOOP & HEARTH SMOKE)
  // -------------------------------------------------------------------------
  const pollenCount = profile.pollenCount;
  const pollenPos = new Float32Array(pollenCount * 3);
  const pollenScale = new Float32Array(pollenCount);
  const pollenPhase = new Float32Array(pollenCount);
  for (let i = 0; i < pollenCount; i++) {
    pollenPos[i * 3] = (rand() - 0.5) * 26;
    pollenPos[i * 3 + 1] = 0.6 + rand() * 5.2;
    pollenPos[i * 3 + 2] = (rand() - 0.5) * 24;
    pollenScale[i] = 0.55 + rand() * 1.1;
    pollenPhase[i] = rand() * Math.PI * 2;
  }
  const pollenGeo = new THREE.BufferGeometry();
  pollenGeo.setAttribute("position", new THREE.BufferAttribute(pollenPos, 3));
  pollenGeo.setAttribute("aScale", new THREE.BufferAttribute(pollenScale, 1));
  pollenGeo.setAttribute("aPhase", new THREE.BufferAttribute(pollenPhase, 1));
  const pollenMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, profile.maxDpr) },
      uBaseSize: { value: 16.0 },
      uColor: { value: new THREE.Color("#ffe59b") },
      uOpacity: { value: 0.42 },
    },
    vertexShader: PARTICLE_VERTEX_SHADER,
    fragmentShader: PARTICLE_FRAGMENT_SHADER,
  });
  const pollenPoints = new THREE.Points(pollenGeo, pollenMat);
  scene.add(pollenPoints);

  const smokeCount = profile.smokeCount;
  const smokePuffs: SmokePuff[] = [];
  for (let i = 0; i < smokeCount; i++) {
    const isDhoop = i < Math.ceil(smokeCount * 0.6);
    smokePuffs.push({
      origin: isDhoop
        ? new THREE.Vector3(gx + 0.92, gy + 0.95, gz + 0.45)
        : new THREE.Vector3(cx + 0.75, cy + 0.85, cz + 0.15),
      phase: rand(),
      speed: 0.24 + rand() * 0.16,
      maxRise: isDhoop ? 1.85 : 1.35,
      driftX: (rand() - 0.5) * 0.28,
      driftZ: (rand() - 0.5) * 0.24,
    });
  }
  const smokePos = new Float32Array(smokeCount * 3);
  const smokeScale = new Float32Array(smokeCount);
  const smokePhase = new Float32Array(smokeCount);
  for (let i = 0; i < smokeCount; i++) {
    smokeScale[i] = 1.6;
    smokePhase[i] = i;
  }
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute("position", new THREE.BufferAttribute(smokePos, 3));
  smokeGeo.setAttribute("aScale", new THREE.BufferAttribute(smokeScale, 1));
  smokeGeo.setAttribute("aPhase", new THREE.BufferAttribute(smokePhase, 1));
  const smokeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, profile.maxDpr) },
      uBaseSize: { value: 28.0 },
      uColor: { value: new THREE.Color("#ece6da") },
      uOpacity: { value: 0.32 },
    },
    vertexShader: PARTICLE_VERTEX_SHADER,
    fragmentShader: PARTICLE_FRAGMENT_SHADER,
  });
  const smokePoints = new THREE.Points(smokeGeo, smokeMat);
  scene.add(smokePoints);

  // Soaring doves overhead
  const birds: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const bird = new THREE.Group();
    const wingGeo = new THREE.PlaneGeometry(0.28, 0.12);
    const wingMat = new THREE.MeshBasicMaterial({ color: "#faf7f0", side: THREE.DoubleSide });
    const wL = new THREE.Mesh(wingGeo, wingMat);
    wL.position.x = -0.14;
    const wR = new THREE.Mesh(wingGeo, wingMat);
    wR.position.x = 0.14;
    bird.add(wL, wR);
    birds.push(bird);
    scene.add(bird);
  }

  // -------------------------------------------------------------------------
  // STATE, ATMOSPHERE, CAMERA TRANSITIONS & INTERACTIONS
  // -------------------------------------------------------------------------
  let currentAtmosphere: FarmAtmosphere = "morning";
  let autoTour = false;
  let tourIndex = 0;
  let tourElapsed = 0;
  const tourOrder: FarmActivityId[] = ["gate", "herd", "bilona", "biogas", "soil", "bhunga", "overview"];

  let camLerpActive = false;
  const desiredTarget = new THREE.Vector3(...initCam.target);
  const desiredPos = camera.position.clone();
  let gateWalkEnd = 0;
  let bellPulseEnd = 0;
  let fastChurnEnd = 0;
  let herdCallEnd = 0;
  let dhoopBoostEnd = 0;
  let diyasForceOn = false;

  const projVec = new THREE.Vector3();

  const applyAtmosphere = (mode: FarmAtmosphere) => {
    currentAtmosphere = mode;
    const p = ATMOSPHERES[mode];
    sunLight.position.set(...p.sunDir);
    sunLight.color.set(p.sunColor);
    sunLight.intensity = p.sunIntensity;
    hemiLight.color.set(p.hemiSky);
    hemiLight.groundColor.set(p.hemiGround);
    hemiLight.intensity = p.hemiIntensity;
    fog.color.set(p.fogColor);
    fog.density = p.fogDensity;
    renderer.toneMappingExposure = p.exposure;

    skyMat.uniforms.uSunDir.value.set(...p.sunDir).normalize();
    skyMat.uniforms.uZenithColor.value.set(p.zenith);
    skyMat.uniforms.uHorizonColor.value.set(p.horizon);
    skyMat.uniforms.uGroundColor.value.set(p.ground);
    skyMat.uniforms.uSunColor.value.set(p.sunColor);
    skyMat.uniforms.uCloudColor.value.set(p.cloud);
    skyMat.uniforms.uStarIntensity.value = p.stars;
    skyMat.uniforms.uCloudCoverage.value = p.cloudCoverage;

    grassMat.uniforms.uSunColor.value.set(p.sunColor);
    grassMat.uniforms.uFogColor.value.set(p.fogColor);
    grassMat.uniforms.uAmbient.value = p.ambientGrass;
    grassMat.uniforms.uFogDensity.value = p.fogDensity;

    waterMat.uniforms.uSunDir.value.set(...p.sunDir).normalize();
    waterMat.uniforms.uSunColor.value.set(p.sunColor);
    waterMat.uniforms.uSkyColor.value.set(p.horizon);
    waterMat.uniforms.uDeepColor.value.set(p.waterDeep);
    waterMat.uniforms.uShallowColor.value.set(p.waterShallow);

    flagMat.uniforms.uTint.value = mode === "night" ? 0.72 : 1.0;
    pollenMat.uniforms.uColor.value.set(mode === "night" ? "#ffd866" : "#fff1b8");
    pollenMat.uniforms.uOpacity.value = mode === "night" ? 0.88 : 0.44;
    pollenMat.uniforms.uBaseSize.value = mode === "night" ? 22.0 : 14.0;
    mats.lanternGlass.emissiveIntensity = mode === "night" ? 2.6 : mode === "golden" ? 1.8 : 0.85;

    for (const pl of lanternLights) pl.intensity = p.lanternIntensity;
    if (loadedHdrEnvs[mode]) scene.environment = loadedHdrEnvs[mode]!;
    if (bloomPass) bloomPass.strength = mode === "night" ? 0.26 : mode === "golden" ? 0.22 : 0.16;
    schedule();
  };

  const applyPresetCamera = (id: FarmActivityId) => {
    const preset = ACTIVITY_CAMERAS[id] || ACTIVITY_CAMERAS.overview;
    desiredTarget.set(...preset.target);
    desiredPos.set(
      preset.target[0] + Math.sin(preset.yaw) * Math.cos(preset.pitch) * preset.radius,
      preset.target[1] + Math.sin(preset.pitch) * preset.radius,
      preset.target[2] + Math.cos(preset.yaw) * Math.cos(preset.pitch) * preset.radius
    );
    camLerpActive = true;

    const spot = GUIDE_SPOTS[id] || GUIDE_SPOTS.overview;
    guide.goalX = spot.x;
    guide.goalZ = spot.z;
    guide.goalYaw = spot.faceYaw;
    if (reduced) {
      controls.target.copy(desiredTarget);
      camera.position.copy(desiredPos);
      camLerpActive = false;
      guide.x = spot.x;
      guide.z = spot.z;
      guide.yaw = spot.faceYaw;
      controls.update();
    }
    schedule();
  };

  const resize = () => {
    const w = Math.max(1, canvas.clientWidth || 1);
    const h = Math.max(1, canvas.clientHeight || 1);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const dpr = Math.min(window.devicePixelRatio || 1, profile.maxDpr);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    if (composer) {
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
    }
    pollenMat.uniforms.uPixelRatio.value = dpr;
    smokeMat.uniforms.uPixelRatio.value = dpr;
  };

  const applyQuality = (preset: QualityPreset, isAutoStep = false) => {
    if (!isAutoStep) activePreset = preset;
    const prevBloom = profile.bloom;
    quality = detectQualityProfile(preset);
    profile = QUALITY_PROFILES[quality];
    renderer.shadowMap.enabled = profile.shadows;
    sunLight.castShadow = profile.shadows;
    if (sunLight.shadow.map) {
      sunLight.shadow.map.dispose();
      sunLight.shadow.map = null;
    }
    sunLight.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
    if (prevBloom !== profile.bloom || !composer) setupComposer();
    resize();
    schedule();
  };

  let readyToRender = false;
  const schedule = () => {
    if (readyToRender && !disposed && visible && pageVisible && !frame) {
      frame = requestAnimationFrame(render);
    }
  };

  const stopUserControl = () => {
    camLerpActive = false;
    autoTour = false;
    gateWalkEnd = 0;
  };
  controls.addEventListener("start", stopUserControl);
  controls.addEventListener("change", schedule);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const step = event.shiftKey ? 0.24 : 0.13;
    const offset = camera.position.clone().sub(controls.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") spherical.theta -= step;
    else if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") spherical.theta += step;
    else if (event.key === "ArrowUp" || event.key.toLowerCase() === "w") spherical.phi = clamp(spherical.phi - step * 0.6, 0.2, 1.48);
    else if (event.key === "ArrowDown" || event.key.toLowerCase() === "s") spherical.phi = clamp(spherical.phi + step * 0.6, 0.2, 1.48);
    else if (event.key === "+" || event.key === "=") spherical.radius = clamp(spherical.radius - 1.1, controls.minDistance, controls.maxDistance);
    else if (event.key === "-") spherical.radius = clamp(spherical.radius + 1.1, controls.minDistance, controls.maxDistance);
    else if (event.key === "Home") {
      applyPresetCamera("overview");
      event.preventDefault();
      return;
    } else return;

    stopUserControl();
    offset.setFromSpherical(spherical);
    camera.position.copy(controls.target).add(offset);
    controls.update();
    event.preventDefault();
    schedule();
  };

  const onContextLost = (e: Event) => {
    e.preventDefault();
    if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    callbacks.onContextStatus?.("lost");
  };
  const onContextRestored = () => {
    callbacks.onContextStatus?.("restored");
    envTex.dispose();
    envTex = buildProceduralEnvMap(renderer);
    scene.environment = envTex;
    if (sunLight.shadow.map) {
      sunLight.shadow.map.dispose();
      sunLight.shadow.map = null;
    }
    applyAtmosphere(currentAtmosphere);
    setupComposer();
    resize();
    schedule();
  };
  const onVisibility = () => {
    pageVisible = document.visibilityState !== "hidden";
    if (pageVisible) {
      lastNow = performance.now();
      schedule();
    } else if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };

  canvas.addEventListener("keydown", onKeyDown);
  canvas.addEventListener("webglcontextlost", onContextLost, false);
  canvas.addEventListener("webglcontextrestored", onContextRestored, false);
  document.addEventListener("visibilitychange", onVisibility);
  const io = "IntersectionObserver" in window
    ? new IntersectionObserver(
        (entries) => {
          visible = entries[0]?.isIntersecting ?? true;
          if (visible) {
            lastNow = performance.now();
            schedule();
          } else if (frame) {
            cancelAnimationFrame(frame);
            frame = 0;
          }
        },
        { threshold: 0.01 }
      )
    : null;
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => { resize(); schedule(); }) : null;

  function render(now: number) {
    frame = 0;
    if (disposed || !visible || !pageVisible) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    const t = reduced ? 0 : now * 0.001;

    // Adaptive FPS sampler (auto-downgrades only when preset === "auto")
    fpsAccumFrames++;
    fpsAccumTime += dt;
    if (fpsAccumTime >= 0.45) {
      smoothedFps = Math.round(fpsAccumFrames / fpsAccumTime);
      fpsAccumFrames = 0;
      fpsAccumTime = 0;
      if (activePreset === "auto" && smoothedFps < 22 && quality !== "low") {
        lowFpsStreak++;
        if (lowFpsStreak >= 4) {
          lowFpsStreak = 0;
          applyQuality(quality === "high" ? "medium" : "low", true);
        }
      } else {
        lowFpsStreak = 0;
      }
    }

    // Camera rail glides
    if (now < gateWalkEnd && !reduced) {
      const p = 1 - (gateWalkEnd - now) / 3600;
      const smooth = p * p * (3 - 2 * p);
      controls.target.set(0, 1.5, 9.0 - smooth * 8.4);
      camera.position.set(Math.sin(smooth * Math.PI) * 0.45, 2.25, 14.0 - smooth * 8.8);
    } else if (autoTour && !reduced) {
      tourElapsed += dt;
      if (tourElapsed > 5.4) {
        tourElapsed = 0;
        tourIndex = (tourIndex + 1) % tourOrder.length;
        applyPresetCamera(tourOrder[tourIndex]);
      }
      if (camLerpActive) {
        const lerpAmt = Math.min(1, dt * 2.8);
        controls.target.lerp(desiredTarget, lerpAmt);
        camera.position.lerp(desiredPos, lerpAmt);
        if (camera.position.distanceTo(desiredPos) < 0.08) camLerpActive = false;
      } else {
        const off = camera.position.clone().sub(controls.target);
        off.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.085);
        camera.position.copy(controls.target).add(off);
      }
    } else if (camLerpActive) {
      const lerpAmt = Math.min(1, dt * 4.2);
      controls.target.lerp(desiredTarget, lerpAmt);
      camera.position.lerp(desiredPos, lerpAmt);
      if (camera.position.distanceTo(desiredPos) < 0.05 && controls.target.distanceTo(desiredTarget) < 0.05) {
        camLerpActive = false;
      }
    }

    controls.update();

    // Update shaders
    skyMat.uniforms.uTime.value = t;
    grassMat.uniforms.uTime.value = t;
    waterMat.uniforms.uTime.value = t;
    flagMat.uniforms.uTime.value = t;
    pollenMat.uniforms.uTime.value = t;
    smokeMat.uniforms.uTime.value = t;

    // Subtle tree wind sway
    for (let i = 0; i < trees.length; i++) {
      trees[i].rotation.z = Math.sin(t * 0.72 + i * 1.1) * 0.016;
    }

    // Swinging gate brass bell
    bellPivot.rotation.z =
      now < bellPulseEnd ? Math.sin(t * 14) * 0.42 : Math.sin(t * 1.3) * 0.055;

    // Bilona wooden mathani churning
    const churnSpeed = now < fastChurnEnd ? 7.2 : 3.2;
    churnerPivot.rotation.y = Math.sin(t * churnSpeed) * 1.45;
    churnerPivot.position.y = cy + 1.12 + Math.sin(t * churnSpeed * 2) * 0.04;

    // Rotating product plinth
    plinthGroup.rotation.y = t * 0.42;

    // Cattle natural idle/grazing/excited state machine
    const excited = now < herdCallEnd;
    for (const c of cows) {
      c.root.position.y = c.baseY + Math.sin(t * 1.35 + c.phase) * 0.012;
      c.headPivot.rotation.z = excited
        ? 0.22 + Math.sin(t * 4.8 + c.phase) * 0.14
        : -0.34 + Math.sin(t * 1.1 + c.phase) * 0.18;
      c.headPivot.rotation.y = Math.sin(t * 0.65 + c.phase) * 0.18;
      c.tailPivot.rotation.x = Math.sin(t * 3.1 + c.phase) * 0.26;
      const earFlick = Math.sin(t * 6.5 + c.phase * 2.3) > 0.92 ? 0.28 : 0;
      c.ears[0].rotation.x = 0.65 + earFlick;
      c.ears[1].rotation.x = -0.65 - earFlick * 0.6;
    }

    // Peacock subtle pride sway
    peacockGroup.rotation.y = 0.52 + Math.sin(t * 0.85) * 0.16;

    // Kaka Ji tour guide smooth walking & waving animation
    const dxG = guide.goalX - guide.x;
    const dzG = guide.goalZ - guide.z;
    const distG = Math.hypot(dxG, dzG);
    const walking = distG > 0.08;
    if (walking) {
      const step = Math.min(distG, dt * 2.3);
      guide.x += (dxG / distG) * step;
      guide.z += (dzG / distG) * step;
      const walkAngle = Math.atan2(dxG, dzG);
      guide.yaw += (walkAngle - guide.yaw) * Math.min(1, dt * 6);
    } else {
      guide.yaw += (guide.goalYaw - guide.yaw) * Math.min(1, dt * 4.5);
    }
    const stride = walking ? Math.sin(t * 9.0) * 0.45 : 0;
    guide.root.position.set(
      guide.x,
      terrainHeight(guide.x, guide.z) + (walking ? Math.abs(Math.sin(t * 9.0)) * 0.032 : 0),
      guide.z
    );
    guide.root.rotation.y = guide.yaw;
    guide.leftLeg.rotation.x = stride;
    guide.rightLeg.rotation.x = -stride;
    guide.rightArm.rotation.x = walking ? -stride * 0.65 : 0.08;
    guide.leftArm.rotation.z = walking ? 0.08 : -2.28 + Math.sin(t * 4.2) * 0.28;
    guide.leftArm.rotation.x = walking ? stride * 0.65 : -0.32;

    // Evening diya flames flicker
    const showDiyas = currentAtmosphere === "night" || currentAtmosphere === "golden" || diyasForceOn;
    for (let i = 0; i < diyaFlames.length; i++) {
      diyaFlames[i].visible = showDiyas;
      if (showDiyas) {
        const s = 0.88 + Math.sin(t * 13 + i * 1.9) * 0.16;
        diyaFlames[i].scale.set(1, s, 1);
      }
    }

    // Dhoop & hearth smoke particle drift
    const boost = now < dhoopBoostEnd ? 1.55 : 1.0;
    const smokeAttr = smokeGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < smokeCount; i++) {
      const p = smokePuffs[i];
      const life = (t * p.speed * boost + p.phase) % 1;
      smokeAttr.setXYZ(
        i,
        p.origin.x + Math.sin(t * 1.4 + i) * 0.14 + p.driftX * life,
        p.origin.y + life * p.maxRise * boost,
        p.origin.z + Math.cos(t * 1.2 + i) * 0.1 + p.driftZ * life
      );
    }
    smokeAttr.needsUpdate = true;

    // Soaring doves flapping overhead
    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      const ang = t * 0.26 + i * 1.57;
      b.position.set(Math.cos(ang) * 7.2, 5.2 + Math.sin(t * 1.8 + i) * 0.35, Math.sin(ang) * 5.6 - 1.0);
      b.rotation.y = -ang;
      const flap = Math.sin(t * 8.5 + i * 1.3) * 0.45;
      b.children[0].rotation.z = flap;
      b.children[1].rotation.z = -flap;
    }

    // Render (with optional controlled UnrealBloomPass on HIGH profile)
    if (composer) composer.render();
    else renderer.render(scene, camera);

    // Project 3D station anchors to screen percentages for accessible HTML hotspots
    if (callbacks.onHotspotsFrame) {
      const projected: ProjectedHotspot[] = ACTIVITY_ANCHORS.map((a) => {
        projVec.set(a.pos[0], a.pos[1], a.pos[2]).project(camera);
        return {
          id: a.id,
          x: (projVec.x * 0.5 + 0.5) * 100,
          y: (-projVec.y * 0.5 + 0.5) * 100,
          visible: projVec.z < 1 && projVec.x >= -0.96 && projVec.x <= 0.96 && projVec.y >= -0.92 && projVec.y <= 0.92,
        };
      });
      callbacks.onHotspotsFrame(projected);
    }

    // Throttled live telemetry for QA HUD / compass / minimap
    if (callbacks.onTelemetry && now - lastTelemetryAt >= profile.telemetryIntervalMs) {
      lastTelemetryAt = now;
      const off = camera.position.clone().sub(controls.target);
      callbacks.onTelemetry({
        backend: "three-webgl2",
        quality,
        fps: smoothedFps,
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        dpr: renderer.getPixelRatio(),
        cameraYawRad: Math.atan2(off.x, off.z),
        cameraPos: [camera.position.x, camera.position.y, camera.position.z],
      });
    }

    if (!reduced) schedule();
  }

  setupComposer();
  resize();
  applyAtmosphere("morning");
  readyToRender = true;
  io?.observe(canvas);
  ro?.observe(canvas);
  schedule();

  // Optional manifest-driven real HDRI skies & future Blender .glb upgrades (zero 404s when empty)
  void (async () => {
    const [envManifest, modelManifest] = await Promise.all([
      assetLoader.loadEnvManifest(),
      assetLoader.loadModelManifest(),
    ]);
    if (disposed) return;

    for (const mode of ["morning", "golden", "night"] as const) {
      const hdrUrl = envManifest.hdri[mode];
      if (!hdrUrl) continue;
      try {
        const tex = await assetLoader.loadHdrEnv(hdrUrl);
        if (disposed) return;
        loadedHdrEnvs[mode] = tex;
        if (currentAtmosphere === mode) {
          scene.environment = tex;
          schedule();
        }
      } catch (err) {
        console.warn(`Optional HDRI (${mode}) skipped:`, err);
      }
    }

    // Load optional real sculpted/scanned hero .glb assets if registered in manifest.json
    const slotEntries = Object.entries(modelManifest.models) as Array<[EstateAssetSlot, string | undefined]>;
    for (const [slot, url] of slotEntries) {
      if (!url || loadedModelSlots.has(slot)) continue;
      try {
        const glb = await assetLoader.loadGlb(url);
        if (disposed) return;
        loadedModelSlots.add(slot);
        glb.name = `glb-${slot}`;
        if (slot === "bhunga") {
          glb.position.set(bx, by, bz);
          scene.add(glb);
        } else if (slot === "bilona") {
          glb.position.set(cx, cy, cz);
          scene.add(glb);
        } else if (slot === "biogas") {
          glb.position.set(gx, gy, gz);
          scene.add(glb);
        } else if (slot === "gate") {
          glb.position.set(0, gateY, 6.2);
          scene.add(glb);
        }
        schedule();
      } catch (err) {
        console.warn(`Optional 3D asset (${slot}) skipped:`, err);
      }
    }
  })();

  return {
    backend: "three-webgl2",
    setActivity: (id) => {
      autoTour = false;
      gateWalkEnd = 0;
      applyPresetCamera(id);
    },
    setAtmosphere: applyAtmosphere,
    setProductFocus: (nextKind) => {
      if (disposed) return;
      plinthGroup.remove(productMesh);
      productMesh.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          const meshMat = m.material;
          if (meshMat instanceof THREE.MeshBasicMaterial && meshMat.map === mats.logoTex) {
            meshMat.dispose();
          }
        }
      });
      productMesh = buildProductShowcase(nextKind, mats);
      plinthGroup.add(productMesh);
      schedule();
    },
    setAutoTour: (enabled) => {
      autoTour = enabled;
      gateWalkEnd = 0;
      if (enabled) {
        tourElapsed = 0;
        applyPresetCamera(tourOrder[tourIndex]);
      }
      schedule();
    },
    setQuality: applyQuality,
    enterThroughGate: () => {
      autoTour = false;
      camLerpActive = false;
      gateWalkEnd = performance.now() + 3600;
      guide.goalX = GUIDE_SPOTS.overview.x;
      guide.goalZ = GUIDE_SPOTS.overview.z;
      guide.goalYaw = 0.0;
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
      stopUserControl();
      const off = camera.position.clone().sub(controls.target);
      const len = clamp(off.length() + delta, controls.minDistance, controls.maxDistance);
      off.setLength(len);
      camera.position.copy(controls.target).add(off);
      controls.update();
      schedule();
    },
    resetView: () => {
      autoTour = false;
      gateWalkEnd = 0;
      applyPresetCamera("overview");
    },
    dispose: () => {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      io?.disconnect();
      ro?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("keydown", onKeyDown);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      controls.removeEventListener("start", stopUserControl);
      controls.removeEventListener("change", schedule);
      controls.dispose();
      disposeComposer();
      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.InstancedMesh) {
          if (!disposedGeos.has(obj.geometry)) {
            disposedGeos.add(obj.geometry);
            obj.geometry.dispose();
          }
          const list = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of list) {
            if (!disposedMats.has(mat)) {
              disposedMats.add(mat);
              mat.dispose();
            }
          }
        }
      });
      if (sunLight.shadow.map) {
        sunLight.shadow.map.dispose();
        sunLight.shadow.map = null;
      }
      assetLoader.dispose();
      envTex.dispose();
      mats.dispose();
      renderer.dispose();
    },
  };
}
