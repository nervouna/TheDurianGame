import { G, W, GRAVITY } from '../core/state.js';
import { GROUND_Y } from '../world.js';

const FIXED_REF_DT = 1 / 60;
const TRANSITION_WORLD_X = (13 * 128) / 0.68;
const MAX_IMPULSE_STEP = 11;
const MAX_NODE_STEP = 16;
const MAX_EMITTERS = 8;
const CABLE_CEIL_Y = 6;
const CABLE_FLOOR_Y = GROUND_Y - 36;
const CONSTRAINT_ITERS = 6;

const BIOME_CONFIGS = {
  georgetown: {
    spanMin: 138,
    spanMax: 168,
    gapMax: 10,
    nodeCount: 10,
    slack: 1.085,
    gravityScale: 0.65,
    damping: 0.965,
    windAmp: 20,
    yBase: 72,
    yJitter: 8,
    strandDark: '#140f1d',
    strandCol: '#5c4033'
  },
  penang_hill: {
    spanMin: 146,
    spanMax: 176,
    gapMax: 12,
    nodeCount: 11,
    slack: 1.09,
    gravityScale: 0.62,
    damping: 0.962,
    windAmp: 28,
    yBase: 71,
    yJitter: 9,
    strandDark: '#140f1d',
    strandCol: '#9b2226'
  },
  bayan_lepas: {
    spanMin: 148,
    spanMax: 184,
    gapMax: 8,
    nodeCount: 9,
    slack: 1.11,
    gravityScale: 0.80,
    damping: 0.968,
    windAmp: 36,
    yBase: 70,
    yJitter: 10,
    strandDark: '#0b1120',
    strandCol: '#334155'
  },
  ferry_strait: {
    spanMin: 152,
    spanMax: 186,
    gapMax: 14,
    nodeCount: 9,
    slack: 1.022,
    gravityScale: 0.56,
    damping: 0.955,
    windAmp: 46,
    yBase: 74,
    yJitter: 6,
    strandDark: '#0f172a',
    strandCol: '#64748b'
  },
  balik_pulau: {
    spanMin: 134,
    spanMax: 168,
    gapMax: 12,
    nodeCount: 11,
    slack: 1.12,
    gravityScale: 0.60,
    damping: 0.960,
    windAmp: 24,
    yBase: 70,
    yJitter: 10,
    strandDark: '#140f1d',
    strandCol: '#2d6a4f'
  }
};

