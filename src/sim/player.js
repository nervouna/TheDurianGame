import { G, W, GRAVITY, hasPerk, addPopup } from '../core/state.js';
import {
  isKeyDown,
  wasJustPressed,
  getMouseState,
  COYOTE_TIME,
  JUMP_BUFFER_TIME,
  createJumpBufferState,
  tickJumpBuffer,
  hasBufferedJump,
  canCoyoteJump,
  consumeBufferedJump
} from '../core/input.js';
import { updateCamera } from '../core/loop.js';
import { GROUND_Y } from '../world.js';
import { HEROES, DIFFICULTIES } from '../progression.js';
import { sfx } from '../audio.js';
import {
  spawnParticles,
  resolvePlatformLanding,
  updatePows,
  updatePickups
} from './props.js';
import { updateCables } from './cables.js';
import {
  spawnBioGasCloud,
  spawnFirePool,
  triggerChainLightning,
  cycleDurianVariety,
  eatDurianHeal,
  throwHeroSubWeapon,
  resetHeroFlail,
  updateHeroFlail,
  updateCombatHazards,
  updateBullets
} from './combat.js';
import { createVerletChain } from './verlet_chain.js';
import {
  createHeroAnimState,
  resetHeroAnim,
  updateHeroAnim
} from './animation_state.js';
import {
  tryMountOrEjectVehicle,
  updateMountedVehicle,
  updateVehicles
} from './vehicles.js';
import {
  updateCampaignWaves,
  checkEndlessWaveClear,
  updateEnemies
} from './enemies.js';
import { updateBossIntro, updateBossFinisher } from './bosses.js';
import { openKopitiamShop, loadEndlessWave } from './menus.js';
import { syncOrbitals, updatePerkSystems } from './perks.js';

export function createHeroEntity(heroId, x, playerIndex = 0) {
  const def = HEROES.find((h) => h.id === heroId) || HEROES[0];
  const vitLv = G.save.upgrades.vitality || 0;
  const ammoLv = G.save.upgrades.starting_ammo || 0;
  const rationLv = G.save.upgrades.ration_pouch || 0;
  const diff = DIFFICULTIES[G.difficultyIdx] || DIFFICULTIES[1];

  const maxHp = def.hp + vitLv * 12;
  const startSpecial = 12 + ammoLv * 5;
  const bonusRation = diff.id === 'casual' ? 2 : 0;

  return {
    playerIndex,
    heroId: def.id,
    x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: true,
    jumpsLeft: def.maxJumps,
    maxJumps: def.maxJumps,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    jumpBuffer: createJumpBufferState(COYOTE_TIME, JUMP_BUFFER_TIME),
    dropTimer: 0,
    stepDustTimer: 0,
    hp: maxHp,
    maxHp,
    shield: 0,
    invuln: 0,
    heat: 0,
    overheatTimer: 0,
    burpTimer: 0,
    eatAnim: 0,
    hurtTimer: 0,
    swingCount: 0,
    vehicle: null,
    anim: createHeroAnimState(x, GROUND_Y, 1, def.id),
    durianType: 'kampung',
    ammo: {
      kampung: Infinity,
      musang: startSpecial,
      bio: startSpecial,
      redprawn: startSpecial,
      blackthorn: 8 + ammoLv * 4,
      bamboo: 8 + ammoLv * 4
    },
    bioBombs: 5 + rationLv,
    pulpRations: 3 + rationLv + bonusRation
  };
}

export function createFlailFor(h) {
  const facing = h && h.facing ? (h.facing >= 0 ? 1 : -1) : 1;
  const handOffsetX = facing * 8;
  const anchorX = (h ? h.x : 0) + handOffsetX;
  const anchorY = (h ? h.y : GROUND_Y) - 24;
  const chain = createVerletChain(anchorX, anchorY, 7, 10);
  const tip = chain.nodes[chain.nodes.length - 1];

  return {
    x: tip.x,
    y: tip.y,
    vx: 0,
    vy: 0,
    state: 'idle',
    timer: 0,
    spinTime: 0,
    spinSoundTick: 0,
    aimAngle: 0,
    angle: 0,
    radius: 9,
    speed: 0,
    handOffsetX,
    hitSet: new Set(),
    chain,
    trail: chain.trail
  };
}

