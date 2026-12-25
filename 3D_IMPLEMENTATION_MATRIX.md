# Lado Organics 3D Farm Experience 2.0 — Implementation Matrix

**Branch:** `feat/experience-3d-v2` (branched from `main`)  
**Scope:** Customer-facing `/experience-3d` only. `/admin/3d` (`Admin3DCommandCentre.tsx`) remains separate and untouched.  
**Status Legend:**
- **Implemented and verified** — real working code + automated test/typecheck/build evidence.
- **Implemented but not fully verified** — real working code, pending real-device/browser GPU screenshot & FPS benchmark.
- **Existing and retained** — preserved from `main` without breaking changes.
- **Planned but not implemented** — requires external assets (real farm photos/scans/Blender `.glb` models) or separate milestone.
- **Not applicable** — excluded because no verified real feature exists (e.g., imaginary lakes/rivers).

---

## A. Architecture & Renderer

| Technique / Feature | Status | Source File | Perf Cost | Evidence / Notes |
|---|---|---|---|---|
| Renderer-independent Adapter Pattern | **Implemented and verified** | `src/components/world3d/types.ts`, `mountWorld.ts` | Negligible | `test-experience-3d-v2.mjs`, `tsc --noEmit` |
| Three.js WebGL2 Engine (`three`) | **Implemented but not fully verified** | `src/components/world3d/LadoThreeEngine.ts` | Medium | `tsc` + `next build` pass; live GPU FPS pending device check |
| Retained Custom WebGL1 Fallback Engine | **Existing and retained** | `src/components/LadoWorldEngine.ts` | Low | `test:full-roadmap` passes; toggleable via `Legacy GL` pill |
| Separate Admin 3D Command Centre | **Existing and retained** | `src/components/Admin3DCommandCentre.tsx` | Isolated | Zero imports from `world3d/` |
| Context Loss / Restore Recovery | **Implemented and verified** | `LadoThreeEngine.ts` (`webglcontextlost`/`restored`) | Negligible | Unit contract check + live status banner |
| Full GPU Resource Disposal | **Implemented and verified** | `LadoThreeEngine.ts`, `materials.ts` | Zero leak | Disposes geometries, materials, textures, PMREM, composer, listeners |

## B. Procedural Modelling & Farm Zones

| Technique / Zone | Status | Source File | Perf Cost | Evidence / Notes |
|---|---|---|---|---|
| Parametric Terrain (`terrainHeight` w/ flat courtyard & Aravalli ridge) | **Implemented and verified** | `types.ts`, `LadoThreeEngine.ts` | Low | Verified finite & smooth in `test-experience-3d-v2.mjs` |
| Zone 0: Rajasthani Pol Gate, Chhatris, Toran, Bell, Walls, Signposts | **Implemented but not fully verified** | `LadoThreeEngine.ts` | Low–Med | Twin `Ladologo.png` plaques + high-res banner |
| Zone 1: Indigenous Tharparkar Herd (2 cows + calf, hump, dewlap, lyre horns) | **Implemented but not fully verified** | `LadoThreeEngine.ts` | Low | Procedural articulated rigs; Blender sculpted `.glb` upgrade planned |
| Zone 2: Bilona Dairy Pavilion, Clay Matka, Mathani & Slow Hearth | **Implemented but not fully verified** | `LadoThreeEngine.ts` | Low | Live churning animation + steam particles |
| Zone 3: Biogas Dome & Tharparkar Dhoop Table | **Implemented but not fully verified** | `LadoThreeEngine.ts` | Low | Masonry ring, dome, incense cones, smoke trail |
| Zone 4: Raised Vermicompost & Kesar Crocus Beds | **Implemented but not fully verified** | `LadoThreeEngine.ts` | Low | PBR compost beds, shoots, saffron stigmas |
| Zone 5: Circular Mud Bhunga, Lippan Band, Tulsi, Peacock & Diyas | **Implemented but not fully verified** | `LadoThreeEngine.ts` | Low | Warm evening glow + interactive diya toggle |
| Zone 6: Rotating Product Showroom Plinth | **Implemented and verified** | `LadoThreeEngine.ts`, `Cinematic3DExperience.tsx` | Low | Synced to live `/api/catalog` prices, stock & cart |
| Instanced Grass Field (up to 2,200 blades) | **Implemented but not fully verified** | `LadoThreeEngine.ts`, `shaders.ts` | Low (1 draw call) | Scaled by HIGH/MEDIUM/LOW profile |
| Instanced Pathway Pebbles & Aravalli Rocks | **Implemented but not fully verified** | `LadoThreeEngine.ts` | Low (1 draw call) | Scaled by quality profile |
| Blender Geometry Nodes / Sculpted `.glb` Farm Assets | **Planned but not implemented** | `docs/3D_ARCHITECTURE_AND_PIPELINE.md` | — | Requires owner farm/machinery photo references |

