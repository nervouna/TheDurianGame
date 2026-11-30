<div align="center">

<img src="./assets/banner.jpg" alt="DURIAN SLUG: PENANG LIBERATION Banner" width="100%" />

# DURIAN SLUG: PENANG LIBERATION `v2.0`
### **Frontier Showcase Edition** · *榴莲弹头：保卫槟城*

[![Play Online](https://img.shields.io/badge/PLAY_NOW-GitHub_Pages-ffbe0b?style=for-the-badge)](https://nervouna.github.io/TheDurianGame/)

[![CI](https://github.com/nervouna/TheDurianGame/actions/workflows/ci.yml/badge.svg)](https://github.com/nervouna/TheDurianGame/actions/workflows/ci.yml)
[![Pages](https://github.com/nervouna/TheDurianGame/actions/workflows/pages.yml/badge.svg)](https://nervouna.github.io/TheDurianGame/)
[![License: MIT](https://img.shields.io/badge/License-MIT-ffd166.svg)](./LICENSE)
[![Engine](https://img.shields.io/badge/Engine-Canvas_2D_%2B_WebGL2_%2B_Web_Audio_DSP-a3e635.svg)](./src/game.js)
[![Zero Dependencies](https://img.shields.io/badge/Build-Zero_Dependencies_ESM-38bdf8.svg)](#quick-start--verification)

**[Play Instantly in Browser: https://nervouna.github.io/TheDurianGame/](https://nervouna.github.io/TheDurianGame/)**

*An SNK Metal Slug / CPS2–inspired 2D run-and-gun & roguelite arcade showcase set across Penang, Malaysia — built with zero npm dependencies on native ES Modules, a dual-layer Canvas 2D + WebGL2 lighting/reflection compositor, Verlet chain physics, and a YM2610-inspired procedural Web Audio DSP engine.*

</div>

---

## v2.0 Frontier Showcase Highlights

Built across 6 engineering and art-direction milestones on top of a crisp `512×288` logical (`1024×576` 2x HD) pixel framebuffer:

1. **Modular Zero-Dependency ES Architecture (`src/core/`, `src/sim/`, `src/render/`, `src/audio/`)**
   - Decomposed into **32 clean native ES modules** around a thin `76`-line composition root (`src/game.js`) with a strict simulation/presentation split.
   - Fixed `1/60s` simulation accumulator (`src/core/loop.js`), deterministic seeded PRNG (`src/core/state.js`), and the `window.__DURIAN_GAME__` headless inspection, telemetry, and scene-jump bridge (`src/core/bridge.js`).

2. **WebGL2 Dynamic Lighting, Water Reflections & Post-Processing (`src/render/`)**
   - `NEAREST`-filtered WebGL2 dual-texture compositor (`src/render/webgl_pipeline.js`) separating world scene and crisp pixel HUD, with automatic Canvas 2D fallback when WebGL2 is unavailable.
   - Real-time **32-light uniform buffer** (`MAX_LIGHTS = 32` in `src/render/lights.js`) driving dynamic point illumination (lanterns, fire pools, bio-gas clouds, chain lightning, muzzle flashes, boss cores) and selective emissive bloom.
   - Animated **water surface reflections** in Chew Jetty (Mission 1 finale) and Penang Ferry Strait (Mission 4) with wave distortion and depth fade.
   - Radial **shockwave UV distortion** (`MAX_SHOCKWAVES = 4`), directional chromatic aberration on heavy crits and parries, biome atmospheric light shafts / rain-gleam, and **`[V]`** hotkey cycling shader presets (`FULL` / `CLEAN` / `RAW`).

3. **Hybrid Animation, Verlet Flail Physics & Destructible Penang (`src/render/animation.js`, `src/sim/`)**
   - Multi-pose hybrid hero and vehicle animations with procedural secondary motion: flowing headbands, rotating wheels, spring-damper suspension compression, gun turret recoil, and exhaust plumes.
   - Multi-node **Verlet chain flail solver** (`src/sim/verlet_chain.js`) with swing inertia, centrifugal tension sparks, curved swing smear ribbons, and heavy slam bounce.
   - Multi-damage-state Penang street setpieces (`src/sim/props.js` — hawker carts, kopitiam tables, gas canisters, incense urns, cryo vats, durian trees) bursting into bouncing rigid-body debris and sending real physics impulses through **overhead night-market lantern cables** (`src/sim/cables.js`).
   - Deterministic zero-dependency PNG sprite validator and sheet normalizer (`scripts/normalize_sprites.py`).

4. **YM2610-Inspired Adaptive Web Audio DSP & Foley Engine (`src/audio/`)**
   - 48-voice multi-channel Web Audio DSP synthesizer (`src/audio/dsp_synth.js`): 2-op/4-op FM synthesis (slap bass, brass stabs, metallic percussion), waveshaper overdrive rhythm/lead guitar with cabinet biquad filters, Nanyang percussion (kompang, gong, temple bell), stereo ping-pong delay, and procedural convolution reverb.
   - **8-track, 64-step adaptive multi-stem soundtrack** (`src/audio/adaptive_bgm.js`) for Title, all 5 Penang Missions, Kopitiam Shop, and Boss fights — smoothly crossfading harmony and solo stems with combo rank, Overheat Fever, and Boss phases, plus dynamic low-pass filtering on pause and critical HP.
   - Layered procedural impact foley and **retro arcade formant voice synth** (`src/audio/foley.js`) with **zero `window.speechSynthesis`** usage.

5. **Cinematic Boss Choreography, Game Feel & Build-Breaking Roguelite (`src/sim/bosses.js`, `src/sim/perks.js`)**
   - Director camera with look-ahead framing, letterboxed comic-slash 5-boss intro banners, breakable sub-components on all 5 bosses, telegraphed laser beams and mortar reticles, and slow-motion zoomed finisher kills.
   - Tuned arcade game feel: `100ms` coyote time, `120ms` jump buffering, parry freeze frames with golden directional spark bursts, knockback arcs, and diegetic Mission 1 opening cues.
   - **14 Run Perks** featuring **6 rule-breaking transformative mechanics** (Dual-Orbiting Durian Satellites, Dropped Durian High-Voltage Pylon Tethers, Gravity-Vortex Spin, Piercing Wok-Parry Beam, Nuclear Eject Trishaw/Mech, and Thermobaric Cluster Firebombs) plus **5 Kopitiam Shop synergies** (`STORM VORTEX`, `SOLAR AEGIS`, `NUCLEAR HAWKER`, `CRYO ORBIT`, `VOLTAIC PARRY`).

6. **Live Autonomous Arcade AI Attract Mode & Reactive HUD (`src/sim/attract_ai.js`, `src/ui.js`)**
   - Launches automatically after `8.0s` idle on the title screen, driving live autonomous combat for 60s+ (dodging boss telegraphs, parrying bullets, comboing Bio-Gas + Red Prawn Thermobaric Blasts, riding and ejecting the Trishaw Slug) under a flashing `PRESS ANY KEY TO START` banner with instant clean handoff on any key/mouse/gamepad input.
   - **6-mood reactive hero HUD portraits** (`normal`, `grin`, `roaring`, `hurt`, `eating`, `overheat`), animated combo meter, weapon-slot cooldown/ammo polish, and **`[F3]`** HUD performance/FX status toggle.

---

## Gameplay Overview

### 4 Full Arcade Modes
- **Penang 5-Mission Campaign**: Five handcrafted Penang stages, POW Uncle rescues, between-stage Kopitiam Armory drafting, and multi-phase Boss encounters.
- **Kimberley Endless Survival**: Escalating endless waves with biome rotation, free 3-choice perk drafts every 3 waves, and Boss invasions every 5 waves.
- **5-Boss Rush**: Consecutive showdown against all 5 Penang Bosses for speedrun and one-life mastery medals.
- **1P Solo / 2P Local Co-Op**: Press `C` on the hero select screen to drop in a second local player on the same keyboard.

### 3 Playable Heroes
| Hero | Archetype | Sub-Weapon `[U]` | Signature Passive & Fever |
| :--- | :--- | :--- | :--- |
| **Ah Keong** *(阿强)* | Balanced Street Brawler | **Bio-Gas Durian Bomb** | **Super Jelak Fever**: Damage reduction & bonus power while belching toxic fire clouds |
| **Auntie Mei Ling** *(美玲姐)* | High-HP Wok-Parry Queen | **Sambal Hotpot Bomb** | **Super Wok-Hei Fury**: Spin deflects projectiles with wok-hei aura, turning laser parries into fireballs |
| **Mamak Anand** *(阿南哥)* | Double-Jump Teh Tarik Striker | **Teh Tarik Thunder Cup** | **Teh Tarik Rush**: Innate **double jump**, extended chain reach, high crit chance & chain lightning |

### 6 Durians & Elemental Chemical Reactions
| Slot | Tag | Variety | Tactical Profile |
| :---: | :---: | :--- | :--- |
| `1` | `[D]` | **Kampung** *(甘榜铁刺)* | Unlimited ammo, reliable heavy physical swing & bullet parry |
| `2` | `[M]` | **Musang King** *(猫山王)* | `1.65×` heavy golden spikes + ground-slam forward shockwave |
| `3` | `[B]` | **Bio-Mutant** *(生化臭榴莲)* | Releases toxic yellow-green Bio-Gas clouds that slow (`-65%`) and melt enemies |
| `4` | `[R]` | **Red Prawn** *(红虾爆浆火)* | `1.42×` incendiary splash leaving persistent road fire pools |
| `5` | `[T]` | **Black Thorn** *(黑刺雷霆王)* | `1.50×` high-voltage bio-arcs chaining lightning across **4 targets** and shattering shields |
| `6` | `[X]` | **Green Bamboo** *(青竹冰魄)* | Flash-freezes enemies into ice blocks; heavy follow-ups shatter into piercing cryo shards |

- **Thermobaric Blast**: Igniting Bio-Gas clouds with Red Prawn fire, Mei Ling's Sambal Hotpot, or exploding gas canisters triggers a massive purple-gold mushroom cloud across the lane.
- **Cryo Shatter**: Heavy hits on frozen enemies deal `1.45×` shatter crits and launch radial ice shards.
- **Chain Lightning**: Black Thorn arcs and Anand's Teh Tarik cups jump between clustered enemies and pierce Riot Brute shields.

### Rideable Armed Vehicles (`[F]`)
- **Trishaw Slug**: Twin durian-seed Gatling guns (`360°` mouse / 8-way keyboard aim) + heavy Musang King anti-air/artillery mortar.
- **Wok-Mech**: Jet-boosted street-stall exo-walker with directional wok flame shield (auto-deflecting incoming fire) and gas-canister rocket pods.
- **Slug Eject**: Press `F` while piloting to backflip out with invulnerability frames while your vehicle charges forward and detonates (upgraded to a dual-ring nuke with `slug_mechanic`).

### 5 Penang Campaign Missions
1. **Mission 1 — George Town Heritage & Chew Jetty**: Shophouse five-foot ways, *Kids on Bicycle* mural, Kimberley Night Market -> **Mother-Kraken MK-Penang** (with real-time water reflections).
2. **Mission 2 — Penang Hill Funicular & Kek Lok Si**: Elevated hill railway and glowing pagoda tiers -> **Mecha-Naga MK-II** (7-segment articulated serpent).
3. **Mission 3 — Bayan Lepas Silicon Valley & Snake Temple**: Rain-soaked semiconductor cleanrooms and neon shrine -> **Wafer Overlord 9000** (Wok-Mech arena).
4. **Mission 4 — Penang Ferry & Butterworth Container Port**: Double-deck ferry crossing the Malacca Strait -> **Dreadnought Belacan-X** (animated strait reflections).
5. **Mission 5 — Balik Pulau Durian Sanctuary & Alien Hive**: Ancient orchard trees (smash trees for falling giant durians) -> 3-phase **Emperor Zorgon**.

### Meta-Progression
- Earn **Ringgit (`RM`)** in-run for **Kopitiam Armory Shop** supplies and **Golden Durian Stars** saved in `localStorage`.
- **14 Run Perks** (including 6 transformative build-breakers) + **5 Perk Synergies**, **6 Shop Items**, **6 Permanent Meta-Upgrades**, **4 Arcade Difficulties** (`LEPAK`, `ARCADE`, `PADU`, `HELL`), **16 Achievements**, and **17 Penang & Alien Codex Entries**.

---

## Controls

### Gameplay Controls
| Action | 1P Keyboard / Mouse | 2P Local Co-Op | Gamepad |
| :--- | :--- | :--- | :--- |
| Move Left / Right | `A` / `D` (or `←` / `→` in 1P) | `←` / `→` | D-Pad Left / Right |
| 8-Way Aim / Drop Through Platform | `W` / `S` (`S` + Jump to drop) | `↑` / `↓` | D-Pad Up / Down |
| Jump (Anand Double Jump) | `K` or `Space` | `Numpad 2` or `/` | Button `0` (A / Cross) |
| Swing Flail / Spin Parry / Vehicle Gatling | `J` or `Left Click` (hold to spin) | `Numpad 1` or `.` | Button `2` (X / Square) |
| Hero Sub-Weapon / Vehicle Mortar | `U` or `Right Click` | `Numpad 3` or `,` | Button `1` (B / Circle) |
| Mount Vehicle / Eject Charge (`Slug Eject`) | `F` | `Enter` | Button `8` (Select / Back) |
| Eat Durian (Heal + Overheat Fever) | `L` | `Numpad 0` | Button `3` (Y / Triangle) |
| Switch Durian Variety (1–6) | `1`–`6` or `Q` / `E` | — | Bumpers `L1` / `R1` |
| Toggle 2P Co-Op (Hero Select) | `C` | — | — |

### System & Showcase Hotkeys
| Hotkey | Action |
| :--- | :--- |
| `V` | Cycle WebGL2 Shader Preset (`FULL` -> `CLEAN` -> `RAW`) |
| `F3` | Toggle HUD Performance / FX Status Indicator |
| `M` | Mute / Unmute Audio Engine |
| `P` or `ESC` | Pause / Resume Menu (or Start button on Gamepad) |
| `R` | Quick Restart Current Stage |

---

## Project Structure

```text
TheDurianGame/
├── index.html                        # 1024x576 HD arcade cabinet shell, CRT overlay & controls bar
├── favicon.svg                       # Arcade cabinet icon
├── README.md                         # Release documentation (v2.0 Frontier Showcase Edition)
├── PROJECT_STATUS.md                 # Milestone 1-6 delivery status, architecture & test coverage
├── AGENTS.md                         # Engineering conventions, verification commands & repo grants
├── ROADMAP_V2.md                     # v2.0 milestone blueprint
├── assets/
│   ├── banner.jpg                    # Arcade showcase banner
│   ├── bg/                           # 5 seamless Penang 32-bit parallax backgrounds
│   │   ├── bg_balikpulau.jpg
│   │   ├── bg_bayanlepas.jpg
│   │   ├── bg_ferrystrait.jpg
│   │   ├── bg_georgetown.jpg
│   │   └── bg_kekloksi.jpg
│   └── sprites/                      # 23 normalized 32-bit sprite sheets (heroes, vehicles, enemies, bosses, props)
├── src/
│   ├── game.js                       # Thin composition root (76 lines) & global bridge setup
│   ├── core/
│   │   ├── bridge.js                 # window.__DURIAN_GAME__ deterministic inspection, telemetry & scene jumps
│   │   ├── input.js                  # Keyboard/mouse/gamepad input, 100ms coyote time, 120ms jump buffer, AI hook
│   │   ├── loop.js                   # Fixed 1/60s accumulator, hitstop, time scale & director camera
│   │   └── state.js                  # Run state, entity pools & deterministic Mulberry32 PRNG
│   ├── sim/
│   │   ├── attract_ai.js             # Autonomous Arcade AI Attract Mode (8s idle trigger, key handoff)
│   │   ├── bosses.js                 # 5-boss state machines, breakable parts, telegraphs, intros & finishers
│   │   ├── cables.js                 # Overhead night-market lantern cable physics & emissive bulbs
│   │   ├── combat.js                 # Flail hits, parries, chemical combos, projectiles & hazards
│   │   ├── enemies.js                # 8 enemy AI archetypes & campaign/endless wave directors
│   │   ├── menus.js                  # Title, mission map, Kopitiam shop, meta-upgrades, codex & pause flows
│   │   ├── perks.js                  # 6 transformative perk mechanics & 5 Kopitiam perk synergies
│   │   ├── player.js                 # Hero movement, platforming, overheat fever & 1P/2P update
│   │   ├── props.js                  # Multi-damage street stalls, rigid-body debris, POWs & pickups
│   │   ├── vehicles.js               # Trishaw Slug & Wok-Mech physics, weapons & Slug Eject
│   │   └── verlet_chain.js           # Multi-node Verlet rope solver, tension sparks & swing smear ribbons
│   ├── render/
│   │   ├── animation.js              # Hybrid hero/vehicle pose animation & procedural secondary motion
│   │   ├── lights.js                 # 32-light uniform collector, biome atmosphere, water region & shockwaves
│   │   ├── renderer.js               # World scene & pixel HUD rendering orchestration
│   │   └── webgl_pipeline.js         # WebGL2 compositor (lighting, bloom, water, shockwaves, [V] presets) + 2D fallback
│   ├── audio/
│   │   ├── adaptive_bgm.js           # 8-track, 64-step adaptive multi-stem Nanyang/rock soundtrack
│   │   ├── dsp_synth.js              # 48-voice YM2610-style FM, overdrive guitar, percussion & reverb/delay DSP
│   │   └── foley.js                  # Layered procedural SFX & retro arcade formant voice synth (no TTS)
│   ├── art_penang.js                 # 5 Penang biome parallax layers, landmarks & platform geometry
│   ├── assets.js                     # Async sprite/BG loader & offscreen flash/poison/variety baking
│   ├── audio.js                      # Audio engine facade & mute/volume/BGM bridge
│   ├── bgm.js                        # Legacy BGM compatibility export re-exporting adaptive_bgm
│   ├── pixel_engine.js               # Offscreen explosion frame baking & debris particle effects
│   ├── progression.js                # Heroes, 14 run perks, shop items, meta-upgrades, achievements & codex
│   ├── sprites.js                    # Entity, boss, durian, vehicle & effect pixel drawing
│   ├── ui.js                         # Title screen, tactical map, shop, HUD, combo meter & 6-mood hero portraits
│   └── world.js                      # 6 durian varieties, 5 mission definitions, Endless & Boss Rush builders
└── scripts/
    ├── normalize_sprites.py          # Zero-dependency PNG integrity validator & sprite-sheet normalizer
    ├── smoke-test.mjs                # Headless Node regression suite (campaigns, bosses, shaders, Verlet, DSP, AI)
    └── verify.py                     # Recursive ES module export/import & asset integrity verifier
```

---

## Quick Start & Verification

### Play Locally
No build step or `npm install` is required. Serve the repository root with any static HTTP server:

```bash
git clone https://github.com/nervouna/TheDurianGame.git
cd TheDurianGame
python3 -m http.server 8080 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8080` in a modern desktop browser.

### Automated Verification Suite
Run the full CI verification pipeline locally (tested on Node `v24+` and Python `3.10+`):

```bash
python3 scripts/verify.py
find src -name '*.js' -type f -print0 | xargs -0 -n1 node --check
for f in scripts/*.mjs; do node --check "$f"; done
node scripts/smoke-test.mjs
```

Optional sprite-sheet normalization audit:

```bash
python3 scripts/normalize_sprites.py --check
```

---

## License

Released under the [MIT License](./LICENSE).