export function prepareHeroForStage(h, f, spawnX) {
  if (!h) return;
  h.x = spawnX;
  h.y = GROUND_Y;
  h.vx = 0;
  h.vy = 0;
  h.onGround = true;
  h.jumpsLeft = h.maxJumps;
  h.coyoteTimer = 0;
  h.jumpBufferTimer = 0;
  h.jumpBuffer = createJumpBufferState(COYOTE_TIME, JUMP_BUFFER_TIME);
  h.vehicle = null;
  h.invuln = 1.0;
  h.eatAnim = 0;
  h.hurtTimer = 0;
  h.tempShieldTimer = 0;
  if (h.hp <= 0) h.hp = Math.round(h.maxHp * 0.6);
  if (hasPerk('nyonya_shield')) h.shield = 30;
  if (hasPerk('thermobaric_master')) h.bioBombs += 2;
  if (!h.anim) {
    h.anim = createHeroAnimState(spawnX, GROUND_Y, h.facing || 1, h.heroId);
  } else {
    resetHeroAnim(h.anim, spawnX, GROUND_Y, h.facing || 1, h.heroId);
  }
  resetHeroFlail(h, f);
  syncOrbitals();
}

function readPlayerControls(p) {
  const isP2 = p.playerIndex === 1;
  const m = getMouseState();

  if (!isP2) {
    let moveDir = 0;
    if (isKeyDown('KeyA') || (!G.coopEnabled && isKeyDown('ArrowLeft'))) moveDir -= 1;
    if (isKeyDown('KeyD') || (!G.coopEnabled && isKeyDown('ArrowRight'))) moveDir += 1;

    if (wasJustPressed('Digit1')) cycleDurianVariety(p, 'kampung');
    if (wasJustPressed('Digit2')) cycleDurianVariety(p, 'musang');
    if (wasJustPressed('Digit3')) cycleDurianVariety(p, 'bio');
    if (wasJustPressed('Digit4')) cycleDurianVariety(p, 'redprawn');
    if (wasJustPressed('Digit5')) cycleDurianVariety(p, 'blackthorn');
    if (wasJustPressed('Digit6')) cycleDurianVariety(p, 'bamboo');
    if (wasJustPressed('KeyQ')) cycleDurianVariety(p, null, 1);
    if (wasJustPressed('KeyE')) cycleDurianVariety(p, null, -1);

    return {
      isP2: false,
      moveDir,
      upHeld: isKeyDown('KeyW') || (!G.coopEnabled && isKeyDown('ArrowUp')),
      downHeld: isKeyDown('KeyS') || (!G.coopEnabled && isKeyDown('ArrowDown')),
      jumpJust: wasJustPressed('KeyK') || wasJustPressed('Space'),
      attackJust: wasJustPressed('KeyJ') || m.leftJust,
      attackHeld: isKeyDown('KeyJ') || m.leftDown,
      subJust: wasJustPressed('KeyU') || m.rightJust,
      eatJust: wasJustPressed('KeyL'),
      mountJust: wasJustPressed('KeyF')
    };
  }

  let moveDir = 0;
  if (isKeyDown('ArrowLeft')) moveDir -= 1;
  if (isKeyDown('ArrowRight')) moveDir += 1;

  if (wasJustPressed('Numpad4')) cycleDurianVariety(p, 'kampung');
  if (wasJustPressed('Numpad5')) cycleDurianVariety(p, 'musang');
  if (wasJustPressed('Numpad6')) cycleDurianVariety(p, 'bio');
  if (wasJustPressed('Numpad7')) cycleDurianVariety(p, 'redprawn');
  if (wasJustPressed('Numpad8')) cycleDurianVariety(p, 'blackthorn');
  if (wasJustPressed('Numpad9')) cycleDurianVariety(p, 'bamboo');
  if (wasJustPressed('NumpadAdd') || wasJustPressed('BracketRight')) cycleDurianVariety(p, null, 1);
  if (wasJustPressed('NumpadSubtract') || wasJustPressed('BracketLeft')) cycleDurianVariety(p, null, -1);

  return {
    isP2: true,
    moveDir,
    upHeld: isKeyDown('ArrowUp'),
    downHeld: isKeyDown('ArrowDown'),
    jumpJust: wasJustPressed('Numpad2') || wasJustPressed('Slash'),
    attackJust: wasJustPressed('Numpad1') || wasJustPressed('Period'),
    attackHeld: isKeyDown('Numpad1') || isKeyDown('Period'),
    subJust: wasJustPressed('Numpad3') || wasJustPressed('Comma'),
    eatJust: wasJustPressed('Numpad0'),
    mountJust: wasJustPressed('Enter')
  };
}