function finiteOr(value, fallback) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function hash01(index, salt) {
  let h = (Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(salt + 17, 0x85ebca6b)) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

function buildCableFixtures(biome, cableIdx, nodeCount, xMid) {
  const fixtures = [];
  const inHive = biome === 'balik_pulau' && xMid >= TRANSITION_WORLD_X;
  const onJetty = biome === 'georgetown' && xMid >= TRANSITION_WORLD_X;

  if (biome === 'georgetown') {
    const indices = [2, Math.floor(nodeCount / 2), nodeCount - 3];
    for (let k = 0; k < indices.length; k++) {
      const nodeIdx = indices[k];
      const isRed = (cableIdx + k) % 2 === 0;
      fixtures.push({
        kind: 'lantern',
        nodeIdx,
        color: isRed ? '#e63946' : '#f59e0b',
        coreColor: isRed ? '#ffd166' : '#fef08a',
        glowColor: isRed ? [1.0, 0.36, 0.24] : [1.0, 0.74, 0.24],
        radiusUV: onJetty ? 0.125 : 0.115,
        intensity: isRed ? 0.56 : 0.62,
        emissive: true,
        drop: onJetty ? 8 : 7,
        swayAngle: 0,
        swayVel: 0
      });
    }
    return fixtures;
  }

  if (biome === 'penang_hill') {
    const flagColors = ['#eab308', '#d62828', '#f8f9fa', '#2d6a4f', '#fb923c'];
    for (let i = 1; i < nodeCount - 1; i++) {
      if (i === 3 || i === nodeCount - 4) {
        fixtures.push({
          kind: 'lantern',
          nodeIdx: i,
          color: '#eab308',
          coreColor: '#ffffff',
          glowColor: [1.0, 0.80, 0.28],
          radiusUV: 0.12,
          intensity: 0.60,
          emissive: true,
          drop: 8,
          swayAngle: 0,
          swayVel: 0
        });
      } else {
        fixtures.push({
          kind: 'flag',
          nodeIdx: i,
          color: flagColors[(cableIdx + i) % flagColors.length],
          coreColor: '#fef08a',
          glowColor: null,
          radiusUV: 0,
          intensity: 0,
          emissive: false,
          drop: 6,
          swayAngle: 0,
          swayVel: 0
        });
      }
    }
    return fixtures;
  }

  if (biome === 'bayan_lepas') {
    const indices = [2, Math.floor(nodeCount / 2), nodeCount - 3];
    const palette = [
      { col: '#22d3ee', core: '#e0f2fe', glow: [0.16, 0.88, 1.0] },
      { col: '#f72585', core: '#ffe5ec', glow: [1.0, 0.20, 0.68] },
      { col: '#a3e635', core: '#fef08a', glow: [0.56, 0.96, 0.22] }
    ];
    for (let k = 0; k < indices.length; k++) {
      const style = palette[(cableIdx + k) % palette.length];
      fixtures.push({
        kind: 'neon_node',
        nodeIdx: indices[k],
        color: style.col,
        coreColor: style.core,
        glowColor: style.glow,
        radiusUV: 0.12,
        intensity: 0.64,
        emissive: true,
        drop: 5,
        swayAngle: 0,
        swayVel: 0
      });
    }
    return fixtures;
  }

  if (biome === 'ferry_strait') {
    const pennantPalette = ['#e63946', '#ffd166', '#f8f9fa', '#00b4d8', '#1d3557'];
    const midIdx = Math.floor(nodeCount / 2);
    for (let i = 1; i < nodeCount - 1; i++) {
      if (i === midIdx) {
        fixtures.push({
          kind: 'lantern',
          nodeIdx: i,
          color: '#ffd166',
          coreColor: '#ffffff',
          glowColor: [1.0, 0.82, 0.34],
          radiusUV: 0.11,
          intensity: 0.52,
          emissive: true,
          drop: 6,
          swayAngle: 0,
          swayVel: 0
        });
      } else {
        fixtures.push({
          kind: 'flag',
          nodeIdx: i,
          color: pennantPalette[(cableIdx + i) % pennantPalette.length],
          coreColor: '#ffffff',
          glowColor: null,
          radiusUV: 0,
          intensity: 0,
          emissive: false,
          drop: 6,
          swayAngle: 0,
          swayVel: 0
        });
      }
    }
    return fixtures;
  }

  const indices = [2, Math.floor(nodeCount / 2), nodeCount - 3];
  for (let k = 0; k < indices.length; k++) {
    const bioAlt = (cableIdx + k) % 2 === 0;
    const col = inHive ? (bioAlt ? '#a3e635' : '#e879f9') : bioAlt ? '#a3e635' : '#fde047';
    const glow = inHive
      ? bioAlt
        ? [0.60, 0.98, 0.22]
        : [0.84, 0.36, 1.0]
      : bioAlt
      ? [0.68, 0.98, 0.28]
      : [1.0, 0.84, 0.30];
    fixtures.push({
      kind: 'spore',
      nodeIdx: indices[k],
      color: col,
      coreColor: '#ffffff',
      glowColor: glow,
      radiusUV: 0.115,
      intensity: 0.56,
      emissive: true,
      drop: 7 + (k % 2) * 2,
      swayAngle: 0,
      swayVel: 0
    });
  }
  return fixtures;
}

function solveDistanceConstraints(nodes, x1, y1, x2, y2, segLen, iterations) {
  const lastIdx = nodes.length - 1;
  for (let iter = 0; iter < iterations; iter++) {
    nodes[0].x = x1;
    nodes[0].y = y1;
    nodes[lastIdx].x = x2;
    nodes[lastIdx].y = y2;

    for (let i = 0; i < lastIdx; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);

      if (!Number.isFinite(dist) || dist < 1e-5) {
        if (i < lastIdx - 1) {
          b.x = a.x + segLen;
          b.y = a.y;
        }
        continue;
      }

      const diff = (dist - segLen) / dist;
      const aPinned = i === 0;
      const bPinned = i + 1 === lastIdx;
      if (aPinned && bPinned) continue;
      if (aPinned) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      } else if (bPinned) {
        a.x += dx * diff;
        a.y += dy * diff;
      } else {
        a.x += dx * diff * 0.5;
        a.y += dy * diff * 0.5;
        b.x -= dx * diff * 0.5;
        b.y -= dy * diff * 0.5;
      }
    }

    for (let i = 1; i < lastIdx; i++) {
      nodes[i].y = clamp(nodes[i].y, CABLE_CEIL_Y, CABLE_FLOOR_Y);
    }
  }

  nodes[0].x = x1;
  nodes[0].y = y1;
  nodes[lastIdx].x = x2;
  nodes[lastIdx].y = y2;
}

