/**
 * Reusable GLSL Shader Library for Lado Organics 3D Farm Experience 2.0.
 *
 * Shaders included:
 * 1. SkyDomeShader      — Rayleigh/Mie atmospheric scattering, sun disc, FBM clouds, twinkling night stars
 * 2. GrassBladeShader   — Instanced wind-bent grass blades with tip gradient & exponential fog
 * 3. WaterKundShader    — Multi-layer animated waves, Schlick Fresnel reflections, depth tint, caustics & coping foam
 * 4. ClothFlagShader    — Travelling-wave vertex displacement anchored at pole edge (u = 0)
 * 5. ParticleGlowShader — Soft radial GPU point particles (dust, pollen, fireflies, rising incense/hearth vapour)
 */

export const SKY_VERTEX_SHADER = /* glsl */ `
varying vec3 vWorldDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldDir = normalize(position);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const SKY_FRAGMENT_SHADER = /* glsl */ `
precision highp float;
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uZenithColor;
uniform vec3 uHorizonColor;
uniform vec3 uGroundColor;
uniform vec3 uSunColor;
uniform vec3 uCloudColor;
uniform float uStarIntensity;
uniform float uCloudCoverage;
varying vec3 vWorldDir;

float hash21(vec2 p) {
  p = mod(p, 128.0);
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    value += amp * noise2(p);
    p *= 2.03;
    amp *= 0.5;
  }
  return value;
}

void main() {
  vec3 dir = normalize(vWorldDir);
  vec3 sun = normalize(uSunDir);

  float up = clamp(dir.y, -1.0, 1.0);
  float horizonBlend = pow(max(1.0 - max(up, 0.0), 1e-4), 2.3);
  vec3 sky = mix(uZenithColor, uHorizonColor, horizonBlend);
  if (up < 0.0) {
    sky = mix(uHorizonColor, uGroundColor, clamp(-up * 4.0, 0.0, 1.0));
  }

  // Mie scattering halo + crisp solar/lunar disc
  float cosTheta = max(dot(dir, sun), 1e-4);
  float mieGlow = pow(cosTheta, 7.0) * 0.42 + pow(cosTheta, 64.0) * 0.55;
  float disc = smoothstep(0.9985, 0.9996, cosTheta);
  sky += uSunColor * (mieGlow * 0.65 + disc * 1.35);

  // Soft FBM desert cumulus clouds drifting slowly east
  if (up > 0.04) {
    vec2 cloudUv = dir.xz / (up + 0.24) * 1.45 + vec2(uTime * 0.011, uTime * 0.004);
    float n = fbm(cloudUv);
    float cloudMask = smoothstep(uCloudCoverage, uCloudCoverage + 0.26, n) * smoothstep(0.04, 0.24, up);
    float cloudLit = 0.68 + 0.32 * pow(cosTheta, 2.0);
    sky = mix(sky, uCloudColor * cloudLit, cloudMask * 0.62);
  }

  // Night starfield with gentle scintillation (fp32-safe cell wrap)
  if (uStarIntensity > 0.01 && up > 0.06) {
    vec2 starCoord = dir.xz / max(0.18, up) * 95.0;
    vec2 cell = floor(starCoord);
    vec2 local = fract(starCoord) - 0.5;
    float rnd = hash21(cell);
    float twinkle = 0.55 + 0.45 * sin(uTime * (2.2 + rnd * 3.0) + rnd * 31.4);
    float star = step(0.992, rnd) * smoothstep(0.28, 0.03, length(local)) * twinkle;
    sky += vec3(0.95, 0.96, 1.0) * star * uStarIntensity * smoothstep(0.06, 0.35, up);
  }

  gl_FragColor = vec4(sky, 1.0);
}
`;

export const GRASS_VERTEX_SHADER = /* glsl */ `
attribute vec3 aInstanceColor;
uniform float uTime;
uniform float uWindStrength;
varying float vHeight;
varying vec3 vColor;
varying float vFogDepth;

void main() {
  vHeight = clamp(position.y / 0.38, 0.0, 1.0);
  vColor = aInstanceColor;

  vec4 instancePos = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float phase = instancePos.x * 0.7 + instancePos.z * 0.55;
  float gust = sin(uTime * 1.65 + phase) + 0.45 * sin(uTime * 2.9 + phase * 1.7);
  float bend = vHeight * vHeight * uWindStrength;

  vec3 localPos = position;
  localPos.x += gust * 0.12 * bend;
  localPos.z += cos(uTime * 1.2 + phase * 0.9) * 0.06 * bend;

  vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(localPos, 1.0);
  vFogDepth = -mvPosition.z;
  gl_Position = projectionMatrix * mvPosition;
}
`;

export const GRASS_FRAGMENT_SHADER = /* glsl */ `
precision mediump float;
uniform vec3 uSunColor;
uniform vec3 uFogColor;
uniform float uAmbient;
uniform float uFogDensity;
varying float vHeight;
varying vec3 vColor;
varying float vFogDepth;

