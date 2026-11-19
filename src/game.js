import { sfx } from './audio.js?v=2';
import {
  pxRect,
  getArtCache,
  drawPenangBackground,
  drawGround,
  drawHero,
  drawDurianFlail,
  drawDurianBall,
  drawPOWUncle,
  drawEnemy,
  drawProp
} from './sprites.js?v=2';
import { DURIAN_VARIETIES, LEVEL_LENGTH, GROUND_Y, buildPenangStage1 } from './world.js?v=2';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const W = canvas.width;  // 512
const H = canvas.height; // 288
const GRAVITY = 690;

// Input state
const keys = {};
const justPressed = {};
const mouse = { x: W / 2, y: H / 2, leftDown: false, leftJust: false, rightJust: false, active: false };

window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
  }
  if (!keys[e.code]) {
    justPressed[e.code] = true;
  }
  keys[e.code] = true;
  sfx.init();
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((e.clientX - rect.left) / rect.width) * W;
  mouse.y = ((e.clientY - rect.top) / rect.height) * H;
  mouse.active = true;
});

canvas.addEventListener('mousedown', (e) => {
  e.preventDefault();
  sfx.init();
  mouse.active = true;
  if (e.button === 0) {
    mouse.leftDown = true;
    mouse.leftJust = true;
  } else if (e.button === 2) {
    mouse.rightJust = true;
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouse.leftDown = false;
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// Game State
let state = 'title'; // 'title' | 'playing' | 'victory' | 'gameover'
let time = 0;
let hitstop = 0;
let shakeTime = 0;
let shakeMag = 0;
let camX = 0;
let score = 0;
let bannerText = '';
let bannerTimer = 0;

let hero;
let flail;
let enemies = [];
let bullets = [];
let gasClouds = [];
let firePools = [];
let bombs = [];
let pickups = [];
let particles = [];
let explosions = [];
let debrisList = [];
let popups = [];
let shockwaves = [];
let props = [];
let pows = [];
let waves = [];
let bossRef = null;

function resetGame(startImmediately = false) {
  score = 0;
  camX = 0;
  hitstop = 0;
  shakeTime = 0;
  bannerText = 'MISSION 1: 乔治市保卫战!';
  bannerTimer = 3.2;

  hero = {
    x: 76,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: true,
    stepDustTimer: 0,
    hp: 100,
    maxHp: 100,
    invuln: 0,
    heat: 0,
    overheatTimer: 0,
    burpTimer: 0,
    eatAnim: 0,
    durianType: 'kampung',
    ammo: {
      kampung: Infinity,
      musang: 14,
      bio: 12,
      redprawn: 12
    },
    bioBombs: 5,
    pulpRations: 3
  };

  flail = {
    x: hero.x - 16,
    y: hero.y - 16,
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
    handOffsetX: 8,
    hitSet: new Set(),
    trail: []
  };

  enemies = [];
  bullets = [];
  gasClouds = [];
  firePools = [];
  bombs = [];
  pickups = [];
  particles = [];
  explosions = [];
  debrisList = [];
  popups = [];
  shockwaves = [];
  bossRef = null;

  const level = buildPenangStage1();
  props = level.props.map((p) => ({ ...p, hitFlash: 0 }));
  pows = level.pows.map((p) => ({ ...p }));
  waves = level.waves.map((w) => ({ ...w }));

  if (startImmediately) {
    state = 'playing';
    sfx.announce('MISSION START!', 0.78, 1.12);
  }
}

resetGame(false);

// Helper spawners
function addShake(mag, dur = 0.16) {
  shakeMag = Math.max(shakeMag, mag);
  shakeTime = Math.max(shakeTime, dur);
}

function addPopup(x, y, text, color = '#ffd166', scale = 1) {
  popups.push({ x, y, vy: -34, text, color, life: 0.95, maxLife: 0.95, scale });
}

function spawnParticles(x, y, count, colors, speedMin = 30, speedMax = 150, grav = 320, size = 3) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = speedMin + Math.random() * (speedMax - speedMin);
    particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 35,
      grav,
      size: Math.max(1, Math.round(size * (0.6 + Math.random() * 0.8))),
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 0.3 + Math.random() * 0.45
    });
  }
}

// Spawn SNK signature staggered multi-fireball explosion!
function spawnSNKExplosion(x, y, count = 3, spread = 18, scale = 1.0) {
  for (let i = 0; i < count; i++) {
    explosions.push({
      x: x + (i === 0 ? 0 : (Math.random() - 0.5) * spread * 2),
      y: y + (i === 0 ? 0 : (Math.random() - 0.5) * spread * 1.4),
      delay: i * 0.065,
      frameTimer: 0,
      frame: 0,
      scale: scale * (i === 0 ? 1.15 : 0.8 + Math.random() * 0.35)
    });
  }
}

// Spawn bouncing, spinning pixel debris (plastic stools, iron woks, steel rivets, wood planks, durian husks!)
function spawnDebris(x, y, kind, count = 3) {
  for (let i = 0; i < count; i++) {
    debrisList.push({
      x: x + (Math.random() - 0.5) * 12,
      y: y - 6 - Math.random() * 10,
      vx: (Math.random() - 0.5) * 230,
      vy: -130 - Math.random() * 140,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 16,
      kind,
      bounces: 2,
      life: 1.8 + Math.random() * 0.8
    });
  }
}

function spawnBioGasCloud(x, y, radius = 46, duration = 4.8) {
  sfx.gasBurst();
  gasClouds.push({
    x,
    y: Math.min(y, GROUND_Y - 12),
    radius,
    life: duration,
    maxLife: duration,
    tickTimer: 0,
    puffs: Array.from({ length: 10 }, (_, idx) => ({
      ox: (Math.random() - 0.5) * radius * 1.35,
      oy: (Math.random() - 0.6) * radius * 0.85,
      r: 10 + Math.random() * 14,
      phase: idx * 0.85
    }))
  });
  addPopup(x, y - 24, 'BAU BUSUK! 毒香弥漫!', '#a3e635');
}

function spawnFirePool(x, y) {
  firePools.push({
    x,
    y: GROUND_Y,
    width: 48,
    life: 3.2,
    tick: 0
  });
}

function spawnPickup(x, y, kind) {
  pickups.push({
    x,
    y: y - 10,
    vy: -135,
    kind,
    life: 18
  });
}

function spawnEnemy(def) {
  const stats = {
    mars_grunt: { hp: 34, w: 22, h: 32, score: 200, shootCd: 1.6 + Math.random() },
    ufo: { hp: 44, w: 38, h: 22, score: 350, shootCd: 1.4 + Math.random() },
    crab_mech: { hp: 120, w: 44, h: 40, score: 800, shootCd: 1.8 },
    boss: { hp: 720, w: 106, h: 70, score: 10000, shootCd: 1.3 }
  }[def.type];

  const e = {
    type: def.type,
    x: def.x,
    y: def.y,
    vx: 0,
    vy: 0,
    hp: stats.hp,
    maxHp: stats.hp,
    w: stats.w,
    h: stats.h,
    score: stats.score,
    facing: -1,
    shootTimer: stats.shootCd,
    smokeTimer: 0,
    poisonTimer: 0,
    burnTimer: 0,
    hitFlash: 0,
    stunTimer: 0,
    seed: Math.random() * 10,
    phase: 0
  };
  enemies.push(e);
  if (def.type === 'boss') {
    bossRef = e;
    sfx.announce('WARNING! GIANT ALIEN MOTHER SHIP!', 0.65, 1.0);
  }
}

