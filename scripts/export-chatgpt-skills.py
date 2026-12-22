#!/usr/bin/env python3
"""Export each Agent Skill in .agents/skills as an individual ChatGPT-uploadable ZIP.

Usage:
  python scripts/export-chatgpt-skills.py
  python scripts/export-chatgpt-skills.py --skill spec-driven-development
  python scripts/export-chatgpt-skills.py --output /path/to/output

The bundle ZIP contains individual skill ZIPs; upload each skill ZIP separately.
No third-party Python packages are required.
"""
from __future__ import annotations

import argparse
import re
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILLS_DIR = ROOT / ".agents" / "skills"
DEFAULT_OUTPUT = ROOT / "dist" / "chatgpt-skills"


def safe_name(value: str) -> str:
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", value):
        raise ValueError(f"Invalid skill folder name: {value!r}")
    return value


def discover_skills():
    found = []
    for folder in sorted(SKILLS_DIR.iterdir()):
        skill_file = folder / "SKILL.md"
        if folder.is_dir() and skill_file.is_file():
            content = skill_file.read_text(encoding="utf-8")
            if not content.startswith("---\n") or "\nname:" not in content or "\ndescription:" not in content:
                raise ValueError(f"Invalid Agent Skill frontmatter: {skill_file.relative_to(ROOT)}")
            found.append((safe_name(folder.name), folder, skill_file))
    if not found:
        raise RuntimeError(f"No skills found in {SKILLS_DIR}")
    return found


def build_skill_zip(name: str, folder: Path, skill_file: Path, output: Path) -> Path:
    target = output / f"{name}.zip"
    with zipfile.ZipFile(target, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        # Preserve the folder wrapper so SKILL.md remains inside the named skill directory.
        for path in sorted(folder.rglob("*")):
            if not path.is_file() or any(part in {".git", "__pycache__", "node_modules"} for part in path.parts):
                continue
            relative = Path(name) / path.relative_to(folder)
            archive.write(path, relative.as_posix())
    with zipfile.ZipFile(target, "r") as archive:
        expected = f"{name}/SKILL.md"
        if expected not in archive.namelist():
            raise RuntimeError(f"Export validation failed: {expected} missing from {target}")
    return target


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--skill", help="Export one named skill only")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()

    skills = discover_skills()
    if args.skill:
        selected = [item for item in skills if item[0] == args.skill]
        if not selected:
            raise SystemExit(f"Unknown skill {args.skill!r}. Available: {', '.join(item[0] for item in skills)}")
        skills = selected

    output = args.output.expanduser().resolve()
    output.mkdir(parents=True, exist_ok=True)
    exported = [build_skill_zip(name, folder, skill_file, output) for name, folder, skill_file in skills]

    if not args.skill:
        bundle = output / "lado-organics-chatgpt-skills-bundle.zip"
        with zipfile.ZipFile(bundle, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
            for item in exported:
                archive.write(item, item.name)
        print(f"Exported {len(exported)} skills to {output}")
        print(f"Bundle of individual skill ZIPs: {bundle}")
        print("Upload each individual skill ZIP separately in ChatGPT Skills.")
    else:
        print(f"Exported {exported[0]}")


if __name__ == "__main__":
    main()