function executeHeroJump(p, isAirJump) {
  const jumpPow = (hasPerk('kopi_rush') ? -306 : -284) * (isAirJump ? 0.92 : 1);
  p.vy = jumpPow;
  if (isAirJump) {
    spawnParticles(p.x, p.y - 6, 8, ['#72efdd', '#ffd166'], 25, 80, 60, 2);
    addPopup(p.x, p.y - 24, '二段跳!', '#72efdd', 0.85);
  }
  p.onGround = false;
  p.jumpsLeft = Math.max(0, (p.jumpsLeft || 1) - 1);
  consumeBufferedJump(p.jumpBuffer);
  sfx.jump();
  spawnParticles(p.x, p.y, 5, ['#dfd3bd', '#8d7b68'], 15, 50, -10, 2);
}

export function updateSinglePlayer(p, f, dt) {
  if (!p || p.hp <= 0) return;
  const hDef = HEROES.find((h) => h.id === p.heroId) || HEROES[0];
  const controls = readPlayerControls(p);

  if (p.invuln > 0) p.invuln -= dt;
  if (p.eatAnim > 0) p.eatAnim = Math.max(0, p.eatAnim - dt);
  if (p.hurtTimer > 0) p.hurtTimer = Math.max(0, p.hurtTimer - dt);
  if (p.tempShieldTimer > 0) {
    p.tempShieldTimer = Math.max(0, p.tempShieldTimer - dt);
    if (p.tempShieldTimer === 0 && p.shield > 0) {
      const floor = hasPerk('nyonya_shield') ? 30 : 0;
      if (p.shield > floor) p.shield = floor;
    }
  }

  if (tryMountOrEjectVehicle(p, controls.mountJust)) {
    return;
  }

  if (p.vehicle) {
    updateMountedVehicle(p, dt, controls);
    return;
  }

  if (controls.eatJust) eatDurianHeal(p);
  if (controls.subJust) throwHeroSubWeapon(p);

  const rushMult = hasPerk('kopi_rush') ? 1.18 : 1.0;
  const feverMult = p.overheatTimer > 0 ? (p.heroId === 'anand' ? 1.28 : 1.15) : 1.0;
  const moveSpeed = hDef.speed * rushMult * feverMult;

  p.vx = controls.moveDir * moveSpeed;
  if (controls.moveDir !== 0 && f.state === 'idle') {
    p.facing = controls.moveDir;
  }

  if (!p.jumpBuffer) {
    p.jumpBuffer = createJumpBufferState(COYOTE_TIME, JUMP_BUFFER_TIME);
  }
  tickJumpBuffer(p.jumpBuffer, p.onGround, controls.jumpJust, dt);

  if (!p.onGround && p.jumpBuffer.coyoteTimer <= 0 && p.jumpsLeft >= p.maxJumps) {
    p.jumpsLeft = Math.max(0, p.maxJumps - 1);
  }

  if (controls.jumpJust && controls.downHeld && p.onGround && p.y < GROUND_Y - 2) {
    p.dropTimer = 0.22;
    p.onGround = false;
    consumeBufferedJump(p.jumpBuffer);
  } else if (hasBufferedJump(p.jumpBuffer)) {
    const canGroundOrCoyote = canCoyoteJump(p.jumpBuffer, p.onGround);
    if (canGroundOrCoyote || p.jumpsLeft > 0) {
      executeHeroJump(p, !canGroundOrCoyote);
    }
  }

  const wasOnGround = p.onGround;
  const prevY = p.y;
  p.vy += GRAVITY * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;

  let landed = resolvePlatformLanding(p, prevY, dt);
  if (!landed && p.y >= GROUND_Y) {
    p.y = GROUND_Y;
    p.vy = 0;
    p.onGround = true;
    p.jumpsLeft = p.maxJumps;
    landed = true;
  } else if (!landed) {
    p.onGround = false;
  }

  if (!wasOnGround && landed && hasBufferedJump(p.jumpBuffer) && !controls.downHeld) {
    executeHeroJump(p, false);
  }

  p.coyoteTimer = p.jumpBuffer.coyoteTimer;
  p.jumpBufferTimer = p.jumpBuffer.bufferTimer;

  const minX = Math.max(18, G.camX + 16);
  let maxX = G.levelLength - 24;
  if (G.mode === 'campaign' && partnerIsDown(p)) {
    maxX = Math.min(maxX, G.camX + W - 22);
  }
  p.x = Math.max(minX, Math.min(maxX, p.x));

  if (p.overheatTimer > 0) {
    const maxDur = hasPerk('jelak_gourmet') ? 15.5 : 11.0;
    p.overheatTimer -= dt;
    p.heat = Math.max(0, (p.overheatTimer / maxDur) * 100);
    p.burpTimer += dt;
    if (p.burpTimer >= 2.0) {
      p.burpTimer = 0;
      if (p.heroId === 'mei_ling') {
        spawnFirePool(p.x + p.facing * 24, GROUND_Y, 64);
        addPopup(p.x, p.y - 48, '猛火锅气火海!!', '#ff9f1c');
      } else if (p.heroId === 'anand') {
        triggerChainLightning(p.x, p.y - 24, 4, 26);
        addPopup(p.x, p.y - 48, '拉茶闪电风暴!!', '#72efdd');
      } else {
        spawnBioGasCloud(p.x + p.facing * 26, p.y - 20, 34, 2.5);
        addPopup(p.x, p.y - 48, '*BURP!* 榴莲毒火嗝!', '#ffbe0b');
      }
    }
  } else if (p.heat > 0) {
    p.heat = Math.max(0, p.heat - 3.5 * dt);
  }

  updateHeroFlail(p, f, dt, controls.attackJust, controls.attackHeld);
  updateHeroAnim(p, f, dt);
}

