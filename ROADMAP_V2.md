# ROADMAP v2.0 — Frontier Showcase Edition

## Objective

Transform *Durian Slug: Penang Liberation* (`v1.1`) into an unmistakable desktop-browser arcade showpiece (`v2.0`) that demonstrates frontier-model engineering, art direction, physics, procedural DSP audio, and combat craft.

Non-goals: App Store submission, iOS/Android native shells, mobile touch UI, monetization, or external npm build pipelines. Every upgrade must ship as zero-dependency static web assets runnable directly on GitHub Pages at locked 60 FPS on modern desktop browsers.

## Architectural Principles

1. **Zero-dependency static ESM**: Browser-native ES Modules, Canvas 2D, WebGL2, and Web Audio API only.
2. **Strict simulation/presentation split**: Fixed-timestep (`1/60s`) simulation decoupled from Canvas 2D / WebGL2 rendering and Web Audio DSP so headless Node verification stays fast and deterministic.
3. **Graceful headless fallback**: WebGL2 shaders, offscreen baking, and Web Audio must fall back cleanly in Node (`scripts/smoke-test.mjs`) and non-WebGL browsers.
4. **Visual verification gate**: Every visual milestone requires live browser screenshots of the actual `1024x576` canvas reviewed by the orchestrator before merge.

---

## Milestone 1: Core Engine & Simulation Refactor (`v2.0-m1`)

**Goal**: Break the 3,155-line `src/game.js` monolith into clean, testable modules with deterministic fixed-timestep simulation and recursive CI validation, with zero gameplay regressions.

### Planned Issues
1. **Recursive CI & Asset Integrity Upgrade**: Update `scripts/verify.py` and `.github/workflows/ci.yml` to scan `src/**/*.js` recursively, verify ES module exports/imports across nested directories, and remove ad-hoc `?v=5` query-string cache busting from internal ES imports.
2. **Modular Engine Split**: Decompose `src/game.js` into:
   - `src/core/loop.js` (fixed `1/60s` accumulator, hitstop, slow-mo time scale, camera controller)
   - `src/core/input.js` (keyboard/mouse/gamepad abstraction, jump buffer, coyote time helpers, AI input injection hook)
   - `src/core/state.js` (run state, entity collections, deterministic PRNG option)
   - `src/sim/combat.js` (flail hits, deflects, chemical reactions, damage & combo rank)
   - `src/sim/enemies.js` & `src/sim/bosses.js` (enemy behaviors and 5-boss state machines)
   - `src/sim/vehicles.js` & `src/sim/props.js` (Trishaw Slug, Wok-Mech, street props, POW uncles)
   - `src/game.js` (thin composition root + `window.__DURIAN_GAME__` bridge)
3. **Deterministic Inspection & Benchmark Bridge**: Extend `window.__DURIAN_GAME__` with seeded stepping, state snapshots, FPS/frame-time telemetry, and direct scene jumps (any mission, boss phase, shop, vehicle combat, attract preview) plus an expanded headless regression suite in `scripts/smoke-test.mjs`.

### Milestone 1 Exit Criteria
- `src/game.js` is under 300 lines; every module has clear single responsibility.
- `python3 scripts/verify.py`, recursive `node --check`, and expanded `node scripts/smoke-test.mjs` pass 100%.
- Live browser playtest confirms identical or improved parity across all 5 missions, shop, Endless, and Boss Rush with zero console errors.

---

## Milestone 2: WebGL2 Dynamic Lighting, Water Reflections & Post-Processing (`v2.0-m2`)

**Goal**: Upgrade the visual presentation by two generations with a zero-dependency WebGL2 compositor over the crisp pixel framebuffer.

