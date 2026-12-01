#!/usr/bin/env python3
"""CI verification for Durian Slug: Penang Liberation."""

from pathlib import Path
import re
import sys

SCRIPTS_DIR = str(Path(__file__).resolve().parent)
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

from normalize_sprites import validate_all_sprites

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "index.html",
    "README.md",
    "LICENSE",
    "PROJECT_STATUS.md",
    "favicon.svg",
    "assets/banner.jpg",
    "assets/bg/bg_georgetown.jpg",
    "assets/bg/bg_chewjetty.jpg",
    "assets/bg/bg_kekloksi.jpg",
    "assets/bg/bg_bayanlepas.jpg",
    "assets/bg/bg_ferrystrait.jpg",
    "assets/bg/bg_balikpulau.jpg",
    "assets/sprites/hero_ah_keong.png",
    "assets/sprites/hero_mei_ling.png",
    "assets/sprites/hero_anand.png",
    "assets/sprites/pow_uncle.png",
    "assets/sprites/vehicle_trishaw.png",
    "assets/sprites/vehicle_wokmech.png",
    "assets/sprites/durian_head.png",
    "assets/sprites/prop_hawker_cart.png",
    "assets/sprites/prop_trishaw_decor.png",
    "assets/sprites/prop_durian_tree.png",
    "assets/sprites/prop_jetty_gate.png",
    "assets/sprites/enemy_mars_grunt.png",
    "assets/sprites/enemy_ufo.png",
    "assets/sprites/enemy_crab_mech.png",
    "assets/sprites/enemy_shield_brute.png",
    "assets/sprites/enemy_jetpack.png",
    "assets/sprites/enemy_mortar_bug.png",
    "assets/sprites/enemy_jelly.png",
    "assets/sprites/enemy_drone.png",
    "assets/sprites/boss_kraken.png",
    "assets/sprites/boss_naga.png",
    "assets/sprites/boss_wafer.png",
    "assets/sprites/boss_leviathan.png",
    "assets/sprites/boss_emperor.png",
    "assets/sprites/platform_bayanlepas.png",
    "assets/sprites/platform_chewjetty.png",
    "assets/sprites/platform_ferry.png",
    "assets/sprites/platform_georgetown.png",
    "assets/sprites/platform_hive.png",
    "assets/sprites/platform_kekloksi.png",
    "assets/sprites/platform_orchard.png",
    "src/assets.js",
    "src/bgm.js",
    "src/audio.js",
    "src/audio/dsp_synth.js",
    "src/audio/adaptive_bgm.js",
    "src/audio/foley.js",
    "src/pixel_engine.js",
    "src/art_penang.js",
    "src/sprites.js",
    "src/progression.js",
    "src/world.js",
    "src/ui.js",
    "src/game.js",
]

DECL_EXPORT_RE = re.compile(
    r"(?:^|;)\s*export\s+(?:(?:async\s+)?function\s*\*?|const|let|var|class)\s+([A-Za-z0-9_$]+)",
    re.MULTILINE,
)
DEFAULT_EXPORT_RE = re.compile(r"(?:^|;)\s*export\s+default\b", re.MULTILINE)
BRACE_EXPORT_RE = re.compile(
    r"(?:^|;)\s*export\s*\{([^}]*)\}\s*(?:from\s*['\"]([^'\"]+)['\"])?",
    re.MULTILINE,
)
STAR_EXPORT_RE = re.compile(
    r"(?:^|;)\s*export\s*\*\s*(?:as\s+([A-Za-z0-9_$]+)\s+)?from\s*['\"]([^'\"]+)['\"]",
    re.MULTILINE,
)
IMPORT_RE = re.compile(
    r"(?:^|;)\s*import\s+(?:(?P<clause>[^;'\"]*?)\s+from\s+)?['\"](?P<spec>[^'\"]+)['\"]",
    re.MULTILINE,
)
FORBIDDEN_SPEECH_RE = re.compile(r"speechSynthesis|SpeechSynthesisUtterance")
FORBIDDEN_CTX_RE = re.compile(r"\bctx\.")
SIM_DIR = (ROOT / "src" / "sim").resolve()
RENDER_DIR = (ROOT / "src" / "render").resolve()
FORBIDDEN_SIM_PRESENTATION_FILES = {
    (ROOT / "src" / "sprites.js").resolve(),
    (ROOT / "src" / "ui.js").resolve(),
    (ROOT / "src" / "art_penang.js").resolve(),
    (ROOT / "src" / "pixel_engine.js").resolve(),
}


