import * as THREE from "three";
import type { MaterialLibrary } from "./materials";
import { GUIDE_SPOTS, clamp, pathCenterX, terrainHeight, type FarmAtmosphere, type LadoProductKind } from "./types";

export interface AtmospherePreset {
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

export const ATMOSPHERES: Record<FarmAtmosphere, AtmospherePreset> = {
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

export interface CowRig {
  root: THREE.Group;
  headPivot: THREE.Group;
  tailPivot: THREE.Group;
  ears: [THREE.Mesh, THREE.Mesh];
  phase: number;
  baseY: number;
}

export interface GuideRig {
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

export interface SmokePuff {
  origin: THREE.Vector3;
  phase: number;
  speed: number;
  maxRise: number;
  driftX: number;
  driftZ: number;
}

export function makeSeeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

export function buildProceduralEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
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

export function createTerrainMesh(segments: number): THREE.Mesh {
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

export function buildProductShowcase(kind: LadoProductKind, mats: MaterialLibrary): THREE.Group {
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

export function buildCowRig(mats: MaterialLibrary, scale: number, phase: number): CowRig {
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

export function buildGuideRig(mats: MaterialLibrary): GuideRig {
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

export function buildContactShadow(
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

export function buildNeemTree(mats: MaterialLibrary, x: number, z: number, scale: number): THREE.Group {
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

