import { GROUND_Y } from '../world.js';
import { spawnParticles } from '../sim/props.js';

const HERO_RIBBON_NODES = 5;
const TELEPORT_DIST = 44;

const RIBBON_CONFIG = {
  ah_keong: { backOffset: 4, yOffset: -40, segLen: 3.6 },
  mei_ling: { backOffset: 7, yOffset: -41, segLen: 3.5 },
  anand: { backOffset: 4, yOffset: -34, segLen: 3.8 }
};

function finiteOr(value, fallback) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function getRibbonAnchor(x, y, facing, heroId, squashY = 1, bobOffset = 0) {
  const cfg = RIBBON_CONFIG[heroId] || RIBBON_CONFIG.ah_keong;
  const dir = facing >= 0 ? 1 : -1;
  return {
    x: x - dir * cfg.backOffset,
    y: y + (cfg.yOffset - bobOffset) * squashY,
    segLen: cfg.segLen
  };
}

function hasInvalidRibbon(nodes) {
  if (!Array.isArray(nodes) || nodes.length !== HERO_RIBBON_NODES) return true;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (
      !n ||
      !Number.isFinite(n.x) ||
      !Number.isFinite(n.y) ||
      !Number.isFinite(n.prevX) ||
      !Number.isFinite(n.prevY)
    ) {
      return true;
    }
  }
  return false;
}

export function resetHeroAnim(anim, x = 0, y = GROUND_Y, facing = 1, heroId = 'ah_keong') {
  if (!anim) return anim;
  const dir = facing >= 0 ? 1 : -1;
  const anchor = getRibbonAnchor(finiteOr(x, 0), finiteOr(y, GROUND_Y), dir, heroId, 1, 0);

  anim.pose = 'idle';
  anim.squashX = 1;
  anim.squashY = 1;
  anim.squashVx = 0;
  anim.squashVy = 0;
  anim.leanAngle = 0;
  anim.stridePhase = 0;
  anim.stepCycleIndex = 0;
  anim.bobOffset = 0;
  anim.hurtFlash = 0;
  anim.hurtDir = 0;
  anim.wasOnGround = true;
  anim.lastAirVy = 0;
  anim.prevEatAnim = 0;
  anim.prevHurtTimer = 0;
  anim.prevFlailState = 'idle';
  anim.lastX = finiteOr(x, 0);
  anim.lastY = finiteOr(y, GROUND_Y);
  anim.time = 0;

  if (!Array.isArray(anim.ribbonNodes) || anim.ribbonNodes.length !== HERO_RIBBON_NODES) {
    anim.ribbonNodes = Array.from({ length: HERO_RIBBON_NODES }, () => ({
      x: anchor.x,
      y: anchor.y,
      prevX: anchor.x,
      prevY: anchor.y
    }));
  }

  for (let i = 0; i < HERO_RIBBON_NODES; i++) {
    const nx = anchor.x - dir * i * anchor.segLen;
    const ny = anchor.y + i * 0.75;
    const n = anim.ribbonNodes[i];
    n.x = nx;
    n.y = ny;
    n.prevX = nx;
    n.prevY = ny;
  }

  return anim;
}

export function createHeroAnimState(x = 0, y = GROUND_Y, facing = 1, heroId = 'ah_keong') {
  const anim = {
    pose: 'idle',
    squashX: 1,
    squashY: 1,
    squashVx: 0,
    squashVy: 0,
    leanAngle: 0,
    stridePhase: 0,
    stepCycleIndex: 0,
    bobOffset: 0,
    hurtFlash: 0,
    hurtDir: 0,
    wasOnGround: true,
    lastAirVy: 0,
    prevEatAnim: 0,
    prevHurtTimer: 0,
    prevFlailState: 'idle',
    lastX: finiteOr(x, 0),
    lastY: finiteOr(y, GROUND_Y),
    time: 0,
    ribbonNodes: []
  };
  return resetHeroAnim(anim, x, y, facing, heroId);
}