## C. PBR Materials & Texturing

| Material / Technique | Status | Source File | Perf Cost | Evidence / Notes |
|---|---|---|---|---|
| Procedural Albedo + Normal (Sobel) + Roughness PBR CanvasTextures (Sandstone, Carved Stone, Mud, Thatch, Teak, Soil, Paving, Terracotta, Lime Plaster, Cow Coat, Showroom Slate) | **Implemented and verified** | `src/components/world3d/materials.ts` | Low (cached at init) | Resolution scales 512 / 256 / 128 by quality profile |
| Grounded Soft Radial Contact Shadow Decals | **Implemented and verified** | `materials.ts`, `LadoThreeEngine.ts` | Negligible | Placed under herd, Kaka Ji, trees, and showroom plinth |
| Brushed Brass (`metalness: 0.94, roughness: 0.24`) + Glossy Cow Eye Cornea (`MeshPhysicalMaterial`) | **Implemented but not fully verified** | `materials.ts` | Low | Reflects HDRI / procedural PMREM sky |
| Alpha-Cutout Botanical Neem/Khejri Foliage Cards + Branched Trunks | **Implemented but not fully verified** | `materials.ts`, `LadoThreeEngine.ts` | Low | Replaces solid sphere blob crowns |
| Clearcoat Glass (`MeshPhysicalMaterial`) for Ghee Jar & Milk Bottle on Dark-Slate Studio Plinth | **Implemented but not fully verified** | `materials.ts`, `LadoThreeEngine.ts` | Low | Dedicated softbox fill light + recessed slate disc |
| Self-Hosted `GLTFLoader` + `KTX2Loader` (`/basis/`) + `MeshoptDecoder` + `HDRLoader` Pipeline | **Implemented and verified** | `src/components/world3d/loaders.ts`, `public/basis/`, `scripts/optimize-3d-assets.mjs` | Zero cost until assets added | Manifest-driven (`public/models/lado-farm/manifest.json`, `public/env/manifest.json`) — zero 404s |

## D. Lighting, Shadows & Atmospheric Effects

| Technique | Status | Source File | Perf Cost | Evidence / Notes |
|---|---|---|---|---|
| Procedural HDR-style IBL (`PMREMGenerator`) | **Implemented but not fully verified** | `LadoThreeEngine.ts` | Init-only | Crisp metallic/glass reflections |
| Physically Scaled Sunlight + Hemisphere Bounce | **Implemented but not fully verified** | `LadoThreeEngine.ts` | Low | Morning / Golden / Night presets |
| Soft Real-Time Shadows (`PCFShadowMap`) | **Implemented but not fully verified** | `LadoThreeEngine.ts` | Medium | 2048px HIGH / 1024px MED / Off LOW |
| Practical Lantern / Hearth Point Lights | **Implemented but not fully verified** | `LadoThreeEngine.ts` | Low | 4 lights scaled dynamically by atmosphere |
| Exponential Distance Fog (`FogExp2`) | **Implemented and verified** | `LadoThreeEngine.ts`, `shaders.ts` | Negligible | Matched across scene & custom grass shader |
| Cascaded Shadow Maps / SSAO / SSR / DoF / Motion Blur | **Planned but not implemented** | — | High | Deferred intentionally to protect mobile FPS |

## E. Custom GLSL Shader Library (`src/components/world3d/shaders.ts`)