function triggerExplosion(x, y, radius = 64, damage = 60) {
  sfx.explosion(radius > 50);
  addShake(7.5, 0.3);
  hitstop = Math.max(hitstop, 0.048);
  spawnSNKExplosion(x, y - 18, 4, 22, 1.2);
  spawnDebris(x, y - 10, 'rivet', 5);
  spawnParticles(x, y - 12, 24, ['#ffbe0b', '#fb5607', '#ffffff', '#495057'], 45, 220, 280, 3);
  addPopup(x, y - 34, 'KABOOM!!', '#ff9f1c', 1.2);

  for (const e of enemies) {
    const dist = Math.hypot(e.x - x, (e.y - e.h * 0.5) - (y - 14));
    if (dist < radius + e.w * 0.4) {
      damageEnemy(e, damage, Math.sign(e.x - x) || 1, true);
    }
  }
}

function damageEnemy(e, dmg, knockDir = 1, isBlast = false) {
  if (e.hp <= 0) return;
  e.hp -= dmg;
  e.hitFlash = 0.11;

  if (e.type !== 'boss') {
    const kb = e.type === 'crab_mech' ? 45 : 140;
    e.vx = knockDir * kb;
    if (e.type === 'mars_grunt') {
      e.vy = -90;
      e.stunTimer = 0.22;
    }
  }

  if (e.hp <= 0) {
    score += e.score;
    if (e.type === 'boss') {
      sfx.explosion(true);
      addShake(13, 0.9);
      spawnSNKExplosion(e.x, e.y, 9, 48, 1.45);
      spawnDebris(e.x, e.y, 'rivet', 12);
      spawnParticles(e.x, e.y, 60, ['#ffbe0b', '#ff006e', '#a3e635', '#ffffff'], 50, 260, 200, 4);
      addPopup(e.x, e.y - 28, 'PENANG SAVED!! +10000', '#ffd166', 1.3);
      sfx.announce('MISSION COMPLETE! PENANG IS SAFE!', 0.8, 1.08);
      state = 'victory';
    } else if (e.type === 'crab_mech' || e.type === 'ufo') {
      sfx.explosion(e.type === 'crab_mech');
      spawnSNKExplosion(e.x, e.y - e.h * 0.5, e.type === 'crab_mech' ? 4 : 2, 18, 1.05);
      spawnDebris(e.x, e.y - 12, 'rivet', e.type === 'crab_mech' ? 6 : 3);
      addPopup(e.x, e.y - e.h, 'WRECKED!', '#ffbe0b');
      if (Math.random() < 0.45) {
        spawnPickup(e.x, e.y, Math.random() < 0.5 ? 'musang' : 'pulp');
      }
    } else {
      sfx.alienScream();
      spawnParticles(e.x, e.y - e.h * 0.5, 20, ['#80ed99', '#c77dff', '#b5e48c', '#ffffff'], 35, 180, 340, 3);
      const words = e.poisonTimer > 0
        ? ['CHOKED!', '臭晕了!', 'MELTED!']
        : ['SPLAT!', 'PADU!', 'SHIOK!', '扁他!'];
      addPopup(e.x, e.y - e.h, words[Math.floor(Math.random() * words.length)], '#ffd166');
      if (Math.random() < 0.28) {
        spawnPickup(e.x, e.y, Math.random() < 0.65 ? 'pulp' : 'bio');
      }
    }
  } else if (!isBlast) {
    addPopup(e.x + (Math.random() - 0.5) * 10, e.y - e.h - 4, `-${Math.round(dmg)}`, '#ffffff');
  }
}

function getAimAngle() {
  let kx = 0;
  let ky = 0;
  if (keys['KeyA'] || keys['ArrowLeft']) kx -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) kx += 1;
  if (keys['KeyW'] || keys['ArrowUp']) ky -= 1;
  if (keys['KeyS'] || keys['ArrowDown']) ky += 1;

  if (kx !== 0 || ky !== 0) {
    if (kx === 0 && ky !== 0) {
      return ky < 0 ? -Math.PI / 2 : Math.PI / 2;
    }
    return Math.atan2(ky, kx);
  }

  if (mouse.active && mouse.leftDown) {
    const worldMX = mouse.x + camX;
    const worldMY = mouse.y;
    return Math.atan2(worldMY - (hero.y - 24), worldMX - hero.x);
  }

  return hero.facing >= 0 ? -0.12 : Math.PI + 0.12;
}

function cycleDurianVariety(slotId = null) {
  const order = ['kampung', 'musang', 'bio', 'redprawn'];
  if (slotId) {
    if (hero.ammo[slotId] > 0) {
      hero.durianType = slotId;
      addPopup(hero.x, hero.y - 46, DURIAN_VARIETIES[slotId].name, '#ffd166');
      sfx.tone('square', 420, 620, 0.07, 0.15);
    } else {
      addPopup(hero.x, hero.y - 46, '该榴莲弹药用完啦!', '#ff6b6b');
    }
    return;
  }
  const idx = order.indexOf(hero.durianType);
  for (let step = 1; step <= order.length; step++) {
    const next = order[(idx + step) % order.length];
    if (hero.ammo[next] > 0) {
      hero.durianType = next;
      addPopup(hero.x, hero.y - 46, DURIAN_VARIETIES[next].name, '#ffd166');
      sfx.tone('square', 420, 620, 0.07, 0.15);
      break;
    }
  }
}

function consumeVarietyAmmo(amount = 1) {
  const v = hero.durianType;
  if (!DURIAN_VARIETIES[v].infinite) {
    hero.ammo[v] = Math.max(0, hero.ammo[v] - amount);
    if (hero.ammo[v] === 0) {
      hero.durianType = 'kampung';
      addPopup(hero.x, hero.y - 46, '切回甘榜铁刺榴莲!', '#ecf39e');
    }
  }
}

function eatDurianHeal() {
  if (hero.pulpRations <= 0) {
    if (hero.durianType !== 'kampung' && hero.ammo[hero.durianType] >= 2) {
      hero.ammo[hero.durianType] -= 2;
      if (hero.ammo[hero.durianType] <= 0) hero.durianType = 'kampung';
    } else {
      addPopup(hero.x, hero.y - 46, '没果肉啦! 砸档口或救阿伯!', '#ff6b6b');
      return;
    }
  } else {
    hero.pulpRations--;
  }

  sfx.eatDurian();
  hero.eatAnim = 0.5;
  const healAmt = 35;
  hero.hp = Math.min(hero.maxHp, hero.hp + healAmt);
  hero.heat = Math.min(100, hero.heat + 42);

  spawnDebris(hero.x, hero.y - 24, 'husk', 2);
  spawnParticles(hero.x + hero.facing * 8, hero.y - 28, 12, ['#ffd60a', '#fef08a', '#65a30d'], 25, 95, 260, 3);
  addPopup(hero.x, hero.y - 48, `炫榴莲! +${healAmt}HP 上火UP!`, '#ff758f');

  if (hero.heat >= 100 && hero.overheatTimer <= 0) {
    hero.overheatTimer = 11.0;
    sfx.overheat();
    addShake(6, 0.3);
    addPopup(hero.x, hero.y - 58, '上火狂暴!! SUPER JELAK MODE!!', '#ffbe0b', 1.25);
    shockwaves.push({ x: hero.x, y: GROUND_Y, dir: 1, life: 0.45, color: '#ff9f1c' });
    shockwaves.push({ x: hero.x, y: GROUND_Y, dir: -1, life: 0.45, color: '#ff9f1c' });
  }
}

