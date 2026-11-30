# DURIAN SLUG: PENANG LIBERATION — Project Status & Architecture (`v2.0.0`)

> **Version**: `v2.0.0` (Frontier Showcase Edition)  
> **Platform**: Desktop Web Browser (Zero-Dependency Native ES Modules + Canvas 2D + WebGL2 + Web Audio DSP)  
> **Display Surface**: `512×288` logical arcade space rendered onto `1024×576` (2x HD) with crisp `NEAREST` / `imageSmoothingEnabled = false` pixel art  
> **Deployment Target**: GitHub Pages static publishing (`https://nervouna.github.io/TheDurianGame/`)

---

## 1. Release Status Across Milestones 1–6

All six milestones defined in `ROADMAP_V2.md` are implemented and verified ahead of the `v2.0.0` release tag:

| Milestone | Scope | Key Deliverables | Status |
| :--- | :--- | :--- | :---: |
| **M1 — Core Engine & Simulation Refactor** (`v2.0.0-m1`) | Break monolithic `src/game.js` into modular fixed-timestep architecture | `src/game.js` reduced to `76` lines; `src/core/` (`loop.js`, `input.js`, `state.js`, `bridge.js`); `src/sim/` modules; recursive `scripts/verify.py`; `window.__DURIAN_GAME__` seeded bridge & telemetry | Complete |
| **M2 — WebGL2 Dynamic Lighting, Water Reflections & Post-FX** (`v2.0.0-m2`) | Dual-layer WebGL2 compositor with Canvas 2D fallback | `src/render/webgl_pipeline.js`, `src/render/lights.js`; 32 dynamic point lights (`MAX_LIGHTS = 32`); selective emissive bloom; Chew Jetty & Penang Ferry Strait water reflections; radial shockwave UV distortion (`MAX_SHOCKWAVES = 4`); directional chromatic aberration; biome atmosphere; `[V]` presets (`FULL` / `CLEAN` / `RAW`) | Complete |
| **M3 — Multi-Frame Hybrid Animation, Verlet Physics & Destructibles** (`v2.0.0-m3`) | Physical secondary motion & destructible Penang street props | `scripts/normalize_sprites.py`; `src/render/animation.js` (headbands, rotating wheels, spring-damper suspension, recoil, exhaust); `src/sim/verlet_chain.js` (multi-node flail physics, tension sparks, curved smear ribbons); `src/sim/props.js` (multi-damage stalls & rigid-body debris); `src/sim/cables.js` (blast-reactive lantern cables) | Complete |
| **M4 — YM2610-Inspired Adaptive Web Audio DSP & Foley** (`v2.0.0-m4`) | Studio-grade procedural Web Audio engine & zero TTS | `src/audio/dsp_synth.js` (48-voice FM, overdrive guitar, Nanyang percussion, stereo ping-pong delay, convolution reverb); `src/audio/adaptive_bgm.js` (8-track, 64-step multi-stem dynamic crossfading & pause/critical-HP low-pass filter); `src/audio/foley.js` (layered impact foley + retro formant voice synth; `window.speechSynthesis` fully removed) | Complete |
| **M5 — Boss Choreography, Game Feel & Build-Breaking Roguelite** (`v2.0.0-m5`) | Arcade spectacle, responsive input & transformative builds | `src/sim/bosses.js` (director camera, letterboxed comic-slash 5-boss intros, breakable sub-components, telegraphed beams/reticles, slow-mo finishers); `100ms` coyote time & `120ms` jump buffer (`src/core/input.js`); parry freeze bursts; diegetic M1 cues; `src/sim/perks.js` (6 rule-breaking perks + 5 Kopitiam synergies) | Complete |
| **M6 — Live Arcade AI Attract Mode, HUD Polish & Release** (`v2.0.0-m6`) | Attract Mode demo, reactive HUD portraits & v2.0.0 release docs | `src/sim/attract_ai.js` (8s title idle trigger, 60s+ stable autonomous combat & instant key handoff); `src/ui.js` (6-mood reactive hero portraits, animated combo meter, weapon-slot cooldown/ammo polish, `[F3]` HUD perf/FX toggle); updated `index.html`, `README.md`, `PROJECT_STATUS.md`, `AGENTS.md` | Complete |

---

## 2. Module Inventory & Architecture (`32` ES Modules)

The codebase enforces a strict separation between fixed-timestep simulation (`src/core/`, `src/sim/`), visual presentation (`src/render/`, `src/ui.js`, `src/sprites.js`, `src/art_penang.js`), procedural audio (`src/audio/`), and headless/CI tooling (`scripts/`).

