import { G, W, H } from '../core/state.js';
import { getCableLightEmitters } from '../sim/cables.js';
import { getPylonTetherPairs } from '../sim/perks.js';

export const MAX_LIGHTS = 32;
export const MAX_SHOCKWAVES = 4;

const GROUND_LINE_Y = 236;
const TRANSITION_WORLD_X = (13 * 128) / 0.68;

const BIOME_ATMOSPHERES = {
  georgetown: {
    mode: 'sunset_shafts',
    modeCode: 0,
    ambientTint: [1.0, 0.91, 0.84],
    shadowFloor: 0.79,
    bloomStrength: 0.42,
    atmoColor: [1.0, 0.76, 0.42],
    atmoStrength: 0.14
  },
  penang_hill: {
    mode: 'golden_incense',
    modeCode: 1,
    ambientTint: [0.95, 0.88, 1.0],
    shadowFloor: 0.74,
    bloomStrength: 0.46,
    atmoColor: [1.0, 0.84, 0.36],
    atmoStrength: 0.15
  },
  bayan_lepas: {
    mode: 'neon_rain',
    modeCode: 2,
    ambientTint: [0.80, 0.93, 1.0],
    shadowFloor: 0.70,
    bloomStrength: 0.56,
    atmoColor: [0.24, 0.90, 1.0],
    atmoStrength: 0.16
  },
  ferry_strait: {
    mode: 'storm_rain',
    modeCode: 3,
    ambientTint: [0.82, 0.90, 1.0],
    shadowFloor: 0.72,
    bloomStrength: 0.48,
    atmoColor: [0.70, 0.88, 1.0],
    atmoStrength: 0.15
  },
  balik_pulau: {
    mode: 'bio_spores',
    modeCode: 4,
    ambientTint: [0.92, 0.86, 1.0],
    shadowFloor: 0.71,
    bloomStrength: 0.54,
    atmoColor: [0.64, 0.98, 0.28],
    atmoStrength: 0.16
  }
};

const FLAIL_GLOW_COLORS = {
  kampung: [0.68, 0.88, 0.42],
  musang: [1.0, 0.84, 0.22],
  bio: [0.62, 0.96, 0.20],
  redprawn: [1.0, 0.42, 0.16],
  blackthorn: [1.0, 0.66, 0.22],
  bamboo: [0.28, 0.92, 0.98]
};

const BOSS_CORE_COLORS = {
  boss: [0.84, 0.36, 1.0],
  boss_naga: [1.0, 0.80, 0.24],
  boss_wafer: [0.24, 0.86, 1.0],
  boss_leviathan: [1.0, 0.46, 0.18],
  boss_emperor: [0.96, 0.42, 1.0]
};

const EXPLOSION_COLORS = {
  fire: [1.0, 0.60, 0.20],
  thermobaric: [1.0, 0.44, 0.74],
  cryo: [0.40, 0.92, 1.0]
};

const PROP_GLOWS = {
  hawker_cart: { color: [1.0, 0.60, 0.18], offsetY: -36, radiusUV: 0.10, intensity: 0.55 },
  incense_urn: { color: [1.0, 0.84, 0.34], offsetY: -32, radiusUV: 0.11, intensity: 0.58 },
  cryo_vat: { color: [0.34, 0.88, 1.0], offsetY: -18, radiusUV: 0.10, intensity: 0.52 },
  gas_tank: { color: [1.0, 0.46, 0.16], offsetY: -22, radiusUV: 0.08, intensity: 0.38 }
};

function finiteOr(value, fallback) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function clamp01(value) {
  return clamp(finiteOr(value, 0), 0, 1);
}

function hexToRgb01(hex, fallback) {
  if (typeof hex !== 'string' || !hex.startsWith('#')) return fallback;
  if (hex.length === 7) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return [r / 255, g / 255, b / 255];
    }
  } else if (hex.length === 4) {
    const r = parseInt(hex[1] + hex[1], 16);
    const g = parseInt(hex[2] + hex[2], 16);
    const b = parseInt(hex[3] + hex[3], 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return [r / 255, g / 255, b / 255];
    }
  }
  return fallback;
}