function partnerIsDown(p) {
  if (!p || !G.hero || !G.coopHero) return false;
  const other = p.playerIndex === 1 ? G.hero : G.coopHero;
  return Boolean(other && other.hp <= 0);
}

const COOP_REVIVE_RANGE = 46;
const COOP_REVIVE_TIME = 1.05;

function updateCoopRevive(dt) {
  if (!G.coopHero || !G.hero) return;
  const pair = [G.hero, G.coopHero];
  for (const downed of pair) {
    if (!downed || downed.hp > 0) {
      if (downed) downed.reviveProgress = 0;
      continue;
    }
    const ally = downed === G.hero ? G.coopHero : G.hero;
    if (!ally || ally.hp <= 0) {
      downed.reviveProgress = 0;
      continue;
    }
    const near = Math.hypot(ally.x - downed.x, ally.y - downed.y) <= COOP_REVIVE_RANGE;
    if (!near) {
      downed.reviveProgress = 0;
      continue;
    }
    downed.reviveProgress = (downed.reviveProgress || 0) + dt;
    if (downed.reviveProgress < COOP_REVIVE_TIME) continue;
    downed.hp = Math.max(1, Math.round(downed.maxHp * 0.42));
    downed.invuln = 1.5;
    downed.hurtTimer = 0;
    downed.reviveProgress = 0;
    downed.downAnnounce = false;
    downed.vx = 0;
    downed.vy = 0;
    downed.onGround = true;
    downed.y = GROUND_Y;
    downed.jumpsLeft = downed.maxJumps;
    const tag = downed.playerIndex === 1 ? '2P' : '1P';
    addPopup(downed.x, downed.y - 48, `${tag} 归队!`, '#72efdd', 1.05);
    sfx.pickup('BACK IN!');
  }
}