| Layer | Module Count | Files | Responsibility |
| :--- | :---: | :--- | :--- |
| **Composition Root** | 1 | `src/game.js` (`76` lines) | Initializes HD assets, binds input, constructs WebGL2/2D pipeline, registers `window.__DURIAN_GAME__`, starts fixed loop |
| **Core Runtime** | 4 | `src/core/state.js`, `src/core/loop.js`, `src/core/input.js`, `src/core/bridge.js` | Deterministic Mulberry32 PRNG & run state; `1/60s` fixed accumulator, hitstop, time scale & director camera; keyboard/mouse/gamepad + coyote/jump buffer + AI override; inspection & scene-jump bridge |
| **Simulation** | 11 | `src/sim/player.js`, `src/sim/combat.js`, `src/sim/enemies.js`, `src/sim/bosses.js`, `src/sim/vehicles.js`, `src/sim/props.js`, `src/sim/verlet_chain.js`, `src/sim/cables.js`, `src/sim/perks.js`, `src/sim/menus.js`, `src/sim/attract_ai.js` | Hero physics & overheat; flail/deflect/chemical combos; 8 enemy types & wave directors; 5-boss choreography & parts; Trishaw Slug & Wok-Mech; destructibles & debris; Verlet chain solver; lantern cables; 6 transformative perks & 5 synergies; menu state machine; autonomous Attract Mode AI |
| **Rendering** | 4 | `src/render/webgl_pipeline.js`, `src/render/lights.js`, `src/render/renderer.js`, `src/render/animation.js` | WebGL2 scene/UI dual-pass compositor (`FULL`/`CLEAN`/`RAW`) with 2D fallback; 32-light collector, water regions, atmosphere & shockwaves; scene/HUD dispatch; hybrid hero & vehicle procedural animation |
| **Audio DSP** | 3 | `src/audio/dsp_synth.js`, `src/audio/adaptive_bgm.js`, `src/audio/foley.js` | 48-voice FM/waveshaper/reverb/delay synth; 8-track 64-step adaptive multi-stem BGM; layered procedural SFX & formant voice synthesis |
| **Assets, Data & UI** | 9 | `src/assets.js`, `src/pixel_engine.js`, `src/art_penang.js`, `src/sprites.js`, `src/ui.js`, `src/audio.js`, `src/bgm.js`, `src/world.js`, `src/progression.js` | Async 32-bit asset baking; offscreen explosions/debris; Penang parallax stages; pixel entity drawing; HUD, reactive portraits & menus; audio facade; 6 durians & 5 mission builders; heroes, 14 perks, 6 shop items, 6 meta-upgrades, 16 achievements & 17 codex entries |
| **Tooling & CI** | 3 | `scripts/verify.py`, `scripts/smoke-test.mjs`, `scripts/normalize_sprites.py` | Recursive ES import/export & `speechSynthesis`-ban checker; headless Node regression suite; zero-dependency PNG sprite-sheet normalizer/validator |
| **Assets** | 29 | `assets/bg/*.jpg` (5), `assets/sprites/*.png` (23), `assets/banner.jpg` (1) | 32-bit Penang parallax backdrops, normalized sprite sheets with faction rim outlines, and showcase banner |

---

## 3. Core Technical Systems Summary

### 3.1 Simulation, Determinism & Test Bridge
- **Fixed Timestep**: `src/core/loop.js` steps simulation at `FIXED_DT = 1/60s` with clamped frame delta (`MAX_FRAME_DT = 0.05`), supporting hitstop freeze frames, slow-motion time scaling (`G.timeScale`), and director camera zoom/focus tracking.
- **Deterministic Inspection (`window.__DURIAN_GAME__`)**: Exposes seeded stepping (`setSeed`, `step`), state & entity snapshots (`getState`, `getSnapshot`), FPS/frame-time telemetry (`getTelemetry`), shader preset controls, perk/synergy helpers, and direct scene jumps (title, any of 5 missions, boss phases, Kopitiam shop, vehicle combat, Endless waves, Boss Rush, and Attract Mode).

### 3.2 WebGL2 Lighting, Water Reflections & Post-Processing
- **Scene/UI Pass Separation**: `src/render/webgl_pipeline.js` renders world geometry onto a `1024×576` scene offscreen canvas and HUD elements onto a separate `1024×576` UI canvas, compositing both with `NEAREST` filtering so pixel HUD edges remain unblurred by world lighting or shockwaves.
- **Dynamic Illumination & Water**: Up to `32` real-time point lights (`uLightPos`, `uLightColor`, `uLightParam`) illuminate the pixel scene with quantized falloff and selective emissive bloom, while Chew Jetty (Mission 1) and Penang Ferry Strait (Mission 4) sample inverted scene pixels into animated wave-distorted water reflections.
- **Presets & Graceful Fallback**: `[V]` cycles `FULL` -> `CLEAN` -> `RAW` (updating `#scanlines` overlay visibility as well). When WebGL2 is unavailable (e.g., headless Node CI or restricted contexts), `createRenderPipeline` falls back seamlessly to Canvas 2D.

### 3.3 Physics, Animation & Destructible Environments
- **Verlet Chain Flail**: `src/sim/verlet_chain.js` integrates multi-node chain constraints with swing inertia, centrifugal tension sparks, heavy slam bounce, and curved smear ribbons—remaining numerically stable across hitstop, rapid facing flips, and 2P co-op.
- **Destructible Penang & Cables**: Street stalls, kopitiam tables, gas canisters, incense urns, cryo vats, and durian trees transition through multi-damage visual states (`getPropDamageState`), emit rigid-body debris, and impart blast impulses to overhead lantern cables (`src/sim/cables.js`).