function stepHeroRibbon(anim, hero, subDt) {
  const nodes = anim.ribbonNodes;
  const facing = hero.facing >= 0 ? 1 : -1;
  const anchor = getRibbonAnchor(
    hero.x,
    hero.y,
    facing,
    hero.heroId,
    anim.squashY,
    anim.bobOffset
  );

  if (hasInvalidRibbon(nodes)) {
    resetHeroAnim(anim, hero.x, hero.y, facing, hero.heroId);
    return;
  }

  const jumpDist = Math.hypot(hero.x - anim.lastX, hero.y - anim.lastY);
  if (jumpDist > TELEPORT_DIST) {
    const dx = hero.x - anim.lastX;
    const dy = hero.y - anim.lastY;
    for (let i = 0; i < nodes.length; i++) {
      nodes[i].x += dx;
      nodes[i].y += dy;
      nodes[i].prevX += dx;
      nodes[i].prevY += dy;
    }
  }

  nodes[0].x = anchor.x;
  nodes[0].y = anchor.y;
  nodes[0].prevX = anchor.x;
  nodes[0].prevY = anchor.y;

  const vx = finiteOr(hero.vx, 0);
  const vy = finiteOr(hero.vy, 0);
  const speedRatio = clamp(Math.abs(vx) / 170, 0, 1.4);
  const dtSq = subDt * subDt;
  const damping = 0.84;
  const maxStep = anchor.segLen * 2.5;

  for (let i = 1; i < nodes.length; i++) {
    const n = nodes[i];
    const t = i / (nodes.length - 1);
    let velX = (n.x - n.prevX) * damping;
    let velY = (n.y - n.prevY) * damping;
    const stepMag = Math.hypot(velX, velY);
    if (stepMag > maxStep && stepMag > 1e-6) {
      const s = maxStep / stepMag;
      velX *= s;
      velY *= s;
    }
    n.prevX = n.x;
    n.prevY = n.y;

    const flutterPhase = anim.time * (9 + speedRatio * 7) - i * 1.15;
    const breezeX = -facing * (65 + speedRatio * 240) - vx * 0.65 + Math.cos(flutterPhase) * (24 + speedRatio * 42);
    const breezeY = 58 - speedRatio * 34 - vy * 0.28 + Math.sin(flutterPhase * 1.3) * (34 + speedRatio * 55) * t;

    n.x += velX + breezeX * dtSq;
    n.y += velY + breezeY * dtSq;
  }

  for (let iter = 0; iter < 3; iter++) {
    nodes[0].x = anchor.x;
    nodes[0].y = anchor.y;
    for (let i = 0; i < nodes.length - 1; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (!Number.isFinite(dist) || dist < 1e-5) {
        b.x = a.x - facing * anchor.segLen;
        b.y = a.y + 0.5;
        continue;
      }
      const diff = (dist - anchor.segLen) / dist;
      if (i === 0) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      } else {
        a.x += dx * diff * 0.45;
        a.y += dy * diff * 0.45;
        b.x -= dx * diff * 0.55;
        b.y -= dy * diff * 0.55;
      }
    }
  }

  if (hasInvalidRibbon(nodes)) {
    resetHeroAnim(anim, hero.x, hero.y, facing, hero.heroId);
  }
}

function resolveHeroPose(hero, flail, anim) {
  const hurtTimer = finiteOr(hero.hurtTimer, 0);
  const eatAnim = finiteOr(hero.eatAnim, 0);
  const flailState = flail ? flail.state : 'idle';
  const vx = finiteOr(hero.vx, 0);
  const vy = finiteOr(hero.vy, 0);

  if (hurtTimer > 0 || anim.hurtFlash > 0) return 'hurt';
  if (eatAnim > 0) return 'eat';
  if (flailState === 'spin') return 'spin';
  if (flailState === 'swing' || flailState === 'heavy_release') return 'attack';
  if (!hero.onGround) return vy <= 0 ? 'jump_rise' : 'jump_fall';
  if (Math.abs(vx) > 8) return 'run';
  return 'idle';
}

