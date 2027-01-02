"use client";

import * as THREE from "three";
import type { MaterialLibrary } from "./materials";
import { GUIDE_SPOTS, terrainHeight } from "./types";

/**
 * Detailed Rajasthani Tour Guide ("Kaka Ji") character builder.
 * Features sculpted jaw/cheek cranium (LatheGeometry), expressive blinking eyes
 * (sclera, iris, clearcoat pupil with catchlight, eyelids), eyebrows, nose, ears,
 * smile, curled handlebar moustache, pleated wrapped safa turban, draped shawl,
 * articulated shoulder->elbow->forearm->hand/fingers, dhoti pleats & mojari shoes.
 */

export interface DetailedGuideRig {
  root: THREE.Group;
  headGroup: THREE.Group;
  eyelids: [THREE.Mesh, THREE.Mesh];
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  x: number;
  z: number;
  yaw: number;
  goalX: number;
  goalZ: number;
  goalYaw: number;
  nextBlinkAt: number;
  blinkStart: number;
}

/** Smooth tapered curved loft along a CatmullRomCurve3 with outward-facing CCW normals. */
export function buildTaperedCurve(
  curve: THREE.CatmullRomCurve3,
  tubularSegments: number,
  radialSegments: number,
  rStart: number,
  rEnd: number,
  capEnds = false
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const pos: number[] = [];
  const norm: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, p);
    const r = rStart + (rEnd - rStart) * Math.pow(t, 0.85);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const cos = Math.cos(v);
      const sin = Math.sin(v);
      n.set(cos * N.x + sin * B.x, cos * N.y + sin * B.y, cos * N.z + sin * B.z).normalize();
      pos.push(p.x + r * n.x, p.y + r * n.y, p.z + r * n.z);
      norm.push(n.x, n.y, n.z);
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
      idx.push(a, d, b, b, d, c);
    }
  }
  if (capEnds && rEnd > 0.001) {
    const tipCenterIdx = pos.length / 3;
    curve.getPointAt(1, p);
    const tangent = curve.getTangentAt(1);
    pos.push(p.x, p.y, p.z);
    norm.push(tangent.x, tangent.y, tangent.z);
    uvs.push(0.5, 1);
    const ringStart = tubularSegments * stride;
    for (let j = 0; j < radialSegments; j++) {
      idx.push(ringStart + j, ringStart + j + 1, tipCenterIdx);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  return geo;
}

export function buildDetailedGuideRig(mats: MaterialLibrary): DetailedGuideRig {
  const root = new THREE.Group();

  // Dedicated realistic eye / skin-detail materials (tracked cleanly inside guide group for disposal)
  const scleraMat = new THREE.MeshStandardMaterial({ color: "#f6f3eb", roughness: 0.22, metalness: 0.0 });
  const irisMat = new THREE.MeshStandardMaterial({ color: "#3d2312", roughness: 0.14, metalness: 0.02 });
  const pupilMat = new THREE.MeshPhysicalMaterial({
    color: "#0b0806",
    roughness: 0.04,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.6,
  });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: "#fffdf6" });
  const hairMat = new THREE.MeshStandardMaterial({ color: "#231b16", roughness: 0.78, metalness: 0.02 });
  const lipMat = new THREE.MeshStandardMaterial({ color: "#9b5642", roughness: 0.52, metalness: 0.0 });
  const skinShadeMat = new THREE.MeshStandardMaterial({ color: "#ae7754", roughness: 0.74, metalness: 0.0 });

  // ----- Lower Kurta / Draped Dhoti Skirt (flared LatheGeometry with soft vertical drape) -----
  const skirtProfile = [
    new THREE.Vector2(0.04, 0.0),
    new THREE.Vector2(0.24, 0.02),
    new THREE.Vector2(0.225, 0.16),
    new THREE.Vector2(0.198, 0.3),
    new THREE.Vector2(0.184, 0.42),
  ];
  const skirtGeo = new THREE.LatheGeometry(skirtProfile, 24);
  const sPos = skirtGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sPos.count; i++) {
    const px = sPos.getX(i);
    const py = sPos.getY(i);
    const pz = sPos.getZ(i);
    const ang = Math.atan2(pz, px);
    const pleat = 1 + Math.sin(ang * 8) * 0.04 * (1 - py / 0.44);
    sPos.setXYZ(i, px * pleat, py, pz * pleat * 0.88);
  }
  skirtGeo.computeVertexNormals();
  const skirt = new THREE.Mesh(skirtGeo, mats.kurta);
  skirt.position.y = 0.5;
  skirt.castShadow = true;
  skirt.receiveShadow = true;

  // Sculpted torso (rounded shoulders & natural chest taper)
  const chestProfile = [
    new THREE.Vector2(0.182, 0.0),
    new THREE.Vector2(0.19, 0.14),
    new THREE.Vector2(0.214, 0.32),
    new THREE.Vector2(0.222, 0.44),
    new THREE.Vector2(0.16, 0.51),
    new THREE.Vector2(0.072, 0.53),
  ];
  const chestGeo = new THREE.LatheGeometry(chestProfile, 24);
  chestGeo.scale(1.06, 1.0, 0.82);
  const chest = new THREE.Mesh(chestGeo, mats.kurta);
  chest.position.y = 0.85;
  chest.castShadow = true;
  chest.receiveShadow = true;

  // Mandarin collar band + placket + 3 brass kurta buttons
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.088, 0.055, 18), mats.kurta);
  collar.position.y = 1.38;
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.24, 0.02), mats.ivoryFrame);
  placket.position.set(0, 1.24, 0.172);
  root.add(collar, placket);
  for (let b = 0; b < 3; b++) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), mats.brass);
    btn.position.set(0, 1.32 - b * 0.072, 0.185);
    root.add(btn);
  }

  // Red woven kamarbandh sash + gold trim belt
  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.194, 0.198, 0.095, 22), mats.sashRed);
  sash.scale.set(1.05, 1.0, 0.85);
  sash.position.y = 0.9;
  const goldBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.202, 0.202, 0.024, 22), mats.brass);
  goldBelt.scale.set(1.05, 1.0, 0.85);
  goldBelt.position.y = 0.9;

  // Draped crimson gamcha shawl wrapping cleanly over left shoulder (back -> shoulder -> front chest)
  const shawlCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.125, 1.05, -0.178),
    new THREE.Vector3(-0.145, 1.32, -0.11),
    new THREE.Vector3(-0.145, 1.39, 0.015),
    new THREE.Vector3(-0.115, 1.28, 0.175),
    new THREE.Vector3(-0.04, 1.08, 0.198),
    new THREE.Vector3(0.055, 0.94, 0.188),
  ]);
  const shawl = new THREE.Mesh(buildTaperedCurve(shawlCurve, 16, 8, 0.042, 0.048, true), mats.sashRed);
  shawl.castShadow = true;

  // Neck joining collar to cranium
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.14, 16), mats.skin);
  neck.position.y = 1.43;
  neck.castShadow = true;

  root.add(skirt, chest, sash, goldBelt, shawl, neck);

  // ----- Sculpted Head Group (turns & nods smoothly) -----
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.56, 0);

  // Anatomically tapered oval head (jaw/chin -> cheekbones -> forehead -> cranium)
  const headProfile = [
    new THREE.Vector2(0.012, -0.145),
    new THREE.Vector2(0.068, -0.128),
    new THREE.Vector2(0.112, -0.072),
    new THREE.Vector2(0.128, 0.0),
    new THREE.Vector2(0.132, 0.075),
    new THREE.Vector2(0.116, 0.135),
    new THREE.Vector2(0.065, 0.168),
    new THREE.Vector2(0.01, 0.175),
  ];
  const headGeo = new THREE.LatheGeometry(headProfile, 26);
  headGeo.scale(0.96, 1.02, 1.04);
  const headMesh = new THREE.Mesh(headGeo, mats.skin);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // Subtle sculpted ears
  const earGeo = new THREE.SphereGeometry(0.032, 10, 8);
  earGeo.scale(0.45, 1.28, 0.72);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinShadeMat);
    ear.position.set(side * 0.124, 0.01, -0.008);
    ear.rotation.y = side * -0.15;
    headGroup.add(ear);
  }

  // Side hair / temple tufts proud of skull beneath turban
  for (const side of [-1, 1]) {
    const sideburn = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.064, 0.04), hairMat);
    sideburn.position.set(side * 0.123, 0.032, 0.015);
    headGroup.add(sideburn);
  }

  // Expressive Eyes (sclera + dark brown iris + glossy pupil + catchlight + full-cover blinking upper eyelids!)
  const eyelids: THREE.Mesh[] = [];
  const browGeo = (side: number) =>
    buildTaperedCurve(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.018, 0.072, 0.136),
        new THREE.Vector3(side * 0.048, 0.081, 0.134),
        new THREE.Vector3(side * 0.078, 0.068, 0.116),
      ]),
      8,
      6,
      0.0085,
      0.0055,
      true
    );

  for (const side of [-1, 1]) {
    const ex = side * 0.045;
    const ey = 0.032;
    const ez = 0.116;

    // Subtle socket rim framing eye corners cleanly outside head surface
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), skinShadeMat);
    socket.scale.set(1.22, 0.92, 0.55);
    socket.position.set(ex, ey, ez + 0.001);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 10), scleraMat);
    sclera.scale.set(1.06, 0.9, 0.72);
    sclera.position.set(ex, ey, ez);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 12, 8), irisMat);
    iris.scale.set(1.0, 1.0, 0.45);
    iris.position.set(ex, ey, ez + 0.0125);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0072, 10, 8), pupilMat);
    pupil.scale.set(1.0, 1.0, 0.4);
    pupil.position.set(ex, ey, ez + 0.0165);

    const sparkle = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 6, 6), catchlightMat);
    sparkle.position.set(ex + 0.0045, ey + 0.0045, ez + 0.0195);

    // Oversized upper eyelid cap clears catchlight & covers full sclera when closed
    const lid = new THREE.Mesh(
      new THREE.SphereGeometry(0.027, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.68),
      skinShadeMat
    );
    lid.scale.set(1.12, 1.0, 0.96);
    lid.position.set(ex, ey + 0.002, ez + 0.001);
    lid.rotation.x = -0.52; // resting wide open above iris/pupil
    eyelids.push(lid);

    // Expressive arched dark eyebrow
    const brow = new THREE.Mesh(browGeo(side), hairMat);

    // Subtle warm cheek puff
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), skinShadeMat);
    cheek.scale.set(1.15, 0.72, 0.45);
    cheek.position.set(side * 0.062, -0.018, 0.106);

    headGroup.add(socket, sclera, iris, pupil, sparkle, lid, brow, cheek);
  }

  // Sculpted nose bridge, tip, and wings
  const noseBridge = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.024, 0.068, 10), mats.skin);
  noseBridge.position.set(0, 0.006, 0.132);
  noseBridge.rotation.x = -0.26;
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), mats.skin);
  noseTip.scale.set(1.1, 0.82, 1.0);
  noseTip.position.set(0, -0.022, 0.146);
  headGroup.add(noseBridge, noseTip);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), skinShadeMat);
    wing.position.set(side * 0.016, -0.026, 0.135);
    headGroup.add(wing);
  }

  // Subtle welcoming saffron tilak mark proud on forehead below turban
  const tilak = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.03, 0.008), mats.saffronStigma);
  tilak.position.set(0, 0.078, 0.138);
  headGroup.add(tilak);

  // Warm Rajasthani smile flush against lower face beneath curled handlebar moustache
  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.036, -0.074, 0.108),
    new THREE.Vector3(0, -0.086, 0.116),
    new THREE.Vector3(0.036, -0.074, 0.108),
  ]);
  const smile = new THREE.Mesh(buildTaperedCurve(smileCurve, 10, 6, 0.006, 0.006, true), lipMat);
  headGroup.add(smile);

  for (const side of [-1, 1]) {
    const stacheCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.048, 0.134),
      new THREE.Vector3(side * 0.036, -0.056, 0.125),
      new THREE.Vector3(side * 0.074, -0.066, 0.098),
      new THREE.Vector3(side * 0.095, -0.044, 0.084),
    ]);
    const stache = new THREE.Mesh(buildTaperedCurve(stacheCurve, 12, 7, 0.017, 0.005, true), hairMat);
    headGroup.add(stache);
  }

  // ----- Authentic Folded Saffron Rajasthani Safa Turban (lifted clear above brows & tilak) -----
  const safaBase = new THREE.Mesh(new THREE.CylinderGeometry(0.146, 0.142, 0.115, 22), mats.safaSaffron);
  safaBase.position.set(0, 0.168, -0.012);
  safaBase.castShadow = true;
  headGroup.add(safaBase);

  const wrapSpecs: Array<[number, number, number, number, number]> = [
    [0.138, 0.142, 0.042, 0.04, -0.1],
    [0.164, 0.15, 0.042, -0.06, 0.14],
    [0.194, 0.144, 0.04, 0.04, -0.08],
    [0.22, 0.122, 0.036, -0.03, 0.07],
  ];
  for (const [wy, wr, tube, rx, rz] of wrapSpecs) {
    const fold = new THREE.Mesh(new THREE.TorusGeometry(wr, tube, 10, 26), mats.safaSaffron);
    fold.position.set(0, wy, -0.01);
    fold.rotation.set(Math.PI / 2 + rx, 0, rz);
    fold.castShadow = true;
    headGroup.add(fold);
  }

  // Proud gotta-patti gold turban band, brass kalgi plume & flowing back turra tail
  const patti = new THREE.Mesh(new THREE.TorusGeometry(0.184, 0.013, 8, 28), mats.brass);
  patti.position.set(0, 0.155, 0.008);
  patti.rotation.set(Math.PI / 2 - 0.14, 0, 0.06);
  const kalgi = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), mats.brass);
  kalgi.scale.set(0.55, 1.45, 0.35);
  kalgi.position.set(0.078, 0.285, 0.072);
  kalgi.rotation.z = -0.22;
  const turra = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.36, 0.024), mats.safaSaffron);
  turra.position.set(-0.045, -0.05, -0.165);
  turra.rotation.x = 0.18;
  headGroup.add(patti, kalgi, turra);

  root.add(headGroup);

  // ----- Articulated Legs & Curved Mojari Shoes -----
  const makeLeg = (xOff: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOff, 0.556, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.062, 0.3, 12), mats.kurta);
    thigh.position.y = -0.14;
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.046, 0.26, 12), mats.kurta);
    calf.position.y = -0.37;
    const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.08, 10), mats.skin);
    ankle.position.y = -0.49;
    const shoeBase = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.062, 0.19), mats.terracotta);
    shoeBase.position.set(0, -0.525, 0.048);
    shoeBase.castShadow = true;
    // Curled traditional Rajasthani mojari toe tip
    const toeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.525, 0.125),
      new THREE.Vector3(0, -0.515, 0.165),
      new THREE.Vector3(0, -0.482, 0.175),
    ]);
    const toe = new THREE.Mesh(buildTaperedCurve(toeCurve, 6, 6, 0.028, 0.008, true), mats.terracotta);
    const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.012, 0.18), mats.brass);
    goldTrim.position.set(0, -0.496, 0.048);
    pivot.add(thigh, calf, ankle, shoeBase, toe, goldTrim);
    return pivot;
  };

  // ----- Articulated Arms (Shoulder -> Elbow -> Forearm -> Sculpted Palm + Thumb + Fingers) -----
  const makeHand = (isRight: boolean) => {
    const hand = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), mats.skin);
    palm.scale.set(0.85, 1.05, 0.62);
    hand.add(palm);
    const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.038, 6), mats.skin);
    thumb.position.set(isRight ? -0.028 : 0.028, -0.005, 0.016);
    thumb.rotation.z = isRight ? 0.65 : -0.65;
    hand.add(thumb);
    for (let f = -1.5; f <= 1.5; f += 1) {
      const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.0085, 0.042, 6), mats.skin);
      finger.position.set(f * 0.014, -0.044, 0.004);
      hand.add(finger);
    }
    return hand;
  };

  const makeArm = (side: -1 | 1, withStaff: boolean) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.245, 1.28, 0);
    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 10), mats.kurta);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.25, 12), mats.kurta);
    upper.position.y = -0.125;
    upper.castShadow = true;

    const elbow = new THREE.Group();
    elbow.position.y = -0.255;
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.22, 12), mats.kurta);
    forearm.position.y = -0.105;
    forearm.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.032, 12), mats.ivoryFrame);
    cuff.position.y = -0.205;
    const hand = makeHand(side === 1);
    hand.position.y = -0.245;
    elbow.add(forearm, cuff, hand);

    if (withStaff) {
      const lathi = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.023, 1.44, 8), mats.teakWood);
      lathi.position.set(0.012, -0.32, 0.06);
      lathi.castShadow = true;
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), mats.brass);
      tip.position.set(0.012, 0.4, 0.06);
      const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.018, 0.08, 8), mats.brass);
      ferrule.position.set(0.012, -1.0, 0.06);
      elbow.add(lathi, tip, ferrule);
    }

    shoulder.add(shoulderCap, upper, elbow);
    return { shoulder, elbow };
  };

  const leftLeg = makeLeg(-0.09);
  const rightLeg = makeLeg(0.09);
  const left = makeArm(-1, false);
  const right = makeArm(1, true);

  root.add(leftLeg, rightLeg, left.shoulder, right.shoulder);

  const spot = GUIDE_SPOTS.overview;
  root.position.set(spot.x, terrainHeight(spot.x, spot.z), spot.z);

  return {
    root,
    headGroup,
    eyelids: [eyelids[0], eyelids[1]],
    leftLeg,
    rightLeg,
    leftArm: left.shoulder,
    rightArm: right.shoulder,
    leftElbow: left.elbow,
    rightElbow: right.elbow,
    x: spot.x,
    z: spot.z,
    yaw: spot.faceYaw,
    goalX: spot.x,
    goalZ: spot.z,
    goalYaw: spot.faceYaw,
    nextBlinkAt: -1,
    blinkStart: -10,
  };
}
