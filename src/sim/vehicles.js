import { G, GRAVITY, hasPerk, triggerAchievement, addChromaPulse, addPopup, rng } from '../core/state.js';
import {
  getMouseState,
  COYOTE_TIME,
  JUMP_BUFFER_TIME,
  createJumpBufferState,
  tickJumpBuffer,
  hasBufferedJump,
  canCoyoteJump,
  consumeBufferedJump
} from '../core/input.js';
import { GROUND_Y } from '../world.js';
import { sfx } from '../audio.js';
import {
  spawnDebris,
  spawnParticles,
  spawnShockwave,
  rescuePow,
  resolvePlatformLanding
} from './props.js';
import {
  getBaseDamageBonus,
  triggerExplosion,
  damageEnemy,
  resetHeroFlail
} from './combat.js';
import { fireWokParryBeam, triggerNuclearEject } from './perks.js';
import { isBossType } from './enemies.js';
import {
  resetHeroAnim,
  createVehicleAnimState,
  updateVehicleAnim,
  triggerVehicleMountImpulse,
  triggerVehicleJumpImpulse,
  triggerVehicleRecoilImpulse
} from '../render/animation.js';

export function spawnVehicleEntity(def) {
  const mechMult = hasPerk('slug_mechanic') ? 1.6 : 1.0;
  const baseHp = def.type === 'wok_mech' ? 165 : 125;
  const maxHp = Math.round(baseHp * mechMult);
  return {
    type: def.type,
    x: def.x,
    y: def.y,
    vx: 0,
    vy: 0,
    facing: 1,
    aimAngle: 0,
    onGround: true,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    jumpBuffer: createJumpBufferState(COYOTE_TIME, JUMP_BUFFER_TIME),
    hp: maxHp,
    maxHp,
    fireCd: 0,
    mortarCd: 0,
    muzzleTimer: 0,
    hitFlash: 0,
    rider: null,
    lastRider: null,
    _slugMechApplied: hasPerk('slug_mechanic'),
    _beamCd: 0,
    ejecting: false,
    ejectTimer: 0,
    anim: createVehicleAnimState(def.type)
  };
}

function getFlailForPlayer(p) {
  if (!p) return null;
  return p.playerIndex === 1 ? G.coopFlail : G.flail;
}

export function ejectFromVehicle(p, detonate = true) {
  const v = p.vehicle;
  if (!v) return;
  p.vehicle = null;
  v.rider = null;
  v.lastRider = p;
  p.vy = -275;
  p.onGround = false;
  p.invuln = 1.1;
  if (detonate && hasPerk('slug_mechanic')) {
    p.shield = Math.max(p.shield || 0, 35);
    p.tempShieldTimer = 12.0;
  }
  p.coyoteTimer = 0;
  p.jumpBufferTimer = 0;
  p.jumpBuffer = createJumpBufferState(COYOTE_TIME, JUMP_BUFFER_TIME);
  if (p.anim) {
    resetHeroAnim(p.anim, p.x, p.y, p.facing, p.heroId);
    p.anim.wasOnGround = false;
    p.anim.squashX = 0.80;
    p.anim.squashY = 1.24;
  }
  resetHeroFlail(p, getFlailForPlayer(p));
  triggerVehicleMountImpulse(v);
  sfx.jump();

  if (detonate) {
    v.ejecting = true;
    v.ejectTimer = 0.42;
    v.vx = v.facing * 245;
    addPopup(v.x, v.y - 48, '弃车自爆冲锋!! SLUG EJECT!!', '#ffbe0b', 1.2);
  }
}

export function tryMountOrEjectVehicle(p, mountJust) {
  if (!mountJust) return false;
  if (p.vehicle) {
    ejectFromVehicle(p, true);
    return true;
  }
  for (const v of G.vehicles) {
    if (!v.rider && !v.ejecting && v.hp > 0 && Math.hypot(v.x - p.x, v.y - p.y) < 42) {
      p.vehicle = v;
      v.rider = p;
      triggerVehicleMountImpulse(v);
      resetHeroFlail(p, getFlailForPlayer(p));
      sfx.pickup(v.type === 'wok_mech' ? 'WOK MECH ONLINE!' : 'TRISHAW SLUG READY!');
      triggerAchievement('trishaw_rider');
      addPopup(v.x, v.y - 52, v.type === 'wok_mech' ? '铁锅重装机甲合体!!' : '武装花三轮启动!!', '#ffd166');
      break;
    }
  }
  return false;
}