export function updateHeroAnim(hero, flail, dt) {
  if (!hero) return null;
  const hx = finiteOr(hero.x, 0);
  const hy = finiteOr(hero.y, GROUND_Y);
  const facing = hero.facing >= 0 ? 1 : -1;

  if (!hero.anim) {
    hero.anim = createHeroAnimState(hx, hy, facing, hero.heroId);
  }
  const anim = hero.anim;
  const rawDt = finiteOr(dt, 1 / 60);

  if (rawDt <= 1e-6) {
    if (hasInvalidRibbon(anim.ribbonNodes)) {
      resetHeroAnim(anim, hx, hy, facing, hero.heroId);
    } else {
      const anchor = getRibbonAnchor(hx, hy, facing, hero.heroId, anim.squashY, anim.bobOffset);
      anim.ribbonNodes[0].x = anchor.x;
      anim.ribbonNodes[0].y = anchor.y;
    }
    return anim;
  }

  const subDt = clamp(rawDt, 1e-5, 0.05);
  anim.time += subDt;
  if (anim.hurtFlash > 0) {
    anim.hurtFlash = Math.max(0, anim.hurtFlash - subDt);
  }

  const onGround = Boolean(hero.onGround);
  const vx = finiteOr(hero.vx, 0);
  const vy = finiteOr(hero.vy, 0);
  const eatAnim = finiteOr(hero.eatAnim, 0);
  const hurtTimer = finiteOr(hero.hurtTimer, 0);
  const flailState = flail ? flail.state : 'idle';

  if (anim.wasOnGround && !onGround && vy < -40) {
    anim.squashX = 0.80;
    anim.squashY = 1.24;
    anim.squashVx = -0.35;
    anim.squashVy = 0.55;
  } else if (!anim.wasOnGround && !onGround && vy < -120 && anim.lastAirVy > -90) {
    anim.squashX = 0.84;
    anim.squashY = 1.18;
    anim.squashVx = -0.2;
    anim.squashVy = 0.35;
  } else if (!anim.wasOnGround && onGround) {
    const impact = clamp(anim.lastAirVy / 360, 0.35, 1.15);
    anim.squashX = 1 + 0.28 * impact;
    anim.squashY = 1 - 0.24 * impact;
    anim.squashVx = 0.45 * impact;
    anim.squashVy = -0.45 * impact;
    spawnParticles(
      hx,
      hy,
      Math.round(4 + 4 * impact),
      ['#dfd3bd', '#c9b89e', '#8d7b68'],
      18,
      65,
      45,
      2
    );
  }

  if (anim.prevEatAnim <= 0 && eatAnim > 0) {
    anim.squashX = 1.18;
    anim.squashY = 0.86;
  }

  if (anim.prevHurtTimer <= 0 && hurtTimer > 0) {
    anim.hurtFlash = 0.28;
    anim.hurtDir = -facing;
    anim.squashX = 0.82;
    anim.squashY = 1.18;
    anim.leanAngle = -0.22;
  }

  if (anim.prevFlailState === 'idle' && (flailState === 'swing' || flailState === 'heavy_release')) {
    anim.squashX = 1.12;
    anim.squashY = 0.90;
  }

  const pose = resolveHeroPose(hero, flail, anim);
  anim.pose = pose;

  const stiffness = 210;
  const damping = 18;
  const ax = stiffness * (1 - anim.squashX) - damping * anim.squashVx;
  const ay = stiffness * (1 - anim.squashY) - damping * anim.squashVy;
  anim.squashVx += ax * subDt;
  anim.squashVy += ay * subDt;
  anim.squashX = clamp(anim.squashX + anim.squashVx * subDt, 0.65, 1.45);
  anim.squashY = clamp(anim.squashY + anim.squashVy * subDt, 0.65, 1.45);

  if (pose === 'run' || ((pose === 'attack' || pose === 'spin') && onGround && Math.abs(vx) > 12)) {
    anim.stridePhase += (Math.max(45, Math.abs(vx)) / 145) * 14 * subDt;
    const cycle = Math.floor(anim.stridePhase / Math.PI);
    if (cycle !== anim.stepCycleIndex) {
      anim.stepCycleIndex = cycle;
      spawnParticles(hx - facing * 6, hy - 1, 2, ['#c9b89e', '#8d7b68'], 10, 32, -20, 2);
    }
    anim.bobOffset = Math.abs(Math.sin(anim.stridePhase)) * 3.0;
  } else if (pose === 'idle') {
    anim.bobOffset = Math.sin(anim.time * 4.2) * 0.8;
  } else if (pose === 'eat') {
    anim.bobOffset = Math.abs(Math.sin(anim.time * 24)) * 1.8;
  } else {
    anim.bobOffset = 0;
  }

  let targetLean = 0;
  if (pose === 'hurt') {
    targetLean = -0.22;
  } else if (pose === 'spin') {
    targetLean = 0.1 + Math.sin(anim.time * 22) * 0.05;
  } else if (pose === 'attack') {
    targetLean = flail && flail.state === 'heavy_release' && flail.timer > 0.14 ? -0.06 : 0.17;
  } else if (pose === 'jump_rise') {
    targetLean = 0.08;
  } else if (pose === 'jump_fall') {
    targetLean = -0.06;
  } else if (pose === 'run') {
    targetLean = clamp(Math.abs(vx) / 200, 0, 1) * 0.15;
  }
  anim.leanAngle += (targetLean - anim.leanAngle) * Math.min(1, 16 * subDt);

  stepHeroRibbon(anim, hero, subDt);

  anim.wasOnGround = onGround;
  anim.lastAirVy = onGround ? 0 : vy;
  anim.prevEatAnim = eatAnim;
  anim.prevHurtTimer = hurtTimer;
  anim.prevFlailState = flailState;
  anim.lastX = hx;
  anim.lastY = hy;

  return anim;
}