function resetCableToRest(cable) {
  for (let i = 0; i < cable.nodes.length; i++) {
    const rest = cable.restNodes[i];
    const node = cable.nodes[i];
    node.x = rest.x;
    node.y = rest.y;
    node.prevX = rest.x;
    node.prevY = rest.y;
  }
  for (const fx of cable.fixtures) {
    fx.swayAngle = 0;
    fx.swayVel = 0;
  }
  cable.awakeTimer = 0;
}

function hasInvalidCableNodes(cable) {
  if (!cable || !Array.isArray(cable.nodes) || cable.nodes.length < 3) return true;
  for (let i = 0; i < cable.nodes.length; i++) {
    const n = cable.nodes[i];
    if (
      !n ||
      !Number.isFinite(n.x) ||
      !Number.isFinite(n.y) ||
      !Number.isFinite(n.prevX) ||
      !Number.isFinite(n.prevY)
    ) {
      return true;
    }
    if (Math.abs(n.x - cable.x1) > 800 || Math.abs(n.y) > GROUND_Y + 60) {
      return true;
    }
  }
  for (const fx of cable.fixtures) {
    if (!Number.isFinite(fx.swayAngle) || !Number.isFinite(fx.swayVel)) {
      return true;
    }
  }
  return false;
}

function settleInitialCatenary(cable) {
  const gravityStep = GRAVITY * cable.gravityScale * FIXED_REF_DT * FIXED_REF_DT;
  const lastIdx = cable.nodes.length - 1;
  for (let step = 0; step < 16; step++) {
    for (let i = 1; i < lastIdx; i++) {
      const n = cable.nodes[i];
      const vx = (n.x - n.prevX) * 0.85;
      const vy = (n.y - n.prevY) * 0.85;
      n.prevX = n.x;
      n.prevY = n.y;
      n.x += vx;
      n.y += vy + gravityStep;
    }
    solveDistanceConstraints(cable.nodes, cable.x1, cable.y1, cable.x2, cable.y2, cable.segLen, 6);
  }

  for (let i = 0; i < cable.nodes.length; i++) {
    const n = cable.nodes[i];
    n.prevX = n.x;
    n.prevY = n.y;
    cable.restNodes[i] = { x: n.x, y: n.y };
  }
}