function throwBioDurianBomb() {
  if (hero.bioBombs <= 0 && hero.ammo.bio <= 0) {
    addPopup(hero.x, hero.y - 46, '没生化榴莲啦!', '#a3e635');
    return;
  }
  if (hero.bioBombs > 0) {
    hero.bioBombs--;
  } else {
    hero.ammo.bio--;
    if (hero.durianType === 'bio' && hero.ammo.bio <= 0) hero.durianType = 'kampung';
  }

  sfx.swing(true);
  const aim = getAimAngle();
  const dir = Math.cos(aim) >= 0 ? 1 : -1;
  hero.facing = dir;
  bombs.push({
    x: hero.x + dir * 10,
    y: hero.y - 26,
    vx: Math.cos(aim) * 220 + hero.vx * 0.3,
    vy: Math.min(-145, Math.sin(aim) * 220 - 90),
    rot: 0
  });
}

function checkFlailHits(variety, heavyMult = 1.0) {
  const hitR = flail.radius * (hero.overheatTimer > 0 ? 1.4 : 1.1) + 7;
  const baseDmg = 22 * variety.dmgMult * heavyMult * (hero.overheatTimer > 0 ? 1.45 : 1.0);

  // 1. Deflect Alien Bullets!
  for (const b of bullets) {
    if (!b.fromEnemy || b.deflected) continue;
    const d = Math.hypot(b.x - flail.x, b.y - flail.y);
    if (d < hitR + b.r + 5) {
      b.deflected = true;
      b.fromEnemy = false;
      const a = Math.atan2(b.y - (hero.y - 22), b.x - hero.x);
      b.vx = Math.cos(a) * 320;
      b.vy = Math.sin(a) * 320;
      b.color = '#ffd166';
      sfx.deflect();
      score += 50;
      addPopup(b.x, b.y - 8, '弹反! DEFLECT!', '#ffd166');
      spawnParticles(b.x, b.y, 8, ['#ffd166', '#ffffff'], 40, 120, 0, 2);
    }
  }

  // 2. Rescue Tied-Up Penang POW Uncles!
  for (const pow of pows) {
    if (pow.state !== 'tied') continue;
    if (Math.hypot(pow.x - flail.x, (pow.y - 18) - flail.y) < hitR + 14) {
      pow.state = 'salute';
      pow.timer = 1.15;
      score += 500;
      sfx.pickup('THANK YOU!');
      spawnParticles(pow.x, pow.y - 18, 12, ['#ddb892', '#ffffff'], 20, 95, 240, 2);
      addPopup(pow.x, pow.y - 42, pow.line, '#ffd166');
      spawnPickup(pow.x + 14, pow.y, pow.reward);
    }
  }

  // 3. Smash Street Props (Hawker Carts, Trishaws, Kopitiam Tables, LPG Gas Tanks, Crates)!
  for (let i = props.length - 1; i >= 0; i--) {
    const pr = props[i];
    if (flail.hitSet.has(pr)) continue;
    if (Math.hypot(pr.x - flail.x, (pr.y - 16) - flail.y) < hitR + 18) {
      flail.hitSet.add(pr);
      pr.hp -= baseDmg;
      pr.hitFlash = 0.1;
      sfx.hitMeat(false);
      spawnParticles(pr.x, pr.y - 14, 8, ['#dda15e', '#adb5bd', '#ffbe0b'], 30, 120, 300, 3);

      if (pr.hp <= 0) {
        if (pr.type === 'gas_tank') {
          triggerExplosion(pr.x, pr.y, 70, 65);
        } else {
          sfx.hitMeat(true);
          addShake(3.5, 0.14);
          spawnSNKExplosion(pr.x, pr.y - 18, 1, 8, 0.75);
          if (pr.drop) spawnPickup(pr.x, pr.y, pr.drop);

          if (pr.type === 'hawker_cart') {
            spawnDebris(pr.x, pr.y - 20, 'wok', 2);
            spawnDebris(pr.x, pr.y - 16, 'wood', 3);
            addPopup(pr.x, pr.y - 42, '炒粿条铁锅飞天啦!!', '#ff9f1c');
          } else if (pr.type === 'kopitiam_set') {
            spawnDebris(pr.x, pr.y - 12, 'stool', 3);
            addPopup(pr.x, pr.y - 34, '茶室红胶椅起飞!!', '#ff758f');
          } else if (pr.type === 'trishaw') {
            spawnDebris(pr.x, pr.y - 16, 'rivet', 4);
            addPopup(pr.x, pr.y - 38, '花三轮车散架啦!', '#ffd166');
          } else {
            spawnDebris(pr.x, pr.y - 12, 'wood', 4);
          }
        }
        props.splice(i, 1);
      }
    }
  }

  // 4. Smash Aliens!
  for (const e of enemies) {
    if (e.hp <= 0 || flail.hitSet.has(e)) continue;
    const ex = e.x;
    const ey = e.y - e.h * 0.5;
    if (Math.hypot(ex - flail.x, ey - flail.y) < hitR + e.w * 0.46) {
      flail.hitSet.add(e);
      const knockDir = flail.x >= hero.x ? 1 : -1;
      const isCrit = heavyMult > 1.2 || variety.id === 'musang';
      sfx.hitMeat(isCrit);
      hitstop = Math.max(hitstop, isCrit ? 0.045 : 0.024);
      addShake(isCrit ? 5.5 : 3.0, 0.14);

      damageEnemy(e, baseDmg, knockDir, false);
      spawnParticles(flail.x, flail.y, 11, [variety.pulpColor, variety.spikeColor, '#ffffff'], 40, 155, 280, 3);

      if (variety.bioGas) {
        e.poisonTimer = 4.5;
        spawnBioGasCloud(flail.x, flail.y, 40, 3.8);
      }
      if (variety.fireSplash) {
        e.burnTimer = 3.5;
        spawnFirePool(e.x, GROUND_Y);
        spawnParticles(flail.x, flail.y, 14, ['#ffbe0b', '#fb5607', '#ff006e'], 40, 160, 220, 3);
      }
    }
  }
}