function pushLight(candidates, camX, worldX, worldY, color, radiusUV, intensity, priority) {
  if (!Number.isFinite(worldX) || !Number.isFinite(worldY)) return;
  const rUV = clamp(finiteOr(radiusUV, 0), 0, 0.5);
  const strength = clamp(finiteOr(intensity, 0), 0, 2.0);
  if (rUV < 0.01 || strength <= 0.01) return;

  const u = (worldX - camX) / W;
  const v = worldY / H;
  if (u < -rUV || u > 1 + rUV || v < -rUV || v > 1 + rUV) return;

  candidates.push({
    priority,
    centerDist: Math.hypot(u - 0.5, v - 0.5),
    u,
    v,
    r: clamp01(color?.[0] ?? 1),
    g: clamp01(color?.[1] ?? 1),
    b: clamp01(color?.[2] ?? 1),
    radiusUV: rUV,
    intensity: strength
  });
}

function collectBiomeFixtures(candidates, biome, camX, time) {
  const shopW = 128;
  const parallaxX = camX * 0.68;
  const firstIdx = Math.floor(parallaxX / shopW) - 1;

  if (biome === 'georgetown') {
    for (let i = firstIdx; i <= firstIdx + 6; i++) {
      if (i < 0) continue;
      const drawX = i * shopW - parallaxX;
      if (i < 13) {
        for (let idx = 0; idx < 2; idx++) {
          const lx = idx === 0 ? 34 : 92;
          const sway = Math.sin(time * 2.6 + i + lx) * 1.8;
          const color = (i + idx) % 2 === 0 ? [1.0, 0.38, 0.26] : [1.0, 0.74, 0.26];
          const flicker = 0.54 + 0.08 * Math.sin(time * 3.1 + i * 1.7 + idx);
          pushLight(candidates, camX, camX + drawX + lx + sway, GROUND_LINE_Y - 111, color, 0.14, flicker, 20);
        }
      } else if (i % 2 === 0) {
        pushLight(candidates, camX, camX + drawX + 36, GROUND_LINE_Y - 62, [1.0, 0.80, 0.34], 0.15, 0.56, 20);
      }
    }
    return;
  }

  if (biome === 'penang_hill') {
    for (let i = firstIdx; i <= firstIdx + 6; i++) {
      if (i < 0) continue;
      const drawX = i * shopW - parallaxX;
      if (i < 11) {
        const pulse = 0.56 + 0.06 * Math.sin(time * 2.2 + i);
        pushLight(candidates, camX, camX + drawX + 11, GROUND_LINE_Y - 126, [1.0, 0.84, 0.34], 0.14, pulse, 20);
      } else {
        const bob = Math.sin(time * 3.0 + i) * 3.0;
        const pulse = 0.64 + 0.08 * Math.sin(time * 2.8 + i);
        pushLight(candidates, camX, camX + drawX + 64, GROUND_LINE_Y - 135 + bob, [1.0, 0.78, 0.24], 0.16, pulse, 20);
      }
    }
    return;
  }

  if (biome === 'bayan_lepas') {
    for (let i = firstIdx; i <= firstIdx + 6; i++) {
      if (i < 0) continue;
      const drawX = i * shopW - parallaxX;
      if (i % 2 === 0) {
        pushLight(candidates, camX, camX + drawX + 36, 104, [0.14, 0.88, 1.0], 0.15, 0.62, 20);
        pushLight(candidates, camX, camX + drawX + 90, 104, [1.0, 0.20, 0.68], 0.14, 0.58, 20);
      } else {
        const pulse = 0.58 + 0.08 * Math.sin(time * 3.6 + i);
        pushLight(candidates, camX, camX + drawX + 64, 98, [0.48, 0.98, 0.24], 0.15, pulse, 20);
      }
    }
    return;
  }

  if (biome === 'ferry_strait') {
    const span = 160;
    const straitScroll = camX * 0.58;
    const start = Math.floor(straitScroll / span) - 1;
    for (let i = start; i <= start + 5; i++) {
      if (i < 0) continue;
      const drawX = i * span - straitScroll;
      const sweep = 0.44 + 0.36 * Math.max(0, Math.sin(time * 2.4 + i * 1.9));
      pushLight(candidates, camX, camX + drawX + 42, 112, [1.0, 0.80, 0.30], 0.16, sweep, 20);
      const bob = Math.sin(time * 3.2 + i) * 3.0;
      const buoyCol = i % 2 === 0 ? [0.24, 0.90, 1.0] : [1.0, 0.34, 0.26];
      pushLight(candidates, camX, camX + drawX + 118, 224 + bob, buoyCol, 0.12, 0.54, 20);
    }
    return;
  }

  if (biome === 'balik_pulau') {
    for (let i = firstIdx; i <= firstIdx + 6; i++) {
      if (i < 0) continue;
      const drawX = i * shopW - parallaxX;
      const inHive = camX + drawX >= TRANSITION_WORLD_X;
      if (!inHive && i < 13) {
        const driftX = Math.sin(time * 1.6 + i) * 12;
        const driftY = Math.cos(time * 2.1 + i) * 9;
        const pulse = 0.54 + 0.12 * Math.sin(time * 2.9 + i);
        pushLight(candidates, camX, camX + drawX + 76 + driftX, 116 + driftY, [0.72, 0.98, 0.28], 0.13, pulse, 20);
        if (i % 2 === 0) {
          pushLight(candidates, camX, camX + drawX + 30, 188, [1.0, 0.82, 0.30], 0.12, 0.52, 20);
        }
      } else {
        const pulse = 0.60 + 0.14 * Math.sin(time * 3.4 + i);
        pushLight(candidates, camX, camX + drawX + 64, 136, [0.58, 0.98, 0.22], 0.16, pulse, 20);
        pushLight(candidates, camX, camX + drawX + 24, 96, [0.78, 0.36, 1.0], 0.13, 0.48, 20);
      }
    }
  }
}

