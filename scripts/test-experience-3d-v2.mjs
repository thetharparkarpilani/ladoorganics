import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  ACTIVITY_ANCHORS,
  ACTIVITY_CAMERAS,
  DIYA_POSITIONS,
  GUIDE_SPOTS,
  QUALITY_PROFILES,
  detectQualityProfile,
  pathCenterX,
  terrainHeight,
} from "../src/components/world3d/types.ts";

const read = (p) => readFile(new URL("../" + p, import.meta.url), "utf8");

test("terrainHeight returns finite values and flattens courtyard subtly", () => {
  for (let x = -20; x <= 20; x += 2) {
    for (let z = -20; z <= 20; z += 2) {
      const h = terrainHeight(x, z);
      assert.ok(Number.isFinite(h), `terrainHeight(${x},${z}) must be finite`);
    }
  }
  assert.ok(Math.abs(terrainHeight(0, 1.5) - terrainHeight(0.5, 1.5)) < 0.05);
  assert.ok(terrainHeight(0, -18) > terrainHeight(0, 1.5), "Distant Aravalli ridge must rise behind farm");
  assert.ok(Number.isFinite(pathCenterX(6.2)));
});

test("all 6 verified farm stations have cameras, anchors, and guide spots", () => {
  const expected = ["gate", "herd", "bilona", "biogas", "soil", "bhunga"];
  assert.deepEqual(
    ACTIVITY_ANCHORS.map((a) => a.id),
    expected
  );
  for (const id of ["overview", ...expected]) {
    assert.ok(ACTIVITY_CAMERAS[id], `Missing camera preset for ${id}`);
    assert.ok(GUIDE_SPOTS[id], `Missing guide spot for ${id}`);
  }
  assert.ok(DIYA_POSITIONS.length >= 10);
});

test("quality profiles scale budgets monotonically high > medium > low", () => {
  assert.equal(detectQualityProfile("high"), "high");
  assert.equal(detectQualityProfile("medium"), "medium");
  assert.equal(detectQualityProfile("low"), "low");

  const { high, medium, low } = QUALITY_PROFILES;
  assert.ok(high.grassCount > medium.grassCount && medium.grassCount > low.grassCount);
  assert.ok(high.pollenCount > medium.pollenCount && medium.pollenCount > low.pollenCount);
  assert.ok(high.shadowMapSize >= medium.shadowMapSize && medium.shadowMapSize >= low.shadowMapSize);
  assert.ok(high.maxDpr > medium.maxDpr && medium.maxDpr > low.maxDpr);
  assert.equal(high.bloom, true);
  assert.equal(low.shadows, false);
});

test("custom GLSL shader library defines valid entrypoints for all 5 shader pairs", async () => {
  const src = await read("src/components/world3d/shaders.ts");
  for (const name of [
    "SKY_VERTEX_SHADER",
    "SKY_FRAGMENT_SHADER",
    "GRASS_VERTEX_SHADER",
    "GRASS_FRAGMENT_SHADER",
    "WATER_VERTEX_SHADER",
    "WATER_FRAGMENT_SHADER",
    "FLAG_VERTEX_SHADER",
    "FLAG_FRAGMENT_SHADER",
    "PARTICLE_VERTEX_SHADER",
    "PARTICLE_FRAGMENT_SHADER",
  ]) {
    assert.ok(src.includes(`export const ${name}`), `Missing ${name}`);
  }
  assert.equal((src.match(/void main\(\)/g) || []).length, 10, "Each shader pair needs vertex + fragment main()");
});

test("LadoThreeEngine implements lifecycle safety, reduced motion, telemetry, and full disposal", async () => {
  const engine =
    (await read("src/components/world3d/LadoThreeEngine.ts")) +
    "\n" +
    (await read("src/components/world3d/lado-three-builders.ts"));
  assert.match(engine, /isWebGL2/);
  assert.match(engine, /ACESFilmicToneMapping/);
  assert.match(engine, /PCFShadowMap/);
  assert.match(engine, /PMREMGenerator/);
  assert.match(engine, /disposeComposer/);
  assert.match(engine, /controls\.addEventListener\("change", schedule\)/);
  assert.match(engine, /waterGeo\.rotateX\(-Math\.PI \/ 2\)/);
  assert.match(engine, /let readyToRender = false/);
  assert.match(engine, /function render\(now: number\)/);
  assert.ok(engine.indexOf('applyAtmosphere("morning")') < engine.indexOf("readyToRender = true"));
  assert.match(engine, /UnrealBloomPass/);
  assert.match(engine, /OrbitControls/);
  assert.match(engine, /webglcontextlost/);
  assert.match(engine, /webglcontextrestored/);
  assert.match(engine, /IntersectionObserver/);
  assert.match(engine, /visibilitychange/);
  assert.match(engine, /prefers-reduced-motion/);
  assert.match(engine, /renderer\.dispose\(\)/);
  assert.match(engine, /composer\.dispose\(\)/);
  assert.match(engine, /envTex\.dispose\(\)/);
  assert.match(engine, /mats\.dispose\(\)/);
  assert.match(engine, /onTelemetry/);
});

test("adapter keeps legacy WebGL1 fallback and separates customer 3D from admin 3D", async () => {
  const adapter = await read("src/components/world3d/mountWorld.ts");
  const legacy = await read("src/components/LadoWorldEngine.ts");
  const ui = await read("src/components/Cinematic3DExperience.tsx");
  const admin3d = await read("src/components/Admin3DCommandCentre.tsx");
  const audio = await read("src/components/world3d/useFarmAudio.ts");

  assert.match(adapter, /mountLadoThreeWorld/);
  assert.match(adapter, /mountLadoWorld/);
  assert.match(legacy, /export function mountLadoWorld/);
  assert.match(ui, /mountLadoWorldAdapter/);
  assert.match(ui, /FarmMinimap/);
  assert.match(ui, /useFarmAudio/);
  assert.match(ui, /tabIndex=\{0\}/);
  assert.match(ui, /Press Home to reset/);
  assert.doesNotMatch(admin3d, /world3d\/LadoThreeEngine/);
  assert.match(audio, /muted:\s*true/, "Audio must never autoplay by default");
  assert.match(audio, /speechSynthesis/);
});

console.log("Lado 3D Experience 2.0 contract suite ready.");