function updateFlail(dt) {
  const variety = DURIAN_VARIETIES[hero.durianType];
  flail.radius = variety.radius;
  const chainLen = variety.chainLen * (hero.overheatTimer > 0 ? 1.18 : 1.0);
  const prevX = flail.x;
  const prevY = flail.y;

  const attackJust = justPressed['KeyJ'] || mouse.leftJust;
  const attackHeld = Boolean(keys['KeyJ'] || mouse.leftDown);

  flail.handOffsetX = hero.facing * 8;
  const anchorX = hero.x + flail.handOffsetX;
  const anchorY = hero.y - 24;

  if (flail.state === 'idle') {
    const restX = hero.x - hero.facing * 18;
    const restY = hero.y - 13;
    flail.vx += (restX - flail.x) * 26 * dt;
    flail.vy += (restY - flail.y) * 26 * dt;
    flail.vx *= Math.pow(0.06, dt);
    flail.vy *= Math.pow(0.06, dt);
    flail.x += flail.vx * dt;
    flail.y += flail.vy * dt;
    if (flail.y > GROUND_Y - flail.radius) flail.y = GROUND_Y - flail.radius;

    if (attackJust) {
      flail.aimAngle = getAimAngle();
      if (Math.cos(flail.aimAngle) > 0.15) hero.facing = 1;
      else if (Math.cos(flail.aimAngle) < -0.15) hero.facing = -1;

      flail.state = 'swing';
      flail.timer = 0;
      flail.hitSet.clear();
      sfx.swing(variety.id === 'musang' || hero.overheatTimer > 0);
      consumeVarietyAmmo(1);
    }
  } else if (flail.state === 'swing') {
    const dur = 0.20;
    flail.timer += dt;
    const p = Math.min(1, flail.timer / dur);
    const swingDir = hero.facing;
    const arcOffset = (-1.25 + p * 2.15) * swingDir;
    const curAngle = flail.aimAngle + arcOffset;
    const reach = chainLen * (0.45 + Math.sin(p * Math.PI) * 0.72);

    flail.x = anchorX + Math.cos(curAngle) * reach;
    flail.y = anchorY + Math.sin(curAngle) * reach;

    if (flail.y >= GROUND_Y - flail.radius) {
      flail.y = GROUND_Y - flail.radius;
      if (!flail.hitSet.has('ground_slam')) {
        flail.hitSet.add('ground_slam');
        addShake(4, 0.14);
        spawnParticles(flail.x, GROUND_Y, 10, ['#e9c46a', '#adb5bd', variety.spikeColor], 30, 120, 320, 2);
        if (variety.shockwave || hero.overheatTimer > 0) {
          shockwaves.push({ x: flail.x, y: GROUND_Y, dir: hero.facing, life: 0.42, color: '#ffd166' });
        }
        if (variety.bioGas) spawnBioGasCloud(flail.x, GROUND_Y - 12, 44, 4.2);
        if (variety.fireSplash) spawnFirePool(flail.x, GROUND_Y);
      }
    }

    checkFlailHits(variety, 1.0);

    if (flail.timer >= dur) {
      if (attackHeld) {
        flail.state = 'spin';
        flail.spinTime = 0;
        flail.spinSoundTick = 0;
        flail.angle = curAngle;
        flail.hitSet.clear();
      } else {
        flail.state = 'idle';
      }
    }
  } else if (flail.state === 'spin') {
    flail.spinTime += dt;
    flail.spinSoundTick += dt;
    const spinSpeed = 16 + Math.min(8, flail.spinTime * 6);
    flail.angle += spinSpeed * hero.facing * dt;

    const spinRadius = chainLen * 0.78;
    flail.x = anchorX + Math.cos(flail.angle) * spinRadius;
    flail.y = Math.min(GROUND_Y - flail.radius, anchorY + Math.sin(flail.angle) * spinRadius);

    if (flail.spinSoundTick >= 0.11) {
      flail.spinSoundTick = 0;
      sfx.spinTick();
      flail.hitSet.clear();
    }

    checkFlailHits(variety, 0.55);

    if (!attackHeld) {
      flail.state = 'heavy_release';
      flail.timer = 0;
      flail.aimAngle = getAimAngle();
      if (Math.cos(flail.aimAngle) > 0.15) hero.facing = 1;
      else if (Math.cos(flail.aimAngle) < -0.15) hero.facing = -1;
      flail.hitSet.clear();
      sfx.swing(true);
      consumeVarietyAmmo(1);
    }
  } else if (flail.state === 'heavy_release') {
    const dur = 0.26;
    flail.timer += dt;
    const p = Math.min(1, flail.timer / dur);
    const ext = Math.sin(p * Math.PI) * (chainLen * 1.38);

    flail.x = anchorX + Math.cos(flail.aimAngle) * ext;
    flail.y = anchorY + Math.sin(flail.aimAngle) * ext;

    if (flail.y >= GROUND_Y - flail.radius) {
      flail.y = GROUND_Y - flail.radius;
      if (!flail.hitSet.has('heavy_slam')) {
        flail.hitSet.add('heavy_slam');
        sfx.explosion(false);
        addShake(6.5, 0.22);
        spawnSNKExplosion(flail.x, GROUND_Y - 12, 1, 6, 0.65);
        shockwaves.push({ x: flail.x, y: GROUND_Y, dir: 1, life: 0.48, color: variety.pulpColor });
        shockwaves.push({ x: flail.x, y: GROUND_Y, dir: -1, life: 0.48, color: variety.pulpColor });
        if (variety.bioGas) spawnBioGasCloud(flail.x, GROUND_Y - 14, 54, 5.0);
        if (variety.fireSplash) spawnFirePool(flail.x, GROUND_Y);
      }
    }

    checkFlailHits(variety, 1.75);

    if (flail.timer >= dur) {
      flail.state = 'idle';
    }
  }

  flail.speed = Math.hypot(flail.x - prevX, flail.y - prevY) / Math.max(0.001, dt);
  flail.trail.push({ x: flail.x, y: flail.y });
  if (flail.trail.length > 5) flail.trail.shift();
}

function hurtHero(dmg) {
  if (hero.invuln > 0 || state !== 'playing') return;
  const actual = hero.overheatTimer > 0 ? Math.round(dmg * 0.65) : dmg;
  hero.hp = Math.max(0, hero.hp - actual);
  hero.invuln = 0.85;
  sfx.playerHurt();
  addShake(5, 0.2);
  addPopup(hero.x, hero.y - 44, `-${actual} ALAMAK!`, '#ff4d6d');

  if (hero.hp <= 0) {
    state = 'gameover';
    sfx.explosion(true);
    sfx.announce('GAME OVER!', 0.65, 0.95);
  }
}