### Planned Issues
1. **WebGL2 Compositor & Framebuffer Pipeline (`src/render/webgl_pipeline.js`)**: Render existing crisp `1024x576` pixel canvas as a `NEAREST`-filtered WebGL2 texture pass with seamless Canvas 2D fallback when WebGL2 is unavailable.
2. **Real-Time 2D Dynamic Lighting & Emissive Bloom**: Collect dynamic point lights each frame (lanterns, fire pools, bio-gas clouds, chain lightning, explosions, muzzle flashes, boss cores) into a uniform light buffer; shade scene pixels with quantized retro-friendly lighting falloff plus selective emissive bloom.
3. **Real-Time Water Surface Reflections**: Add a dedicated water reflection shader pass for Chew Jetty (Mission 1 finale) and Penang Ferry Strait (Mission 4) reflecting active actors, fire, neon, and explosions with animated wave distortion and depth fade.
4. **Impact Screen-Space FX & Shader Controls**: Radial shockwave UV distortion on Thermobaric Blasts and Boss explosions, subtle directional chromatic aberration on heavy crits/parries, biome atmospheric shafts/rain-gleam, and a `[V]` hotkey toggling CRT scanlines/post-FX preset (`FULL` / `CLEAN` / `RAW`).

### Milestone 2 Exit Criteria
- Locked 60 FPS on desktop browser during heavy explosions and water scenes.
- Headless smoke test passes cleanly with WebGL2 unavailable.
- Live browser screenshots verify dramatic dynamic illumination, crisp pixel edges (no blurry bilinear smear), animated water reflections in Missions 1 & 4, and clean shockwave distortion.

---

## Milestone 3: Multi-Frame Hybrid Animation, Verlet Flail Physics & Destructible Penang (`v2.0-m3`)

**Goal**: Eliminate static-cutout stiffness so every hero, chain swing, vehicle, boss, and Penang street stall feels physically alive.

### Planned Issues
1. **Deterministic Sprite-Sheet Normalization Tooling (`scripts/normalize_sprites.py`)**: Build a reusable Python pixel-art sheet validator/normalizer (consistent cell dimensions, bottom-center ground anchors, clean alpha matting, outline consistency) for generated multi-frame sheets.
2. **Hero & Vehicle Multi-Frame + Articulated Animation**: Upgrade hero and vehicle rendering with multi-pose animation frames (idle, run, jump/fall, attack/spin, hurt/eat) combined with procedural secondary motion (flowing headbands, rotating wheels, spring-damper suspension compression, turret recoil, exhaust plumes).
3. **Verlet Chain Physics & Smear Arcs (`src/sim/verlet_chain.js`)**: Replace rigid radial flail positioning with a multi-node Verlet rope/chain solver featuring swing inertia, centrifugal tension sparks, curved swing smear ribbons, and heavy slam bounce.
4. **Destructible Penang Setpieces & Overhead Cable Physics**: Upgrade hawker carts, kopitiam tables, gas canisters, incense urns, and durian trees into multi-damage-state props that burst into bouncing rigid-body debris (woks, stools, bowls, durian husks) and send real blast impulses through overhead night-market lantern cables.

### Milestone 3 Exit Criteria
- Hero movement, flail swings, and vehicle landings show zero static-cutout bobbing stiffness in live captures.
- Verlet chain remains numerically stable under hitstop, rapid direction flips, and 2P co-op.
- All sprite sheets pass `scripts/verify.py` integrity checks and render crisply at 2x scale.

---

## Milestone 4: YM2610-Inspired Adaptive Web Audio DSP & Foley Engine (`v2.0-m4`)

**Goal**: Replace basic square-wave loops and `window.speechSynthesis` TTS with a studio-grade zero-dependency procedural audio engine.

### Planned Issues
1. **Multi-Channel Web Audio DSP Synthesizer (`src/audio/dsp_synth.js`)**: Implement 2-op/4-op FM synthesis (slap bass, brass stabs, metallic percussion), distorted rhythm/lead guitar (waveshaper + cabinet biquad filters), Nanyang percussion voices (kompang, gong, temple bell), stereo ping-pong delay, and procedural convolution reverb.
2. **Adaptive Multi-Stem Soundtrack (`src/audio/adaptive_bgm.js`)**: Author structured multi-bar compositions (chord progressions, basslines, drums, counter-melodies, solo stems) for Title, all 5 Penang Missions, Kopitiam Shop, and Boss phases that smoothly crossfade layers with combo rank, Overheat Fever, and Boss phase transitions, plus dynamic low-pass filtering on pause and critical HP.
3. **Layered Impact Foley & Retro Arcade Voice Synth (`src/audio/foley.js`)**: Remove `window.speechSynthesis` completely. Replace all weapon, chemical explosion, shatter, deflect, vehicle, and announcer cues with layered procedural foley and bit-crushed formant/stinger cues.

