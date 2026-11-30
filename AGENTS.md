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
- **Current v1.1 layout**:
  - `index.html`: Arcade cabinet shell and controls bar.
  - `src/game.js`: Monolithic main loop, physics, combat, enemy/boss AI, and `window.__DURIAN_GAME__` headless test bridge (targeted for modular split in M1).
  - `src/assets.js`, `src/pixel_engine.js`, `src/art_penang.js`, `src/sprites.js`, `src/ui.js`: Asset loading, offscreen baking, parallax, entity, and HUD rendering.
  - `src/bgm.js`, `src/audio.js`: Web Audio sequencer and SFX (targeted for full DSP replacement in M4; do not add new `window.speechSynthesis` usage).
  - `src/world.js`, `src/progression.js`: Durian arsenal, 5 Penang stages, Endless/Boss Rush builders, heroes, perks, shop, achievements, codex, and `localStorage` save state.
  - `assets/bg/`, `assets/sprites/`, `assets/banner.jpg`: 32-bit pixel art assets.
  - `scripts/verify.py`, `scripts/smoke-test.mjs`: Automated structure/import validator and headless Node simulation test.

## Build, Verification, and Local Preview

Run every check below before opening or accepting a PR:

```bash
python3 scripts/verify.py
for f in src/*.js scripts/*.mjs; do node --check "$f"; done
node scripts/smoke-test.mjs
```

Note: When `src/` gains subdirectories in M1, update `scripts/verify.py`, `.github/workflows/ci.yml`, and the syntax-check command above to check `src/**/*.js` recursively.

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