export function buildStageCables(biome = 'georgetown', levelLength = 3300) {
  const resolvedBiome = BIOME_CONFIGS[biome] ? biome : 'georgetown';
  const cfg = BIOME_CONFIGS[resolvedBiome];
  const length = Math.max(320, finiteOr(levelLength, 3300));
  const cables = [];

  let cursorX = 18;
  let cableIdx = 0;

  while (cursorX + cfg.spanMin * 0.7 < length - 20) {
    const r0 = hash01(cableIdx, 11);
    const r1 = hash01(cableIdx, 29);
    const r2 = hash01(cableIdx, 47);
    const r3 = hash01(cableIdx, 71);

    const spanW = Math.round(cfg.spanMin + r0 * (cfg.spanMax - cfg.spanMin));
    const x1 = cursorX;
    const x2 = Math.min(length - 16, x1 + spanW);
    if (x2 - x1 < 86) break;

    const y1 = Math.round(cfg.yBase + (r1 - 0.5) * cfg.yJitter);
    const y2 = Math.round(cfg.yBase + (r2 - 0.5) * cfg.yJitter);
    const chord = Math.hypot(x2 - x1, y2 - y1);
    const nodeCount = cfg.nodeCount;
    const segLen = (chord * cfg.slack) / (nodeCount - 1);
    const sagEst = Math.sqrt(Math.max(0, (chord * cfg.slack) ** 2 - chord * chord)) * 0.42;

    const nodes = [];
    const restNodes = [];
    for (let i = 0; i < nodeCount; i++) {
      const t = i / (nodeCount - 1);
      const nx = x1 + (x2 - x1) * t;
      const ny = y1 + (y2 - y1) * t + Math.sin(t * Math.PI) * sagEst;
      nodes.push({
        x: nx,
        y: ny,
        prevX: nx,
        prevY: ny,
        pinned: i === 0 || i === nodeCount - 1
      });
      restNodes.push({ x: nx, y: ny });
    }

    const xMid = (x1 + x2) * 0.5;
    const inHive = resolvedBiome === 'balik_pulau' && xMid >= TRANSITION_WORLD_X;
    const onJetty = resolvedBiome === 'georgetown' && xMid >= TRANSITION_WORLD_X;
    const strandCol = inHive
      ? '#7b2cbf'
      : onJetty
      ? '#7c5338'
      : cfg.strandCol;

    const cable = {
      id: cableIdx,
      biome: resolvedBiome,
      x1,
      y1,
      x2,
      y2,
      segLen,
      gravityScale: cfg.gravityScale,
      damping: cfg.damping,
      windAmp: cfg.windAmp,
      phase: r3 * Math.PI * 2,
      strandDark: cfg.strandDark,
      strandCol,
      inHive,
      onJetty,
      awakeTimer: 0,
      nodes,
      restNodes,
      fixtures: buildCableFixtures(resolvedBiome, cableIdx, nodeCount, xMid)
    };

    settleInitialCatenary(cable);
    cables.push(cable);

    const gap = Math.round(r3 * cfg.gapMax);
    cursorX = x2 + gap;
    cableIdx++;
  }

  return cables;
}

export function applyCableImpulse(x, y, radius, force, cables = G.cables) {
  if (!Array.isArray(cables) || cables.length === 0) return 0;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(radius) || !Number.isFinite(force)) {
    return 0;
  }
  if (radius <= 0 || Math.abs(force) <= 1e-4) return 0;

  let affected = 0;

  for (let c = 0; c < cables.length; c++) {
    const cable = cables[c];
    if (!cable || !Array.isArray(cable.nodes) || cable.nodes.length < 3) continue;
    if (x + radius < cable.x1 - 36 || x - radius > cable.x2 + 36) continue;

    if (hasInvalidCableNodes(cable)) {
      resetCableToRest(cable);
    }

    const lastIdx = cable.nodes.length - 1;
    let cableHit = false;
    let maxFalloff = 0;
    let avgDirX = 0;

    for (let i = 1; i < lastIdx; i++) {
      const node = cable.nodes[i];
      const dx = node.x - x;
      const dy = node.y - y;
      const dist = Math.hypot(dx, dy);
      if (!Number.isFinite(dist) || dist >= radius) continue;

      const falloff = Math.pow(1 - dist / radius, 1.15);
      let nx = dist > 1e-4 ? dx / dist : 0.24;
      let ny = dist > 1e-4 ? dy / dist : -0.97;
      if (Math.abs(dy) < radius * 0.45) {
        ny -= 0.30;
        const len = Math.hypot(nx, ny) || 1;
        nx /= len;
        ny /= len;
      }

      const stepImpulse = force * falloff * FIXED_REF_DT;
      let vx = (node.x - node.prevX) + nx * stepImpulse;
      let vy = (node.y - node.prevY) + ny * stepImpulse;
      const mag = Math.hypot(vx, vy);
      if (mag > MAX_IMPULSE_STEP && mag > 1e-6) {
        const s = MAX_IMPULSE_STEP / mag;
        vx *= s;
        vy *= s;
      }

      node.prevX = node.x - vx;
      node.prevY = node.y - vy;
      cableHit = true;
      affected++;
      if (falloff > maxFalloff) maxFalloff = falloff;
      avgDirX += nx;
    }

    if (cableHit) {
      cable.awakeTimer = Math.max(cable.awakeTimer || 0, 4.0);
      const kickSign = avgDirX === 0 ? 1 : Math.sign(avgDirX);
      const swayKick = clamp(force * 0.03 * maxFalloff, 1.2, 11) * kickSign;
      for (const fx of cable.fixtures) {
        fx.swayVel = clamp((fx.swayVel || 0) + swayKick, -14, 14);
      }
    }
  }

  return affected;
}