function updatePlaying(dt) {
  if (bannerTimer > 0) bannerTimer -= dt;

  if (justPressed['Digit1']) cycleDurianVariety('kampung');
  if (justPressed['Digit2']) cycleDurianVariety('musang');
  if (justPressed['Digit3']) cycleDurianVariety('bio');
  if (justPressed['Digit4']) cycleDurianVariety('redprawn');
  if (justPressed['KeyQ']) cycleDurianVariety(null);

  if (justPressed['KeyL']) eatDurianHeal();
  if (justPressed['KeyU'] || mouse.rightJust) throwBioDurianBomb();

  let moveDir = 0;
  if (keys['KeyA'] || keys['ArrowLeft']) moveDir -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) moveDir += 1;

  const moveSpeed = hero.overheatTimer > 0 ? 162 : 142;
  hero.vx = moveDir * moveSpeed;
  if (moveDir !== 0 && flail.state === 'idle') {
    hero.facing = moveDir;
  }

  // Footstep street dust puffs!
  if (moveDir !== 0 && hero.onGround) {
    hero.stepDustTimer += dt;
    if (hero.stepDustTimer >= 0.16) {
      hero.stepDustTimer = 0;
      spawnParticles(hero.x - hero.facing * 6, GROUND_Y - 1, 2, ['#c9b89e', '#8d7b68'], 10, 32, -20, 2);
    }
  }

  if ((justPressed['KeyK'] || justPressed['Space']) && hero.onGround) {
    hero.vy = -282;
    hero.onGround = false;
    sfx.jump();
    spawnParticles(hero.x, GROUND_Y, 5, ['#dfd3bd', '#8d7b68'], 15, 50, -10, 2);
  }

  const wasAir = !hero.onGround;
  hero.vy += GRAVITY * dt;
  hero.x += hero.vx * dt;
  hero.y += hero.vy * dt;

  if (hero.y >= GROUND_Y) {
    hero.y = GROUND_Y;
    hero.vy = 0;
    hero.onGround = true;
    if (wasAir) {
      spawnParticles(hero.x, GROUND_Y, 5, ['#dfd3bd', '#8d7b68'], 20, 60, 40, 2);
    }
  }

  const minX = Math.max(18, camX + 16);
  const maxX = LEVEL_LENGTH - 24;
  hero.x = Math.max(minX, Math.min(maxX, hero.x));

  if (hero.invuln > 0) hero.invuln -= dt;
  if (hero.eatAnim > 0) hero.eatAnim -= dt;

  if (hero.overheatTimer > 0) {
    hero.overheatTimer -= dt;
    hero.heat = (hero.overheatTimer / 11.0) * 100;
    hero.burpTimer += dt;
    if (hero.burpTimer >= 2.2) {
      hero.burpTimer = 0;
      spawnBioGasCloud(hero.x + hero.facing * 26, hero.y - 20, 32, 2.2);
      addPopup(hero.x, hero.y - 48, '*BURP!* 榴莲火气!', '#ffbe0b');
    }
  } else if (hero.heat > 0) {
    hero.heat = Math.max(0, hero.heat - 3.5 * dt);
  }

  const targetCam = Math.max(camX, Math.min(LEVEL_LENGTH - W, hero.x - W * 0.36));
  const desiredCam = bossRef
    ? Math.min(LEVEL_LENGTH - W, Math.max(LEVEL_LENGTH - W - 30, targetCam))
    : Math.max(0, Math.min(LEVEL_LENGTH - W, hero.x - W * 0.38));
  camX += (desiredCam - camX) * Math.min(1, 7 * dt);

  for (const w of waves) {
    if (!w.spawned && hero.x >= w.triggerX) {
      w.spawned = true;
      if (w.banner) {
        bannerText = w.banner;
        bannerTimer = 3.0;
      }
      for (const ed of w.enemies) spawnEnemy(ed);
    }
  }

  updateFlail(dt);

  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i];
    sw.x += sw.dir * 270 * dt;
    sw.life -= dt;
    spawnParticles(sw.x, sw.y - 3, 1, [sw.color, '#ffffff'], 10, 45, 200, 2);
    for (const e of enemies) {
      if (Math.abs(e.x - sw.x) < 20 && Math.abs(e.y - GROUND_Y) < 30) {
        damageEnemy(e, 60 * dt, sw.dir, true);
      }
    }
    if (sw.life <= 0) shockwaves.splice(i, 1);
  }

  for (let i = bombs.length - 1; i >= 0; i--) {
    const bm = bombs[i];
    bm.vy += GRAVITY * 0.85 * dt;
    bm.x += bm.vx * dt;
    bm.y += bm.vy * dt;
    bm.rot += 11 * dt;

    let hitSomething = bm.y >= GROUND_Y - 7;
    for (const e of enemies) {
      if (Math.hypot(e.x - bm.x, (e.y - e.h * 0.5) - bm.y) < e.w * 0.5 + 9) {
        hitSomething = true;
        damageEnemy(e, 26, Math.sign(bm.vx) || 1, false);
        break;
      }
    }

    if (hitSomething) {
      spawnDebris(bm.x, bm.y, 'husk', 3);
      spawnParticles(bm.x, bm.y, 16, ['#a3e635', '#c084fc', '#65a30d'], 35, 140, 260, 3);
      spawnBioGasCloud(bm.x, Math.min(GROUND_Y - 12, bm.y), 56, 5.5);
      bombs.splice(i, 1);
    }
  }

  for (let i = gasClouds.length - 1; i >= 0; i--) {
    const g = gasClouds[i];
    g.life -= dt;
    g.tickTimer += dt;
    if (g.tickTimer >= 0.28) {
      g.tickTimer = 0;
      for (const e of enemies) {
        const d = Math.hypot(e.x - g.x, (e.y - e.h * 0.45) - g.y);
        if (d < g.radius + e.w * 0.35) {
          e.poisonTimer = 2.4;
          damageEnemy(e, e.type === 'boss' ? 7.5 : 6.5, 0, true);
        }
      }
    }
    if (g.life <= 0) gasClouds.splice(i, 1);
  }

  for (let i = firePools.length - 1; i >= 0; i--) {
    const fp = firePools[i];
    fp.life -= dt;
    fp.tick += dt;
    if (fp.tick >= 0.25) {
      fp.tick = 0;
      spawnParticles(fp.x + (Math.random() - 0.5) * fp.width, fp.y - 2, 2, ['#ffbe0b', '#fb5607', '#ff006e'], 15, 55, -80, 2);
      for (const e of enemies) {
        if (Math.abs(e.x - fp.x) < fp.width * 0.6 && Math.abs(e.y - GROUND_Y) < 18) {
          damageEnemy(e, 7, 0, true);
        }
      }
    }
    if (fp.life <= 0) firePools.splice(i, 1);
  }

  for (let i = pows.length - 1; i >= 0; i--) {
    const pow = pows[i];
    if (pow.state === 'salute') {
      pow.timer -= dt;
      if (pow.timer <= 0) pow.state = 'run';
    } else if (pow.state === 'run') {
      pow.x -= 135 * dt;
      if (pow.x < camX - 40) pows.splice(i, 1);
    }
  }

  for (let i = pickups.length - 1; i >= 0; i--) {
    const pk = pickups[i];
    pk.vy += GRAVITY * 0.7 * dt;
    pk.y += pk.vy * dt;
    if (pk.y >= GROUND_Y) {
      pk.y = GROUND_Y;
      pk.vy = 0;
    }
    pk.life -= dt;

    if (Math.hypot(pk.x - hero.x, (pk.y - 12) - (hero.y - 18)) < 24) {
      score += 300;
      if (pk.kind === 'pulp') {
        hero.pulpRations += 2;
        sfx.pickup();
        addPopup(pk.x, pk.y - 26, '榴莲果肉 +2 (按L炫!)', '#ffd60a');
      } else if (pk.kind === 'mangosteen') {
        hero.hp = Math.min(hero.maxHp, hero.hp + 60);
        hero.pulpRations += 2;
        if (hero.overheatTimer <= 0) hero.heat = Math.max(0, hero.heat - 50);
        sfx.pickup('MANGOSTEEN COOLING!');
        addPopup(pk.x, pk.y - 28, '冰山竹降火! +60HP +2果肉!', '#c77dff');
      } else {
        const v = DURIAN_VARIETIES[pk.kind];
        hero.ammo[pk.kind] += 14;
        if (pk.kind === 'bio') hero.bioBombs += 3;
        hero.durianType = pk.kind;
        sfx.pickup(v.voice);
        addPopup(pk.x, pk.y - 28, `[${v.badge}] ${v.name} 入手!`, '#ffd166');
      }
      pickups.splice(i, 1);
      continue;
    }
    if (pk.life <= 0) pickups.splice(i, 1);
  }

  // Enemies AI + SNK heavy-damage smoke & sparks!
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (e.hp <= 0) {
      enemies.splice(i, 1);
      continue;
    }

    if (e.hitFlash > 0) e.hitFlash -= dt;
    if (e.poisonTimer > 0) e.poisonTimer -= dt;
    if (e.stunTimer > 0) e.stunTimer -= dt;

    // Damaged mechanical enemies belch black smoke & sparks below 50% HP!
    if ((e.type === 'crab_mech' || e.type === 'boss') && e.hp < e.maxHp * 0.55) {
      e.smokeTimer += dt;
      if (e.smokeTimer >= 0.14) {
        e.smokeTimer = 0;
        const sx = e.x + (Math.random() - 0.5) * (e.w * 0.6);
        const sy = e.y - e.h * 0.7;
        spawnParticles(sx, sy, 2, ['#2b2d42', '#495057', '#ff9f1c'], 12, 45, -90, 3);
      }
    }

    const slowMult = e.poisonTimer > 0 ? 0.35 : 1.0;
    const dx = hero.x - e.x;
    e.facing = dx >= 0 ? 1 : -1;

    if (e.type === 'mars_grunt') {
      e.vy += GRAVITY * dt;
      if (e.stunTimer <= 0) {
        const targetDist = 120 + Math.sin(time * 2 + e.seed) * 26;
        if (Math.abs(dx) > targetDist) {
          e.vx = Math.sign(dx) * 54 * slowMult;
        } else if (Math.abs(dx) < 58) {
          e.vx = -Math.sign(dx) * 36 * slowMult;
        } else {
          e.vx *= 0.85;
        }
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.y >= GROUND_Y) {
        e.y = GROUND_Y;
        e.vy = 0;
      }

      e.shootTimer -= dt * slowMult;
      if (e.shootTimer <= 0 && Math.abs(dx) < 300) {
        e.shootTimer = 2.0 + Math.random() * 0.9;
        sfx.alienShoot();
        bullets.push({
          x: e.x + e.facing * 10,
          y: e.y - 16,
          vx: e.facing * 120,
          vy: -8,
          r: 4,
          dmg: 12,
          color: '#ff006e',
          fromEnemy: true
        });
      }
    } else if (e.type === 'ufo') {
      const targetX = hero.x + Math.sin(time * 1.8 + e.seed) * 100;
      const targetY = 78 + Math.cos(time * 2.3 + e.seed) * 18;
      e.x += (targetX - e.x) * 1.8 * slowMult * dt;
      e.y += (targetY - e.y) * 2.2 * slowMult * dt;

      e.shootTimer -= dt * slowMult;
      if (e.shootTimer <= 0 && Math.abs(dx) < 280) {
        e.shootTimer = 1.9 + Math.random() * 0.7;
        const a = Math.atan2((hero.y - 20) - e.y, hero.x - e.x);
        sfx.alienShoot();
        bullets.push({
          x: e.x,
          y: e.y + 5,
          vx: Math.cos(a) * 128,
          vy: Math.sin(a) * 128,
          r: 4,
          dmg: 14,
          color: '#72efdd',
          fromEnemy: true
        });
      }
    } else if (e.type === 'crab_mech') {
      if (Math.abs(dx) > 96) {
        e.vx = Math.sign(dx) * 34 * slowMult;
      } else {
        e.vx = 0;
      }
      e.x += e.vx * dt;
      e.shootTimer -= dt * slowMult;
      if (e.shootTimer <= 0 && Math.abs(dx) < 320) {
        e.shootTimer = 2.1;
        sfx.alienShoot();
        for (const vy of [-28, 8]) {
          bullets.push({
            x: e.x + e.facing * 16,
            y: e.y - 24,
            vx: e.facing * 140,
            vy,
            r: 5,
            dmg: 16,
            color: '#ffbe0b',
            fromEnemy: true
          });
        }
      }
    } else if (e.type === 'boss') {
      e.phase += dt * slowMult;
      const arenaCenter = LEVEL_LENGTH - 170;
      const targetX = arenaCenter + Math.sin(e.phase * 1.3) * 105;
      const targetY = 104 + Math.cos(e.phase * 2.1) * 26;
      e.x += (targetX - e.x) * 2.4 * dt;
      e.y += (targetY - e.y) * 2.4 * dt;

      e.shootTimer -= dt * slowMult;
      if (e.shootTimer <= 0) {
        const rage = e.hp < e.maxHp * 0.5;
        e.shootTimer = rage ? 1.15 : 1.6;
        sfx.alienShoot();

        const baseA = Math.atan2((hero.y - 20) - e.y, hero.x - e.x);
        const count = rage ? 5 : 3;
        for (let k = 0; k < count; k++) {
          const spread = (k - (count - 1) / 2) * 0.24;
          bullets.push({
            x: e.x,
            y: e.y + 8,
            vx: Math.cos(baseA + spread) * 140,
            vy: Math.sin(baseA + spread) * 140,
            r: 5,
            dmg: 15,
            color: k % 2 === 0 ? '#ff006e' : '#ffbe0b',
            fromEnemy: true
          });
        }

        if (enemies.length < 4 && Math.random() < 0.45) {
          spawnEnemy({ type: 'mars_grunt', x: LEVEL_LENGTH - 45, y: GROUND_Y });
          if (Math.random() < 0.5) {
            spawnPickup(arenaCenter - 95 + Math.random() * 150, 80, Math.random() < 0.5 ? 'musang' : 'bio');
          }
        }
      }
    }

    if (Math.abs(e.x - hero.x) < e.w * 0.38 + 6 && Math.abs((e.y - e.h * 0.5) - (hero.y - 20)) < e.h * 0.42 + 12) {
      hurtHero(10);
    }
  }

  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    if (b.x < camX - 40 || b.x > camX + W + 40 || b.y < -30 || b.y > GROUND_Y + 6) {
      bullets.splice(i, 1);
      continue;
    }

    if (b.fromEnemy) {
      if (Math.hypot(b.x - hero.x, b.y - (hero.y - 20)) < b.r + 8) {
        hurtHero(b.dmg);
        bullets.splice(i, 1);
      }
    } else {
      for (const e of enemies) {
        if (Math.hypot(b.x - e.x, b.y - (e.y - e.h * 0.5)) < b.r + e.w * 0.5) {
          sfx.hitMeat(true);
          damageEnemy(e, 40, Math.sign(b.vx) || 1, false);
          spawnSNKExplosion(b.x, b.y, 1, 4, 0.55);
          bullets.splice(i, 1);
          break;
        }
      }
    }
  }
}

