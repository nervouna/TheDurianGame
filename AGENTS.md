# AGENTS.md

This repository is developed with the `orchestrate` skill (`~/.gemini/config/skills/orchestrate/SKILL.md`).

## Product Vision and Decision Authority

- **Goal**: Elevate *Durian Slug: Penang Liberation* (`TheDurianGame`) into a GOTY-caliber desktop web arcade showcase that demonstrates the upper limit of frontier-model game design, rendering, physics, procedural audio, and software craftsmanship.
- **Target Platform**: Desktop web browser only (zero bundler, zero external runtime dependencies, directly playable via GitHub Pages). App Store publishing, iOS/Android packaging, and mobile touch controls are explicitly out of scope.
- **Product and Technical Authority**: The orchestrator holds full authority over all product, design, art-direction, audio, and technical decisions. Workers follow the issue spec strictly and surface spec defects rather than improvising scope.
- **Master Plan**: See `ROADMAP_V2.md` for the milestone sequence, target module boundaries, visual/audio bar, and acceptance standards.

## Standing Grants

| Permission | Status | Notes |
|---|---|---|
| Full product and technical decisions | Granted | Confirmed by repo owner (desktop showcase bar, no App Store/mobile scope) |
| Create/update GitHub milestones, issues, and comments | Granted | Standing grant confirmed by repo owner |
| Push branches to `origin` | Granted | Standing grant confirmed by repo owner |
| Dispatch implementer workers without pre-showing each spec | Granted | Standing grant confirmed by repo owner |
| Squash-merge accepted PRs into `main` | Granted | Repo is **public** and merges to `main` automatically deploy GitHub Pages |
| Tag and publish GitHub releases | Granted | Standing grant confirmed by repo owner |

## Repository Architecture

- **Runtime constraints**:
  - Pure native ES Modules (`<script type="module">`), HTML5 Canvas 2D + WebGL2, and Web Audio API.
  - Zero npm build step and zero third-party runtime dependencies so `.github/workflows/pages.yml` can publish static files directly.
  - Logical arcade coordinate space is `512x288`, rendered onto a `1024x576` (2x) HD display surface with crisp pixel art (`imageSmoothingEnabled = false`).
- **Current v2.0 modular layout** (`32` native ES modules under `src/`):
  - `index.html`: Arcade cabinet shell, CRT scanlines overlay, and v2.0 controls bar (`[V]` shader presets, `[F3]` HUD perf/FX toggle).
  - `src/game.js`: Thin composition root (`~76` lines) wiring assets, input, pipeline, inspection bridge, and fixed-timestep loop.
  - `src/core/` (`loop.js`, `input.js`, `state.js`, `bridge.js`): Fixed `1/60s` accumulator, director camera, hitstop/time-scale, keyboard/mouse/gamepad input + `100ms` coyote / `120ms` jump buffer, deterministic PRNG state, and `window.__DURIAN_GAME__` inspection & telemetry bridge.
  - `src/sim/` (`player.js`, `combat.js`, `enemies.js`, `bosses.js`, `vehicles.js`, `props.js`, `verlet_chain.js`, `cables.js`, `perks.js`, `menus.js`, `attract_ai.js`): Decoupled gameplay simulation — hero physics, Verlet flail chains, elemental chemical combos, 8 enemy types, 5-boss choreography with telegraphs/breakable parts/finishers, Trishaw Slug & Wok-Mech vehicles, destructible Penang stalls & overhead lantern cables, 14 perks + 5 Kopitiam synergies, menu state machine, and autonomous Arcade AI Attract Mode.
  - `src/render/` (`webgl_pipeline.js`, `lights.js`, `renderer.js`, `animation.js`): Dual-layer Canvas 2D + WebGL2 compositor (`FULL` / `CLEAN` / `RAW` presets via `[V]`), 32-light uniform lighting buffer, selective emissive bloom, Chew Jetty & Penang Ferry Strait water reflections, shockwave UV distortion, chromatic aberration, hybrid pose animation, and seamless Canvas 2D fallback.
  - `src/audio/` (`dsp_synth.js`, `adaptive_bgm.js`, `foley.js`): 48-voice YM2610-inspired FM/waveshaper/reverb DSP synthesizer, 8-track 64-step adaptive multi-stem soundtrack, and layered procedural foley + formant voice synth (zero `window.speechSynthesis`).
  - Top-level `src/` support modules (`assets.js`, `pixel_engine.js`, `art_penang.js`, `sprites.js`, `ui.js`, `audio.js`, `bgm.js`, `world.js`, `progression.js`): 32-bit asset baking, offscreen explosions/debris, Penang parallax backdrops, entity/HUD/reactive portrait rendering, audio facade, 6 durian varieties & 5 campaign builders, heroes, shop, achievements, codex, and `localStorage` save state.
  - `assets/bg/`, `assets/sprites/`, `assets/banner.jpg`: 5 seamless Penang parallax backgrounds, 23 32-bit pixel sprite sheets, and showcase banner.
  - `scripts/verify.py`, `scripts/smoke-test.mjs`, `scripts/normalize_sprites.py`: Recursive ES module & PNG integrity verifier, deterministic headless Node simulation test suite, and zero-dependency sprite-sheet normalizer/validator.

