# Lado Organics 3D Farm Experience 2.0 — Architecture & Asset Pipeline

## 1. Adapter Architecture

Customer-facing `/experience-3d` decouples UI/commerce from rendering behind `LadoWorldAdapter` (`src/components/world3d/types.ts`):

```text
Cinematic3DExperience.tsx  (UI, live /api/catalog, cart, locale, HUD, accessibility)
        │
        ├── useFarmAudio.ts        (zero-autoplay Web Audio breeze/birds/bell + EN/HI/MA speech)
        ├── FarmMinimap.tsx        (live compass heading + clickable 6-station radar)
        └── mountWorld.ts          (adapter factory)
                ├── LadoThreeEngine.ts   [DEFAULT]  Three.js WebGL2 PBR + GLSL + PostFX
                └── LadoWorldEngine.ts   [FALLBACK] Retained custom WebGL1 renderer
```

`Admin3DCommandCentre.tsx` (`/admin/3d`) is strictly separate and imports nothing from `src/components/world3d/`.

## 2. GLSL Shader Library (`src/components/world3d/shaders.ts`)

| Shader Pair | Purpose | Key Uniforms |
|---|---|---|
| `SKY_VERTEX/FRAGMENT_SHADER` | Rayleigh/Mie sky gradient, solar/lunar disc, 4-octave FBM clouds, twinkling starfield | `uTime`, `uSunDir`, `uZenithColor`, `uHorizonColor`, `uStarIntensity`, `uCloudCoverage` |
| `GRASS_VERTEX/FRAGMENT_SHADER` | Instanced wind-bent grass blades with root→tip shading & exponential fog | `uTime`, `uWindStrength`, `uSunColor`, `uFogColor`, `uAmbient`, `uFogDensity` |
| `WATER_VERTEX/FRAGMENT_SHADER` | Animated 3-wave water surface, Schlick Fresnel, depth tint, caustics & coping foam (used only on the real Gaushala water kund) | `uTime`, `uSunDir`, `uSunColor`, `uSkyColor`, `uDeepColor`, `uShallowColor` |
| `FLAG_VERTEX/FRAGMENT_SHADER` | Pole-anchored (`uv.x = 0`) travelling cloth wave with fold shading | `uTime`, `uMap`, `uTint` |
| `PARTICLE_VERTEX/FRAGMENT_SHADER` | Soft radial GPU point sprites for pollen, fireflies, dhoop smoke & hearth steam | `uTime`, `uPixelRatio`, `uBaseSize`, `uColor`, `uOpacity` |

## 3. Procedural PBR Material Library (`src/components/world3d/materials.ts`)

All surface materials are synthesized at runtime into cached seamless `CanvasTexture` maps (scaled automatically to `512px` HIGH / `256px` MEDIUM / `128px` LOW) with zero external downloads:
- **Rajasthan sandstone & carved stone:** block coursing, mortar joints, chiselled pores + bump map
- **Bhunga mud & lime lippan plaster:** organic troweled grain
- **Thatch roof & teakwood:** directional fibre/grain streaks + bump map
- **Brushed brass:** `metalness: 0.92`, `roughness: 0.24`, reflects procedural PMREM sky
- **Ghee glass jar & milk bottle:** `MeshPhysicalMaterial` with `clearcoat` & `envMapIntensity`
- **Brand crests:** real `/images/lado-organics/Ladologo.png` + `1024×320` procedural Gate Banner

## 4. Adaptive Quality Profiles

| Profile | Max DPR | Shadows | Bloom | Grass Instances | Pollen | Smoke | Texture Size | Terrain Segments |
|---|---|---|---|---|---|---|---|---|
| `high` | 2.0 | 2048px PCFSoft | Yes (`thr 1.12`) | 2,200 | 160 | 24 | 512px | 96 |
| `medium` | 1.5 | 1024px PCFSoft | No | 900 | 80 | 14 | 256px | 64 |
| `low` | 1.15 | Off | No | 300 | 32 | 8 | 128px | 40 |

When set to `auto`, the engine detects `deviceMemory`, `hardwareConcurrency`, viewport width, coarse pointer, and `prefers-reduced-motion`. If sustained FPS stays below 22 for 4 sample windows, it automatically steps down one tier.

## 5. Future Blender → glTF / KTX2 / Meshopt Pipeline

When real Pilani farm photography and machinery measurements are supplied by the owner:
1. Model hero assets (sculpted Tharparkar cow/calf with skeletal armature, authentic Bilona churn, carved Pol archway, Bhunga interiors) in **Blender 4.x** using Geometry Nodes for repeatable sandstone balusters/thatch bundles.
2. Bake AO, normal, and roughness maps (max `2048px` hero / `1024px` prop) in **sRGB** (albedo) and **Non-Color** (ORM/normal).
3. Export as `.glb` with **glTF Transform**:
   - Compress textures with **KTX2 / Basis Universal** (`gltf-transform uastc` / `etc1s`)
   - Compress geometry with **Meshopt** (`gltf-transform meshopt`) or **Draco**
4. Place assets under `public/models/lado-farm/` and load lazily via `GLTFLoader` + `KTX2Loader` + `MeshoptDecoder` inside `LadoThreeEngine.ts` while keeping procedural fallbacks for instant first paint.