function updateEffects(dt) {
  for (let i = explosions.length - 1; i >= 0; i--) {
    const ex = explosions[i];
    if (ex.delay > 0) {
      ex.delay -= dt;
      continue;
    }
    ex.frameTimer += dt;
    if (ex.frameTimer >= 0.055) {
      ex.frameTimer = 0;
      ex.frame++;
      if (ex.frame >= 8) {
        explosions.splice(i, 1);
      }
    }
  }

  for (let i = debrisList.length - 1; i >= 0; i--) {
    const db = debrisList[i];
    db.vy += GRAVITY * 0.85 * dt;
    db.x += db.vx * dt;
    db.y += db.vy * dt;
    db.rot += db.vrot * dt;
    db.life -= dt;
    if (db.y >= GROUND_Y - 2 && db.vy > 0) {
      db.y = GROUND_Y - 2;
      if (db.bounces > 0) {
        db.bounces--;
        db.vy *= -0.46;
        db.vx *= 0.72;
      } else {
        db.vy = 0;
        db.vx *= 0.8;
        db.vrot *= 0.7;
      }
    }
    if (db.life <= 0) debrisList.splice(i, 1);
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.vy += pt.grav * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.y > GROUND_Y && pt.grav > 0) {
      pt.y = GROUND_Y;
      pt.vy *= -0.35;
      pt.vx *= 0.65;
    }
    pt.life -= dt;
    if (pt.life <= 0) particles.splice(i, 1);
  }

  for (let i = popups.length - 1; i >= 0; i--) {
    const pp = popups[i];
    pp.y += pp.vy * dt;
    pp.vy *= 0.92;
    pp.life -= dt;
    if (pp.life <= 0) popups.splice(i, 1);
  }
}