export function getBiomeAtmosphere(biome = 'georgetown', time = 0) {
  const key = BIOME_ATMOSPHERES[biome] ? biome : 'georgetown';
  const def = BIOME_ATMOSPHERES[key];
  const t = finiteOr(time, 0);

  let atmoStrength = def.atmoStrength + 0.015 * Math.sin(t * 1.3);
  if (key === 'bayan_lepas' && Math.sin(t * 4.3) > 0.96) {
    atmoStrength += 0.08;
  } else if (key === 'ferry_strait') {
    atmoStrength += 0.04 * Math.max(0, Math.sin(t * 2.1) * Math.sin(t * 5.7));
  }

  return {
    biome: key,
    mode: def.mode,
    modeCode: def.modeCode,
    ambientTint: [def.ambientTint[0], def.ambientTint[1], def.ambientTint[2]],
    shadowFloor: def.shadowFloor,
    bloomStrength: def.bloomStrength,
    atmoColor: [def.atmoColor[0], def.atmoColor[1], def.atmoColor[2]],
    atmoStrength: clamp(atmoStrength, 0.05, 0.35)
  };
}

export function collectFrameLights(state = G) {
  const positions = new Float32Array(MAX_LIGHTS * 2);
  const colors = new Float32Array(MAX_LIGHTS * 3);
  const params = new Float32Array(MAX_LIGHTS * 2);
  if (!state) {
    return { count: 0, positions, colors, params };
  }

  const camX = finiteOr(state.camX, 0);
  const time = finiteOr(state.time, 0);
  const flashScale = state.reduceFlashing ? 0.5 : 1.0;
  const biome = typeof state.currentBiome === 'string' ? state.currentBiome : 'georgetown';
  const candidates = [];

  if (Array.isArray(state.explosions)) {
    const explosionCenters = [];
    for (const ex of state.explosions) {
      if (!ex || finiteOr(ex.delay, 0) > 0) continue;
      const exX = finiteOr(ex.x, NaN);
      const exY = finiteOr(ex.y, NaN);
      if (!Number.isFinite(exX) || !Number.isFinite(exY)) continue;
      let nearby = 0;
      for (const prev of explosionCenters) {
        if (Math.hypot(exX - prev.x, exY - prev.y) < 52) {
          nearby++;
        }
      }
      explosionCenters.push({ x: exX, y: exY });
      const fade = Math.max(0.2, 1 - finiteOr(ex.frame, 0) / 8);
      const scale = finiteOr(ex.scale, 1);
      const color = EXPLOSION_COLORS[ex.style] || EXPLOSION_COLORS.fire;
      const radiusUV = clamp(0.18 * scale * (0.75 + 0.3 * fade), 0.12, 0.34);
      const stackAtten = 1 / (1 + nearby * 0.65);
      const intensity = Math.max(0.2, 1.05 * fade * stackAtten * flashScale);
      pushLight(candidates, camX, exX, exY, color, radiusUV, intensity, 100);
    }
  }

  const boss = state.bossRef;
  if (boss && finiteOr(boss.hp, 0) > 0) {
    const coreY =
      boss.type === 'boss_leviathan'
        ? finiteOr(boss.y, GROUND_LINE_Y) - 34
        : finiteOr(boss.y, 120) - finiteOr(boss.h, 70) * 0.5;
    const mutated = boss.type === 'boss_emperor' && boss.hp < finiteOr(boss.maxHp, 1) * 0.65;
    const coreColor = mutated
      ? [1.0, 0.24, 0.52]
      : BOSS_CORE_COLORS[boss.type] || BOSS_CORE_COLORS.boss;
    const pulse = 0.95 + 0.18 * Math.sin(time * 6.0);
    const flashBoost = (finiteOr(boss.hitFlash, 0) > 0 ? 0.35 : 0) * flashScale;
    pushLight(candidates, camX, boss.x, coreY, coreColor, 0.24, pulse + flashBoost, 95);

    if (boss.telegraph && finiteOr(boss.telegraph.timer, 0) > 0) {
      const tele = boss.telegraph;
      const tCol = hexToRgb01(tele.color, [1.0, 0.24, 0.45]);
      const charge = 0.75 + 0.55 * (1 - finiteOr(tele.timer, 0) / Math.max(0.01, finiteOr(tele.maxTimer, 1)));
      pushLight(candidates, camX, tele.x1, tele.y1, tCol, 0.16, charge, 92);
      if (tele.kind === 'mortar_reticle') {
        pushLight(candidates, camX, tele.targetX, finiteOr(tele.targetY, GROUND_LINE_Y) - 6, tCol, 0.14, charge, 90);
      }
    }
  }

  if (Array.isArray(state.lightningArcs)) {
    for (const arc of state.lightningArcs) {
      if (!arc) continue;
      const midX = (finiteOr(arc.x1, 0) + finiteOr(arc.x2, 0)) * 0.5;
      const midY = (finiteOr(arc.y1, 0) + finiteOr(arc.y2, 0)) * 0.5;
      const fade = clamp(finiteOr(arc.life, 0.2) / 0.2, 0.25, 1.0);
      pushLight(candidates, camX, midX, midY, [0.86, 0.98, 0.64], 0.17, 1.25 * fade, 90);
    }
  }

  if (Array.isArray(state.parryBeams)) {
    for (const beam of state.parryBeams) {
      if (!beam) continue;
      const maxL = Math.max(0.01, finiteOr(beam.maxLife, 0.36));
      const fade = clamp(finiteOr(beam.life, maxL) / maxL, 0.25, 1.0);
      const x1 = finiteOr(beam.x1, 0);
      const x2 = finiteOr(beam.x2, 0);
      const y = finiteOr(beam.y, GROUND_LINE_Y - 24);
      for (let k = 0; k < 4; k++) {
        const t = 0.08 + k * 0.28;
        const bx = x1 + (x2 - x1) * t;
        const color = k % 2 === 0 ? [1.0, 0.88, 0.42] : [0.38, 0.90, 1.0];
        pushLight(candidates, camX, bx, y, color, 0.16, 1.15 * fade, 94);
      }
    }
  }

  if (Array.isArray(state.vortexFields)) {
    for (const vf of state.vortexFields) {
      if (!vf) continue;
      if (vf.blast) {
        const maxL = Math.max(0.01, finiteOr(vf.maxLife, 0.42));
        const fade = clamp(finiteOr(vf.life, maxL) / maxL, 0.2, 1.0);
        pushLight(candidates, camX, vf.x, vf.y, [0.92, 0.64, 1.0], 0.26, 1.3 * fade, 96);
      } else {
        const charge = clamp(finiteOr(vf.charge, 0), 0, 1);
        const pulse = 0.85 + 0.15 * Math.sin(time * 12);
        pushLight(
          candidates,
          camX,
          vf.x,
          vf.y,
          [0.78, 0.44, 1.0],
          clamp(0.15 + charge * 0.11, 0.12, 0.3),
          (0.85 + charge * 0.4) * pulse,
          89
        );
      }
    }
  }

  if (Array.isArray(state.orbitals)) {
    for (const orb of state.orbitals) {
      if (!orb) continue;
      const color = orb.cryo ? [0.38, 0.92, 1.0] : [1.0, 0.84, 0.28];
      const flash = (finiteOr(orb.flashTimer, 0) > 0 ? 0.32 : 0) * flashScale;
      pushLight(candidates, camX, orb.x, orb.y, color, 0.095, 0.68 + flash, 84);
    }
  }

  if (Array.isArray(state.pylons)) {
    for (const py of state.pylons) {
      if (!py) continue;
      const pulse = 0.82 + 0.18 * Math.sin(time * 18 + finiteOr(py.x, 0) * 0.2);
      pushLight(
        candidates,
        camX,
        py.x,
        finiteOr(py.y, GROUND_LINE_Y) - 18,
        [1.0, 0.64, 0.22],
        0.13,
        0.78 * pulse,
        81
      );
    }
    for (const [a, b] of getPylonTetherPairs(state.pylons)) {
      const midX = (finiteOr(a.x, 0) + finiteOr(b.x, 0)) * 0.5;
      const midY = (finiteOr(a.y, GROUND_LINE_Y) + finiteOr(b.y, GROUND_LINE_Y)) * 0.5 - 18;
      pushLight(candidates, camX, midX, midY, [0.46, 0.92, 1.0], 0.12, 0.82, 82);
    }
  }

  for (const [pl, fl] of [
    [state.hero, state.flail],
    [state.coopHero, state.coopFlail]
  ]) {
    if (!pl || finiteOr(pl.hp, 0) <= 0) continue;
    if (pl.vehicle) {
      const facing = pl.vehicle.facing >= 0 ? 1 : -1;
      pushLight(
        candidates,
        camX,
        pl.x + facing * 26,
        finiteOr(pl.y, GROUND_LINE_Y) - 24,
        [1.0, 0.88, 0.58],
        0.20,
        0.85,
        85
      );
      if (finiteOr(pl.vehicle.muzzleTimer, 0) > 0) {
        const aim = finiteOr(pl.vehicle.aimAngle, facing > 0 ? 0 : Math.PI);
        const mx = pl.x + Math.cos(aim) * 32;
        const my = finiteOr(pl.y, GROUND_LINE_Y) - 30 + Math.sin(aim) * 32;
        pushLight(candidates, camX, mx, my, [1.0, 0.86, 0.36], 0.16, 1.15 * flashScale, 88);
      }
      continue;
    }

    if (finiteOr(pl.overheatTimer, 0) > 0) {
      const auraR = 0.18 + Math.sin(time * 14) * 0.02;
      pushLight(
        candidates,
        camX,
        pl.x,
        finiteOr(pl.y, GROUND_LINE_Y) - 22,
        [1.0, 0.60, 0.16],
        auraR,
        0.95,
        86
      );
    }

    if (fl) {
      const variety = pl.durianType || 'kampung';
      const active = Boolean(fl.state && fl.state !== 'idle');
      if (active || variety !== 'kampung' || finiteOr(pl.overheatTimer, 0) > 0) {
        const color = FLAIL_GLOW_COLORS[variety] || FLAIL_GLOW_COLORS.kampung;
        pushLight(
          candidates,
          camX,
          fl.x,
          fl.y,
          color,
          active ? 0.13 : 0.095,
          active ? 0.92 : 0.55,
          active ? 85 : 82
        );
      }
    }
  }

  if (Array.isArray(state.vehicles)) {
    for (const v of state.vehicles) {
      if (!v || finiteOr(v.hp, 0) <= 0) continue;
      if (v.ejecting) {
        pushLight(
          candidates,
          camX,
          v.x,
          finiteOr(v.y, GROUND_LINE_Y) - 20,
          [1.0, 0.46, 0.16],
          0.18,
          1.0,
          84
        );
      } else if (!v.rider) {
        pushLight(
          candidates,
          camX,
          v.x,
          finiteOr(v.y, GROUND_LINE_Y) - 22,
          [1.0, 0.84, 0.44],
          0.12,
          0.45,
          42
        );
      }
    }
  }

  if (Array.isArray(state.firePools)) {
    for (const fp of state.firePools) {
      if (!fp) continue;
      const flicker = 0.85 + 0.15 * Math.sin(time * 22 + finiteOr(fp.x, 0) * 0.37);
      const fade = clamp(finiteOr(fp.life, 1) / 0.8, 0.25, 1.0);
      const radiusUV = clamp((finiteOr(fp.width, 52) / W) * 1.4, 0.12, 0.22);
      pushLight(
        candidates,
        camX,
        fp.x,
        finiteOr(fp.y, GROUND_LINE_Y) - 6,
        [1.0, 0.52, 0.12],
        radiusUV,
        0.92 * flicker * fade,
        80
      );
    }
  }

  if (Array.isArray(state.gasClouds)) {
    for (const g of state.gasClouds) {
      if (!g) continue;
      const pulse = 0.85 + 0.15 * Math.sin(time * 5.5 + finiteOr(g.x, 0) * 0.21);
      const fade = clamp(finiteOr(g.life, 1) / 1.0, 0.25, 1.0);
      const radiusUV = clamp((finiteOr(g.radius, 46) / W) * 1.6, 0.13, 0.25);
      pushLight(
        candidates,
        camX,
        g.x,
        finiteOr(g.y, GROUND_LINE_Y - 12) - 4,
        [0.62, 0.96, 0.14],
        radiusUV,
        0.84 * pulse * fade,
        75
      );
    }
  }

  if (Array.isArray(state.shockwaves)) {
    for (const sw of state.shockwaves) {
      if (!sw) continue;
      const color = hexToRgb01(sw.color, [1.0, 0.82, 0.40]);
      const fade = clamp(finiteOr(sw.life, 0.3) / 0.4, 0.2, 1.0);
      pushLight(candidates, camX, sw.x, finiteOr(sw.y, GROUND_LINE_Y) - 8, color, 0.12, 0.78 * fade, 65);
    }
  }

  if (Array.isArray(state.enemyMortars)) {
    for (const em of state.enemyMortars) {
      if (!em) continue;
      pushLight(candidates, camX, em.x, em.y, [1.0, 0.62, 0.16], 0.085, 0.62, 64);
    }
  }

  if (Array.isArray(state.friendlyProjectiles)) {
    for (const fp of state.friendlyProjectiles) {
      if (!fp) continue;
      const color = hexToRgb01(fp.color, [1.0, 0.86, 0.32]);
      pushLight(
        candidates,
        camX,
        fp.x,
        fp.y,
        color,
        fp.fire ? 0.09 : 0.068,
        fp.fire ? 0.72 : 0.54,
        56
      );
    }
  }

  if (Array.isArray(state.bullets)) {
    for (const b of state.bullets) {
      if (!b) continue;
      const color = hexToRgb01(b.color, [1.0, 0.26, 0.52]);
      pushLight(
        candidates,
        camX,
        b.x,
        b.y,
        color,
        b.deflected ? 0.08 : 0.06,
        b.deflected ? 0.70 : 0.48,
        54
      );
    }
  }

  if (Array.isArray(state.props)) {
    for (const pr of state.props) {
      if (!pr) continue;
      const glow = PROP_GLOWS[pr.type];
      if (!glow) continue;
      pushLight(
        candidates,
        camX,
        pr.x,
        finiteOr(pr.y, GROUND_LINE_Y) + glow.offsetY,
        glow.color,
        glow.radiusUV,
        glow.intensity,
        40
      );
    }
  }

  collectBiomeFixtures(candidates, biome, camX, time);

  if (Array.isArray(state.cables) && state.cables.length > 0) {
    const cableEmitters = getCableLightEmitters(camX, state.cables);
    for (const em of cableEmitters) {
      pushLight(candidates, camX, em.x, em.y, em.color, em.radiusUV, em.intensity, 32);
    }
  }

  if (candidates.length > MAX_LIGHTS) {
    candidates.sort((a, b) => (b.priority - a.priority) || (a.centerDist - b.centerDist));
  }

  const zoom = Math.max(1, finiteOr(state.cameraZoom, 1));
  const fu = clamp(finiteOr(state.cameraFocusX, W * 0.5), 0, W) / W;
  const fv = clamp(finiteOr(state.cameraFocusY, H * 0.5), 0, H) / H;

  const count = Math.min(candidates.length, MAX_LIGHTS);
  for (let i = 0; i < count; i++) {
    const light = candidates[i];
    const u = zoom > 1.0005 ? fu + (light.u - fu) * zoom : light.u;
    const v = zoom > 1.0005 ? fv + (light.v - fv) * zoom : light.v;
    const rUV = zoom > 1.0005 ? clamp(light.radiusUV * zoom, 0.01, 0.5) : light.radiusUV;
    positions[i * 2] = u;
    positions[i * 2 + 1] = v;
    colors[i * 3] = light.r;
    colors[i * 3 + 1] = light.g;
    colors[i * 3 + 2] = light.b;
    params[i * 2] = rUV;
    params[i * 2 + 1] = light.intensity;
  }

  return { count, positions, colors, params };
}