### Milestone 4 Exit Criteria
- Zero references to `speechSynthesis` remain anywhere in `src/`.
- Audio engine runs cleanly in desktop Chrome/Safari/Firefox without clipping, audio-node leaks, or glitches after 5+ minutes of continuous play.
- Mute (`[M]`) and volume controls cleanly silence and resume all stems and reverb tails.

---

## Milestone 5: Cinematic Boss Choreography, Game Feel & Build-Breaking Roguelite (`v2.0-m5`)

**Goal**: Elevate moment-to-moment combat feel, boss spectacle, and roguelite build synergy to true arcade-classic caliber.

### Planned Issues
1. **Director Camera & Cinematic Boss Intros**: Add dynamic look-ahead framing, letterboxed comic-slash Boss intro banners with animated portraits, clear attack telegraph beams/reticles, breakable sub-components on all 5 bosses, and slow-motion zoomed finisher kills.
2. **Game-Feel Polish Pass**: Tune coyote time (`100ms`), jump buffering (`120ms`), parry freeze-frames with golden directional spark bursts, knockback arcs, readable enemy hit-stun states, and diegetic zero-text Mission 1 opening cues.
3. **Transformative Roguelite Build Synergies**: Upgrade `RUN_PERKS` into genuine rule-breaking mechanics with clear visual effects (e.g., Dual-Orbiting Durian Satellites, Dropped Durian High-Voltage Pylon Tethers, Gravity-Vortex Spin pulling bullets & enemies before blast, Piercing Wok-Parry Beam, Nuclear Eject Trishaw) and synergy callouts in the Kopitiam Shop.

### Milestone 5 Exit Criteria
- Every Boss has at least one breakable component, distinct telegraphed attacks, and a cinematic intro/finisher sequence verified via live browser captures.
- At least 6 roguelite perks visibly transform combat behavior (not merely scalar multipliers) and are covered by automated simulation tests.

---

## Milestone 6: Arcade AI Attract Mode, HUD Polish & Release `v2.0.0` (`v2.0-m6`)

**Goal**: Deliver a polished showstopper presentation from the very first frame on load through full campaign completion.

### Planned Issues
1. **Live Arcade AI Attract Mode (`src/sim/attract_ai.js`)**: After 8 seconds idle on the title screen, launch a real live gameplay demo driven by an autonomous combat AI that dodges telegraphs, parries bullets, combos Bio-Gas + Red Prawn Thermobaric Blasts, and rides/ejects the Trishaw Slug under a classic flashing `PRESS ANY KEY TO START` arcade banner.
2. **Arcade HUD & Portrait Polish**: Upgrade HUD panels with reactive hero portraits (normal, grin, roaring, hurt, eating, overheat), crisp animated combo meter, weapon-slot cooldown/ammo polish, and optional performance/FX status indicator.
3. **Full End-to-End Verification, Docs & Release**: Run full visual audit across all 5 missions, 3 heroes, 5 bosses, Endless, Boss Rush, and Attract Mode; verify sustained 60 FPS and zero console warnings; update `README.md` and `PROJECT_STATUS.md`; tag `v2.0.0`.

### Milestone 6 Exit Criteria
- Attract Mode runs stably for 60+ seconds without getting stuck or crashing, and cleanly hands off to title/menu on any key press.
- All automated checks (`scripts/verify.py`, `node --check`, `scripts/smoke-test.mjs`) and live browser visual checks pass on the final release commit.
- GitHub Pages live deployment loads and plays cleanly with zero broken assets.