export function createVehicleAnimState(type = 'trishaw_slug') {
  return {
    type,
    suspensionY: 0,
    suspensionV: 0,
    pitchAngle: 0,
    pitchV: 0,
    wheelAngle: 0,
    stridePhase: 0,
    stepCycleIndex: 0,
    recoilOffset: 0,
    exhaustTimer: 0,
    casingTimer: 0,
    riderBobY: 0,
    riderBobV: 0,
    lastVx: 0,
    wasOnGround: true,
    lastAirVy: 0,
    time: 0
  };
}

export function triggerVehicleMountImpulse(v) {
  if (!v) return;
  if (!v.anim) v.anim = createVehicleAnimState(v.type);
  v.anim.suspensionV += 72;
  v.anim.riderBobV += 44;
  v.anim.pitchV += 0.55;
}

export function triggerVehicleJumpImpulse(v) {
  if (!v) return;
  if (!v.anim) v.anim = createVehicleAnimState(v.type);
  v.anim.suspensionV -= 48;
  v.anim.pitchV -= 0.85;
}

export function triggerVehicleRecoilImpulse(v, strength = 1) {
  if (!v) return;
  if (!v.anim) v.anim = createVehicleAnimState(v.type);
  const s = clamp(finiteOr(strength, 1), 0.3, 2.2);
  v.anim.recoilOffset = clamp(v.anim.recoilOffset - 3.8 * s, -6.5, 0);
  v.anim.suspensionV += 24 * s;
  v.anim.pitchV -= 0.35 * s;
  v.anim.riderBobV += 18 * s;
  v.anim.casingTimer = Math.max(v.anim.casingTimer, 0.085);
}

