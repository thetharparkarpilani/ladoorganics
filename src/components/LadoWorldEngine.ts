"use client";

export type LadoProductKind = "ghee" | "milk" | "dhoop" | "soil" | "kesar" | "generic";
export type FarmAtmosphere = "morning" | "golden" | "night";
export type FarmActivityId = "overview" | "gate" | "herd" | "bilona" | "biogas" | "soil" | "bhunga";

export interface ProjectedHotspot {
  id: Exclude<FarmActivityId, "overview">;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  visible: boolean;
}

export interface LadoWorldController {
  setActivity: (id: FarmActivityId) => void;
  setAtmosphere: (mode: FarmAtmosphere) => void;
  setProductFocus: (kind: LadoProductKind) => void;
  setAutoTour: (enabled: boolean) => void;
  enterThroughGate: () => void;
  triggerAction: (id: Exclude<FarmActivityId, "overview">) => void;
  zoomBy: (delta: number) => void;
  resetView: () => void;
  dispose: () => void;
}

import {
  ACTIVITY_ANCHORS,
  ACTIVITY_CAMERAS,
  DIYA_POSITIONS,
  GUIDE_SPOTS,
  buildBilonaChurner,
  buildBrassBell,
  buildButterflies,
  buildCowBody,
  buildCowHead,
  buildCowTail,
  buildFloatingOrb,
  buildGuideArm,
  buildGuideLeg,
  buildGuideTorso,
  buildPeacock,
  buildPoleFlagQuad,
  buildProductPlinth,
  buildStaticWorld,
  buildTexturedQuad,
  createGateBannerCanvasTexture,
  identity,
  loadImageTexture,
  lookAt,
  multiply,
  perspective,
  projectToScreen,
  rotateX,
  rotateY,
  rotateZ,
  terrainHeight,
  translate,
  type C3,
  type V3,
} from "./world3d/lado-legacy-geometry";
export { ACTIVITY_ANCHORS };
export function mountLadoWorld(
  canvas: HTMLCanvasElement,
  kind: LadoProductKind,
  onFailure?: (error: Error) => void,
  onHotspotsFrame?: (hotspots: ProjectedHotspot[]) => void
): LadoWorldController {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: true, powerPreference: "high-performance" });
  if (!gl) throw new Error("WebGL is not available");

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

  const linkProg = (vsSrc: string, fsSrc: string) => {
    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) throw new Error("Unable to compile WebGL shaders");
    const prog = gl.createProgram();
    if (!prog) throw new Error("Unable to create WebGL program");
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(prog) || "WebGL program link failed");
    }
    return { prog, vs, fs };
  };

  const lit = linkProg(
    `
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
    }`,
    `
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
      float dHearth = length(vWorldPos - vec3(0.55, 0.55, -1.95));
      float dBhunga = length(vWorldPos - vec3(-4.35, 1.15, -1.95));
      float dGateL = length(vWorldPos - vec3(-2.9, 2.2, 6.2));
      float dGateR = length(vWorldPos - vec3(2.9, 2.2, 6.2));
      float warmGlow =
        exp(-dHearth * 0.68) * (0.45 + 0.55 * uLantern) +
        exp(-dBhunga * 0.55) * uLantern +
        (exp(-dGateL * 0.58) + exp(-dGateR * 0.58)) * uLantern * 0.85;
      vec3 lit = vColor * (uAmbient + 0.62 * diffuse * uSunColor + 0.16 * bounce)
        + uSunColor * 0.11 * rim
        + vec3(1.0, 0.6, 0.22) * warmGlow * 0.52;
      gl_FragColor = vec4(mix(lit, uSkyHaze, smoothstep(0.46, 0.99, vFog) * 0.56), 1.0);
    }`
  );

  const texProg = linkProg(
    `
    attribute vec3 aPosition;
    attribute vec2 aUv;
    uniform mat4 uViewProj;
    uniform mat4 uModel;
    varying vec2 vUv;
    void main() {
      gl_Position = uViewProj * uModel * vec4(aPosition, 1.0);
      vUv = aUv;
    }`,
    `
    precision mediump float;
    uniform sampler2D uSampler;
    uniform float uTint;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(uSampler, vUv);
      if (c.a < 0.08) discard;
      gl_FragColor = vec4(c.rgb * uTint, c.a);
    }`
  );

  const createMesh = (data: Float32Array, floatPerVert = 9) => {
    const buffer = gl.createBuffer();
    if (!buffer) throw new Error("Unable to allocate WebGL buffer");
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return { buffer, count: data.length / floatPerVert };
  };

  const staticWorld = createMesh(buildStaticWorld());
  const guideTorso = createMesh(buildGuideTorso());
  const guideLeg = createMesh(buildGuideLeg());
  const guideArmPlain = createMesh(buildGuideArm(false));
  const guideArmStaff = createMesh(buildGuideArm(true));
  const cowBodyBig = createMesh(buildCowBody(1.0));
  const cowHeadBig = createMesh(buildCowHead(1.0));
  const cowTailBig = createMesh(buildCowTail(1.0));
  const cowBodyCalf = createMesh(buildCowBody(0.68));
  const cowHeadCalf = createMesh(buildCowHead(0.68));
  const cowTailCalf = createMesh(buildCowTail(0.68));
  const peacockMesh = createMesh(buildPeacock());
  const bellMesh = createMesh(buildBrassBell());
  const churnerMesh = createMesh(buildBilonaChurner());
  const smokeMesh = createMesh(buildFloatingOrb([0.92, 0.9, 0.84], 0.085));
  const flameMesh = createMesh(buildFloatingOrb([1.0, 0.72, 0.22], 0.06));
  const fireflyMesh = createMesh(buildFloatingOrb([1.0, 0.86, 0.42], 0.05));
  const sunOrbMesh = createMesh(buildFloatingOrb([1.0, 0.91, 0.62], 1.15));
  const moonOrbMesh = createMesh(buildFloatingOrb([0.92, 0.96, 1.0], 0.85));
  const butterflyMesh = createMesh(buildButterflies());
  const birdMesh = createMesh(buildButterflies([0.96, 0.95, 0.92]));
  let plinthMesh = createMesh(buildProductPlinth(kind));

  const bannerQuad = createMesh(buildTexturedQuad(2.72, 0.78), 5);
  const logoBadgeQuad = createMesh(buildTexturedQuad(1.05, 0.7), 5); // exact 3:2
  const logoSmallQuad = createMesh(buildTexturedQuad(0.72, 0.48), 5); // exact 3:2
  const logoFlagQuad = createMesh(buildPoleFlagQuad(0.99, 0.66), 5); // exact 3:2, pole-anchored

  const meshesToFree = [
    staticWorld, guideTorso, guideLeg, guideArmPlain, guideArmStaff,
    cowBodyBig, cowHeadBig, cowTailBig,
    cowBodyCalf, cowHeadCalf, cowTailCalf, peacockMesh, bellMesh,
    churnerMesh, smokeMesh, flameMesh, fireflyMesh, sunOrbMesh, moonOrbMesh,
    butterflyMesh, birdMesh, plinthMesh, bannerQuad, logoBadgeQuad, logoSmallQuad, logoFlagQuad,
  ];
  const plinthFreeIdx = meshesToFree.length - 5;

  const aPos = gl.getAttribLocation(lit.prog, "aPosition");
  const aNorm = gl.getAttribLocation(lit.prog, "aNormal");
  const aCol = gl.getAttribLocation(lit.prog, "aColor");
  const uViewProj = gl.getUniformLocation(lit.prog, "uViewProj");
  const uModel = gl.getUniformLocation(lit.prog, "uModel");
  const uTime = gl.getUniformLocation(lit.prog, "uTime");
  const uSway = gl.getUniformLocation(lit.prog, "uSway");
  const uSunDir = gl.getUniformLocation(lit.prog, "uSunDir");
  const uSunColor = gl.getUniformLocation(lit.prog, "uSunColor");
  const uSkyHaze = gl.getUniformLocation(lit.prog, "uSkyHaze");
  const uAmbient = gl.getUniformLocation(lit.prog, "uAmbient");
  const uLantern = gl.getUniformLocation(lit.prog, "uLantern");

  const tPos = gl.getAttribLocation(texProg.prog, "aPosition");
  const tUv = gl.getAttribLocation(texProg.prog, "aUv");
  const tViewProj = gl.getUniformLocation(texProg.prog, "uViewProj");
  const tModel = gl.getUniformLocation(texProg.prog, "uModel");
  const tSampler = gl.getUniformLocation(texProg.prog, "uSampler");
  const tTint = gl.getUniformLocation(texProg.prog, "uTint");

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

  const drawTextured = (
    mesh: { buffer: WebGLBuffer; count: number },
    texture: WebGLTexture | null,
    model: Float32Array,
    tint: number
  ) => {
    if (!texture) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
    const stride = 20;
    gl.enableVertexAttribArray(tPos);
    gl.vertexAttribPointer(tPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(tUv);
    gl.vertexAttribPointer(tUv, 2, gl.FLOAT, false, stride, 12);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(tSampler, 0);
    gl.uniformMatrix4fv(tModel, false, model);
    gl.uniform1f(tTint, tint);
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

  const schedule = () => {
    if (!disposed && visible && pageVisible && !frame) {
      frame = requestAnimationFrame(draw);
    }
  };

  const gateBannerTex = createGateBannerCanvasTexture(gl);
  const ladoLogoTex = loadImageTexture(gl, "/images/lado-organics/logo-schema.png", schedule);

  const initCam = ACTIVITY_CAMERAS.overview;
  let yaw = initCam.yaw, pitch = initCam.pitch, radius = initCam.radius;
  let targetYaw = yaw, targetPitch = pitch, targetRadius = radius;
  const focus: V3 = [...initCam.target];
  const targetFocus: V3 = [...initCam.target];
  let atmosphere: FarmAtmosphere = "morning";
  let autoTour = false;
  let tourIndex = 0;
  let tourElapsed = 0;
  const tourOrder: FarmActivityId[] = ["gate", "herd", "bilona", "biogas", "soil", "bhunga", "overview"];

  // Rajasthani Tour Guide state (walks smoothly between stations!)
  let guideX = GUIDE_SPOTS.overview.x;
  let guideZ = GUIDE_SPOTS.overview.z;
  let guideYaw = GUIDE_SPOTS.overview.faceYaw;
  let guideGoalX = guideX;
  let guideGoalZ = guideZ;
  let guideGoalYaw = guideYaw;

  let bellPulseEnd = 0;
  let fastChurnEnd = 0;
  let herdCallEnd = 0;
  let dhoopBoostEnd = 0;
  let diyasForceOn = false;
  let gateWalkEnd = 0;

  const applyPreset = (id: FarmActivityId) => {
    const preset = ACTIVITY_CAMERAS[id] || ACTIVITY_CAMERAS.overview;
    targetFocus[0] = preset.target[0];
    targetFocus[1] = preset.target[1];
    targetFocus[2] = preset.target[2];
    targetYaw = preset.yaw;
    targetPitch = preset.pitch;
    targetRadius = preset.radius;

    const spot = GUIDE_SPOTS[id] || GUIDE_SPOTS.overview;
    guideGoalX = spot.x;
    guideGoalZ = spot.z;
    guideGoalYaw = spot.faceYaw;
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
    gateWalkEnd = 0;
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
    targetRadius = Math.max(4.6, Math.min(19.5, targetRadius + e.deltaY * 0.008));
    schedule();
  };

  const keyDown = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 0.22 : 0.12;
    if (event.key === "ArrowLeft") targetYaw -= step;
    else if (event.key === "ArrowRight") targetYaw += step;
    else if (event.key === "ArrowUp") targetPitch = Math.max(0.06, targetPitch - step * 0.65);
    else if (event.key === "ArrowDown") targetPitch = Math.min(0.68, targetPitch + step * 0.65);
    else if (event.key === "+" || event.key === "=") targetRadius = Math.max(4.6, targetRadius - 0.8);
    else if (event.key === "-") targetRadius = Math.min(19.5, targetRadius + 0.8);
    else if (event.key === "Home") applyPreset("overview");
    else return;
    autoTour = false;
    gateWalkEnd = 0;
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
    if (!canvas.width || !canvas.height) resize();

    const elapsed = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
    lastTime = now;
    const t = reduced ? 0 : now * 0.001;

    // Gate walk-through glide (starts outside Main Gate and glides inside behind guide!)
    if (now < gateWalkEnd && !reduced) {
      const p = 1 - (gateWalkEnd - now) / 3600;
      targetFocus[0] = 0;
      targetFocus[1] = 1.45;
      targetFocus[2] = 9.0 - p * 8.2;
      targetYaw = Math.sin(p * Math.PI) * 0.08;
      targetPitch = 0.14 + p * 0.06;
      targetRadius = 5.4;
    } else if (autoTour && !reduced) {
      tourElapsed += elapsed;
      if (tourElapsed > 5.2) {
        tourElapsed = 0;
        tourIndex = (tourIndex + 1) % tourOrder.length;
        applyPreset(tourOrder[tourIndex]);
      }
      targetYaw += elapsed * 0.09;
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

    // Move Rajasthani Tour Guide smoothly toward target station spot
    const dxG = guideGoalX - guideX;
    const dzG = guideGoalZ - guideZ;
    const distG = Math.hypot(dxG, dzG);
    const isGuideWalking = distG > 0.08;
    if (isGuideWalking) {
      const stepDist = Math.min(distG, elapsed * 2.3);
      guideX += (dxG / distG) * stepDist;
      guideZ += (dzG / distG) * stepDist;
      const walkAngle = Math.atan2(dxG, dzG);
      guideYaw += (walkAngle - guideYaw) * Math.min(1, elapsed * 6);
    } else {
      guideYaw += (guideGoalYaw - guideYaw) * Math.min(1, elapsed * 4.5);
    }

    const eye: V3 = [
      focus[0] + Math.sin(yaw) * Math.cos(pitch) * radius,
      focus[1] + Math.sin(pitch) * radius,
      focus[2] + Math.cos(yaw) * Math.cos(pitch) * radius,
    ];
    const view = lookAt(eye, focus, [0, 1, 0]);
    const projection = perspective(Math.PI / 3.2, canvas.width / Math.max(1, canvas.height), 0.1, 115);
    const vp = multiply(projection, view);

    const isNight = atmosphere === "night";
    const isGolden = atmosphere === "golden";
    const lanternStrength = isNight ? 1.0 : isGolden || diyasForceOn ? 0.72 : 0.18;

    gl.useProgram(lit.prog);
    if (isNight) {
      gl.clearColor(0.07, 0.12, 0.19, 1);
      gl.uniform3f(uSunDir, 0.35, 0.72, 0.45);
      gl.uniform3f(uSunColor, 0.46, 0.6, 0.88);
      gl.uniform3f(uSkyHaze, 0.09, 0.16, 0.25);
      gl.uniform1f(uAmbient, 0.3);
    } else if (isGolden) {
      gl.clearColor(0.68, 0.48, 0.3, 1);
      gl.uniform3f(uSunDir, -0.78, 0.42, 0.32);
      gl.uniform3f(uSunColor, 1.0, 0.76, 0.44);
      gl.uniform3f(uSkyHaze, 0.74, 0.56, 0.38);
      gl.uniform1f(uAmbient, 0.42);
    } else {
      gl.clearColor(0.32, 0.46, 0.39, 1);
      gl.uniform3f(uSunDir, -0.45, 0.84, 0.35);
      gl.uniform3f(uSunColor, 1.0, 0.94, 0.82);
      gl.uniform3f(uSkyHaze, 0.44, 0.55, 0.47);
      gl.uniform1f(uAmbient, 0.48);
    }
    gl.uniform1f(uLantern, lanternStrength);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(uViewProj, false, vp);
    gl.uniform1f(uTime, t);

    // 1. Sky orb + Static Farm World + Grand Rajasthani Main Gate
    if (isNight) bindAndDraw(moonOrbMesh, translate(5.2, 8.6, -15.5));
    else if (isGolden) bindAndDraw(sunOrbMesh, translate(-8.5, 5.2, -14.5));
    else bindAndDraw(sunOrbMesh, translate(-7.5, 8.8, -15.0));
    bindAndDraw(staticWorld, identity(), true);

    // 2. Articulated Rajasthani Farm Tour Guide ("Kaka Ji") walking & waving warmly!
    const gy = terrainHeight(guideX, guideZ);
    const stride = isGuideWalking ? Math.sin(t * 9.0) * 0.45 : 0;
    const bounceY = isGuideWalking ? Math.abs(Math.sin(t * 9.0)) * 0.035 : Math.sin(t * 2.0) * 0.008;
    const guideBase = multiply(translate(guideX, gy + bounceY, guideZ), rotateY(guideYaw));
    bindAndDraw(guideTorso, guideBase);
    bindAndDraw(guideLeg, multiply(guideBase, multiply(translate(-0.08, 0.58, 0), rotateX(stride))));
    bindAndDraw(guideLeg, multiply(guideBase, multiply(translate(0.08, 0.58, 0), rotateX(-stride))));
    // Right arm with wooden lathi staff
    bindAndDraw(guideArmStaff, multiply(guideBase, multiply(translate(0.24, 1.25, 0), rotateX(isGuideWalking ? -stride * 0.7 : 0.08))));
    // Left arm waving or gesturing warmly toward the active station!
    const waveZ = isGuideWalking ? 0.08 : -2.25 + Math.sin(t * 4.5) * 0.28;
    const waveX = isGuideWalking ? stride * 0.7 : -0.35;
    bindAndDraw(guideArmPlain, multiply(guideBase, multiply(translate(-0.24, 1.25, 0), multiply(rotateZ(waveZ), rotateX(waveX)))));

    // 3. Swinging Brass Bell in the Rajasthani Gate Archway
    const gateY = terrainHeight(0, 6.2);
    const bellActive = now < bellPulseEnd;
    const bellSwing = bellActive ? Math.sin(t * 14) * 0.42 : Math.sin(t * 1.4) * 0.06;
    bindAndDraw(bellMesh, multiply(translate(0, gateY + 2.75, 6.2), rotateZ(bellSwing)));

    // 4. Flickering Diya Flames
    if (isNight || isGolden || diyasForceOn) {
      for (let i = 0; i < DIYA_POSITIONS.length; i++) {
        const [dx, dz] = DIYA_POSITIONS[i];
        const dy = terrainHeight(dx, dz) + 0.19 + Math.sin(t * 11 + i) * 0.015;
        bindAndDraw(flameMesh, translate(dx, dy, dz));
      }
    }

    // 5. Product Showcase Plinth
    const plinthX = 1.9, plinthZ = 2.0, plinthY = terrainHeight(plinthX, plinthZ);
    bindAndDraw(plinthMesh, multiply(translate(plinthX, plinthY, plinthZ), rotateY(t * 0.45)));

    // 6. Articulated Grazing Tharparkar Cows
    const herdExcited = now < herdCallEnd;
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
      const grazeAngle = herdExcited ? 0.12 + Math.sin(t * 5.2 + c.phase) * 0.16 : -0.32 + Math.sin(t * 1.6 + c.phase) * 0.14;
      const headMat = multiply(bodyMat, multiply(translate(0.62 * s, 1.05 * s, 0), rotateZ(grazeAngle)));
      bindAndDraw(c.calf ? cowHeadCalf : cowHeadBig, headMat);
      const tailMat = multiply(bodyMat, multiply(translate(-0.85 * s, 0.98 * s, 0), rotateY(Math.sin(t * 3.1 + c.phase) * 0.28)));
      bindAndDraw(c.calf ? cowTailCalf : cowTailBig, tailMat);
    }

    // 7. Rajasthani Peacock ("Mor")
    const px = -3.8, pz = -3.2, py = terrainHeight(px, pz);
    bindAndDraw(peacockMesh, multiply(translate(px, py, pz), rotateY(0.55 + Math.sin(t * 0.9) * 0.14)));

    // 8. Live Bilona Wooden Mathani Churner
    const churnSpeed = now < fastChurnEnd ? 7.2 : 3.2;
    const bx = -0.65, bz = -2.0, by = terrainHeight(bx, bz);
    const churnSpin = Math.sin(t * churnSpeed) * 1.45;
    const churnBob = Math.sin(t * churnSpeed * 2) * 0.045;
    bindAndDraw(churnerMesh, multiply(translate(bx, by + 1.06 + churnBob, bz), rotateY(churnSpin)));

    // 9. Rising Dhoop Smoke & Bilona Hearth Steam
    const smokeCount = now < dhoopBoostEnd ? 10 : 6;
    for (let i = 0; i < smokeCount; i++) {
      const cycle = ((t * 0.45 + i * (1 / smokeCount)) % 1);
      const dx = 5.85 + Math.sin(t * 1.8 + i) * 0.14;
      const dz = -2.05 + Math.cos(t * 1.5 + i) * 0.09;
      const dy = terrainHeight(5.85, -2.05) + 0.95 + cycle * 1.45;
      bindAndDraw(smokeMesh, translate(dx, dy, dz));

      if (i < 6) {
        const sx = 0.55 + Math.sin(t * 2.1 + i * 1.3) * 0.09;
        const sz = -1.95 + Math.cos(t * 1.9 + i) * 0.09;
        const sy = terrainHeight(0.55, -1.95) + 0.8 + ((t * 0.45 + i * 0.17) % 1) * 1.05;
        bindAndDraw(smokeMesh, translate(sx, sy, sz));
      }
    }

    // 10. Butterflies / Fireflies & Soaring Farm Doves overhead
    for (let i = 0; i < 7; i++) {
      const ang = t * (0.42 + (i % 3) * 0.12) + i * 0.9;
      const fx = 2.0 + Math.cos(ang) * (2.6 + (i % 2) * 1.4);
      const fz = 1.2 + Math.sin(ang * 1.2) * (2.2 + (i % 3) * 0.9);
      const fy = terrainHeight(fx, fz) + 1.15 + Math.sin(t * 2.4 + i) * 0.35;
      bindAndDraw(isNight ? fireflyMesh : butterflyMesh, multiply(translate(fx, fy, fz), rotateY(-ang)));
    }
    for (let b = 0; b < 4; b++) {
      const ang = t * 0.28 + b * 1.57;
      const bx2 = Math.cos(ang) * 6.2;
      const bz2 = Math.sin(ang) * 4.8 - 1.0;
      const by2 = 4.8 + Math.sin(t * 2.2 + b) * 0.28;
      bindAndDraw(birdMesh, multiply(translate(bx2, by2, bz2), rotateY(-ang)));
    }

    // 11. CRYSTAL-CLEAR 3D LADO ORGANICS LOGOS & GATE HERITAGE SIGNAGE ALL AROUND!
    gl.useProgram(texProg.prog);
    gl.uniformMatrix4fv(tViewProj, false, vp);
    const texTint = isNight ? 0.88 : isGolden ? 1.02 : 1.0;

    // 11a. Main Gate "LADO ORGANICS · LADO LOVE PURE · PILANI" Carved Banner (front & back)
    drawTextured(bannerQuad, gateBannerTex, translate(0, gateY + 3.92, 6.49), texTint);
    drawTextured(bannerQuad, gateBannerTex, multiply(translate(0, gateY + 3.92, 5.91), rotateY(Math.PI)), texTint);

    // 11b. Twin Unobstructed Real `Ladologo.png` Crest Plaques on Gate Towers (3:2 ratio, proud of ivory backing!)
    drawTextured(logoBadgeQuad, ladoLogoTex, translate(-2.25, gateY + 1.62, 6.79), texTint);
    drawTextured(logoBadgeQuad, ladoLogoTex, translate(2.25, gateY + 1.62, 6.79), texTint);

    // 11c. Waving Lado Organics Heritage Flag anchored on outer brass flagpole (100% clear of gate)
    const flagY = terrainHeight(-4.35, 6.95);
    drawTextured(logoFlagQuad, ladoLogoTex, multiply(translate(-4.35, flagY + 3.42, 6.95), rotateY(Math.sin(t * 2.1) * 0.14)), texTint);

    // 11d. Bilona Churning Pavilion `Ladologo.png` Crest Headboard (front & back)
    const bilonaY = terrainHeight(-0.2, -2.1);
    drawTextured(logoBadgeQuad, ladoLogoTex, translate(-0.2, bilonaY + 2.26, -0.52), texTint);

    // 11e. Rotating Courtyard Plinth floating `Ladologo.png` Badge
    drawTextured(logoSmallQuad, ladoLogoTex, multiply(translate(plinthX, plinthY + 2.08, plinthZ), rotateY(t * 0.45)), texTint);

    // 11f. Pathway Heritage Signpost `Ladologo.png` plaques (front & back, 0 clipping!)
    drawTextured(logoSmallQuad, ladoLogoTex, translate(-1.6, terrainHeight(-1.6, 3.1) + 1.42, 3.22), texTint);
    drawTextured(logoSmallQuad, ladoLogoTex, translate(1.7, terrainHeight(1.7, 0.4) + 1.42, 0.52), texTint);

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
      gateWalkEnd = 0;
      applyPreset(id);
    },
    setAtmosphere: (mode) => {
      atmosphere = mode;
      schedule();
    },
    setProductFocus: (nextKind) => {
      if (disposed) return;
      const oldBuffer = plinthMesh.buffer;
      plinthMesh = createMesh(buildProductPlinth(nextKind));
      meshesToFree[plinthFreeIdx] = plinthMesh;
      gl.deleteBuffer(oldBuffer);
      schedule();
    },
    setAutoTour: (enabled) => {
      autoTour = enabled;
      gateWalkEnd = 0;
      if (enabled) {
        tourElapsed = 0;
        applyPreset(tourOrder[tourIndex]);
      }
      schedule();
    },
    enterThroughGate: () => {
      autoTour = false;
      gateWalkEnd = performance.now() + 3600;
      guideGoalX = GUIDE_SPOTS.overview.x;
      guideGoalZ = GUIDE_SPOTS.overview.z;
      guideGoalYaw = 0.0;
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
      targetRadius = Math.max(4.6, Math.min(19.5, targetRadius + delta));
      schedule();
    },
    resetView: () => {
      autoTour = false;
      gateWalkEnd = 0;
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
      if (gateBannerTex) gl.deleteTexture(gateBannerTex);
      if (ladoLogoTex) gl.deleteTexture(ladoLogoTex);
      gl.deleteProgram(lit.prog);
      gl.deleteShader(lit.vs);
      gl.deleteShader(lit.fs);
      gl.deleteProgram(texProg.prog);
      gl.deleteShader(texProg.vs);
      gl.deleteShader(texProg.fs);
    },
  };
}