def strip_query(ref: str) -> str:
    return ref.split("?", 1)[0].split("#", 1)[0]


def strip_js_comments(text: str) -> str:
    out = []
    i = 0
    n = len(text)
    quote = None
    while i < n:
        ch = text[i]
        if quote:
            out.append(ch)
            if ch == "\\" and i + 1 < n:
                out.append(text[i + 1])
                i += 2
                continue
            if ch == quote:
                quote = None
            i += 1
            continue
        if ch in ("'", '"', "`"):
            quote = ch
            out.append(ch)
            i += 1
            continue
        if ch == "/" and i + 1 < n:
            nxt = text[i + 1]
            if nxt == "/":
                while i < n and text[i] != "\n":
                    i += 1
                continue
            if nxt == "*":
                i += 2
                while i + 1 < n and not (text[i] == "*" and text[i + 1] == "/"):
                    if text[i] == "\n":
                        out.append("\n")
                    i += 1
                i += 2
                continue
        out.append(ch)
        i += 1
    return "".join(out)


def parse_export_specifiers(blob: str) -> list[tuple[str, str]]:
    pairs = []
    for raw in blob.split(","):
        item = raw.strip()
        if not item:
            continue
        parts = re.split(r"\s+as\s+", item, maxsplit=1)
        if len(parts) == 2:
            pairs.append((parts[0].strip(), parts[1].strip()))
        else:
            pairs.append((item, item))
    return pairs


def parse_import_symbols(clause: str | None) -> list[str]:
    if not clause:
        return []
    syms = []
    brace_match = re.search(r"\{([^}]*)\}", clause)
    if brace_match:
        for raw in brace_match.group(1).split(","):
            item = raw.strip()
            if not item:
                continue
            local = re.split(r"\s+as\s+", item, maxsplit=1)[0].strip()
            if local:
                syms.append(local)
        prefix = clause[: brace_match.start()].replace(",", " ").strip()
        if prefix and not prefix.startswith("*"):
            syms.append("default")
        return syms
    cleaned = clause.strip()
    if cleaned and not cleaned.startswith("*"):
        default_part = cleaned.split(",", 1)[0].strip()
        if default_part:
            syms.append("default")
    return syms


def is_external_specifier(spec: str) -> bool:
    return spec.startswith(("http://", "https://", "data:"))


def format_rel(path: Path) -> str:
    try:
        return path.relative_to(ROOT).as_posix()
    except ValueError:
        return str(path)


def is_forbidden_sim_target(target: Path) -> bool:
    return target.is_relative_to(RENDER_DIR) or target in FORBIDDEN_SIM_PRESENTATION_FILES


def validate_module_ref(
    src_file: Path,
    spec: str,
    required_syms: list[str],
    exports_map: dict[Path, set[str]],
    errors: list[str],
) -> None:
    rel_src = format_rel(src_file)
    if not is_external_specifier(spec) and ("?" in spec or "#" in spec):
        errors.append(
            f"{rel_src}: disallowed query or fragment in ES module specifier '{spec}'"
        )
    if not spec.startswith("."):
        return
    clean_spec = strip_query(spec)
    if not clean_spec.endswith(".js"):
        errors.append(f"{rel_src}: relative ES module specifier '{spec}' must end with '.js'")
        return
    target = (src_file.parent / clean_spec).resolve()
    if src_file.is_relative_to(SIM_DIR) and is_forbidden_sim_target(target):
        errors.append(
            f"{rel_src}: simulation/presentation boundary violation: "
            f"src/sim/ must not import or re-export '{format_rel(target)}' ('{spec}')"
        )
        return
    if not target.is_file():
        errors.append(f"{rel_src}: broken module reference '{spec}'")
        return
    target_exports = exports_map.get(target, set())
    for sym in required_syms:
        if sym not in target_exports:
            errors.append(
                f"{rel_src}: symbol '{sym}' not exported by {format_rel(target)}"
            )