| Shader | Status | Perf Cost | Evidence / Notes |
|---|---|---|---|
| `SKY_VERTEX/FRAGMENT_SHADER` (Rayleigh/Mie + FBM clouds + twinkling stars) | **Implemented and verified** | Low | Verified in `test-experience-3d-v2.mjs` |
| `GRASS_VERTEX/FRAGMENT_SHADER` (multi-harmonic wind + tip translucency + fog) | **Implemented and verified** | Low (instanced) | Verified in `test-experience-3d-v2.mjs` |
| `WATER_VERTEX/FRAGMENT_SHADER` (multi-wave + Schlick Fresnel + caustics + foam) | **Implemented and verified** | Low | Used on real Gaushala water kund ONLY |
| `FLAG_VERTEX/FRAGMENT_SHADER` (pole-anchored travelling wave cloth) | **Implemented and verified** | Negligible | Anchored cleanly at `uv.x = 0` |
| `PARTICLE_VERTEX/FRAGMENT_SHADER` (soft radial pollen, fireflies, smoke) | **Implemented and verified** | Low | Soft edge falloff, additive pollen/fireflies |
| Imaginary Lakes / Rivers / Rain | **Not applicable** | — | Excluded per authenticity rules |

## F. Post-Processing & Animation

| Feature | Status | Source File | Perf Cost | Evidence / Notes |
|---|---|---|---|---|
| `ACESFilmicToneMapping` | **Implemented and verified** | `LadoThreeEngine.ts` | Low | Consistent luxury grading |
| Controlled `UnrealBloomPass` (`threshold: 1.12`) | **Implemented but not fully verified** | `LadoThreeEngine.ts` | Medium | **HIGH profile only**; `OutputPass` runs on all tiers for consistent tone mapping/sRGB; all passes explicitly disposed |
| Articulated Cattle State Machine (breathing, grazing, alert, ear flick, tail swish) | **Implemented but not fully verified** | `LadoThreeEngine.ts` | Negligible | Responds to `Call Herd` action |
| Articulated Kaka Ji Tour Guide (walk, idle, lathi, wave) | **Implemented but not fully verified** | `LadoThreeEngine.ts` | Negligible | Walks smoothly between all 6 stations |
| Swinging Brass Bell, Spinning Mathani, Peacock Sway, Soaring Doves, Diya Flicker | **Implemented but not fully verified** | `LadoThreeEngine.ts` | Negligible | Interactive actions boost bell/churn/smoke/diyas |

## G. Navigation, Audio, Adaptive Quality & Accessibility

| Feature | Status | Source File | Evidence / Notes |
|---|---|---|---|
| Damped `OrbitControls` + Touch + Zoom + Reset | **Implemented and verified** | `LadoThreeEngine.ts` | Tested compile + adapter contracts |
| Keyboard Navigation (`Arrows`, `WASD`, `+/-`, `Home`, `1`–`6`, `0`) | **Implemented and verified** | `LadoThreeEngine.ts`, `Cinematic3DExperience.tsx` | Verified in `test:full-roadmap` & `test-experience-3d-v2.mjs` |
| Live Compass & Clickable SVG Estate Minimap | **Implemented and verified** | `src/components/world3d/FarmMinimap.tsx` | Hidden automatically `< 900px` |
| `Enter Gate` Rail Glide + `Walkthrough` Auto-Tour | **Implemented and verified** | `LadoThreeEngine.ts` | Smoothstep easing; respects reduced motion |
| Zero-Autoplay Ambient Audio & EN/HI/MA Narration | **Implemented and verified** | `src/components/world3d/useFarmAudio.ts` | Default `muted: true`, volume persisted |
| Adaptive Quality Profiles (`auto`/`high`/`medium`/`low` + FPS auto-downgrade) | **Implemented and verified** | `types.ts`, `LadoThreeEngine.ts` | Monotonic budget test passes |
| Live Telemetry Pill (FPS, Draw Calls, Tris, DPR, Geo/Tex) | **Implemented and verified** | `Cinematic3DExperience.tsx`, `LadoThreeEngine.ts` | Opt-in via `📊 Stats` |
| Reduced Motion (`prefers-reduced-motion`) & Non-3D Fallback | **Implemented and verified** | `LadoThreeEngine.ts`, `Cinematic3DExperience.tsx` | Full fallback UI + classic `/store` links |
