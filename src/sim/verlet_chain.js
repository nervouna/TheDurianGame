import { GRAVITY } from '../core/state.js';
import { GROUND_Y } from '../world.js';

const DEFAULT_NODE_COUNT = 7;
const DEFAULT_SEGMENT_LEN = 10;
const DEFAULT_ITERATIONS = 6;
const TRAIL_MAX = 10;
const SMEAR_SPEED_THRESHOLD = 165;
const TELEPORT_THRESHOLD = 42;
const MAX_NODE_SPEED = 2600;
const MAX_LINK_STRETCH_RATIO = 1.35;

function finiteOr(value, fallback) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function normalizeAction(action) {
  if (action === 'swing' || action === 'spin' || action === 'slam') {
    return action;
  }
  if (action === 'heavy_release') {
    return 'slam';
  }
  return 'idle';
}

function hasInvalidNode(nodes) {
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

function shiftAllNodes(nodes, dx, dy) {
  for (let i = 0; i < nodes.length; i++) {
    nodes[i].x += dx;
    nodes[i].y += dy;
    nodes[i].prevX += dx;
    nodes[i].prevY += dy;
  }
}

function updateTipTrail(chain, tip, ax, ay, action, fallbackAngle) {
  const angle = Math.hypot(tip.x - ax, tip.y - ay) > 1
    ? Math.atan2(tip.y - ay, tip.x - ax)
    : finiteOr(fallbackAngle, 0);

  const shouldRecord =
    chain.tipSpeed >= SMEAR_SPEED_THRESHOLD &&
    (action !== 'idle' || chain.tipSpeed >= 220);

  if (shouldRecord) {
    chain.trail.push({
      x: tip.x,
      y: tip.y,
      speed: chain.tipSpeed,
      angle
    });
    while (chain.trail.length > TRAIL_MAX) {
      chain.trail.shift();
    }
  } else if (chain.trail.length > 0) {
    chain.trail.shift();
  }
}

export function createVerletChain(
  anchorX,
  anchorY,
  nodeCount = DEFAULT_NODE_COUNT,
  segmentLen = DEFAULT_SEGMENT_LEN
) {
  const count = Math.max(2, Math.floor(finiteOr(nodeCount, DEFAULT_NODE_COUNT)));
  const segLen = clamp(finiteOr(segmentLen, DEFAULT_SEGMENT_LEN), 2, 40);
  const nodes = Array.from({ length: count }, () => ({
    x: 0,
    y: 0,
    prevX: 0,
    prevY: 0
  }));

  const chain = {
    nodes,
    nodeCount: count,
    segmentLen: segLen,
    trail: [],
    tension: 0,
    tipSpeed: 0,
    slamBounce: 0,
    justBounced: false
  };

  return resetVerletChain(chain, anchorX, anchorY, 1);
}

export function resetVerletChain(chain, anchorX, anchorY, facing = 1) {
  if (!chain || !Array.isArray(chain.nodes) || chain.nodes.length === 0) {
    return chain;
  }

  const ax = finiteOr(anchorX, 0);
  const ay = finiteOr(anchorY, 0);
  const dir = facing >= 0 ? 1 : -1;
  const segLen = clamp(finiteOr(chain.segmentLen, DEFAULT_SEGMENT_LEN), 2, 40);
  const floorY = GROUND_Y - 10;

  let curX = ax;
  let curY = Math.min(floorY, ay);
  const stepDirX = -dir * 0.62;
  const stepDirY = 0.7846;

  for (let i = 0; i < chain.nodes.length; i++) {
    if (i > 0) {
      curX += stepDirX * segLen;
      curY = Math.min(floorY, curY + stepDirY * segLen);
    }
    const node = chain.nodes[i];
    node.x = curX;
    node.y = curY;
    node.prevX = curX;
    node.prevY = curY;
  }

  chain.trail.length = 0;
  chain.tension = 0;
  chain.tipSpeed = 0;
  chain.slamBounce = 0;
  chain.justBounced = false;
  return chain;
}

export function stepVerletChain(chain, params = {}) {
  if (!chain || !Array.isArray(chain.nodes) || chain.nodes.length < 2) {
    return chain;
  }

  const nodes = chain.nodes;
  const count = nodes.length;
  const lastIdx = count - 1;
  const facing = finiteOr(params.facing, 1) >= 0 ? 1 : -1;
  const ax = finiteOr(params.anchorX, nodes[0].x);
  const ay = finiteOr(params.anchorY, nodes[0].y);
  const rawDt = finiteOr(params.dt, 1 / 60);

  if (hasInvalidNode(nodes)) {
    resetVerletChain(chain, ax, ay, facing);
  }

  if (rawDt <= 1e-6) {
    nodes[0].x = ax;
    nodes[0].y = ay;
    nodes[0].prevX = ax;
    nodes[0].prevY = ay;
    chain.justBounced = false;
    return chain;
  }

  const dt = clamp(rawDt, 1e-5, 0.05);
  const dtSq = dt * dt;
  const action = normalizeAction(params.action);
  const floorY = Math.min(GROUND_Y - 10, finiteOr(params.floorY, GROUND_Y - 10));
  const totalLen = finiteOr(params.totalLen, 0);
  const requestedSegLen = params.segmentLen !== undefined
    ? finiteOr(params.segmentLen, chain.segmentLen)
    : totalLen > 0
      ? totalLen / lastIdx
      : chain.segmentLen;
  const segLen = clamp(requestedSegLen, 4, 32);
  chain.segmentLen = segLen;
  const maxChainLen = segLen * lastIdx;

  const anchorJump = Math.hypot(ax - nodes[0].x, ay - nodes[0].y);
  if (anchorJump > TELEPORT_THRESHOLD) {
    shiftAllNodes(nodes, ax - nodes[0].x, ay - nodes[0].y);
    chain.trail.length = 0;
    chain.slamBounce = 0;
    chain.justBounced = false;
  }

  const startTipX = nodes[lastIdx].x;
  const startTipY = nodes[lastIdx].y;
  const maxStepDisp = Math.max(24, segLen * 4.5) * (dt * 60);
  const maxStepClamped = Math.min(MAX_NODE_SPEED * dt, maxStepDisp);

  const time = finiteOr(params.time, 0);
  const angle = finiteOr(params.angle, facing > 0 ? 0 : Math.PI);
  const angularVel = finiteOr(params.angularVel, 0);
  const overheat = Boolean(params.overheat);

  const defaultTargetX = action === 'idle'
    ? ax - facing * Math.min(24, maxChainLen * 0.42)
    : ax + Math.cos(angle) * maxChainLen * 0.9;
  const defaultTargetY = action === 'idle'
    ? Math.min(floorY, ay + Math.min(14, maxChainLen * 0.34))
    : ay + Math.sin(angle) * maxChainLen * 0.95;
  const targetX = finiteOr(params.targetX, defaultTargetX);
  const targetY = finiteOr(params.targetY, defaultTargetY);

  const damping = action === 'idle' ? 0.86 : action === 'spin' ? 0.92 : 0.84;
  const gravityAccel = action === 'spin'
    ? GRAVITY * 0.12
    : action === 'idle'
      ? GRAVITY * 0.9
      : GRAVITY * 0.25;

  const tipDriveAlpha = action === 'idle'
    ? 1 - Math.exp(-8.5 * dt)
    : action === 'spin'
      ? 1 - Math.exp(-28 * dt)
      : action === 'slam'
        ? 1 - Math.exp(-44 * dt)
        : 1 - Math.exp(-44 * dt);

  nodes[0].x = ax;
  nodes[0].y = ay;
  nodes[0].prevX = ax;
  nodes[0].prevY = ay;

  for (let i = 1; i < count; i++) {
    const node = nodes[i];
    const t = i / lastIdx;

    let vx = (node.x - node.prevX) * damping;
    let vy = (node.y - node.prevY) * damping;
    const speedStep = Math.hypot(vx, vy);
    if (speedStep > maxStepClamped && speedStep > 1e-6) {
      const s = maxStepClamped / speedStep;
      vx *= s;
      vy *= s;
    }

    node.prevX = node.x;
    node.prevY = node.y;

    let axNode = 0;
    let ayNode = gravityAccel;

    if (action === 'idle') {
      const swayX = Math.sin(time * 3.4 + t * 1.4) * 3.5 * t;
      const swayY = Math.cos(time * 2.6 + t) * 1.5 * t;
      const goalX = ax + (targetX - ax) * t + swayX;
      const goalY = Math.min(floorY, ay + (targetY - ay) * t + swayY);
      axNode += (goalX - node.x) * (18 + 26 * t);
      ayNode += (goalY - node.y) * (18 + 26 * t);
    } else if (action === 'spin') {
      const rx = node.x - ax;
      const ry = node.y - ay;
      const rDist = Math.hypot(rx, ry);
      const radialX = rDist > 1e-4 ? rx / rDist : Math.cos(angle);
      const radialY = rDist > 1e-4 ? ry / rDist : Math.sin(angle);
      const spinSign = angularVel !== 0 ? Math.sign(angularVel) : facing;
      const tangentX = -radialY * spinSign;
      const tangentY = radialX * spinSign;
      const omegaMag = Math.abs(angularVel) > 0.1 ? Math.abs(angularVel) : 18;
      const centrifugal = omegaMag * omegaMag * (segLen * i * 0.25);

      axNode += radialX * centrifugal + tangentX * omegaMag * 32 * t;
      ayNode += radialY * centrifugal + tangentY * omegaMag * 32 * t;
    }

    node.x += vx + axNode * dtSq;
    node.y += vy + ayNode * dtSq;

    if (i === lastIdx) {
      node.x += (targetX - node.x) * tipDriveAlpha;
      node.y += (targetY - node.y) * tipDriveAlpha;
    } else if (action !== 'idle') {
      const innerScale = action === 'spin' ? 0.18 * t : 0.12 * t;
      const curveGoalX = ax + (targetX - ax) * t;
      const curveGoalY = ay + (targetY - ay) * t;
      node.x += (curveGoalX - node.x) * tipDriveAlpha * innerScale;
      node.y += (curveGoalY - node.y) * tipDriveAlpha * innerScale;
    }
  }

  chain.justBounced = false;
  chain.slamBounce = Math.max(0, chain.slamBounce - dt * 3.5);

  const tipBeforeFloor = nodes[lastIdx];
  const tipIncomingVy = (tipBeforeFloor.y - tipBeforeFloor.prevY) / dt;
  const hitFloor = tipBeforeFloor.y > floorY;

  const iterations = clamp(Math.round(finiteOr(params.iterations, DEFAULT_ITERATIONS)), 4, 8);
  for (let iter = 0; iter < iterations; iter++) {
    nodes[0].x = ax;
    nodes[0].y = ay;

    for (let i = 0; i < lastIdx; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);

      if (!Number.isFinite(dist) || dist < 1e-5) {
        if (i === 0) {
          b.x = ax - facing * segLen * 0.5;
          b.y = Math.min(floorY, ay + segLen * 0.866);
        } else {
          b.x = a.x - facing * segLen * 0.5;
          b.y = Math.min(floorY, a.y + segLen * 0.866);
        }
        continue;
      }

      const diff = (dist - segLen) / dist;
      if (i === 0) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      } else {
        a.x += dx * diff * 0.5;
        a.y += dy * diff * 0.5;
        b.x -= dx * diff * 0.5;
        b.y -= dy * diff * 0.5;
      }
    }

    for (let i = 1; i < count; i++) {
      if (nodes[i].y > floorY) {
        nodes[i].y = floorY;
      }
    }
  }

  nodes[0].x = ax;
  nodes[0].y = ay;

  for (let i = 0; i < lastIdx; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    const maxAllowed = segLen * MAX_LINK_STRETCH_RATIO;
    if (dist > maxAllowed && dist > 1e-5) {
      const scale = maxAllowed / dist;
      b.x = a.x + dx * scale;
      b.y = Math.min(floorY, a.y + dy * scale);
    }
    if (b.y > floorY) {
      b.y = floorY;
    }
  }

  const tip = nodes[lastIdx];
  if ((hitFloor || tip.y >= floorY - 0.25) && tipIncomingVy > 85 && action !== 'idle') {
    const restitution = action === 'slam' ? 0.52 : 0.34;
    tip.y = floorY;
    tip.prevY = tip.y + Math.min(maxStepClamped, tipIncomingVy * dt * restitution);
    const slideVx = clamp(tip.x - tip.prevX, -maxStepClamped, maxStepClamped);
    tip.prevX = tip.x - slideVx * 0.72;
    chain.justBounced = true;
    chain.slamBounce = Math.max(chain.slamBounce, clamp(tipIncomingVy / 400, 0.35, 1.0));
  }

  for (let i = 1; i < count; i++) {
    const node = nodes[i];
    const stepX = node.x - node.prevX;
    const stepY = node.y - node.prevY;
    const stepMag = Math.hypot(stepX, stepY);
    if (!Number.isFinite(stepMag)) {
      resetVerletChain(chain, ax, ay, facing);
      return chain;
    }
    if (stepMag > maxStepClamped && stepMag > 1e-6) {
      const clampScale = maxStepClamped / stepMag;
      node.prevX = node.x - stepX * clampScale;
      node.prevY = node.y - stepY * clampScale;
    }
  }

  const rawTipSpeed = Math.hypot(tip.x - startTipX, tip.y - startTipY) / dt;
  chain.tipSpeed = Number.isFinite(rawTipSpeed) ? Math.min(MAX_NODE_SPEED, rawTipSpeed) : 0;

  const endToEnd = Math.hypot(tip.x - ax, tip.y - ay);
  const extRatio = clamp((endToEnd / Math.max(1, maxChainLen) - 0.52) / 0.48, 0, 1);
  const speedRatio = clamp((chain.tipSpeed - 120) / 520, 0, 1);
  const activeWeight = action === 'idle' ? 0.14 : 1.0;
  const spinBonus = action === 'spin' ? 0.22 : 0;
  const heatBonus = overheat ? 0.12 : 0;
  const rawTension = clamp(
    extRatio * 0.4 + speedRatio * 0.65 * activeWeight + spinBonus + heatBonus,
    0,
    1
  );
  chain.tension = clamp(
    chain.tension + (rawTension - chain.tension) * Math.min(1, 14 * dt),
    0,
    1
  );

  updateTipTrail(chain, tip, ax, ay, action, angle);

  if (hasInvalidNode(nodes)) {
    resetVerletChain(chain, ax, ay, facing);
  }

  return chain;
}