function fadeCueAlpha(value, hide, dt) {
  if (hide) return Math.max(0, value - dt * 2.8);
  return Math.min(1, value + dt * 2.2);
}

function updateMission1Cues(rawDt) {
  if (!(G.mode === 'campaign' && G.stageIndex === 0 && G.m1Cues && G.hero)) return;
  const cues = G.m1Cues;
  if (G.hero.vx > 10 || G.hero.x > 108) cues.movedRight = true;
  if (G.hero.swingCount > 0 || (G.flail && G.flail.state !== 'idle')) cues.swung = true;
  if (G.hero.vehicle) cues.mounted = true;
  if (G.flail && G.flail.state === 'spin') cues.spun = true;
  if (G.hero.durianType && G.hero.durianType !== 'kampung') cues.switched = true;

  if (cues.movedRight) cues.moveAlpha = Math.max(0, cues.moveAlpha - rawDt * 2.8);
  if (cues.swung) cues.swingAlpha = Math.max(0, cues.swingAlpha - rawDt * 2.8);
  if (cues.mounted) cues.mountAlpha = Math.max(0, cues.mountAlpha - rawDt * 2.8);

  const gasNearby = Array.isArray(G.gasClouds) && G.gasClouds.some(
    (g) => g && g.life > 0.2 && Math.abs(g.x - G.hero.x) < 240
  );
  const basicsClear = (cues.moveAlpha || 0) < 0.18 && (cues.swingAlpha || 0) < 0.18;
  const gasInterrupt = gasNearby && !cues.ignited && basicsClear;

  const showSpin = !cues.spun && !cues.spinDismissed && basicsClear && cues.swung && !gasInterrupt;
  cues.spinAlpha = fadeCueAlpha(cues.spinAlpha || 0, !showSpin, rawDt);
  if (showSpin && cues.spinAlpha > 0.9) {
    cues.spinSeen = (cues.spinSeen || 0) + rawDt;
    if (cues.spinSeen > 4.5) cues.spinDismissed = true;
  }

  const spinClear = cues.spun || cues.spinDismissed;
  const showSwitch = !cues.switched && !cues.switchDismissed && spinClear && cues.spinAlpha < 0.15 && basicsClear && !gasInterrupt;
  cues.switchAlpha = fadeCueAlpha(cues.switchAlpha || 0, !showSwitch, rawDt);
  if (showSwitch && cues.switchAlpha > 0.9) {
    cues.switchSeen = (cues.switchSeen || 0) + rawDt;
    if (cues.switchSeen > 4.5) cues.switchDismissed = true;
  }

  const switchClear = cues.switched || cues.switchDismissed;
  const showIgnite = !cues.ignited && basicsClear && (gasNearby || (switchClear && cues.switchAlpha < 0.15));
  cues.igniteAlpha = fadeCueAlpha(cues.igniteAlpha || 0, !showIgnite, rawDt);
}

export function updatePlaying(dt, rawDt = dt) {
  if (G.bannerTimer > 0) G.bannerTimer -= rawDt;
  if (G.rescueTimer > 0) G.rescueTimer = Math.max(0, G.rescueTimer - rawDt);
  if (G.comboPop > 0) G.comboPop = Math.max(0, G.comboPop - rawDt * 4.5);
  if (G.comboTimer > 0) {
    G.comboTimer -= dt;
    if (G.comboTimer <= 0) {
      G.combo = 0;
      G.comboPop = 0;
    }
  }

  updateBossIntro(rawDt);

  updateSinglePlayer(G.hero, G.flail, dt);
  if (G.coopHero) updateSinglePlayer(G.coopHero, G.coopFlail, dt);
  updateCoopRevive(dt);
  updateMission1Cues(rawDt);

  updateVehicles(dt);
  updatePerkSystems(dt);
  updateCamera(rawDt);
  updateCampaignWaves();

  if (checkEndlessWaveClear(openKopitiamShop, loadEndlessWave)) {
    return;
  }

  updateCombatHazards(dt);
  updateCables(dt);
  updatePows(dt);
  updatePickups(dt);
  updateEnemies(dt);
  updateBullets(dt);
  updateBossFinisher(rawDt);
}