export function updateMountedVehicle(p, dt, controls) {
  const v = p.vehicle;
  if (!v) return;

  const { moveDir, upHeld, downHeld, jumpJust, attackHeld, subJust, isP2 } = controls;
  const m = getMouseState();

  const vSpeed = v.type === 'wok_mech' ? 148 : 176;
  v.vx = moveDir * vSpeed;
  if (moveDir !== 0) v.facing = moveDir;

  const pivotX = v.x;
  const pivotY = v.y - 30;
  let targetAim = v.facing >= 0 ? 0 : Math.PI;

  if (upHeld || (downHeld && !v.onGround)) {
    const ky = upHeld ? -1 : 1;
    if (moveDir !== 0) {
      targetAim = Math.atan2(ky, moveDir);
    } else {
      targetAim = ky < 0 ? -Math.PI / 2 : Math.PI / 2;
    }
  } else if (downHeld && v.onGround) {
    targetAim = v.facing >= 0 ? 0.22 : Math.PI - 0.22;
  } else if (!isP2 && m.active && (m.leftDown || m.rightJust)) {
    const worldMX = m.x + G.camX;
    const worldMY = m.y;
    targetAim = Math.atan2(worldMY - pivotY, worldMX - pivotX);
    if (moveDir === 0 && Math.abs(Math.cos(targetAim)) > 0.18) {
      v.facing = Math.cos(targetAim) >= 0 ? 1 : -1;
    }
  }

  v.aimAngle = targetAim;

  if (!v.jumpBuffer) {
    v.jumpBuffer = createJumpBufferState(COYOTE_TIME, JUMP_BUFFER_TIME);
  }
  tickJumpBuffer(v.jumpBuffer, v.onGround, jumpJust, dt);

  if (jumpJust && downHeld && v.onGround && v.y < GROUND_Y - 2) {
    v.dropTimer = 0.22;
    v.onGround = false;
    consumeBufferedJump(v.jumpBuffer);
  } else if (hasBufferedJump(v.jumpBuffer) && canCoyoteJump(v.jumpBuffer, v.onGround)) {
    v.vy = v.type === 'wok_mech' ? -320 : -250;
    v.onGround = false;
    consumeBufferedJump(v.jumpBuffer);
    triggerVehicleJumpImpulse(v);
    sfx.jump();
  }

  const wasOnGround = v.onGround;
  const prevVY = v.y;
  v.vy += GRAVITY * dt;
  v.x += v.vx * dt;
  v.y += v.vy * dt;
  let landed = resolvePlatformLanding(v, prevVY, dt);
  if (!landed && v.y >= GROUND_Y) {
    v.y = GROUND_Y;
    v.vy = 0;
    v.onGround = true;
    landed = true;
  } else if (!landed) {
    v.onGround = false;
  }

  if (!wasOnGround && landed && hasBufferedJump(v.jumpBuffer) && !downHeld) {
    v.vy = v.type === 'wok_mech' ? -320 : -250;
    v.onGround = false;
    consumeBufferedJump(v.jumpBuffer);
    triggerVehicleJumpImpulse(v);
    sfx.jump();
  }

  v.coyoteTimer = v.jumpBuffer.coyoteTimer;
  v.jumpBufferTimer = v.jumpBuffer.bufferTimer;

  const minX = Math.max(24, G.camX + 22);
  const maxX = G.levelLength - 28;
  v.x = Math.max(minX, Math.min(maxX, v.x));
  p.x = v.x;
  p.y = v.y;
  p.facing = v.facing;

  const dmgBoost = (hasPerk('slug_mechanic') ? 1.35 : 1.0) * getBaseDamageBonus();
  if (v.fireCd > 0) v.fireCd -= dt;
  if (v.mortarCd > 0) v.mortarCd -= dt;
  if (v.muzzleTimer > 0) v.muzzleTimer -= dt;
  if (v._beamCd > 0) v._beamCd -= dt;

  const cosA = Math.cos(v.aimAngle);
  const sinA = Math.sin(v.aimAngle);
  const muzzleX = v.x + cosA * 28;
  const muzzleY = (v.y - 30) + sinA * 28;

  if (attackHeld && v.fireCd <= 0) {
    v.fireCd = v.type === 'wok_mech' ? 0.12 : 0.088;
    v.muzzleTimer = 0.065;
    triggerVehicleRecoilImpulse(v, v.type === 'wok_mech' ? 1.15 : 0.9);
    sfx.gatling();
    if (v.type === 'trishaw_slug') {
      spawnDebris(v.x - v.facing * 6, v.y - 32, 'shell_brass', 1);
      const jitter = (rng() - 0.5) * 0.08;
      const shotA = v.aimAngle + jitter;
      G.friendlyProjectiles.push({
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(shotA) * 430,
        vy: Math.sin(shotA) * 430,
        r: 3.5,
        dmg: 15 * dmgBoost,
        color: '#fde047',
        life: 1.05
      });
    } else {
      spawnParticles(muzzleX - cosA * 10, muzzleY - sinA * 10, 2, ['#ffbe0b', '#fb5607', '#fff3b0'], 30, 95, 130, 2);
      const jitter = (rng() - 0.5) * 0.14;
      const shotA = v.aimAngle + jitter;
      G.friendlyProjectiles.push({
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(shotA) * 355,
        vy: Math.sin(shotA) * 355,
        r: 6,
        dmg: 22 * dmgBoost,
        color: '#ff9f1c',
        fire: true,
        life: 0.72
      });
      for (const b of G.bullets) {
        if (b.fromEnemy && Math.hypot(b.x - muzzleX, b.y - muzzleY) < 38) {
          b.fromEnemy = false;
          b.deflected = true;
          b.vx = cosA * 350;
          b.vy = sinA * 350;
          b.color = '#ffd166';
          sfx.deflect();
          addChromaPulse(0.35);
          spawnShockwave(b.x, b.y, 52, 0.22, '#ffd166', 0.4);
          if (hasPerk('triple_deflect') && !(v._beamCd > 0)) {
            fireWokParryBeam(p, b.y, p.facing >= 0 ? 1 : -1);
            v._beamCd = 0.08;
          }
        }
      }
    }
  }

  if (subJust && v.mortarCd <= 0) {
    v.mortarCd = 0.82;
    triggerVehicleRecoilImpulse(v, 1.5);
    spawnParticles(v.x - v.facing * 8, v.y - 38, 5, ['#adb5bd', '#ffbe0b', '#ffffff'], 25, 95, -40, 2);
    sfx.mortarLaunch();
    const isAntiAir = sinA < -0.35;
    G.bombs.push({
      kind: 'mortar',
      antiAir: isAntiAir,
      x: muzzleX,
      y: muzzleY - 4,
      vx: cosA * (isAntiAir ? 320 : 265) + v.vx * 0.25,
      vy: isAntiAir ? sinA * 340 : Math.min(-185, sinA * 260 - 150),
      rot: 0
    });
  }

  for (const pow of G.pows) {
    if (pow.state === 'tied' && Math.hypot(pow.x - v.x, pow.y - v.y) < 34) {
      rescuePow(pow);
    }
  }
  if (Math.abs(v.vx) > 40) {
    for (const e of G.enemies) {
      if (!isBossType(e.type) && e.type !== 'crab_mech' && Math.hypot(e.x - v.x, e.y - v.y) < 30) {
        damageEnemy(e, 38 * dt * 12, v.facing, true);
      }
    }
  }
}

export function updateVehicles(dt) {
  for (let i = G.vehicles.length - 1; i >= 0; i--) {
    const v = G.vehicles[i];
    if (v.hitFlash > 0) v.hitFlash -= dt;
    updateVehicleAnim(v, dt);
    if (v.ejecting) {
      v.x += v.vx * dt;
      v.ejectTimer -= dt;
      spawnParticles(v.x, v.y - 20, 2, ['#ff9f1c', '#495057'], 20, 70, -60, 3);
      if (v.ejectTimer <= 0) {
        if (hasPerk('slug_mechanic')) {
          triggerNuclearEject(v, v.lastRider || G.hero);
        } else {
          triggerExplosion(v.x, v.y, 96, 115);
        }
        G.vehicles.splice(i, 1);
      }
    }
  }
}