export function updateCables(dt, cables = G.cables, time = G.time) {
  if (!Array.isArray(cables) || cables.length === 0) return;
  const rawDt = finiteOr(dt, 0);
  if (rawDt <= 1e-6) return;

  const subDt = clamp(rawDt, 1e-5, 0.05);
  const dtSq = subDt * subDt;
  const camX = finiteOr(G.camX, 0);
  const tNow = finiteOr(time, 0);
  const maxStep = MAX_NODE_STEP * (subDt / FIXED_REF_DT);

  for (let c = 0; c < cables.length; c++) {
    const cable = cables[c];
    if (!cable || !Array.isArray(cable.nodes) || cable.nodes.length < 3) continue;

    if (hasInvalidCableNodes(cable)) {
      resetCableToRest(cable);
    }

    const isVisible = cable.x2 >= camX - 220 && cable.x1 <= camX + W + 220;
    const isAwake = (cable.awakeTimer || 0) > 0;
    if (!isVisible && !isAwake) continue;

    if (isAwake) {
      cable.awakeTimer = Math.max(0, cable.awakeTimer - subDt);
    }

    const nodes = cable.nodes;
    const lastIdx = nodes.length - 1;
    const damp = Math.pow(cable.damping || 0.964, subDt * 60);
    const gravY = GRAVITY * (cable.gravityScale || 0.65);

    nodes[0].x = cable.x1;
    nodes[0].y = cable.y1;
    nodes[0].prevX = cable.x1;
    nodes[0].prevY = cable.y1;
    nodes[lastIdx].x = cable.x2;
    nodes[lastIdx].y = cable.y2;
    nodes[lastIdx].prevX = cable.x2;
    nodes[lastIdx].prevY = cable.y2;

    for (let i = 1; i < lastIdx; i++) {
      const node = nodes[i];
      let vx = (node.x - node.prevX) * damp;
      let vy = (node.y - node.prevY) * damp;
      const stepMag = Math.hypot(vx, vy);
      if (stepMag > maxStep && stepMag > 1e-6) {
        const s = maxStep / stepMag;
        vx *= s;
        vy *= s;
      }

      node.prevX = node.x;
      node.prevY = node.y;

      const wavePhase = tNow * 1.85 + cable.phase + i * 0.55;
      const windX = Math.sin(wavePhase) * cable.windAmp;
      const windY = Math.cos(wavePhase * 0.7) * (cable.windAmp * 0.18);

      node.x += vx + windX * dtSq;
      node.y += vy + (gravY + windY) * dtSq;
    }

    solveDistanceConstraints(nodes, cable.x1, cable.y1, cable.x2, cable.y2, cable.segLen, CONSTRAINT_ITERS);

    for (let i = 1; i < lastIdx; i++) {
      const node = nodes[i];
      const stepX = node.x - node.prevX;
      const stepY = node.y - node.prevY;
      const stepMag = Math.hypot(stepX, stepY);
      if (!Number.isFinite(stepMag)) {
        resetCableToRest(cable);
        break;
      }
      if (stepMag > maxStep && stepMag > 1e-6) {
        const s = maxStep / stepMag;
        node.prevX = node.x - stepX * s;
        node.prevY = node.y - stepY * s;
      }
    }

    for (const fx of cable.fixtures) {
      const node = nodes[fx.nodeIdx];
      if (!node) continue;
      const nodeVx = (node.x - node.prevX) / subDt;
      const windTorque = Math.sin(tNow * 2.4 + cable.phase + fx.nodeIdx) * (cable.windAmp * 0.08);
      const angularAcc = -28 * fx.swayAngle - 3.6 * fx.swayVel - nodeVx * 0.09 + windTorque;
      fx.swayVel = clamp(fx.swayVel + angularAcc * subDt, -14, 14);
      fx.swayAngle = clamp(fx.swayAngle + fx.swayVel * subDt, -1.25, 1.25);
    }

    if (hasInvalidCableNodes(cable)) {
      resetCableToRest(cable);
    }
  }
}