// Rendering
function render() {
  const art = getArtCache();
  ctx.save();

  if (shakeTime > 0) {
    const sx = (Math.random() - 0.5) * shakeMag * 2;
    const sy = (Math.random() - 0.5) * shakeMag * 2;
    ctx.translate(Math.round(sx), Math.round(sy));
  }

  // 1. High-Bit Penang Sky, Volumetric Clouds, Komtar, Penang Bridge & Heritage Shophouses!
  drawPenangBackground(ctx, camX, W, H, time);
  drawGround(ctx, camX, W, GROUND_Y, H, time);

  // World-space entities
  ctx.save();
  ctx.translate(-Math.round(camX), 0);

  for (const fp of firePools) {
    pxRect(ctx, fp.x - fp.width / 2, fp.y - 3, fp.width, 4, '#fb5607');
    pxRect(ctx, fp.x - fp.width / 3, fp.y - 5, (fp.width * 2) / 3, 3, '#ffbe0b');
  }

  for (const pr of props) {
    if (pr.hitFlash > 0) pr.hitFlash -= 0.016;
    drawProp(ctx, pr, time);
  }

  for (const pow of pows) {
    drawPOWUncle(ctx, pow, time);
  }

  // Outlined SNK Weapon Crates & Penang Snacks!
  for (const pk of pickups) {
    const bob = Math.round(Math.sin(time * 8 + pk.x) * 2);
    const py = pk.y - 12 + bob;
    if (pk.kind === 'pulp') {
      pxRect(ctx, pk.x - 8, py - 6, 16, 12, '#140f1d');
      pxRect(ctx, pk.x - 7, py - 5, 14, 10, '#ca8a04');
      pxRect(ctx, pk.x - 5, py - 3, 10, 6, '#fef08a');
      pxRect(ctx, pk.x - 3, py - 2, 6, 2, '#ffffff');
    } else if (pk.kind === 'mangosteen') {
      pxRect(ctx, pk.x - 7, py - 7, 14, 13, '#140f1d');
      pxRect(ctx, pk.x - 6, py - 6, 12, 11, '#5a189a');
      pxRect(ctx, pk.x - 3, py - 9, 6, 3, '#52b788');
      pxRect(ctx, pk.x - 3, py - 3, 6, 5, '#ffffff');
    } else {
      const v = DURIAN_VARIETIES[pk.kind];
      pxRect(ctx, pk.x - 10, py - 10, 20, 18, '#140f1d');
      pxRect(ctx, pk.x - 9, py - 9, 18, 16, '#e9c46a');
      pxRect(ctx, pk.x - 7, py - 7, 14, 12, '#1d3557');
      ctx.fillStyle = v.spikeColor;
      ctx.font = 'bold 9px monospace';
      ctx.fillText(v.badge, pk.x - 3, py + 2);
    }
  }

  for (const e of enemies) {
    drawEnemy(ctx, e, time);
    if (e.type === 'crab_mech' && e.hp < e.maxHp) {
      pxRect(ctx, e.x - 16, e.y - 48, 32, 4, '#140f1d');
      pxRect(ctx, e.x - 15, e.y - 47, Math.round(30 * (e.hp / e.maxHp)), 2, '#ff006e');
    }
  }

  // Hero & Durian Meteor Hammer!
  drawHero(ctx, hero, time, flail.state !== 'idle');
  drawDurianFlail(
    ctx,
    hero.x,
    hero.y,
    flail,
    DURIAN_VARIETIES[hero.durianType],
    hero.overheatTimer > 0,
    time
  );

  // Thrown Bio-Durian Bombs
  for (const bm of bombs) {
    drawDurianBall(ctx, bm.x, bm.y, DURIAN_VARIETIES.bio, bm.rot, false);
  }

  // Spinning Bouncing Pixel Debris (Stools, Woks, Rivets, Wood, Durian Husks!)
  for (const db of debrisList) {
    const dSpr = art.debris[db.kind] || art.debris.rivet;
    ctx.save();
    ctx.translate(Math.round(db.x), Math.round(db.y));
    const snapRot = Math.round(db.rot / (Math.PI / 4)) * (Math.PI / 4);
    ctx.rotate(snapRot);
    ctx.drawImage(dSpr, -(dSpr.width >> 1), -(dSpr.height >> 1));
    ctx.restore();
  }

  // Bio-Stench Gas Clouds
  for (const g of gasClouds) {
    const fade = Math.min(1, g.life / 1.0);
    for (const pf of g.puffs) {
      const wx = g.x + pf.ox + Math.sin(time * 2.5 + pf.phase) * 5;
      const wy = g.y + pf.oy - ((1 - g.life / g.maxLife) * 14) + Math.cos(time * 2 + pf.phase) * 3;
      ctx.fillStyle = `rgba(158, 240, 26, ${(0.3 * fade).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(Math.round(wx), Math.round(wy), pf.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(217, 249, 157, ${(0.2 * fade).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(Math.round(wx - 2), Math.round(wy - 2), pf.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // SNK Layered Fireball -> Charcoal Smoke Explosions!
  for (const ex of explosions) {
    if (ex.delay > 0) continue;
    const spr = art.explosions[Math.min(7, ex.frame)];
    const w = Math.round(spr.width * ex.scale);
    const h = Math.round(spr.height * ex.scale);
    ctx.drawImage(spr, Math.round(ex.x - w / 2), Math.round(ex.y - h / 2), w, h);
  }

  // Bullets (outlined glowing energy orbs)
  for (const b of bullets) {
    pxRect(ctx, b.x - b.r - 1, b.y - b.r - 1, b.r * 2 + 2, b.r * 2 + 2, '#140f1d');
    pxRect(ctx, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2, b.color);
    pxRect(ctx, b.x - b.r + 1, b.y - b.r + 1, Math.max(2, b.r * 2 - 2), Math.max(2, b.r * 2 - 2), '#ffffff');
  }

  for (const pt of particles) {
    pxRect(ctx, pt.x, pt.y, pt.size, pt.size, pt.color);
  }

  for (const pp of popups) {
    ctx.globalAlpha = Math.min(1, pp.life * 2);
    ctx.font = `bold ${Math.round(8 * pp.scale)}px "Noto Sans SC", monospace`;
    ctx.fillStyle = '#140f1d';
    ctx.fillText(pp.text, Math.round(pp.x - 18) + 1, Math.round(pp.y) + 1);
    ctx.fillStyle = pp.color;
    ctx.fillText(pp.text, Math.round(pp.x - 18), Math.round(pp.y));
    ctx.globalAlpha = 1;
  }

  ctx.restore(); // End world space

  drawHUD();

  if (state !== 'playing') {
    drawOverlay();
  }

  ctx.restore();
}

function drawHUD() {
  // Top-left: 1UP HP + Durian Heat ("上火值")
  pxRect(ctx, 8, 8, 142, 36, 'rgba(16, 12, 28, 0.86)');
  pxRect(ctx, 8, 8, 142, 2, '#ffd166');

  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 8px monospace';
  ctx.fillText('1UP AH KEONG', 14, 18);

  pxRect(ctx, 14, 21, 92, 7, '#140f1d');
  const hpRatio = hero.hp / hero.maxHp;
  const hpCol = hpRatio > 0.5 ? '#52b788' : hpRatio > 0.25 ? '#ffbe0b' : '#ef233c';
  pxRect(ctx, 15, 22, Math.round(90 * hpRatio), 5, hpCol);
  ctx.fillStyle = '#fff';
  ctx.fillText(`${Math.ceil(hero.hp)}`, 110, 27);

  ctx.fillStyle = hero.overheatTimer > 0 ? '#ffbe0b' : '#f4a261';
  ctx.fillText(hero.overheatTimer > 0 ? '上火狂暴!!' : '上火值', 14, 39);
  pxRect(ctx, 60, 33, 82, 6, '#140f1d');
  const heatCol = hero.overheatTimer > 0 && Math.floor(time * 16) % 2 === 0 ? '#ffffff' : '#fb5607';
  pxRect(ctx, 61, 34, Math.round(80 * (hero.heat / 100)), 4, heatCol);

  // Top-center: SNK Arms Box
  const curV = DURIAN_VARIETIES[hero.durianType];
  pxRect(ctx, 158, 8, 198, 36, 'rgba(16, 12, 28, 0.86)');
  pxRect(ctx, 158, 8, 198, 2, '#a3e635');

  ctx.fillStyle = curV.spikeColor;
  ctx.font = 'bold 9px "Noto Sans SC", monospace';
  const ammoStr = curV.infinite ? '∞' : hero.ammo[hero.durianType];
  ctx.fillText(`[${curV.slot}:${curV.badge}] ${curV.name} x${ammoStr}`, 165, 20);

  ctx.fillStyle = '#a3e635';
  ctx.font = 'bold 8px "Noto Sans SC", monospace';
  ctx.fillText(`毒弹[U]:${hero.bioBombs}`, 165, 36);

  ctx.fillStyle = '#ff758f';
  ctx.fillText(`果肉[L]:${hero.pulpRations}`, 238, 36);

  const order = ['kampung', 'musang', 'bio', 'redprawn'];
  order.forEach((id, idx) => {
    const active = hero.durianType === id;
    const hasAmmo = hero.ammo[id] > 0;
    const sx = 306 + idx * 11;
    pxRect(ctx, sx, 27, 9, 11, active ? '#ffd166' : hasAmmo ? '#495057' : '#1b1924');
    ctx.fillStyle = active ? '#000' : '#fff';
    ctx.font = 'bold 7px monospace';
    ctx.fillText(String(idx + 1), sx + 2, 35);
  });

  // Top-right: Score
  pxRect(ctx, 364, 8, 140, 24, 'rgba(16, 12, 28, 0.86)');
  pxRect(ctx, 364, 8, 140, 2, '#ffd166');
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 9px monospace';
  ctx.fillText(`SCORE ${String(score).padStart(7, '0')}`, 372, 23);

  // Boss HP Bar
  if (bossRef && bossRef.hp > 0 && state === 'playing') {
    pxRect(ctx, 86, 266, 340, 15, 'rgba(16, 0, 43, 0.92)');
    pxRect(ctx, 88, 268, Math.round(336 * (bossRef.hp / bossRef.maxHp)), 11, '#f72585');
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 8px "Noto Sans SC", monospace';
    ctx.fillText('外星噬星母舰 · MOTHER-KRAKEN MK-PENANG', 164, 277);
  }

  if (bannerTimer > 0 && state === 'playing') {
    const flash = Math.floor(time * 10) % 2 === 0 ? '#ffd166' : '#ffffff';
    pxRect(ctx, 86, 66, 340, 24, 'rgba(0, 0, 0, 0.78)');
    pxRect(ctx, 86, 66, 340, 2, '#e63946');
    pxRect(ctx, 86, 88, 340, 2, '#e63946');
    ctx.fillStyle = flash;
    ctx.font = 'bold 12px "Noto Sans SC", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(bannerText, W / 2, 82);
    ctx.textAlign = 'left';
  }
}

function drawOverlay() {
  pxRect(ctx, 0, 0, W, H, 'rgba(10, 8, 20, 0.68)');

  ctx.textAlign = 'center';
  if (state === 'title') {
    pxRect(ctx, 64, 46, 384, 196, 'rgba(22, 16, 36, 0.94)');
    pxRect(ctx, 64, 46, 384, 3, '#ffd166');
    pxRect(ctx, 64, 239, 384, 3, '#a3e635');

    ctx.fillStyle = '#a3e635';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('NEO-PENANG 32-BIT ARCADE · HD PIXEL EDITION', W / 2, 68);

    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 25px "Noto Sans SC", monospace';
    ctx.fillText('榴莲弹头：保卫槟城', W / 2, 100);

    ctx.fillStyle = '#ff9f1c';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('DURIAN SLUG: DEFEND GEORGE TOWN!', W / 2, 118);

    ctx.fillStyle = '#f8f0d8';
    ctx.font = '10px "Noto Sans SC", monospace';
    ctx.fillText('• [J / 左键] 甩榴莲流星锤 · 长按大风车弹反外星激光！', W / 2, 144);
    ctx.fillText('• [U / 右键] 投掷发酵变异臭榴莲 · 释放生化毒雾！', W / 2, 163);
    ctx.fillText('• [L] 原地劈榴莲炫果肉回血 · 叠满触发【上火大胖子狂暴】！', W / 2, 182);
    ctx.fillText('• 砸翻茶室红胶椅、炒粿条铁锅、花三轮车，解救槟城阿伯！', W / 2, 201);

    if (Math.floor(time * 3.5) % 2 === 0) {
      ctx.fillStyle = '#a3e635';
      ctx.font = 'bold 13px "Noto Sans SC", monospace';
      ctx.fillText('>>> 按任意键 或 点击屏幕 投币开干!! (INSERT COIN) <<<', W / 2, 226);
    }
  } else if (state === 'victory') {
    pxRect(ctx, 86, 66, 340, 156, 'rgba(20, 35, 28, 0.94)');
    pxRect(ctx, 86, 66, 340, 3, '#ffd166');
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 20px "Noto Sans SC", monospace';
    ctx.fillText('MISSION COMPLETE!!', W / 2, 102);
    ctx.fillStyle = '#a3e635';
    ctx.font = 'bold 13px "Noto Sans SC", monospace';
    ctx.fillText('外星母舰已被槟城榴莲彻底臭跑！今晚汕头街加餐！', W / 2, 130);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`FINAL SCORE: ${score}`, W / 2, 160);
    ctx.fillStyle = '#ffd166';
    ctx.fillText('按 [R] 或 [Space] 再爽一局！', W / 2, 194);
  } else if (state === 'gameover') {
    pxRect(ctx, 101, 76, 310, 136, 'rgba(40, 12, 20, 0.94)');
    pxRect(ctx, 101, 76, 310, 3, '#ef233c');
    ctx.fillStyle = '#ef233c';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('MISSION FAILED', W / 2, 112);
    ctx.fillStyle = '#f8f0d8';
    ctx.font = '11px "Noto Sans SC", monospace';
    ctx.fillText('阿强倒在了榴莲壳旁… 槟城还需要你兄弟！', W / 2, 140);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 12px "Noto Sans SC", monospace';
    ctx.fillText('按 [R] 或 点击屏幕 投币复活继续干！', W / 2, 178);
  }
  ctx.textAlign = 'left';
}

// Main Loop
let lastTs = performance.now();
function loop(ts) {
  const rawDt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  time += rawDt;

  if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - rawDt);

  const anyStartInput =
    Object.keys(justPressed).length > 0 || mouse.leftJust || mouse.rightJust;

  if (state === 'title') {
    if (anyStartInput) {
      resetGame(true);
    }
  } else if (state === 'playing') {
    if (justPressed['KeyR']) {
      resetGame(true);
    } else if (hitstop > 0) {
      hitstop -= rawDt;
    } else {
      updatePlaying(rawDt);
      updateEffects(rawDt);
    }
  } else {
    updateEffects(rawDt);
    if (justPressed['KeyR'] || justPressed['Space'] || justPressed['Enter'] || mouse.leftJust) {
      resetGame(true);
    }
  }

  for (const k in justPressed) delete justPressed[k];
  mouse.leftJust = false;
  mouse.rightJust = false;

  render();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
