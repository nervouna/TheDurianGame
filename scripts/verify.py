#!/usr/bin/env python3
"""CI verification for Durian Slug: Penang Liberation (v1.0)."""

from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "index.html",
    "README.md",
    "LICENSE",
    "PROJECT_STATUS.md",
    "favicon.svg",
    "assets/banner.jpg",
    "assets/bg/bg_georgetown.jpg",
    "assets/bg/bg_kekloksi.jpg",
    "assets/bg/bg_bayanlepas.jpg",
    "assets/bg/bg_ferrystrait.jpg",
    "assets/bg/bg_balikpulau.jpg",
    "assets/sprites/hero_ah_keong.png",
    "assets/sprites/hero_mei_ling.png",
    "assets/sprites/hero_anand.png",
    "assets/sprites/durian_head.png",
    "assets/sprites/vehicle_trishaw.png",
    "assets/sprites/vehicle_wokmech.png",
    "assets/sprites/enemy_mars_grunt.png",
    "assets/sprites/boss_kraken.png",
    "assets/sprites/boss_naga.png",
    "assets/sprites/boss_wafer.png",
    "assets/sprites/boss_leviathan.png",
    "assets/sprites/boss_emperor.png",
    "src/assets.js",
    "src/bgm.js",
    "src/audio.js",
    "src/pixel_engine.js",
    "src/art_penang.js",
    "src/sprites.js",
    "src/progression.js",
    "src/world.js",
    "src/ui.js",
    "src/game.js",
]


def strip_query(ref: str) -> str:
    return ref.split("?", 1)[0].split("#", 1)[0]


def main() -> int:
    errors = []

    # 1. Required repository files
    for rel in REQUIRED_FILES:
        p = ROOT / rel
        if not p.is_file() or p.stat().st_size == 0:
            errors.append(f"Missing or empty required file: {rel}")

    # 2. Check local asset references in index.html
    index_path = ROOT / "index.html"
    if index_path.is_file():
        html = index_path.read_text(encoding="utf-8")
        for ref in re.findall(r'(?:src|href)=["\'](\./[^"\']+)["\']', html):
            target = (ROOT / strip_query(ref)).resolve()
            if not target.is_file():
                errors.append(f"Broken reference in index.html: {ref}")

    # 3. Check relative ES module imports & named export matching across src/*.js
    js_files = sorted((ROOT / "src").glob("*.js"))
    exports_map = {}
    for jf in js_files:
        text = jf.read_text(encoding="utf-8")
        exported = set(
            re.findall(r"export\s+(?:function|const|let|class)\s+([A-Za-z0-9_$]+)", text)
        )
        exports_map[jf.resolve()] = exported

    import_re = re.compile(
        r"import\s+(?:\{([^}]+)\}\s+from\s+)?['\"](\.[^'\"]+)['\"]", re.MULTILINE
    )
    for jf in js_files:
        text = jf.read_text(encoding="utf-8")
        for names_blob, rel_mod in import_re.findall(text):
            target = (jf.parent / strip_query(rel_mod)).resolve()
            if not target.is_file():
                errors.append(f"{jf.name}: broken import '{rel_mod}'")
                continue
            if names_blob:
                target_exports = exports_map.get(target, set())
                for raw_sym in names_blob.split(","):
                    sym = raw_sym.strip().split(" as ")[0].strip()
                    if sym and sym not in target_exports:
                        errors.append(
                            f"{jf.name}: imported symbol '{sym}' not exported by {target.name}"
                        )

    if errors:
        for err in errors:
            print(f"[FAIL] {err}", file=sys.stderr)
        return 1

    print(f"[OK] Verified {len(REQUIRED_FILES)} files and {len(js_files)} ES modules.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