function getFixtureTipPosition(cable, fx) {
  const node = cable.nodes[fx.nodeIdx];
  if (!node) return null;
  const angle = clamp(finiteOr(fx.swayAngle, 0), -1.25, 1.25);
  const drop = finiteOr(fx.drop, 6);
  return {
    ax: node.x,
    ay: node.y,
    x: node.x + Math.sin(angle) * drop,
    y: node.y + Math.cos(angle) * drop,
    angle
  };
}

export function getCableLightEmitters(camX = G.camX, cables = G.cables) {
  if (!Array.isArray(cables) || cables.length === 0) return [];
  const cx = finiteOr(camX, 0);
  const viewCenter = cx + W * 0.5;
  const emitters = [];

  for (let c = 0; c < cables.length; c++) {
    const cable = cables[c];
    if (!cable || cable.x2 < cx - 40 || cable.x1 > cx + W + 40) continue;

    for (const fx of cable.fixtures) {
      if (!fx.emissive || !fx.glowColor) continue;
      const pos = getFixtureTipPosition(cable, fx);
      if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) continue;
      if (pos.x < cx - 28 || pos.x > cx + W + 28) continue;

      emitters.push({
        x: pos.x,
        y: pos.y,
        color: fx.glowColor,
        radiusUV: fx.radiusUV || 0.115,
        intensity: fx.intensity || 0.56,
        kind: fx.kind
      });
    }
  }

  if (emitters.length > MAX_EMITTERS) {
    emitters.sort((a, b) => Math.abs(a.x - viewCenter) - Math.abs(b.x - viewCenter));
    emitters.length = MAX_EMITTERS;
  }

  return emitters;
}

function drawCableStrand(ctx, cable) {
  const nodes = cable.nodes;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.strokeStyle = cable.strandDark;
  ctx.lineWidth = cable.biome === 'bayan_lepas' ? 3 : 2;
  ctx.beginPath();
  ctx.moveTo(Math.round(nodes[0].x), Math.round(nodes[0].y));
  for (let i = 1; i < nodes.length; i++) {
    ctx.lineTo(Math.round(nodes[i].x), Math.round(nodes[i].y));
  }
  ctx.stroke();

  ctx.strokeStyle = cable.strandCol;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(Math.round(nodes[0].x), Math.round(nodes[0].y));
  for (let i = 1; i < nodes.length; i++) {
    ctx.lineTo(Math.round(nodes[i].x), Math.round(nodes[i].y));
  }
  ctx.stroke();

  if (cable.biome === 'bayan_lepas') {
    for (let i = 1; i < nodes.length - 1; i += 2) {
      ctx.fillStyle = '#00b4d8';
      ctx.fillRect(Math.round(nodes[i].x) - 1, Math.round(nodes[i].y), 2, 1);
    }
  }

  for (const [ax, ay] of [
    [cable.x1, cable.y1],
    [cable.x2, cable.y2]
  ]) {
    const px = Math.round(ax);
    const py = Math.round(ay);
    ctx.fillStyle = '#140f1d';
    ctx.fillRect(px - 2, py - 8, 4, 10);
    ctx.fillStyle = cable.biome === 'bayan_lepas' ? '#64748b' : '#ca8a04';
    ctx.fillRect(px - 1, py - 7, 2, 7);
  }
}