## Build, Verification, and Local Preview

Run every check below before opening or accepting a PR:

```bash
python3 scripts/verify.py
find src -name '*.js' -type f -print0 | xargs -0 -n1 node --check
for f in scripts/*.mjs; do node --check "$f"; done
node scripts/smoke-test.mjs
```

To inspect the game live in a browser:

```bash
python3 -m http.server 8080 --bind 127.0.0.1
```

Always terminate any local HTTP server process before reporting completion.

## Environment Findings

- **GitHub CLI pager**: Always prefix `gh` commands with `GH_PAGER=cat` (for example `GH_PAGER=cat gh issue list`) so non-interactive shell sessions never block on a pager.
- **Merge strategy**: `nervouna/TheDurianGame` only allows squash merges (`allow_squash_merge: true`, merge commit and rebase disabled). Always merge PRs with `GH_PAGER=cat gh pr merge <N> --squash`.
- **Visibility and deployment**: The repository is **public**. Every merge to `main` triggers `.github/workflows/ci.yml` and deploys live to GitHub Pages via `.github/workflows/pages.yml`.
- **Local toolchain**: Verified with `node v24.22.3`, `Python 3.14.10`, `gh` authenticated as `nervouna` via SSH, and Antigravity Turbo mode enabled (background workers have command/network permissions).
- **Headless compatibility**: `scripts/smoke-test.mjs` runs in Node without a real DOM, WebGL2 context, or `AudioContext`. All rendering, WebGL2, and audio modules must degrade gracefully when `window.AudioContext`, `HTMLCanvasElement.getContext('webgl2')`, or `Image` are absent.
- **Test bridge contract**: Keep `window.__DURIAN_GAME__` intact and backwards-compatible across refactors so headless verification and visual capture scripts remain deterministic.

## Project Rules for Implementers

- Write all code, comments, commit messages, PR descriptions, and repo docs in English.
- Keep code plain and readable: named intermediate values, early returns, small focused modules, no unnecessary abstractions, and no unrequested comments.
- Never weaken tests or checks to make CI pass.
- One issue maps to one branch (`<issue-number>-<slug>`) and one PR containing `Closes #<issue-number>`. Never rebase or force-push PR branches.
- UI and visual changes must be verified by the orchestrator using live browser captures of the game canvas.

## Worker Model Tiering (Antigravity)

Follow `~/.gemini/config/skills/orchestrate/references/antigravity.md`:
- **Fast (default)**: `TypeName="self"`, `Model="flash"`, `Workspace="share"` for well-specified single-subsystem issues, tests, asset scripts, and docs.
- **Strong**: `TypeName="self"`, `Model="pro"` (or `inherit`) with `Workspace="share"` for cross-subsystem refactors, WebGL2 shader pipelines, Verlet physics, DSP audio architecture, and complex AI/boss choreography.
- **Read-only review**: `TypeName="research"`, `Model="pro"` or `"flash"`, `Workspace="inherit"`.
- **Visual asset generation**: `TypeName="image-generator"`, `Model="inherit"`, `Workspace="inherit"`.