export function computeWaterRegion(biome = 'georgetown', camX = 0) {
  const cx = finiteOr(camX, 0);
  const waterTopUV = (GROUND_LINE_Y + 6) / H;
  if (biome !== 'georgetown' && biome !== 'ferry_strait') {
    return {
      seaStartUV: 0,
      seaEndUV: 0,
      waterTopUV,
      waterActive: 0,
      active: false
    };
  }
  const rawStart = biome === 'ferry_strait' ? 0 : Math.round(TRANSITION_WORLD_X - cx);
  const rawEnd = biome === 'ferry_strait' ? Math.round(TRANSITION_WORLD_X - cx + 600) : W;
  const seaStart = clamp(rawStart, 0, W);
  const seaEnd = clamp(rawEnd, 0, W);
  if (seaStart >= seaEnd) {
    return {
      seaStartUV: 0,
      seaEndUV: 0,
      waterTopUV,
      waterActive: 0,
      active: false
    };
  }
  return {
    seaStartUV: seaStart / W,
    seaEndUV: seaEnd / W,
    waterTopUV,
    waterActive: 1,
    active: true
  };
}

export function collectFrameShockwaves(state = G) {
  const data = new Float32Array(MAX_SHOCKWAVES * 4);
  if (!state || !Array.isArray(state.shockwaves) || state.shockwaves.length === 0) {
    return { count: 0, data };
  }

  const camX = finiteOr(state.camX, 0);
  const candidates = [];
  for (const sw of state.shockwaves) {
    if (!sw) continue;
    const x = finiteOr(sw.x, NaN);
    const y = finiteOr(sw.y, NaN);
    const life = finiteOr(sw.life, 0);
    if (!Number.isFinite(x) || !Number.isFinite(y) || life <= 0) continue;

    const maxLife = Math.max(0.01, finiteOr(sw.maxLife, life));
    const progress = clamp(1 - life / maxLife, 0, 1);
    const maxR = finiteOr(sw.maxR, sw.radial ? 120 : 54);
    const rawR = Number(sw.r);
    const curR = Number.isFinite(rawR) && rawR > 0 ? rawR : Math.max(4, maxR * progress);
    const radiusUV = clamp(curR / W, 0.005, 0.75);
    const baseStrength = clamp(finiteOr(sw.strength, sw.radial ? 0.9 : 0.45), 0, 1.5);
    const fade = clamp(life / maxLife, 0, 1);
    const strength = clamp(baseStrength * (0.25 + 0.75 * fade), 0, 1.5);
    const u = (x - camX) / W;
    const v = y / H;
    if (
      u < -radiusUV - 0.1 ||
      u > 1 + radiusUV + 0.1 ||
      v < -radiusUV - 0.1 ||
      v > 1 + radiusUV + 0.1
    ) {
      continue;
    }
    const priority = (sw.radial ? 100 : 10) + baseStrength * 10;
    candidates.push({ u, v, radiusUV, strength, priority });
  }

  if (candidates.length > MAX_SHOCKWAVES) {
    candidates.sort((a, b) => b.priority - a.priority);
  }

  const zoom = Math.max(1, finiteOr(state.cameraZoom, 1));
  const fu = clamp(finiteOr(state.cameraFocusX, W * 0.5), 0, W) / W;
  const fv = clamp(finiteOr(state.cameraFocusY, H * 0.5), 0, H) / H;

  const count = Math.min(candidates.length, MAX_SHOCKWAVES);
  for (let i = 0; i < count; i++) {
    const c = candidates[i];
    data[i * 4] = zoom > 1.0005 ? fu + (c.u - fu) * zoom : c.u;
    data[i * 4 + 1] = zoom > 1.0005 ? fv + (c.v - fv) * zoom : c.v;
    data[i * 4 + 2] = zoom > 1.0005 ? clamp(c.radiusUV * zoom, 0.005, 0.75) : c.radiusUV;
    data[i * 4 + 3] = c.strength;
  }
  return { count, data };
}