### 3.4 Procedural Web Audio DSP
- **Zero-TTS Policy**: `scripts/verify.py` enforces via `FORBIDDEN_SPEECH_RE` that `speechSynthesis` / `SpeechSynthesisUtterance` never reappear in `src/`. All voice stingers (`MISSION_START`, `BOSS_WARNING`, `FEVER_OVERHEAT`, `HEAVY_DURIAN_WEAPON`, `CLEAR_VICTORY`, `THANK_YOU_POW`, `GAME_OVER`) are synthesized via formant-filtered oscillators in `src/audio/foley.js`.
- **Headless Resilience**: `DSPSynth`, `adaptive_bgm`, and `foley` degrade cleanly into no-ops when `window.AudioContext` is null/absent.

### 3.5 Bosses, Game Feel & Roguelite Synergies
- **5-Boss Choreography**: All 5 bosses (`kraken`, `naga`, `wafer`, `leviathan`, `emperor`) feature breakable sub-components (`createBossParts`), comic-slash letterboxed intros (`BOSS_INTRO_META`), color-coded attack telegraphs, phase transitions, and zoomed slow-motion finishers (`startBossFinisher`).
- **6 Transformative Perks + 5 Synergies**: Beyond scalar upgrades, `orbit_satellites`, `thunder_coil`, `gravity_vortex`, `triple_deflect`, `slug_mechanic`, and `thermobaric_master` actively spawn orbiting satellites, electric pylons, bullet-pulling vortexes, piercing wok beams, nuclear eject blasts, and cluster sub-munitions, combining into 5 named Kopitiam Shop synergies (`PERK_SYNERGIES`).

### 3.6 Autonomous Attract Mode & Reactive HUD
- **Attract Mode (`src/sim/attract_ai.js`)**: Triggers after `8.0s` idle on the title screen, steering real simulation inputs to jump obstacles, parry bullets, ignite Bio-Gas + Red Prawn Thermobaric Blasts, and mount/eject vehicles for 60s+ without stalling, returning cleanly on any physical key/mouse/gamepad event.
- **Reactive HUD (`src/ui.js`)**: Renders 6-mood hero portraits (`normal`, `grin`, `roaring`, `hurt`, `eating`, `overheat`), animated combo meter, weapon-slot cooldown/ammo polish, and an optional `[F3]` performance/FX status indicator.

---

## 4. Verification & GitHub Pages Readiness

### Automated Verification Commands
All checks run in `.github/workflows/ci.yml` on every push and PR to `main`:

```bash
python3 scripts/verify.py
find src -name '*.js' -type f -print0 | xargs -0 -n1 node --check
for f in scripts/*.mjs; do node --check "$f"; done
node scripts/smoke-test.mjs
```

### Coverage Summary
- **`scripts/verify.py`**:
  - Validates presence of all required root docs, 29 assets, and core modules.
  - Validates PNG integrity, dimensions, and dark outline rules across all 23 sprite sheets via `scripts/normalize_sprites.py`.
  - Recursively parses all 32 ES modules under `src/`, verifying every relative import/export symbol, rejecting `?v=` cache-busting query strings on internal imports, and banning `speechSynthesis`.
- **`scripts/smoke-test.mjs`** (headless Node simulation without DOM/WebGL2/AudioContext):
  - Deterministic seeded stepping & `window.__DURIAN_GAME__` snapshot/telemetry contract.
  - All 5 Penang campaign missions, all 5 boss Phase 1 & Phase 2 state machines, breakable boss parts, telegraphs, intros, and slow-mo finishers.
  - All 3 heroes, all 6 durian varieties, and all 3 chemical reactions (Thermobaric Blast, Chain Lightning, Cryo Shatter).
  - Rideable Trishaw Slug & Wok-Mech, anti-air mortar, and Slug Eject.
  - Transformative perks, 5 Kopitiam synergies, Endless Waves 1 & 5, and 5-Boss Rush.
  - WebGL2 shader pipeline uniforms, lighting buffer (`MAX_LIGHTS = 32`), water regions, `[V]` preset cycling, and Canvas 2D fallback.
  - Verlet chain stability, destructible street props, overhead cable impulses, DSP synth/adaptive BGM/formant voice safety, and Attract Mode 60s+ stability & physical-input handoff.

### Deployment Readiness
- **Static Publishing**: `.github/workflows/pages.yml` publishes the repository root directly to GitHub Pages with zero build step, zero bundler, and zero external CDN or runtime dependencies.
- **Cross-Platform Pixel UI**: All HUD stars, trophies, durian icons, and reactive portraits are drawn procedurally on canvas (`drawPixelStar`, `drawPixelTrophy`, `drawDurianBall`), avoiding OS-dependent emoji rendering glitches.