def main() -> int:
    errors = []

    for rel in REQUIRED_FILES:
        p = ROOT / rel
        if not p.is_file() or p.stat().st_size == 0:
            errors.append(f"Missing or empty required file: {rel}")

    index_path = ROOT / "index.html"
    if index_path.is_file():
        html = index_path.read_text(encoding="utf-8")
        for ref in re.findall(r'(?:src|href)=["\'](\./[^"\']+)["\']', html):
            if ref.startswith("./src/game.js") and ("?" in ref or "#" in ref):
                errors.append(
                    f"index.html: './src/game.js' must not contain query or fragment: {ref}"
                )
            elif "?v=" in ref:
                errors.append(f"index.html: disallowed '?v=' query string in '{ref}'")
            target = (ROOT / strip_query(ref)).resolve()
            if not target.is_file():
                errors.append(f"Broken reference in index.html: {ref}")

    js_files = sorted((ROOT / "src").rglob("*.js"))
    stripped_texts: dict[Path, str] = {}
    exports_map: dict[Path, set[str]] = {}
    star_reexports: dict[Path, list[Path]] = {}
    module_refs: list[tuple[Path, str, list[str]]] = []

    for jf in js_files:
        resolved_jf = jf.resolve()
        raw_text = jf.read_text(encoding="utf-8")
        for match in FORBIDDEN_SPEECH_RE.finditer(raw_text):
            line_no = raw_text.count("\n", 0, match.start()) + 1
            errors.append(
                f"{format_rel(jf)}:{line_no}: forbidden '{match.group(0)}' reference"
            )
        text = strip_js_comments(raw_text)
        stripped_texts[resolved_jf] = text
        if resolved_jf.is_relative_to(SIM_DIR):
            for match in FORBIDDEN_CTX_RE.finditer(text):
                line_no = text.count("\n", 0, match.start()) + 1
                errors.append(
                    f"{format_rel(jf)}:{line_no}: simulation/presentation boundary violation: "
                    f"forbidden 2D canvas context reference '{match.group(0)}'"
                )

        exported = set(DECL_EXPORT_RE.findall(text))
        if DEFAULT_EXPORT_RE.search(text):
            exported.add("default")

        for blob, from_spec in BRACE_EXPORT_RE.findall(text):
            pairs = parse_export_specifiers(blob)
            for _, exported_name in pairs:
                exported.add(exported_name)
            if from_spec:
                local_syms = [local_name for local_name, _ in pairs]
                module_refs.append((resolved_jf, from_spec, local_syms))

        for ns_alias, from_spec in STAR_EXPORT_RE.findall(text):
            if ns_alias:
                exported.add(ns_alias)
            elif from_spec.startswith("."):
                target = (resolved_jf.parent / strip_query(from_spec)).resolve()
                star_reexports.setdefault(resolved_jf, []).append(target)
            module_refs.append((resolved_jf, from_spec, []))

        for match in IMPORT_RE.finditer(text):
            spec = match.group("spec")
            syms = parse_import_symbols(match.group("clause"))
            module_refs.append((resolved_jf, spec, syms))

        exports_map[resolved_jf] = exported

    for _ in range(len(js_files)):
        changed = False
        for jf, targets in star_reexports.items():
            for target in targets:
                propagated = exports_map.get(target, set()) - {"default"}
                before = len(exports_map[jf])
                exports_map[jf].update(propagated)
                if len(exports_map[jf]) != before:
                    changed = True
        if not changed:
            break

    for src_file, spec, syms in module_refs:
        validate_module_ref(src_file, spec, syms, exports_map, errors)

    sprite_report = validate_all_sprites(ROOT / "assets/sprites")
    if not sprite_report["valid"]:
        errors.extend(sprite_report["errors"])

    if errors:
        for err in errors:
            print(f"[FAIL] {err}", file=sys.stderr)
        return 1

    print(
        f"[OK] Verified {len(REQUIRED_FILES)} files, {sprite_report['count']} sprite PNGs, "
        f"and {len(js_files)} ES modules recursively across src/**/*.js."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
