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
  torsoMesh: THREE.Mesh;
  headPivot: THREE.Group;
  tailPivot: THREE.Group;
  ears: [THREE.Mesh, THREE.Mesh];
  phase: number;
  baseY: number;
  baseScale: number;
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

/** Loft a smooth tapered tube along a 3D curve (curved lyre horns, swishing tail, neem branches). */
function createTaperedCurveGeo(
  curve: THREE.CatmullRomCurve3,
  tubularSegments: number,
  radialSegments: number,
  radiusStart: number,
  radiusEnd: number
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, p);
    const r = radiusStart + (radiusEnd - radiusStart) * Math.pow(t, 0.85);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const cos = Math.cos(v);
      const sin = Math.sin(v);
      n.set(
        cos * N.x + sin * B.x,
        cos * N.y + sin * B.y,
        cos * N.z + sin * B.z
      ).normalize();
      positions.push(p.x + r * n.x, p.y + r * n.y, p.z + r * n.z);
      normals.push(n.x, n.y, n.z);
      uvs.push(j / radialSegments, t);
    }
  }
  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, b, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function buildCowRig(mats: MaterialLibrary, scale: number, phase: number): CowRig {
  const isCalf = scale < 0.8;
  const coat = isCalf ? mats.cowCalfCoat : mats.cowCoat;
  const root = new THREE.Group();

  // Anatomically contoured Tharparkar barrel torso via sculpted LatheGeometry (+X forward)
  const torsoProfile = [
    new THREE.Vector2(0.02, -0.88),
    new THREE.Vector2(0.24, -0.82),
    new THREE.Vector2(0.42, -0.62),
    new THREE.Vector2(0.46, -0.34),
    new THREE.Vector2(0.49, 0.0),
    new THREE.Vector2(0.48, 0.34),
    new THREE.Vector2(0.44, 0.56),
    new THREE.Vector2(0.32, 0.7),
    new THREE.Vector2(0.06, 0.76),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 22);
  torsoGeo.rotateZ(-Math.PI / 2); // +Y lathe axis -> +X body axis (rump -X, brisket +X)
  // Smooth C1-continuous organic spine ridge, tucked flank & deeper ribcage (zero discontinuity across py=0!)
  const tPos = torsoGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tPos.count; i++) {
    const px = tPos.getX(i);
    let py = tPos.getY(i);
    let pz = tPos.getZ(i);
    const axial = clamp((px + 0.88) / 1.64, 0, 1);
    const bellyDrop = Math.sin(axial * Math.PI) * 0.088;
    const flankTuck = axial < 0.38 ? 0.03 * (1 - axial / 0.38) : 0;
    const spineLift = Math.sin(axial * Math.PI) * 0.04;
    const yNorm = clamp(py / 0.49, -1, 1);
    const spineWeight = Math.max(0, yNorm);
    const bellyWeight = Math.max(0, -yNorm);
    py = py + spineWeight * (spineLift - py * 0.06) - bellyWeight * (bellyDrop - flankTuck);
    pz *= 0.82 + Math.sin(axial * Math.PI) * 0.14;
    tPos.setXYZ(i, px, py, pz);
  }
  torsoGeo.computeVertexNormals();
  const torsoMesh = new THREE.Mesh(torsoGeo, coat);
  torsoMesh.position.set(0, 0.95 * scale, 0);
  torsoMesh.scale.setScalar(scale);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  root.add(torsoMesh);

  // Muscular tapered neck bridging brisket/shoulders to headPivot
  const neckGeo = new THREE.CylinderGeometry(0.2 * scale, 0.31 * scale, 0.56 * scale, 16);
  neckGeo.rotateZ(-Math.PI / 2 + 0.42);
  const neck = new THREE.Mesh(neckGeo, coat);
  neck.position.set(0.72 * scale, 1.08 * scale, 0);
  neck.scale.set(1.0, 1.15, 0.84);
  neck.castShadow = true;
  neck.receiveShadow = true;
  root.add(neck);

  // Authentic Tharparkar shoulder hump blended softly above withers (smaller on calf)
  const humpScale = isCalf ? 0.55 : 1.0;
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.28 * scale, 16, 12), coat);
  hump.scale.set(1.22, 1.05 * humpScale, 0.82);
  hump.position.set(0.36 * scale, (1.28 + 0.06 * humpScale) * scale, 0);
  hump.castShadow = true;
  root.add(hump);

  // Sculpted teardrop dewlap fold (replaces flat BoxGeometry)
  const dewShape = new THREE.Shape();
  dewShape.moveTo(-0.22, 0.18);
  dewShape.quadraticCurveTo(0.06, 0.24, 0.26, 0.06);
  dewShape.quadraticCurveTo(0.18, -0.24, -0.06, -0.22);
  dewShape.quadraticCurveTo(-0.24, -0.1, -0.22, 0.18);
  const dewGeo = new THREE.ExtrudeGeometry(dewShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  dewGeo.translate(0, 0, -0.04);
  const dewlap = new THREE.Mesh(dewGeo, coat);
  dewlap.scale.setScalar(scale * (isCalf ? 0.65 : 1.0));
  dewlap.position.set(0.64 * scale, 0.84 * scale, 0);
  dewlap.rotation.z = -0.18;
  dewlap.castShadow = true;
  root.add(dewlap);

  // Four articulated two-segment legs (upper muscular thigh/forearm, knee/hock joint, tapered cannon, pastern & cloven hoof)
  for (const isFront of [false, true]) {
    const hipX = isFront ? 0.44 : -0.52;
    const upperR = (isFront ? 0.125 : 0.148) * scale;
    for (const side of [-1, 1]) {
      const lz = side * (isFront ? 0.2 : 0.21) * scale;
      const upper = new THREE.Mesh(
        new THREE.CylinderGeometry(upperR, 0.064 * scale, 0.38 * scale, 12),
        coat
      );
      upper.position.set(hipX * scale, 0.65 * scale, lz);
      upper.rotation.z = isFront ? 0.05 : -0.11;
      upper.castShadow = true;

      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.056 * scale, 10, 8), coat);
      knee.position.set((hipX + (isFront ? 0.015 : -0.025)) * scale, 0.44 * scale, lz);

      const lower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.064 * scale, 0.048 * scale, 0.36 * scale, 10),
        coat
      );
      lower.position.set((hipX + (isFront ? 0.02 : 0.0)) * scale, 0.25 * scale, lz);
      lower.rotation.z = isFront ? -0.02 : 0.08;
      lower.castShadow = true;

      const pastern = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048 * scale, 0.056 * scale, 0.08 * scale, 8),
        coat
      );
      pastern.position.set((hipX + (isFront ? 0.04 : 0.03)) * scale, 0.095 * scale, lz);
      pastern.rotation.z = 0.22;

      const hoof = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056 * scale, 0.072 * scale, 0.07 * scale, 10),
        mats.cowHoof
      );
      hoof.position.set((hipX + (isFront ? 0.055 : 0.045)) * scale, 0.035 * scale, lz);
      root.add(upper, knee, lower, pastern, hoof);
    }
  }

  // Udder with 4 subtle teats hanging naturally beneath tucked rear belly
  if (!isCalf) {
    const udder = new THREE.Mesh(new THREE.SphereGeometry(0.175 * scale, 14, 10), mats.cowMuzzle);
    udder.scale.set(1.06, 0.78, 0.94);
    udder.position.set(-0.28 * scale, 0.41 * scale, 0);
    root.add(udder);
    const teatGeo = new THREE.CylinderGeometry(0.015 * scale, 0.01 * scale, 0.075 * scale, 6);
    for (const [tx, tz] of [[-0.06, -0.05], [-0.06, 0.05], [0.05, -0.05], [0.05, 0.05]]) {
      const teat = new THREE.Mesh(teatGeo, mats.cowMuzzle);
      teat.position.set((-0.28 + tx) * scale, 0.29 * scale, tz * scale);
      root.add(teat);
    }
  }

  // Articulated wedge head & muzzle (grazing / lift / alert states)
  const headPivot = new THREE.Group();
  headPivot.position.set(0.84 * scale, 1.18 * scale, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24 * scale, 16, 12), coat);
  skull.scale.set(1.08, 1.15, 0.88);
  skull.position.set(0.13 * scale, 0.04 * scale, 0);
  skull.castShadow = true;

  const bridge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115 * scale, 0.165 * scale, 0.32 * scale, 12),
    coat
  );
  bridge.rotation.z = Math.PI / 2 - 0.48;
  bridge.position.set(0.29 * scale, -0.09 * scale, 0);
  bridge.scale.set(1.0, 1.0, 0.82);
  bridge.castShadow = true;

  const forehead = new THREE.Mesh(new THREE.SphereGeometry(0.16 * scale, 12, 10), coat);
  forehead.scale.set(0.75, 0.65, 1.12);
  forehead.position.set(0.12 * scale, 0.2 * scale, 0);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.125 * scale, 14, 10), mats.cowMuzzle);
  muzzle.scale.set(1.05, 0.78, 1.12);
  muzzle.position.set(0.41 * scale, -0.2 * scale, 0);

  // Glossy wet nostrils seated flush on muzzle pad surface
  const nostrilGeo = new THREE.SphereGeometry(0.022 * scale, 8, 6);
  for (const side of [-1, 1]) {
    const nostril = new THREE.Mesh(nostrilGeo, mats.cowHoof);
    nostril.position.set(0.525 * scale, -0.175 * scale, side * 0.058 * scale);
    headPivot.add(nostril);
  }

  // Drooping indigenous leaf-shaped ears
  const earGeo = new THREE.SphereGeometry(0.145 * scale, 12, 8);
  earGeo.scale(0.45, 1.38, 0.26);
  const earL = new THREE.Mesh(earGeo, coat);
  earL.position.set(0.06 * scale, 0.04 * scale, -0.23 * scale);
  earL.rotation.set(0.72, -0.18, 0.14);
  const earR = new THREE.Mesh(earGeo, coat);
  earR.position.set(0.06 * scale, 0.04 * scale, 0.23 * scale);
  earR.rotation.set(-0.72, 0.18, 0.14);

  // Wet clearcoat eyes seated cleanly at outer brow socket
  const eyeGeo = new THREE.SphereGeometry(0.036 * scale, 12, 8);
  const eyeL = new THREE.Mesh(eyeGeo, mats.cowEye);
  eyeL.position.set(0.24 * scale, 0.09 * scale, -0.19 * scale);
  const eyeR = new THREE.Mesh(eyeGeo, mats.cowEye);
  eyeR.position.set(0.24 * scale, 0.09 * scale, 0.19 * scale);

  // Curved lyre-shaped Tharparkar horns using tapered TubeGeometry (short buds on calf)
  const hScale = isCalf ? 0.35 : 1.0;
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.08 * scale, 0.22 * scale, side * 0.11 * scale),
      new THREE.Vector3(0.06 * scale, (0.29 + 0.06 * hScale) * scale, side * (0.15 + 0.13 * hScale) * scale),
      new THREE.Vector3(0.02 * scale, (0.31 + 0.22 * hScale) * scale, side * (0.15 + 0.19 * hScale) * scale),
      new THREE.Vector3(0.08 * scale, (0.33 + 0.34 * hScale) * scale, side * (0.13 + 0.1 * hScale) * scale),
    ]);
    const horn = new THREE.Mesh(
      createTaperedCurveGeo(curve, 14, 8, 0.042 * scale, 0.009 * scale),
      mats.cowHorn
    );
    horn.castShadow = true;
    headPivot.add(horn);
  }

  headPivot.add(skull, bridge, forehead, muzzle, earL, earR, eyeL, eyeR);
  root.add(headPivot);

  // Articulated curved swishing tail with organic dark brush tassel
  const tailPivot = new THREE.Group();
  tailPivot.position.set(-0.84 * scale, 1.06 * scale, 0);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.08 * scale, -0.18 * scale, 0),
    new THREE.Vector3(-0.14 * scale, -0.44 * scale, 0),
    new THREE.Vector3(-0.12 * scale, -0.64 * scale, 0),
  ]);
  const tailStem = new THREE.Mesh(
    createTaperedCurveGeo(tailCurve, 12, 8, 0.032 * scale, 0.015 * scale),
    coat
  );
  const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.062 * scale, 0.2 * scale, 8), mats.cowHoof);
  tuft.position.set(-0.12 * scale, -0.71 * scale, 0);
  tuft.rotation.z = Math.PI;
  tailPivot.add(tailStem, tuft);
  root.add(tailPivot);

  return { root, torsoMesh, headPivot, tailPivot, ears: [earL, earR], phase, baseY: 0, baseScale: scale };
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
  const shadow = buildContactShadow(mats.contactShadowTex, 1.72 * scale, 1.62 * scale, 0.52);
  g.add(shadow);

  // Flared root buttresses anchoring the neem trunk naturally in the Pilani earth
  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + 0.35;
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.08 * scale, 0.28 * scale, Math.sin(a) * 0.08 * scale),
      new THREE.Vector3(Math.cos(a) * 0.24 * scale, 0.1 * scale, Math.sin(a) * 0.24 * scale),
      new THREE.Vector3(Math.cos(a) * 0.38 * scale, -0.02 * scale, Math.sin(a) * 0.38 * scale),
    ]);
    const rootMesh = new THREE.Mesh(
      createTaperedCurveGeo(rootCurve, 6, 6, 0.068 * scale, 0.026 * scale),
      mats.trunk
    );
    rootMesh.castShadow = false;
    g.add(rootMesh);
  }

  // Gently curving tapered neem trunk + organic curved spreading limbs
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.02 * scale, 0),
    new THREE.Vector3(0.04 * scale, 0.58 * scale, -0.02 * scale),
    new THREE.Vector3(-0.02 * scale, 1.18 * scale, 0.03 * scale),
    new THREE.Vector3(0.02 * scale, 1.62 * scale, 0.0),
  ]);
  const trunk = new THREE.Mesh(
    createTaperedCurveGeo(trunkCurve, 10, 9, 0.185 * scale, 0.082 * scale),
    mats.trunk
  );
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const limbEnds: Array<[number, number, number]> = [
    [-0.78, 2.02, 0.22],
    [0.82, 1.96, -0.18],
    [0.12, 2.38, -0.58],
    [-0.18, 2.15, 0.62],
    [0.32, 2.48, 0.12],
  ];
  for (const [ex, ey, ez] of limbEnds) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.01 * scale, 1.38 * scale, 0),
      new THREE.Vector3(ex * 0.48 * scale, (1.55 + ey * 0.15) * scale, ez * 0.45 * scale),
      new THREE.Vector3(ex * scale, ey * scale, ez * scale),
    ]);
    const limb = new THREE.Mesh(
      createTaperedCurveGeo(curve, 8, 6, 0.072 * scale, 0.022 * scale),
      mats.trunk
    );
    limb.castShadow = true;
    g.add(limb);
  }

  // Richer layered crossed alpha-cutout botanical leaf sprig cards (airy neem silhouette)
  const cardGeo = new THREE.PlaneGeometry(1.52 * scale, 1.46 * scale);
  const sprays: Array<[number, number, number, number, number, boolean, number]> = [
    [0, 2.12, 0, 0.0, 0.1, false, 1.05],
    [0, 2.15, 0, Math.PI / 2, -0.12, true, 1.02],
    [-0.72, 1.96, 0.26, 0.65, 0.28, true, 0.96],
    [-0.76, 2.02, 0.22, 2.18, -0.18, false, 0.9],
    [0.76, 1.9, -0.22, -0.58, -0.24, false, 0.95],
    [0.72, 2.04, -0.12, 0.95, 0.22, true, 0.92],
    [0.14, 2.52, 0.08, 0.3, 0.48, true, 0.94],
    [-0.22, 1.86, -0.58, 1.12, 0.22, false, 0.9],
    [0.26, 1.88, 0.56, -0.95, 0.3, true, 0.9],
    [-0.44, 2.34, -0.32, 2.1, -0.32, true, 0.88],
    [0.42, 2.38, 0.34, -1.75, 0.26, true, 0.85],
  ];
  for (const [cxPos, cyPos, czPos, yaw, tilt, sunlit, sMult] of sprays) {
    const card = new THREE.Mesh(cardGeo, sunlit ? mats.leafClusterSunlit : mats.leafCluster);
    card.position.set(cxPos * scale, cyPos * scale, czPos * scale);
    card.rotation.set(tilt, yaw, tilt * 0.4);
    card.scale.setScalar(sMult);
    card.castShadow = true;
    card.receiveShadow = true;
    g.add(card);
  }
  return g;
}