export function updateVehicleAnim(v, dt) {
  if (!v) return null;
  if (!v.anim) {
    v.anim = createVehicleAnimState(v.type);
  }
  const anim = v.anim;
  const rawDt = finiteOr(dt, 1 / 60);
  if (rawDt <= 1e-6) return anim;

  const subDt = clamp(rawDt, 1e-5, 0.05);
  anim.time += subDt;

  const vx = finiteOr(v.vx, 0);
  const vy = finiteOr(v.vy, 0);
  const facing = (v.facing || 1) >= 0 ? 1 : -1;
  const onGround = Boolean(v.onGround);
  const isMech = v.type === 'wok_mech';

  if (!anim.wasOnGround && onGround) {
    const impact = clamp(anim.lastAirVy / 320, 0.35, 1.25);
    anim.suspensionV += 115 * impact;
    anim.pitchV += 1.4 * impact;
    anim.riderBobV += 42 * impact;
    spawnParticles(
      v.x,
      v.y,
      Math.round(5 + 4 * impact),
      ['#dfd3bd', '#c9b89e', '#8d7b68'],
      20,
      75,
      50,
      2
    );
  }

  anim.wheelAngle += (vx * subDt) / 9;

  if (isMech && onGround && Math.abs(vx) > 8) {
    anim.stridePhase += (Math.abs(vx) / 110) * 10 * subDt;
    const cycle = Math.floor(anim.stridePhase / Math.PI);
    if (cycle !== anim.stepCycleIndex) {
      anim.stepCycleIndex = cycle;
      anim.suspensionV += 28;
      spawnParticles(v.x - facing * 4, v.y - 1, 3, ['#c9b89e', '#8d7b68'], 12, 40, -15, 2);
    }
  }

  const moving = Math.abs(vx) > 8;
  const stiffness = isMech ? 185 : 220;
  const damping = isMech ? 16 : 15;
  let driveAccel = 0;
  if (v.rider) {
    if (onGround && moving) {
      driveAccel = Math.sin(isMech ? anim.stridePhase * 2 : anim.wheelAngle * 2) * 26;
    } else {
      driveAccel = Math.sin(anim.time * (isMech ? 16 : 30)) * 7;
    }
  }

  const suspAccel = -stiffness * anim.suspensionY - damping * anim.suspensionV + driveAccel;
  anim.suspensionV += suspAccel * subDt;
  anim.suspensionY = clamp(anim.suspensionY + anim.suspensionV * subDt, -5.5, 6.5);

  const localVx = vx * facing;
  const accelLocal = ((vx - anim.lastVx) / subDt) * facing;
  const targetPitch = onGround
    ? clamp(-accelLocal / 2400, -0.075, 0.075) - clamp(localVx / 180, -1, 1) * 0.025
    : clamp(vy / 320, -1, 1) * 0.09;

  const pitchAccel = (targetPitch - anim.pitchAngle) * 145 - anim.pitchV * 14;
  anim.pitchV += pitchAccel * subDt;
  anim.pitchAngle = clamp(anim.pitchAngle + anim.pitchV * subDt, -0.22, 0.22);

  anim.recoilOffset += (0 - anim.recoilOffset) * Math.min(1, 18 * subDt);
  if (Math.abs(anim.recoilOffset) < 0.02) anim.recoilOffset = 0;

  if (anim.casingTimer > 0) {
    anim.casingTimer = Math.max(0, anim.casingTimer - subDt);
  }

  const riderAccel = -260 * anim.riderBobY - 14 * anim.riderBobV - anim.suspensionV * 0.45;
  anim.riderBobV += riderAccel * subDt;
  anim.riderBobY = clamp(anim.riderBobY + anim.riderBobV * subDt, -5, 5);

  if (v.rider && !v.ejecting) {
    anim.exhaustTimer -= subDt;
    if (anim.exhaustTimer <= 0) {
      const fastPuff = moving || !onGround;
      anim.exhaustTimer = fastPuff ? 0.095 : 0.26;
      const exX = v.x - facing * (isMech ? 18 : 26);
      const exY = v.y - (isMech ? 44 : 12) + anim.suspensionY;
      const cols = isMech && !onGround
        ? ['#ffbe0b', '#ff9f1c', '#6c757d']
        : ['#adb5bd', '#6c757d', '#495057'];
      spawnParticles(exX, exY, fastPuff ? 2 : 1, cols, 12, 36, -55, 2);
    }
  }

  anim.lastVx = vx;
  anim.wasOnGround = onGround;
  anim.lastAirVy = onGround ? 0 : vy;
  return anim;
}
