"""
Lado Organics 3D Farm — Phase 4 Blender 4.x + MPFB2 Hero GLB Pipeline.

Prerequisites (run locally on a machine with Blender 4.x installed):
  1. Install Blender 4.x (https://www.blender.org/download/) and add `blender` to PATH.
  2. Install MPFB2 add-on (MakeHuman Community) inside Blender for realistic human base mesh.
  3. Run:
       blender --background --python scripts/blender/export_lado_hero_glb.py -- --slot all
  4. Optimize output GLBs with Meshopt + KTX2 (matches public/basis/ decoders):
       npx @gltf-transform/cli optimize public/models/lado-farm/guide_raw.glb public/models/lado-farm/guide.glb --compress meshopt --texture-compress ktx2
  5. Register finished slots in public/models/lado-farm/manifest.json:
       {
         "version": 1,
         "models": {
           "guide": "/models/lado-farm/guide.glb",
           "cow": "/models/lado-farm/cow.glb",
           "calf": "/models/lado-farm/calf.glb",
           "bhunga": "/models/lado-farm/bhunga.glb"
         }
       }

Note: Empty slots automatically fall back to LadoThreeEngine's procedural builders
(guide-builder.ts, tree-builder.ts, lado-three-builders.ts, lado-realism-builders.ts).
"""

import argparse
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "public" / "models" / "lado-farm"
MANIFEST_PATH = OUT_DIR / "manifest.json"


def export_active_selection(filepath: Path) -> None:
    import bpy  # type: ignore

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(filepath),
        export_format="GLB",
        use_selection=len(bpy.context.selected_objects) > 0,
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_animations=True,
    )
    print(f"[lado-3d] Exported {filepath}")


def update_manifest(slot: str, public_url: str) -> None:
    data = {"version": 1, "models": {}}
    if MANIFEST_PATH.exists():
        data = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    data.setdefault("models", {})[slot] = public_url
    MANIFEST_PATH.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"[lado-3d] Registered slot '{slot}' -> {public_url}")


def build_base_guide_if_mpfb_present() -> None:
    import bpy  # type: ignore

    try:
        import bl_ext.blender_org.mpfb  # type: ignore  # noqa: F401
        print("[lado-3d] MPFB2 detected — generate human base mesh, dress in kurta/dhoti/safa, bake AO, then export.")
    except ImportError:
        print("[lado-3d] MPFB2 add-on not installed yet. Install via Blender Preferences -> Get Extensions -> MPFB.")
    # Placeholder scene sanity export only when user explicitly opens a sculpted .blend file
    if bpy.data.filepath:
        out = OUT_DIR / "guide_raw.glb"
        export_active_selection(out)


def main() -> None:
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser(description="Export Lado Organics 3D hero GLB assets from Blender.")
    parser.add_argument(
        "--slot",
        choices=["guide", "cow", "calf", "bhunga", "bilona", "biogas", "gate", "ghee_jar", "dhoop_box", "khad_bag", "all"],
        default="all",
    )
    parser.add_argument("--register", action="store_true", help="Write optimized slot URL to manifest.json")
    args = parser.parse_args(argv)

    if args.slot in ("guide", "all"):
        build_base_guide_if_mpfb_present()
    if args.register:
        if args.slot == "all":
            parser.error("--register requires a single named --slot, not 'all'.")
        if os.environ.get("LADO_PUBLIC_GLB_URL"):
            update_manifest(args.slot, os.environ["LADO_PUBLIC_GLB_URL"])


if __name__ == "__main__":
    main()
