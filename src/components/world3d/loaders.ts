"use client";

import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { FarmAtmosphere } from "./types";

export type EstateAssetSlot =
  | "gate"
  | "cow"
  | "calf"
  | "guide"
  | "bhunga"
  | "bilona"
  | "biogas"
  | "ghee_jar"
  | "dhoop_box"
  | "khad_bag";

export interface EstateModelManifest {
  version: number;
  models: Partial<Record<EstateAssetSlot, string>>;
}

export interface EstateEnvManifest {
  version: number;
  hdri: Partial<Record<FarmAtmosphere, string>>;
}

export interface EstateAssetLoader {
  loadModelManifest: () => Promise<EstateModelManifest>;
  loadEnvManifest: () => Promise<EstateEnvManifest>;
  loadGlb: (url: string) => Promise<THREE.Group>;
  loadHdrEnv: (url: string) => Promise<THREE.Texture>;
  dispose: () => void;
}

const SAFE_LOCAL_ASSET_RE = /^\/(models|env)\/[a-zA-Z0-9._/-]+\.(glb|gltf|hdr|exr)$/i;

function isSafeLocalAsset(url: unknown): url is string {
  return typeof url === "string" && SAFE_LOCAL_ASSET_RE.test(url) && !url.includes("..");
}

/**
 * Self-hosted 3D asset streaming pipeline (GLTFLoader + KTX2Loader + MeshoptDecoder + HDRLoader).
 * Uses local Basis WASM decoders in /basis/ so zero external CDN requests are needed under CSP.
 */
export function createEstateAssetLoader(renderer: THREE.WebGLRenderer): EstateAssetLoader {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const ktx2 = new KTX2Loader();
  ktx2.setTranscoderPath("/basis/");
  ktx2.detectSupport(renderer);

  const gltfLoader = new GLTFLoader();
  gltfLoader.setKTX2Loader(ktx2);
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);

  const hdrLoader = new HDRLoader();
  const allocatedTargets: THREE.WebGLRenderTarget[] = [];
  let disposed = false;

  return {
    loadModelManifest: async () => {
      try {
        const res = await fetch("/models/lado-farm/manifest.json", { cache: "force-cache" });
        if (!res.ok) return { version: 1, models: {} };
        const json = (await res.json()) as Partial<EstateModelManifest>;
        const models: Partial<Record<EstateAssetSlot, string>> = {};
        if (json?.models && typeof json.models === "object") {
          for (const [k, v] of Object.entries(json.models)) {
            if (isSafeLocalAsset(v)) {
              models[k as EstateAssetSlot] = v;
            }
          }
        }
        return { version: Number(json?.version) || 1, models };
      } catch {
        return { version: 1, models: {} };
      }
    },

    loadEnvManifest: async () => {
      try {
        const res = await fetch("/env/manifest.json", { cache: "force-cache" });
        if (!res.ok) return { version: 1, hdri: {} };
        const json = (await res.json()) as Partial<EstateEnvManifest>;
        const hdri: Partial<Record<FarmAtmosphere, string>> = {};
        if (json?.hdri && typeof json.hdri === "object") {
          for (const [k, v] of Object.entries(json.hdri)) {
            if ((k === "morning" || k === "golden" || k === "night") && isSafeLocalAsset(v)) {
              hdri[k] = v;
            }
          }
        }
        return { version: Number(json?.version) || 1, hdri };
      } catch {
        return { version: 1, hdri: {} };
      }
    },

    loadGlb: async (url: string) => {
      if (!isSafeLocalAsset(url)) {
        throw new Error(`Rejected unsafe asset URL: ${url}`);
      }
      const gltf = await gltfLoader.loadAsync(url);
      gltf.scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });
      return gltf.scene;
    },

    loadHdrEnv: async (url: string) => {
      if (!isSafeLocalAsset(url)) {
        throw new Error(`Rejected unsafe HDR environment URL: ${url}`);
      }
      const raw = await hdrLoader.loadAsync(url);
      raw.mapping = THREE.EquirectangularReflectionMapping;
      if (disposed) {
        raw.dispose();
        throw new Error("Asset loader disposed during HDR load");
      }
      const target = pmrem.fromEquirectangular(raw);
      raw.dispose();
      allocatedTargets.push(target);
      return target.texture;
    },

    dispose: () => {
      disposed = true;
      for (const t of allocatedTargets) t.dispose();
      allocatedTargets.length = 0;
      ktx2.dispose();
      pmrem.dispose();
    },
  };
}