void main() {
  vec3 rootShade = vColor * 0.48;
  vec3 tipColor = mix(vColor * 1.12, uSunColor * 0.72, 0.14);
  vec3 col = mix(rootShade, tipColor, smoothstep(0.05, 0.95, vHeight));
  col *= (uAmbient * 0.85 + 0.34 * vHeight);

  float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
  col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.85));
  gl_FragColor = vec4(col, 1.0);
}
`;

/** Expects a XZ-horizontal PlaneGeometry baked via geometry.rotateX(-Math.PI / 2). */
export const WATER_VERTEX_SHADER = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vNormal;

void main() {
  vUv = uv;
  vec3 p = position;
  float w1 = sin(p.x * 7.2 + uTime * 2.1) * 0.012;
  float w2 = cos(p.z * 8.5 - uTime * 1.7) * 0.009;
  float w3 = sin((p.x + p.z) * 11.0 + uTime * 2.8) * 0.005;
  p.y += w1 + w2 + w3;

  float dx = cos(p.x * 7.2 + uTime * 2.1) * 0.086 + cos((p.x + p.z) * 11.0 + uTime * 2.8) * 0.055;
  float dz = -sin(p.z * 8.5 - uTime * 1.7) * 0.076 + cos((p.x + p.z) * 11.0 + uTime * 2.8) * 0.055;
  vNormal = normalize(mat3(modelMatrix) * vec3(-dx, 1.0, -dz));

  vec4 wp = modelMatrix * vec4(p, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const WATER_FRAGMENT_SHADER = /* glsl */ `
precision highp float;
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyColor;
uniform vec3 uDeepColor;
uniform vec3 uShallowColor;
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vNormal;

void main() {
  vec3 n = normalize(vNormal);
  vec3 viewDir = normalize(cameraPosition - vWorldPos);
  vec3 sun = normalize(uSunDir);

  // Schlick Fresnel reflection
  float ndv = max(dot(n, viewDir), 0.0);
  float fresnel = 0.06 + 0.94 * pow(max(1.0 - ndv, 1e-4), 4.0);

  // Animated caustic shimmer inside the stone water kund
  vec2 cUv = vUv * 8.0;
  float c1 = sin(cUv.x * 2.2 + uTime * 1.8 + sin(cUv.y * 2.0 - uTime * 1.4));
  float c2 = cos(cUv.y * 2.7 - uTime * 1.5 + cos(cUv.x * 2.3 + uTime * 1.2));
  float caustic = smoothstep(0.55, 1.4, abs(c1 + c2)) * 0.24;

  // Depth tint + subtle animated stone-coping shoreline foam
  float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  float foam = smoothstep(0.11, 0.015, edgeDist) * (0.6 + 0.4 * sin(uTime * 3.0 + edgeDist * 65.0));

  vec3 baseWater = mix(uShallowColor, uDeepColor, smoothstep(0.0, 0.32, edgeDist));
  baseWater += uSunColor * caustic;

  vec3 reflColor = mix(uSkyColor, uSunColor, 0.25);
  vec3 halfVec = normalize(sun + viewDir);
  float spec = pow(max(dot(n, halfVec), 1e-4), 86.0) * 1.15;

  vec3 col = mix(baseWater, reflColor, clamp(fresnel * 0.72, 0.0, 0.85)) + uSunColor * spec;
  col = mix(col, vec3(0.96, 0.95, 0.9), foam * 0.42);
  gl_FragColor = vec4(col, 0.9);
}
`;

export const FLAG_VERTEX_SHADER = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying float vWave;
void main() {
  vUv = uv;
  // uv.x == 0 is anchored directly to the brass flagpole; displacement grows cleanly along length
  float anchor = smoothstep(0.0, 0.92, uv.x);
  float wave = sin(uv.x * 7.5 - uTime * 3.8 + uv.y * 1.4) * 0.075 * anchor
             + sin(uv.x * 13.0 - uTime * 5.6) * 0.022 * anchor;
  vec3 pos = position;
  pos.z += wave;
  pos.y += sin(uv.x * 4.5 - uTime * 2.5) * 0.018 * anchor;
  vWave = wave;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

export const FLAG_FRAGMENT_SHADER = /* glsl */ `
precision mediump float;
uniform sampler2D uMap;
uniform float uTint;
varying vec2 vUv;
varying float vWave;
void main() {
  vec4 tex = texture2D(uMap, vUv);
  if (tex.a < 0.08) discard;
  float foldShade = clamp(0.92 + vWave * 2.4, 0.76, 1.12);
  gl_FragColor = vec4(tex.rgb * uTint * foldShade, tex.a);
}
`;

export const PARTICLE_VERTEX_SHADER = /* glsl */ `
attribute float aScale;
attribute float aPhase;
uniform float uTime;
uniform float uPixelRatio;
uniform float uBaseSize;
varying float vAlpha;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float pulse = 0.65 + 0.35 * sin(uTime * 2.4 + aPhase);
  vAlpha = pulse;
  gl_PointSize = clamp(uBaseSize * aScale * uPixelRatio * (10.0 / max(1.0, -mv.z)), 1.5, 48.0);
  gl_Position = projectionMatrix * mv;
}
`;

export const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
precision mediump float;
uniform vec3 uColor;
uniform float uOpacity;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - vec2(0.5));
  if (d > 0.5) discard;
  float soft = pow(max(clamp(1.0 - d * 2.0, 0.0, 1.0), 1e-4), 1.85);
  gl_FragColor = vec4(uColor, soft * uOpacity * vAlpha);
}
`;
