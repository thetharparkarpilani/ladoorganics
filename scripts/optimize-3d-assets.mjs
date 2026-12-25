#!/usr/bin/env node
/**
 * Lado Organics 3D Asset Optimization Pipeline
 *
 * Converts raw Blender .glb exports into mobile-ready KTX2 + Meshopt assets
 * and validates file budgets before committing to public/models/lado-farm/.
 *
 * Usage:
 *   npx @gltf-transform/cli optimize input.glb public/models/lado-farm/cow.glb \
 *     --texture-compress ktx2 --compress meshopt --simplify-ratio 0.6
 *   node scripts/optimize-3d-assets.mjs
 */
import { readdir, stat } from "node:fs/promises";
import path from "node:path";

const MODELS_DIR = path.resolve("public/models/lado-farm");
const ENV_DIR = path.resolve("public/env");
const MAX_SINGLE_MODEL_MB = 4.5;
const MAX_TOTAL_ESTATE_MB = 14.0;
const MAX_HDR_MB = 3.0;

async function listSizes(dir, exts) {
  let entries = [];
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const results = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    if (!exts.some((ext) => entry.name.toLowerCase().endsWith(ext))) continue;
    const full = path.join(dir, entry.name);
    const info = await stat(full);
    results.push({ name: entry.name, mb: info.size / (1024 * 1024) });
  }
  return results;
}

const models = await listSizes(MODELS_DIR, [".glb", ".gltf"]);
const hdrs = await listSizes(ENV_DIR, [".hdr", ".exr"]);
let failed = false;

console.log(`Models found in public/models/lado-farm/: ${models.length}`);
let totalMb = 0;
for (const m of models) {
  totalMb += m.mb;
  const flag = m.mb > MAX_SINGLE_MODEL_MB ? "FAIL" : "OK";
  if (flag === "FAIL") failed = true;
  console.log(`  [${flag}] ${m.name} — ${m.mb.toFixed(2)} MB (budget <= ${MAX_SINGLE_MODEL_MB} MB)`);
}
if (totalMb > MAX_TOTAL_ESTATE_MB) {
  console.error(`[FAIL] Total estate models ${totalMb.toFixed(2)} MB exceeds ${MAX_TOTAL_ESTATE_MB} MB budget.`);
  failed = true;
}

console.log(`HDRIs found in public/env/: ${hdrs.length}`);
for (const h of hdrs) {
  const flag = h.mb > MAX_HDR_MB ? "FAIL" : "OK";
  if (flag === "FAIL") failed = true;
  console.log(`  [${flag}] ${h.name} — ${h.mb.toFixed(2)} MB (budget <= ${MAX_HDR_MB} MB)`);
}

if (failed) process.exit(1);
console.log("3D asset budget check passed.");