function drawCableFixture(ctx, cable, fx, time) {
  const pos = getFixtureTipPosition(cable, fx);
  if (!pos) return;

  const ax = Math.round(pos.ax);
  const ay = Math.round(pos.ay);
  const tx = Math.round(pos.x);
  const ty = Math.round(pos.y);

  if (fx.kind === 'flag') {
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(pos.angle * 0.75);
    ctx.fillStyle = '#140f1d';
    ctx.fillRect(-3, 0, 7, 7);
    ctx.fillStyle = fx.color;
    ctx.fillRect(-2, 1, 5, 5);
    ctx.fillStyle = fx.coreColor;
    ctx.fillRect(-1, 2, 3, 1);
    ctx.fillStyle = '#140f1d';
    ctx.fillRect(-2, 6, 5, 1);
    ctx.restore();
    return;
  }

  ctx.strokeStyle = cable.strandDark;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(tx, ty - 2);
  ctx.stroke();

  if (fx.kind === 'lantern') {
    const pulse = 0.20 + 0.06 * Math.sin(time * 4 + fx.nodeIdx + cable.id);
    ctx.fillStyle = `rgba(255, 190, 90, ${pulse.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(tx, ty + 2, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#140f1d';
    ctx.fillRect(tx - 4, ty - 2, 8, 9);
    ctx.fillStyle = fx.color;
    ctx.fillRect(tx - 3, ty - 1, 6, 7);
    ctx.fillStyle = fx.coreColor;
    ctx.fillRect(tx - 2, ty + 1, 4, 3);
    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(tx - 2, ty - 2, 4, 1);
    ctx.fillRect(tx - 2, ty + 6, 4, 1);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(tx, ty + 7, 1, 2);
    return;
  }

  if (fx.kind === 'neon_node') {
    const pulse = 0.24 + 0.1 * Math.sin(time * 6 + fx.nodeIdx + cable.id);
    ctx.fillStyle = fx.color;
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.arc(tx, ty + 1, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(tx - 3, ty - 3, 6, 8);
    ctx.fillStyle = fx.color;
    ctx.fillRect(tx - 2, ty - 2, 4, 6);
    ctx.fillStyle = fx.coreColor;
    ctx.fillRect(tx - 1, ty, 2, 2);
    return;
  }

  const pulse = 0.22 + 0.08 * Math.sin(time * 3.5 + fx.nodeIdx + cable.id);
  ctx.fillStyle = `rgba(163, 230, 53, ${pulse.toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(tx, ty + 2, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#140f1d';
  ctx.fillRect(tx - 3, ty - 1, 6, 7);
  ctx.fillStyle = cable.inHive ? '#5a189a' : '#2d6a4f';
  ctx.fillRect(tx - 2, ty - 1, 4, 2);
  ctx.fillStyle = fx.color;
  ctx.fillRect(tx - 2, ty + 1, 4, 4);
  ctx.fillStyle = fx.coreColor;
  ctx.fillRect(tx - 1, ty + 2, 2, 2);
}

/**
 * Draw overhead Verlet cables in world coordinates translated by -Math.round(camX).
 */
export function drawCables(ctx, camX = G.camX, time = G.time, cables = G.cables) {
  if (!ctx || !Array.isArray(cables) || cables.length === 0) return;
  const cx = finiteOr(camX, 0);
  const tNow = finiteOr(time, 0);

  ctx.save();
  ctx.translate(-Math.round(cx), 0);

  for (let c = 0; c < cables.length; c++) {
    const cable = cables[c];
    if (!cable || !Array.isArray(cable.nodes) || cable.nodes.length < 2) continue;
    if (cable.x2 < cx - 64 || cable.x1 > cx + W + 64) continue;

    drawCableStrand(ctx, cable);
    for (const fx of cable.fixtures) {
      drawCableFixture(ctx, cable, fx, tNow);
    }
  }

  ctx.restore();
}
