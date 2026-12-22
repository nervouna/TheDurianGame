// High-Detail SNK Metal Slug-Style Pixel Art Characters, 6 Durians, 2 Vehicles, 8 Aliens, 5 Bosses & Props
import {
  bakeSprite,
  px,
  dot,
  shadedBall,
  shadedCylinder,
  bakeExplosionFrames,
  bakeSpecialExplosionSets,
  bakeDebrisSprites
} from './pixel_engine.js';
import {
  renderPenangParallax,
  renderStagePlatforms,
  renderPenangGroundAndForeground
} from './art_penang.js';
import { G } from './core/state.js';
import { hdAssets } from './assets.js';
import { GROUND_Y } from './world.js';

export function pxRect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawOutlineBox(ctx, x, y, w, h, color = '#0e0918') {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  if (rw <= 0 || rh <= 0) return;
  ctx.fillStyle = color;
  ctx.fillRect(rx, ry, rw, 1);
  if (rh > 1) ctx.fillRect(rx, ry + rh - 1, rw, 1);
  if (rh > 2) {
    ctx.fillRect(rx, ry + 1, 1, rh - 2);
    if (rw > 1) ctx.fillRect(rx + rw - 1, ry + 1, 1, rh - 2);
  }
}

export function drawPenangBackground(ctx, camX, width, height, time, biome = 'georgetown') {
  renderPenangParallax(ctx, camX, width, height, 236, time, biome);
}

export function drawPlatforms(ctx, platforms, camX, biome = 'georgetown', time = 0) {
  renderStagePlatforms(ctx, platforms, camX, biome, time);
}

export function drawGround(ctx, camX, width, groundY, height, time, biome = 'georgetown') {
  renderPenangGroundAndForeground(ctx, camX, width, height, groundY, time, biome);
}

let cache = null;

function bakeDurianSprite(variety, big = false) {
  const size = big ? 38 : 28;
  const c = size >> 1;
  const r = big ? 12 : 8;

  const ramps = {
    kampung: ['#1e3518', '#31572c', '#4f772d', '#90a955', '#ecf39e'],
    musang: ['#713f12', '#a16207', '#eab308', '#fde047', '#ffffff'],
    bio: ['#2b4c08', '#4d7c0f', '#84cc16', '#bef264', '#f3e8ff'],
    redprawn: ['#590d22', '#9b2226', '#e63946', '#ff9f1c', '#fff3b0'],
    blackthorn: ['#1a0f2e', '#3c096c', '#78350f', '#f59e0b', '#fef08a'],
    bamboo: ['#083344', '#0e7490', '#22d3ee', '#a5f3fc', '#ffffff']
  };
  const ramp = ramps[variety] || ramps.kampung;

  return bakeSprite(size, size, (cx) => {
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      const tx = Math.round(c + Math.cos(a) * (r + 3));
      const ty = Math.round(c + Math.sin(a) * (r + 3));
      const mx = Math.round(c + Math.cos(a) * (r + 1));
      const my = Math.round(c + Math.sin(a) * (r + 1));
      px(cx, mx - 1, my - 1, 3, 3, ramp[1]);
      px(cx, tx - 1, ty - 1, 2, 2, ramp[3]);
      dot(cx, tx, ty, variety === 'blackthorn' ? '#140f1d' : ramp[4]);
    }

    shadedBall(cx, c, c, r, ramp, -0.45, -0.55);

    for (let dy = -r + 3; dy <= r - 3; dy += 3) {
      for (let dx = -r + 3; dx <= r - 3; dx += 3) {
        if (dx * dx + dy * dy < (r - 2) * (r - 2)) {
          dot(cx, c + dx, c + dy, ramp[0]);
          dot(cx, c + dx - 1, c + dy - 1, ramp[3]);
        }
      }
    }

    const pulpCol =
      variety === 'bio'
        ? '#c084fc'
        : variety === 'redprawn'
        ? '#ffbe0b'
        : variety === 'blackthorn'
        ? '#fb923c'
        : variety === 'bamboo'
        ? '#e0f2fe'
        : '#fde047';
    const pulpHi = variety === 'bio' ? '#f3e8ff' : '#ffffff';
    px(cx, c - r + 3, c - 1, (r - 3) * 2, 3, pulpCol);
    px(cx, c - r + 5, c, (r - 5) * 2, 1, pulpHi);

    px(cx, c - 3, c - r - 3, 6, 3, '#6c757d');
    px(cx, c - 2, c - r - 3, 3, 2, '#f8f9fa');
  }, '#140f1d');
}

function bakeChainLinks() {
  return [
    bakeSprite(8, 6, (cx) => {
      px(cx, 1, 1, 6, 4, '#6c757d');
      px(cx, 2, 2, 4, 2, '#343a40');
      px(cx, 1, 1, 4, 1, '#dee2e6');
    }),
    bakeSprite(6, 8, (cx) => {
      px(cx, 1, 1, 4, 6, '#adb5bd');
      px(cx, 1, 2, 2, 4, '#f8f9fa');
    })
  ];
}

function bakeHeroHeads() {
  const makeHead = (heroId, mode) =>
    bakeSprite(24, 22, (cx) => {
      const skin = heroId === 'anand' ? '#9c5a34' : heroId === 'mei_ling' ? '#f2c6a0' : '#e09f6d';
      const skinDk = heroId === 'anand' ? '#6f3b1e' : heroId === 'mei_ling' ? '#d49a6a' : '#ba7a4c';
      const skinHi = heroId === 'anand' ? '#c68256' : heroId === 'mei_ling' ? '#ffe5d0' : '#f3ba8c';

      if (heroId === 'mei_ling') {
        // Auntie Mei Ling: High chef bun + jade pin + crimson Nanyang bandana!
        shadedBall(cx, 6, 4, 4, ['#111', '#1a1826', '#2b2d42', '#4a4e69', '#8d99ae']);
        px(cx, 2, 2, 4, 2, '#52b788'); // jade hairpin!
        px(cx, 6, 2, 12, 6, '#1a1826');
        px(cx, 5, 5, 14, 3, '#e63946');
        px(cx, 8, 5, 9, 1, '#ffd166');
      } else if (heroId === 'anand') {
        // Mamak Anand: Wavy jet-black hair + turquoise-gold headband!
        px(cx, 5, 2, 13, 6, '#14121f');
        px(cx, 6, 0, 10, 3, '#14121f');
        px(cx, 9, 2, 4, 1, '#4a4e69');
        px(cx, 5, 6, 14, 3, '#00b4d8');
        px(cx, 8, 6, 9, 1, '#ffd166');
      } else {
        // Ah Keong: Spiky messy hair + iconic Red Rambo headband!
        px(cx, 5, 2, 13, 6, '#1a1826');
        px(cx, 3, 4, 4, 4, '#1a1826');
        px(cx, 7, 0, 4, 3, '#1a1826');
        px(cx, 13, 1, 4, 3, '#1a1826');
        px(cx, 8, 2, 3, 1, '#4a4e69');
        px(cx, 5, 6, 14, 3, '#d62828');
        px(cx, 8, 6, 9, 1, '#ff595e');
        px(cx, 4, 7, 3, 3, '#9b2226');
      }

      px(cx, 6, 7, 12, 12, skin);
      px(cx, 6, 7, 3, 12, skinDk);
      px(cx, 15, 9, 3, 8, skinHi);
      px(cx, 18, 12, 2, 3, skin);

      if (heroId === 'anand') {
        // Dashing Mamak mustache!
        px(cx, 12, 14, 6, 2, '#140f1d');
      }

      if (mode === 'eat') {
        px(cx, 13, 10, 4, 1, '#140f1d');
        px(cx, 14, 13, 4, 4, skinHi);
        px(cx, 12, 13, 8, 6, '#800f2f');
        px(cx, 15, 13, 6, 5, '#fde047');
        px(cx, 16, 14, 4, 2, '#ffffff');
      } else if (mode === 'roar') {
        px(cx, 12, 9, 5, 1, '#140f1d');
        px(cx, 13, 10, 4, 3, '#ffffff');
        px(cx, 15, 11, 2, 2, '#140f1d');
        px(cx, 12, 14, 6, 5, '#6a040f');
        px(cx, 13, 14, 4, 1, '#ffffff');
        px(cx, 13, 18, 4, 1, '#ff758f');
      } else if (mode === 'hurt') {
        px(cx, 12, 10, 2, 1, '#140f1d');
        px(cx, 14, 11, 2, 1, '#140f1d');
        px(cx, 12, 12, 2, 1, '#140f1d');
        px(cx, 12, 16, 5, 2, '#ffffff');
        px(cx, 13, 16, 3, 1, '#6a040f');
        px(cx, 8, 12, 2, 3, '#72efdd');
        dot(cx, 8, 12, '#ffffff');
      } else if (mode === 'overheat') {
        px(cx, 12, 9, 5, 1, '#590d22');
        px(cx, 13, 10, 4, 3, '#ffbe0b');
        px(cx, 15, 10, 2, 2, '#ffffff');
        px(cx, 12, 15, 6, 3, '#fb5607');
        px(cx, 13, 15, 4, 1, '#ffffff');
      } else if (mode === 'grin') {
        px(cx, 12, 8, 5, 1, '#140f1d');
        px(cx, 13, 10, 4, 3, '#ffffff');
        px(cx, 15, 10, 2, 2, '#140f1d');
        px(cx, 12, 15, 5, 2, '#140f1d');
        px(cx, 13, 15, 4, 1, '#ffffff');
        dot(cx, 17, 14, '#ffffff');
      } else {
        px(cx, 12, 9, 5, 1, '#140f1d');
        px(cx, 13, 10, 4, 3, '#ffffff');
        px(cx, 15, 10, 2, 3, '#140f1d');
        px(cx, 13, 16, 4, 1, '#ffffff');
      }
    });

  const out = {};
  for (const h of ['ah_keong', 'mei_ling', 'anand']) {
    out[h] = {
      normal: makeHead(h, 'normal'),
      roar: makeHead(h, 'roar'),
      eat: makeHead(h, 'eat'),
      hurt: makeHead(h, 'hurt'),
      overheat: makeHead(h, 'overheat'),
      grin: makeHead(h, 'grin')
    };
  }
  return out;
}

function bakeVehicleSprites() {
  // 1. Armed Penang Trishaw Slug Chassis!
  const trishawHull = bakeSprite(68, 46, (cx) => {
    // Reinforced Floral Armored Canopy
    px(cx, 6, 4, 28, 12, '#d62828');
    px(cx, 8, 6, 24, 8, '#ff4d6d');
    dot(cx, 12, 8, '#ffd166');
    dot(cx, 20, 9, '#a3e635');
    dot(cx, 27, 7, '#ffd166');

    // Dorsal Whole-Durian Mortar Tube angled 45 deg!
    px(cx, 8, 14, 14, 8, '#495057');
    px(cx, 6, 12, 10, 5, '#adb5bd');
    px(cx, 5, 11, 4, 6, '#ffbe0b');

    // Heavy Riveted Sidecar Armor Tub with SNK Hazard Trim!
    px(cx, 8, 20, 44, 16, '#2b2d42');
    px(cx, 10, 22, 40, 10, '#4a4e69');
    for (let hx = 10; hx < 48; hx += 6) {
      px(cx, hx, 32, 3, 3, '#ffbe0b');
      px(cx, hx + 3, 32, 3, 3, '#140f1d');
    }

    // Twin Brass Durian-Seed Vulcan Gatling Barrels in front!
    shadedCylinder(cx, 48, 20, 18, 5, ['#713f12', '#a16207', '#eab308', '#fde047', '#ffffff'], true);
    shadedCylinder(cx, 48, 26, 18, 5, ['#713f12', '#a16207', '#eab308', '#fde047', '#ffffff'], true);
    px(cx, 58, 19, 3, 13, '#343a40');
    px(cx, 63, 19, 3, 13, '#343a40');
  });

  // 2. Bipedal Hawker Wok-Mech Exosuit Torso!
  const wokMechTorso = bakeSprite(58, 46, (cx) => {
    // Shoulder LPG Rocket Pods!
    shadedCylinder(cx, 6, 4, 14, 12, ['#590d22', '#9b2226', '#d62828', '#ff4d6d', '#ffb3c1'], true);
    px(cx, 18, 5, 4, 10, '#ffbe0b');

    // Heavy Yellow/Steel Hawker Exosuit Chassis
    shadedBall(cx, 26, 24, 16, ['#432818', '#9a5b13', '#eab308', '#fde047', '#ffffff']);
    px(cx, 12, 26, 28, 14, '#495057');
    for (let hx = 14; hx < 38; hx += 6) {
      px(cx, hx, 35, 3, 4, '#ffbe0b');
      px(cx, hx + 3, 35, 3, 4, '#140f1d');
    }

    // Front Giant Cast-Iron Wok Shield + Flamethrower Nozzle!
    shadedBall(cx, 44, 24, 11, ['#14161f', '#212529', '#343a40', '#6c757d', '#dee2e6'], -0.5, -0.5);
    px(cx, 48, 21, 8, 6, '#fb5607');
    px(cx, 52, 22, 5, 4, '#fde047');
  });

  return { trishawHull, wokMechTorso };
}

export function bakeDebris() {
  return bakeDebrisSprites();
}

export function bakePropSprites() {
  const hawker_cart = bakeSprite(62, 68, (cx) => {
    px(cx, 29, 12, 3, 32, '#6c757d');
    for (let ux = 4; ux < 56; ux += 8) {
      px(cx, ux, 4, 4, 8, '#d62828');
      px(cx, ux + 4, 4, 4, 8, '#f8f9fa');
      px(cx, ux, 12, 4, 2, '#9b2226');
      px(cx, ux + 4, 12, 4, 2, '#ced4da');
    }
    px(cx, 10, 2, 40, 3, '#e63946');
    px(cx, 12, 16, 36, 2, '#e0fbfc');
    px(cx, 10, 18, 2, 9, '#d62828');
    px(cx, 13, 18, 2, 7, '#f8f9fa');
    px(cx, 8, 30, 20, 12, '#48cae4');
    px(cx, 9, 31, 18, 10, '#1d3557');
    px(cx, 10, 36, 8, 4, '#ffd166');
    px(cx, 19, 37, 6, 3, '#e63946');
    px(cx, 29, 35, 3, 7, '#582f0e');
    px(cx, 33, 36, 3, 6, '#e63946');
    px(cx, 38, 37, 16, 5, '#212529');
    px(cx, 40, 38, 6, 1, '#adb5bd');
    px(cx, 6, 42, 50, 8, '#ced4da');
    px(cx, 6, 42, 50, 2, '#ffffff');
    px(cx, 6, 50, 50, 12, '#b5171e');
    px(cx, 8, 51, 46, 10, '#d62828');
    px(cx, 9, 52, 44, 8, '#ffd166');
    px(cx, 10, 53, 42, 6, '#9b2226');
    shadedBall(cx, 16, 61, 5, ['#111', '#222', '#495057', '#adb5bd', '#fff']);
    shadedBall(cx, 46, 61, 5, ['#111', '#222', '#495057', '#adb5bd', '#fff']);
  });

  const gas_tank = bakeSprite(20, 30, (cx) => {
    px(cx, 6, 2, 8, 5, '#adb5bd');
    px(cx, 8, 4, 4, 3, '#ffd166');
    for (let y = 7; y < 27; y++) {
      px(cx, 3, y, 14, 1, '#9b2226');
      px(cx, 4, y, 10, 1, '#d62828');
      px(cx, 5, y, 4, 1, '#ff4d6d');
      px(cx, 6, y, 2, 1, '#ffb3c1');
    }
    px(cx, 3, 15, 14, 4, '#ffbe0b');
    px(cx, 5, 16, 3, 2, '#140f1d');
    px(cx, 11, 16, 3, 2, '#140f1d');
    px(cx, 4, 27, 12, 2, '#495057');
  });

  const crate = bakeSprite(28, 28, (cx) => {
    px(cx, 2, 2, 24, 24, '#7f4f24');
    px(cx, 4, 4, 20, 20, '#b07d4f');
    for (let y = 8; y < 24; y += 5) {
      px(cx, 4, y, 20, 1, '#582f0e');
      px(cx, 4, y + 1, 20, 1, '#ddb892');
    }
    px(cx, 2, 2, 24, 3, '#9c6644');
    px(cx, 2, 23, 24, 3, '#582f0e');
    px(cx, 2, 2, 3, 24, '#9c6644');
    px(cx, 23, 2, 3, 24, '#582f0e');
    shadedBall(cx, 14, 14, 4, ['#1e3518', '#31572c', '#4f772d', '#90a955', '#ecf39e']);
  });

  const trishaw = bakeSprite(54, 44, (cx) => {
    px(cx, 8, 4, 24, 12, '#e63946');
    px(cx, 10, 6, 20, 8, '#ff4d6d');
    dot(cx, 13, 8, '#ffd166');
    dot(cx, 19, 9, '#a3e635');
    dot(cx, 25, 7, '#ffd166');
    px(cx, 8, 16, 22, 14, '#7209b7');
    px(cx, 10, 18, 18, 8, '#f72585');
    px(cx, 8, 28, 36, 4, '#2b2d42');
    px(cx, 36, 18, 6, 2, '#582f0e');
    px(cx, 41, 13, 3, 16, '#adb5bd');
    px(cx, 39, 12, 6, 2, '#ffd166');
    shadedBall(cx, 18, 35, 7, ['#14161f', '#343a40', '#adb5bd', '#dee2e6', '#ffffff']);
    shadedBall(cx, 18, 35, 4, ['#1b1924', '#2b2d42', '#495057', '#6c757d', '#adb5bd']);
    shadedBall(cx, 42, 35, 7, ['#14161f', '#343a40', '#adb5bd', '#dee2e6', '#ffffff']);
    shadedBall(cx, 42, 35, 4, ['#1b1924', '#2b2d42', '#495057', '#6c757d', '#adb5bd']);
  });

  const kopitiam_set = bakeSprite(44, 28, (cx) => {
    px(cx, 2, 16, 9, 3, '#e63946');
    px(cx, 3, 19, 2, 7, '#9b2226');
    px(cx, 8, 19, 2, 7, '#9b2226');
    px(cx, 33, 16, 9, 3, '#e63946');
    px(cx, 34, 19, 2, 7, '#9b2226');
    px(cx, 39, 19, 2, 7, '#9b2226');
    px(cx, 11, 10, 22, 4, '#f8f9fa');
    px(cx, 11, 13, 22, 2, '#adb5bd');
    px(cx, 20, 15, 4, 11, '#495057');
    px(cx, 15, 25, 14, 2, '#343a40');
    px(cx, 15, 4, 4, 6, '#6f4518');
    px(cx, 15, 4, 4, 2, '#f8f9fa');
    px(cx, 17, 1, 1, 4, '#52b788');
    px(cx, 22, 7, 7, 3, '#dda15e');
  });

  // Kek Lok Si Golden Incense Urn!
  const incense_urn = bakeSprite(34, 36, (cx) => {
    px(cx, 8, 28, 4, 6, '#854d0e');
    px(cx, 22, 28, 4, 6, '#854d0e');
    shadedBall(cx, 17, 20, 10, ['#713f12', '#a16207', '#eab308', '#fde047', '#ffffff']);
    px(cx, 4, 14, 4, 8, '#eab308');
    px(cx, 26, 14, 4, 8, '#eab308');
    px(cx, 14, 4, 2, 8, '#d62828');
    px(cx, 18, 3, 2, 9, '#d62828');
  });

  // Bayan Lepas Cryo Nitrogen Tank!
  const cryo_vat = bakeSprite(24, 36, (cx) => {
    shadedCylinder(cx, 4, 6, 16, 26, ['#083344', '#0e7490', '#06b6d4', '#67e8f9', '#ffffff']);
    px(cx, 3, 4, 18, 4, '#475569');
    px(cx, 3, 30, 18, 4, '#475569');
    px(cx, 8, 15, 8, 6, '#fef08a');
  });

  const kopitiam_table = bakeSprite(48, 32, (cx) => {
    // Flanking Penang red plastic stools
    px(cx, 2, 18, 10, 3, '#e63946');
    px(cx, 3, 18, 8, 1, '#ff758f');
    px(cx, 3, 21, 2, 9, '#9b2226');
    px(cx, 9, 21, 2, 9, '#9b2226');
    px(cx, 36, 18, 10, 3, '#e63946');
    px(cx, 37, 18, 8, 1, '#ff758f');
    px(cx, 37, 21, 2, 9, '#9b2226');
    px(cx, 43, 21, 2, 9, '#9b2226');

    // Classic marble-top kopitiam round table + cast-iron pedestal
    px(cx, 11, 11, 26, 4, '#f8f9fa');
    px(cx, 12, 12, 24, 1, '#dee2e6');
    dot(cx, 18, 12, '#adb5bd');
    dot(cx, 29, 13, '#adb5bd');
    px(cx, 12, 15, 24, 2, '#6c757d');
    px(cx, 22, 17, 4, 12, '#343a40');
    px(cx, 16, 28, 16, 3, '#212529');
    px(cx, 18, 28, 12, 1, '#6c757d');

    // Traditional kopi-O mug, green floral saucer & kaya toast / noodle bowl
    px(cx, 14, 9, 8, 2, '#dee2e6');
    px(cx, 15, 4, 6, 5, '#f8f9fa');
    px(cx, 16, 6, 4, 2, '#2d6a4f');
    px(cx, 15, 4, 6, 1, '#6f4518');
    px(cx, 26, 7, 9, 4, '#f8f9fa');
    px(cx, 27, 8, 7, 1, '#1d3557');
    px(cx, 27, 6, 6, 1, '#ffd166');
  });

  // Balik Pulau Interactive Durian Tree!
  const durian_tree = bakeSprite(56, 86, (cx) => {
    shadedCylinder(cx, 22, 28, 12, 56, ['#2b190e', '#432818', '#6f4518', '#8b5e34', '#a47148']);
    px(cx, 8, 28, 40, 6, '#432818');
    const leaf = ['#081c15', '#1b4332', '#2d6a4f', '#52b788', '#95d5b2'];
    shadedBall(cx, 16, 18, 13, leaf);
    shadedBall(cx, 28, 14, 15, leaf);
    shadedBall(cx, 40, 18, 13, leaf);
    // Ripe giant durians ready to drop!
    shadedBall(cx, 14, 37, 5, ['#713f12', '#a16207', '#eab308', '#fde047', '#ffffff']);
    shadedBall(cx, 42, 37, 5, ['#31572c', '#4f772d', '#90a955', '#ecf39e', '#ffffff']);
  });

  return {
    hawker_cart,
    gas_tank,
    crate,
    trishaw,
    trishaw_decor: trishaw,
    kopitiam_set,
    kopitiam_table,
    incense_urn,
    cryo_vat,
    durian_tree
  };
}

function bakeEnemySprites() {
  const makeMarsHead = (poisoned, flash) =>
    bakeSprite(26, 26, (cx) => {
      const ramp = flash
        ? ['#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff']
        : poisoned
        ? ['#1b4332', '#38b000', '#70e000', '#b5e48c', '#ffffff']
        : ['#3c096c', '#5a189a', '#7b2cbf', '#c77dff', '#f3d5ff'];
      shadedBall(cx, 13, 13, 10, ramp, -0.4, -0.6);
      if (!flash) {
        px(cx, 7, 8, 10, 1, ramp[0]);
        px(cx, 6, 12, 11, 1, ramp[0]);
        px(cx, 8, 6, 3, 2, ramp[4]);
      }
    });

  const makeUfo = (flash, poisoned) =>
    bakeSprite(44, 26, (cx) => {
      const domeRamp = flash
        ? ['#fff', '#fff', '#fff', '#fff', '#fff']
        : ['#0077b6', '#00b4d8', '#90e0ef', '#caf0f8', '#ffffff'];
      shadedBall(cx, 22, 11, 9, domeRamp, -0.4, -0.6);
      if (!flash) {
        shadedBall(cx, 22, 11, 4, ['#1b4332', '#2d6a4f', '#52b788', '#95d5b2', '#d8f3dc']);
        dot(cx, 21, 11, '#111');
        dot(cx, 23, 11, '#111');
      }
      const hullMain = flash ? '#fff' : poisoned ? '#84cc16' : '#6c757d';
      const hullDark = flash ? '#fff' : '#343a40';
      const hullHi = flash ? '#fff' : '#dee2e6';
      px(cx, 3, 13, 38, 6, hullMain);
      px(cx, 6, 12, 32, 2, hullHi);
      px(cx, 5, 17, 34, 3, hullDark);
      px(cx, 14, 20, 16, 3, '#ff006e');
    });

  const makeCrabChassis = (flash, poisoned) =>
    bakeSprite(52, 38, (cx) => {
      const ramp = flash
        ? ['#fff', '#fff', '#fff', '#fff', '#fff']
        : poisoned
        ? ['#2b4c08', '#4d7c0f', '#65a30d', '#a3e635', '#ecfccb']
        : ['#1d2029', '#343a40', '#495057', '#8d99ae', '#edf2f4'];

      px(cx, 36, 2, 5, 10, ramp[1]);
      px(cx, 42, 4, 5, 8, ramp[1]);
      shadedBall(cx, 26, 20, 15, ramp, -0.45, -0.55);
      px(cx, 6, 16, 40, 16, ramp[2]);
      px(cx, 8, 14, 36, 3, ramp[3]);
      px(cx, 6, 28, 40, 4, ramp[0]);

      if (!flash) {
        for (let hx = 8; hx < 42; hx += 6) {
          px(cx, hx, 28, 3, 3, '#ffbe0b');
          px(cx, hx + 3, 28, 3, 3, '#140f1d');
        }
        shadedBall(cx, 16, 22, 5, ['#590d22', '#a4133c', '#ff0054', '#ffbe0b', '#ffffff']);
      }
    });

  // Stage 1 Boss: Mother-Kraken MK-Penang
  const makeBossHull = (flash, poisoned) =>
    bakeSprite(118, 76, (cx) => {
      const hullRamp = flash
        ? ['#fff', '#fff', '#fff', '#fff', '#fff']
        : poisoned
        ? ['#1b4332', '#2d6a4f', '#52b788', '#95d5b2', '#ffffff']
        : ['#10002b', '#240046', '#3c096c', '#7b2cbf', '#e0aaff'];

      shadedBall(cx, 59, 24, 20, ['#03045e', '#0077b6', '#00b4d8', '#90e0ef', '#ffffff'], -0.4, -0.6);
      if (!flash) {
        shadedBall(cx, 59, 25, 13, ['#590d22', '#a4133c', '#f72585', '#ff758f', '#ffffff'], -0.3, -0.5);
        px(cx, 51, 23, 16, 1, '#590d22');
        px(cx, 53, 27, 12, 1, '#590d22');
      }
      px(cx, 12, 34, 94, 26, hullRamp[2]);
      px(cx, 4, 40, 110, 16, hullRamp[1]);
      px(cx, 16, 32, 86, 5, hullRamp[3]);
      px(cx, 22, 32, 42, 2, hullRamp[4]);
      px(cx, 14, 56, 90, 6, hullRamp[0]);
      if (!flash) {
        shadedBall(cx, 24, 47, 5, ['#1b4332', '#38b000', '#70e000', '#ccff33', '#ffffff']);
        shadedBall(cx, 94, 47, 5, ['#1b4332', '#38b000', '#70e000', '#ccff33', '#ffffff']);
        shadedBall(cx, 59, 47, 11, ['#10002b', '#590d22', '#ff0054', '#ffbe0b', '#ffffff'], -0.2, -0.3);
      }
    });

  // Stage 2 Boss Head: Mecha-Naga Pagoda Serpent!
  const makeNagaHead = (flash) =>
    bakeSprite(64, 52, (cx) => {
      const ramp = flash
        ? ['#fff', '#fff', '#fff', '#fff', '#fff']
        : ['#713f12', '#a16207', '#eab308', '#fde047', '#ffffff'];
      // Swept Golden Dragon Horns!
      px(cx, 36, 4, 22, 6, ramp[3]);
      px(cx, 44, 10, 16, 5, ramp[2]);
      // Armored Serpent Skull & Snout
      shadedBall(cx, 28, 26, 16, ramp, -0.4, -0.6);
      px(cx, 6, 20, 26, 14, ramp[2]);
      px(cx, 8, 18, 20, 4, ramp[3]);
      // Roaring Plasma Maw + Fangs!
      px(cx, 8, 32, 22, 10, '#590d22');
      px(cx, 10, 32, 3, 5, '#ffffff');
      px(cx, 18, 32, 3, 4, '#ffffff');
      if (!flash) {
        shadedBall(cx, 20, 23, 5, ['#1b4332', '#38b000', '#70e000', '#ccff33', '#ffffff']);
      }
    });

  // Stage 3 Boss: Wafer Overlord 9000 Core!
  const makeWaferBoss = (flash) =>
    bakeSprite(108, 78, (cx) => {
      const ramp = flash
        ? ['#fff', '#fff', '#fff', '#fff', '#fff']
        : ['#0d1b2a', '#1b263b', '#415a77', '#778da9', '#e0e1dd'];
      px(cx, 16, 12, 76, 54, ramp[2]);
      px(cx, 10, 20, 88, 38, ramp[1]);
      if (!flash) {
        // Giant Iridescent Silicon Wafer Disc in Center!
        shadedBall(cx, 54, 39, 22, ['#240046', '#3a0ca3', '#4361ee', '#4cc9f0', '#ffffff']);
        // Etched circuit grid lines on wafer
        for (let gx = 38; gx <= 70; gx += 8) px(cx, gx, 22, 1, 34, '#f72585');
        for (let gy = 24; gy <= 54; gy += 8) px(cx, 36, gy, 36, 1, '#72efdd');
        shadedBall(cx, 54, 39, 8, ['#590d22', '#d00000', '#ff0054', '#ffbe0b', '#ffffff']);
      }
    });

  // Stage 4 Boss: Dreadnought Belacan-X Warship!
  const makeLeviathanBoss = (flash) =>
    bakeSprite(124, 82, (cx) => {
      const ramp = flash
        ? ['#fff', '#fff', '#fff', '#fff', '#fff']
        : ['#0d1b2a', '#1d3557', '#457b9d', '#a8dadc', '#ffffff'];
      // Naval Conning Tower, Armored Bridge Windows & Radar Mast
      px(cx, 54, 8, 40, 26, ramp[2]);
      px(cx, 58, 12, 22, 6, flash ? '#fff' : '#00f5d4');
      px(cx, 68, 0, 6, 10, '#ffbe0b');
      px(cx, 62, 2, 18, 3, '#e63946');
      // Heavy Sloped Battleship Hull + Bio-Crab Prow!
      px(cx, 10, 32, 106, 38, ramp[1]);
      px(cx, 16, 28, 94, 8, ramp[2]);
      px(cx, 18, 28, 56, 2, ramp[3]);
      if (!flash) {
        // SNK Yellow-Black Hazard Deck Stripe & Armor Seams!
        for (let hx = 16; hx < 108; hx += 8) {
          px(cx, hx, 36, 4, 4, '#ffbe0b');
          px(cx, hx + 4, 36, 4, 4, '#140f1d');
          dot(cx, hx + 2, 46, ramp[3]);
        }
        // Twin Naval Turret Barrels pointing left!
        shadedCylinder(cx, 2, 20, 38, 7, ['#212529', '#343a40', '#6c757d', '#adb5bd', '#ffffff'], true);
        shadedCylinder(cx, 4, 42, 34, 8, ['#212529', '#343a40', '#6c757d', '#adb5bd', '#ffffff'], true);
        // Menacing Crimson Bio-Pincer Ram at Bow!
        shadedBall(cx, 16, 56, 9, ['#590d22', '#9b2226', '#e63946', '#ff758f', '#ffffff']);
        // Glowing Abyssal Torpedo Ports
        for (const tx of [42, 66, 90]) {
          shadedBall(cx, tx, 56, 6, ['#590d22', '#9b2226', '#ff0054', '#ffbe0b', '#ffffff']);
        }
      }
    });

  // Stage 5 Final Boss: Emperor Zorgon!
  const makeEmperorBoss = (flash, mutated) =>
    bakeSprite(122, 92, (cx) => {
      const armorRamp = flash
        ? ['#fff', '#fff', '#fff', '#fff', '#fff']
        : mutated
        ? ['#1e3518', '#4d7c0f', '#84cc16', '#fde047', '#ffffff']
        : ['#10002b', '#3c096c', '#7b2cbf', '#c77dff', '#ffffff'];
      const goldRamp = flash
        ? ['#fff', '#fff', '#fff', '#fff', '#fff']
        : ['#713f12', '#a16207', '#eab308', '#fde047', '#ffffff'];

      // Sweeping Imperial Hover-Throne Wings & Spires!
      px(cx, 6, 36, 110, 18, armorRamp[1]);
      px(cx, 12, 32, 98, 8, goldRamp[2]);
      px(cx, 16, 54, 90, 20, armorRamp[0]);
      // Ribbed Golden Chest Armor Plates
      for (let ry = 40; ry <= 64; ry += 6) {
        px(cx, 32, ry, 58, 4, armorRamp[2]);
        px(cx, 36, ry + 1, 50, 2, goldRamp[3]);
      }

      // Colossal Spiked Pauldrons (Left & Right)
      shadedBall(cx, 24, 44, 16, armorRamp, -0.4, -0.5);
      shadedBall(cx, 98, 44, 16, armorRamp, -0.4, -0.5);
      px(cx, 8, 28, 10, 6, goldRamp[3]);
      px(cx, 104, 28, 10, 6, goldRamp[3]);

      // Horned Alien Warlord Head + Golden Durian Crown!
      shadedBall(cx, 61, 26, 16, armorRamp, -0.35, -0.55);
      px(cx, 43, 6, 36, 8, goldRamp[2]);
      px(cx, 45, 1, 6, 7, goldRamp[3]);
      px(cx, 58, 0, 6, 9, '#ff0054');
      px(cx, 71, 1, 6, 7, goldRamp[3]);

      if (!flash) {
        // Three Fierce Slanted Emperor Eyes + Snarling Fangs!
        px(cx, 49, 23, 8, 4, '#ffbe0b');
        px(cx, 65, 23, 8, 4, '#ffbe0b');
        px(cx, 58, 17, 6, 4, '#ff0054');
        px(cx, 52, 31, 18, 5, '#590d22');
        for (let fx = 54; fx <= 66; fx += 4) px(cx, fx, 31, 2, 3, '#ffffff');

        // Pulsating Core Reactor in Chest + Thruster Nozzles Below!
        shadedBall(cx, 61, 54, 11, ['#590d22', '#d00000', '#ff0054', '#fde047', '#ffffff']);
        shadedBall(cx, 38, 74, 7, ['#03045e', '#0077b6', '#00b4d8', '#90e0ef', '#ffffff']);
        shadedBall(cx, 84, 74, 7, ['#03045e', '#0077b6', '#00b4d8', '#90e0ef', '#ffffff']);
      }
    });

  return {
    marsNormal: makeMarsHead(false, false),
    marsPoison: makeMarsHead(true, false),
    marsFlash: makeMarsHead(false, true),
    ufoNormal: makeUfo(false, false),
    ufoPoison: makeUfo(false, true),
    ufoFlash: makeUfo(true, false),
    crabNormal: makeCrabChassis(false, false),
    crabPoison: makeCrabChassis(false, true),
    crabFlash: makeCrabChassis(true, false),
    bossNormal: makeBossHull(false, false),
    bossPoison: makeBossHull(false, true),
    bossFlash: makeBossHull(true, false),
    nagaNormal: makeNagaHead(false),
    nagaFlash: makeNagaHead(true),
    waferNormal: makeWaferBoss(false),
    waferFlash: makeWaferBoss(true),
    leviathanNormal: makeLeviathanBoss(false),
    leviathanFlash: makeLeviathanBoss(true),
    emperorNormal: makeEmperorBoss(false, false),
    emperorMutated: makeEmperorBoss(false, true),
    emperorFlash: makeEmperorBoss(true, false)
  };
}

export function getArtCache() {
  if (cache) return cache;
  const varieties = ['kampung', 'musang', 'bio', 'redprawn', 'blackthorn', 'bamboo'];
  const durians = {};
  for (const v of varieties) {
    durians[v] = bakeDurianSprite(v, false);
    durians[`${v}_big`] = bakeDurianSprite(v, true);
  }
  const specialExp = bakeSpecialExplosionSets();
  cache = {
    durians,
    chains: bakeChainLinks(),
    heroHeads: bakeHeroHeads(),
    vehicles: bakeVehicleSprites(),
    props: bakePropSprites(),
    enemies: bakeEnemySprites(),
    explosions: bakeExplosionFrames(),
    thermobaricExplosions: specialExp.thermobaric,
    cryoExplosions: specialExp.cryo,
    debris: bakeDebris()
  };
  return cache;
}

// ============================================================================
// DYNAMIC ARTICULATED RENDERERS (HEROES, VEHICLES, ENEMIES, BOSSES, SHOP)
// ============================================================================

const HERO_RIBBON_STYLES = {
  ah_keong: { base: '#d62828', hi: '#ff595e', sh: '#9b2226', backOff: 4, yOff: -40, forked: true },
  mei_ling: { base: '#f59e0b', hi: '#ffd166', sh: '#b45309', backOff: 7, yOff: -41, forked: true },
  anand: { base: '#ff9f1c', hi: '#fde047', sh: '#c2410c', backOff: 4, yOff: -34, forked: false }
};

const HERO_LEG_PROFILES = {
  ah_keong: { hipCutPx: 64, skin: '#e09f6d', skinDk: '#ba7a4c', cuff: '#1d3557', shoe: '#2a9d8f', hipY: -16 },
  mei_ling: { hipCutPx: 70, skin: '#f2c6a0', skinDk: '#d49a6a', cuff: '#25293e', shoe: '#6f4518', hipY: -13 },
  anand: { hipCutPx: 74, skin: '#9c5a34', skinDk: '#6f3b1e', cuff: '#1d4ed8', shoe: '#b07d4f', hipY: -11 }
};

function drawContactShadow(ctx, x, y, baseW, airHeight) {
  const scale = Math.max(0.36, 1 - airHeight / 145);
  const alpha = Math.max(0.18, 0.54 * scale);
  const w = Math.max(6, Math.round(baseW * scale));
  const h = Math.max(2, Math.round(4 * scale));
  pxRect(ctx, x - w * 0.5, y - h * 0.5, w, h, `rgba(0, 0, 0, ${alpha.toFixed(2)})`);
  pxRect(
    ctx,
    x - w * 0.34,
    y - 1,
    w * 0.68,
    Math.max(1, h - 2),
    `rgba(0, 0, 0, ${(alpha * 0.55).toFixed(2)})`
  );
}

function resolveHeroDrawParams(p, time, isAttacking) {
  const anim = p.anim || null;
  const facing = (p.facing || 1) >= 0 ? 1 : -1;
  const moving = Math.abs(p.vx || 0) > 8;
  const pose = anim
    ? anim.pose
    : p.eatAnim > 0
    ? 'eat'
    : isAttacking
    ? 'attack'
    : !p.onGround && !p.isPreview
    ? (p.vy || 0) <= 0
      ? 'jump_rise'
      : 'jump_fall'
    : moving
    ? 'run'
    : 'idle';

  const squashX = anim ? anim.squashX : p.eatAnim > 0 ? 1.12 : 1;
  const squashY = anim ? anim.squashY : p.eatAnim > 0 ? 0.94 : 1;
  const stridePhase = anim ? anim.stridePhase : time * 16;
  const bob = anim
    ? anim.bobOffset
    : pose === 'run'
    ? Math.abs(Math.sin(stridePhase)) * 3.0
    : Math.sin(time * 4.2) * 0.8;
  const lean = anim ? anim.leanAngle : isAttacking ? 0.14 : pose === 'run' ? 0.1 : 0;
  const hurtFlash = anim ? anim.hurtFlash : 0;
  const airHeight = p.onGround || p.isPreview ? 0 : Math.max(0, Math.min(110, GROUND_Y - p.y));

  return { facing, pose, squashX, squashY, stridePhase, bob, lean, hurtFlash, airHeight };
}

function getLocalRibbonPoints(p, heroId, time, params) {
  const style = HERO_RIBBON_STYLES[heroId] || HERO_RIBBON_STYLES.ah_keong;
  const anim = p.anim;
  if (anim && Array.isArray(anim.ribbonNodes) && anim.ribbonNodes.length >= 2) {
    const n0 = anim.ribbonNodes[0];
    if (
      Number.isFinite(n0.x) &&
      Number.isFinite(n0.y) &&
      Math.hypot(n0.x - p.x, n0.y - p.y) <= 48
    ) {
      return anim.ribbonNodes.map((n) => ({ x: n.x - p.x, y: n.y - p.y }));
    }
  }

  const pts = [];
  const dir = params.facing;
  const speedBias = Math.min(1, Math.abs(p.vx || 0) / 140);
  const startX = -dir * style.backOff;
  const startY = (style.yOff - params.bob) * params.squashY;
  for (let i = 0; i < 5; i++) {
    const wave = Math.sin(time * (10 + speedBias * 5) - i * 1.15) * (1.2 + i * 0.55);
    pts.push({
      x: startX - dir * i * (3.2 + speedBias * 0.6),
      y: startY + i * (0.9 - speedBias * 0.55) + wave
    });
  }
  return pts;
}

function drawHeroRibbon(ctx, p, heroId, time, params, silhouetteOnly = false) {
  const style = HERO_RIBBON_STYLES[heroId] || HERO_RIBBON_STYLES.ah_keong;
  const pts = getLocalRibbonPoints(p, heroId, time, params);
  if (pts.length < 2) return;

  const samples = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    samples.push({ x: a.x, y: a.y, seg: i });
    samples.push({ x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5, seg: i });
  }
  samples.push({ x: pts[pts.length - 1].x, y: pts[pts.length - 1].y, seg: pts.length - 1 });

  if (silhouetteOnly) {
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const w = i < 4 ? 3 : i < 7 ? 2 : 1;
      drawOutlineBox(ctx, s.x - 1, s.y - 1, w + 2, w + 2, '#0e0918');
    }
    if (style.forked && pts.length >= 3) {
      const p1 = pts[1];
      const p2 = pts[2];
      const fx = p2.x - params.facing * 2;
      const fy = p2.y + 3;
      drawOutlineBox(ctx, p1.x - 1, p1.y + 1, 4, 3, '#0e0918');
      drawOutlineBox(ctx, fx - 1, fy - 1, 4, 3, '#0e0918');
    }
    return;
  }

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const w = i < 4 ? 3 : i < 7 ? 2 : 1;
    pxRect(ctx, s.x - 1, s.y - 1, w + 2, w + 2, '#140f1d');
  }
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const w = i < 4 ? 3 : i < 7 ? 2 : 1;
    const col = i >= samples.length - 2 ? style.sh : style.base;
    pxRect(ctx, s.x, s.y, w, w, col);
    if (i < samples.length - 2) {
      pxRect(ctx, s.x, s.y, w, 1, style.hi);
    }
  }

  if (style.forked && pts.length >= 3) {
    const p1 = pts[1];
    const p2 = pts[2];
    const fx = p2.x - params.facing * 2;
    const fy = p2.y + 3;
    pxRect(ctx, p1.x - 1, p1.y + 1, 4, 3, '#140f1d');
    pxRect(ctx, fx - 1, fy - 1, 4, 3, '#140f1d');
    pxRect(ctx, p1.x, p1.y + 2, 2, 1, style.sh);
    pxRect(ctx, fx, fy, 2, 1, style.base);
  }
}

function drawArticulatedHeroLeg(ctx, hipX, hipY, footX, footY, prof, isBack, silhouetteOnly = false) {
  const kneeX = (hipX + footX) * 0.5 + 2.2;
  const kneeY = (hipY + footY) * 0.5 - 0.5;
  const skinCol = isBack ? prof.skinDk : prof.skin;
  const thighW = 5;
  const calfW = 4;

  const thighX = Math.min(hipX, kneeX) - 2;
  const thighBoxW = Math.abs(kneeX - hipX) + thighW + 1;
  const shinTop = Math.min(kneeY, footY - 3);
  const shinH = Math.max(4, Math.abs(footY - 2 - kneeY) + 3);

  if (silhouetteOnly) {
    drawOutlineBox(ctx, thighX, hipY - 1, thighBoxW, 6, '#0e0918');
    drawOutlineBox(ctx, kneeX - 2, shinTop - 1, calfW + 2, shinH + 1, '#0e0918');
    drawOutlineBox(ctx, footX - 2, footY - 3, 8, 4, '#0e0918');
    return;
  }

  pxRect(ctx, thighX, hipY - 1, thighBoxW, 6, '#140f1d');
  pxRect(ctx, thighX + 1, hipY, thighBoxW - 2, 4, prof.cuff);

  pxRect(ctx, kneeX - 2, shinTop - 1, calfW + 2, shinH + 1, '#140f1d');
  pxRect(ctx, kneeX - 1, shinTop, calfW, shinH, skinCol);

  pxRect(ctx, footX - 2, footY - 3, 8, 4, '#140f1d');
  pxRect(ctx, footX - 1, footY - 2, 6, 2, prof.shoe);
}

function drawHeroPoseLegPair(ctx, prof, pose, stridePhase, moving, silhouetteOnly = false) {
  let backFootX = -4;
  let backFootY = 0;
  let frontFootX = 4;
  let frontFootY = 0;

  if (pose === 'run' || ((pose === 'attack' || pose === 'spin') && moving)) {
    const stride = Math.sin(stridePhase) * 6.5;
    const liftB = Math.max(0, -Math.cos(stridePhase)) * 4.5;
    const liftF = Math.max(0, Math.cos(stridePhase)) * 4.5;
    backFootX = -3 - stride;
    backFootY = -liftB;
    frontFootX = 3 + stride;
    frontFootY = -liftF;
  } else if (pose === 'jump_rise') {
    backFootX = -5;
    backFootY = -1;
    frontFootX = 5;
    frontFootY = -6;
  } else if (pose === 'jump_fall') {
    backFootX = -5;
    backFootY = -4;
    frontFootX = 5;
    frontFootY = -1;
  }

  drawArticulatedHeroLeg(ctx, -3, prof.hipY, backFootX, backFootY, prof, true, silhouetteOnly);
  drawArticulatedHeroLeg(ctx, 2, prof.hipY, frontFootX, frontFootY, prof, false, silhouetteOnly);
}

function computeHeroPoseTransform(p, params, time) {
  const { facing, pose, squashX, squashY, bob, lean } = params;
  const fat = p.overheatTimer > 0;
  const chompX = pose === 'eat' ? 1 + Math.sin(time * 28) * 0.06 : 1;
  const chompY = pose === 'eat' ? 1 - Math.sin(time * 28) * 0.05 : 1;
  const hop = pose === 'eat' ? Math.abs(Math.sin(time * 26)) * 1.8 : bob;
  const hurtShake = pose === 'hurt' ? Math.sin(time * 65) * 1.5 : 0;
  const lungeX =
    pose === 'attack' ? 3.5 : pose === 'spin' ? Math.sin(time * 24) * 1.5 : pose === 'hurt' ? -3 : 0;
  const tilt = lean + (pose === 'hurt' ? -0.14 : 0);
  const moving = Math.abs(p.vx || 0) > 12;
  const useArticulatedLegs =
    pose === 'run' ||
    pose === 'jump_rise' ||
    pose === 'jump_fall' ||
    ((pose === 'attack' || pose === 'spin') && moving);

  return {
    fat,
    tx: Math.round(lungeX * facing + hurtShake),
    ty: Math.round(-hop),
    sx: facing * squashX * (fat ? 1.22 : 1) * chompX,
    sy: squashY * (fat ? 1.07 : 1) * chompY,
    tilt,
    moving,
    useArticulatedLegs
  };
}

function drawHdSpriteWithFlash(ctx, sprNormal, sprFlash, isFlashing, drawArgs) {
  if (!isFlashing || !sprFlash) {
    ctx.drawImage(sprNormal, ...drawArgs);
    return;
  }
  if (!G.reduceFlashing) {
    ctx.drawImage(sprFlash, ...drawArgs);
    return;
  }
  ctx.drawImage(sprNormal, ...drawArgs);
  ctx.save();
  ctx.globalAlpha *= 0.5;
  ctx.drawImage(sprFlash, ...drawArgs);
  ctx.restore();
}

export function drawHero(ctx, p, time, isAttacking = false) {
  const heroId = p.heroId || 'ah_keong';
  const hdSpr = hdAssets.sprites[`hero_${heroId}`];
  const params = resolveHeroDrawParams(p, time, isAttacking);
  const { facing, pose, squashX, squashY, stridePhase, bob, lean, hurtFlash, airHeight } = params;
  const xform = computeHeroPoseTransform(p, params, time);
  const { fat, tx, ty, sx, sy, tilt, moving, useArticulatedLegs } = xform;

  if (hdSpr && hdSpr.normal) {
    ctx.save();
    ctx.translate(Math.round(p.x), Math.round(p.y));
    applyDownedHeroPose(ctx, p);

    if (p.invuln > 0 && pose !== 'hurt' && Math.floor(time * 24) % 2 === 0) {
      ctx.globalAlpha = 0.52;
    }

    drawContactShadow(ctx, 0, airHeight, 26, airHeight);

    if (p.shield > 0) {
      ctx.strokeStyle = 'rgba(114, 239, 221, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -24, 25 + Math.sin(time * 10) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (fat) {
      ctx.fillStyle =
        heroId === 'mei_ling'
          ? 'rgba(255, 80, 30, 0.34)'
          : heroId === 'anand'
          ? 'rgba(56, 218, 245, 0.34)'
          : 'rgba(255, 190, 11, 0.34)';
      ctx.beginPath();
      ctx.arc(0, -24, 24 + Math.sin(time * 24) * 2, 0, Math.PI * 2);
      ctx.fill();
    }

    drawHeroRibbon(ctx, p, heroId, time, params);

    ctx.save();
    ctx.translate(tx, ty);
    ctx.scale(sx, sy);
    ctx.rotate(tilt);

    const isHurtFlash = pose === 'hurt' && hurtFlash > 0.14 && Boolean(hdSpr.flash);
    const dw = hdSpr.normal.width * 0.5;
    const dh = hdSpr.normal.height * 0.5;

    if (useArticulatedLegs) {
      const prof = HERO_LEG_PROFILES[heroId] || HERO_LEG_PROFILES.ah_keong;
      const cutH = Math.min(prof.hipCutPx, hdSpr.normal.height);
      drawHeroPoseLegPair(ctx, prof, pose, stridePhase, moving);
      drawHdSpriteWithFlash(ctx, hdSpr.normal, hdSpr.flash, isHurtFlash, [
        0,
        0,
        hdSpr.normal.width,
        cutH,
        -dw * 0.5,
        -dh + 1,
        dw,
        cutH * 0.5
      ]);
    } else {
      drawHdSpriteWithFlash(ctx, hdSpr.normal, hdSpr.flash, isHurtFlash, [
        -dw * 0.5,
        -dh + 1,
        dw,
        dh
      ]);
    }

    if (pose === 'eat') {
      const puff = Math.round(Math.sin(time * 30) * 2);
      pxRect(ctx, 10, -34 + puff, 3, 3, '#fde047');
      pxRect(ctx, 13, -31 - puff, 2, 2, '#a3e635');
    } else if (pose === 'attack' || pose === 'spin') {
      pxRect(ctx, -16, -34, 6, 2, 'rgba(255, 234, 140, 0.72)');
      pxRect(ctx, -18, -28, 7, 2, 'rgba(255, 190, 11, 0.58)');
    } else if (pose === 'hurt') {
      pxRect(ctx, -12, -32, 4, 4, 'rgba(255, 77, 109, 0.75)');
    }

    ctx.restore();

    if (!p.isPreview) {
      const tagY = -54 - Math.round(Math.sin(time * 7) * 1.5);
      const tagCol = p.playerIndex === 1 ? '#72efdd' : '#ffd166';
      pxRect(ctx, -8, tagY - 7, 16, 8, 'rgba(14, 9, 24, 0.85)');
      ctx.fillStyle = tagCol;
      ctx.font = 'bold 6px monospace';
      ctx.fillText(p.playerIndex === 1 ? '2P' : '1P', -5, tagY - 1);
      pxRect(ctx, -2, tagY + 1, 4, 2, tagCol);
      pxRect(ctx, -1, tagY + 3, 2, 1, tagCol);
    }

    ctx.restore();
    return;
  }

  const art = getArtCache();
  ctx.save();
  ctx.translate(Math.round(p.x), Math.round(p.y));
  applyDownedHeroPose(ctx, p);

  if (p.invuln > 0 && pose !== 'hurt' && Math.floor(time * 24) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }

  drawContactShadow(ctx, 0, airHeight, 22, airHeight);

  if (p.shield > 0) {
    ctx.strokeStyle = 'rgba(114, 239, 221, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -20, 21 + Math.sin(time * 10) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawHeroRibbon(ctx, p, heroId, time, params);

  ctx.save();
  const lungeX = pose === 'attack' ? 3 : pose === 'hurt' ? -2.5 : 0;
  ctx.translate(Math.round(lungeX * facing), 0);
  ctx.scale(facing * squashX, squashY);
  ctx.rotate(lean + (pose === 'hurt' ? -0.14 : 0));

  const procMoving = Math.abs(p.vx || 0) > 8 && p.onGround;
  const stride = procMoving ? Math.sin(stridePhase) * 6 : pose === 'jump_rise' ? 4 : 0;
  const liftL = procMoving ? Math.max(0, -Math.cos(stridePhase) * 4) : pose === 'jump_fall' ? 3 : 0;
  const liftR = procMoving ? Math.max(0, Math.cos(stridePhase) * 4) : pose === 'jump_rise' ? 5 : 0;

  if (fat) {
    const f = Math.sin(time * 28) * 2;
    const auraCol =
      heroId === 'mei_ling'
        ? 'rgba(255, 60, 40, 0.30)'
        : heroId === 'anand'
        ? 'rgba(56, 189, 248, 0.30)'
        : 'rgba(255, 140, 20, 0.25)';
    pxRect(ctx, -16, -42 + f, 32, 40, auraCol);
  }

  const legSkin = heroId === 'anand' ? '#9c5a34' : heroId === 'mei_ling' ? '#f2c6a0' : '#e09f6d';
  const bx = Math.round(-5 - stride);
  const by = Math.round(-12 - liftL);
  pxRect(ctx, bx - 1, by - 1, 7, 11, '#140f1d');
  pxRect(ctx, bx, by, 5, 9, legSkin);
  pxRect(ctx, bx - 1, by + 9, 9, 3, '#140f1d');
  pxRect(ctx, bx, by + 10, 7, 2, '#2a9d8f');

  const fx = Math.round(1 + stride);
  const fy = Math.round(-12 - liftR);
  pxRect(ctx, fx - 1, fy - 1, 7, 11, '#140f1d');
  pxRect(ctx, fx, fy, 5, 9, legSkin);
  pxRect(ctx, fx - 1, fy + 9, 9, 3, '#140f1d');
  pxRect(ctx, fx, fy + 10, 7, 2, '#52b788');

  const tw = fat ? 22 : 14;
  const txPos = fat ? -11 : -7;
  const tyPos = Math.round(-29 - bob);

  pxRect(ctx, txPos - 1, tyPos - 1, tw + 2, 19, '#140f1d');

  if (heroId === 'mei_ling') {
    pxRect(ctx, txPos, tyPos + 11, tw, 6, '#3d405b');
    pxRect(ctx, txPos, tyPos, tw, 11, '#d62828');
    pxRect(ctx, txPos + 3, tyPos + 4, tw - 5, 12, '#ffd166');
    if (!isAttacking) {
      pxRect(ctx, txPos - 4, tyPos + 1, 4, 11, '#212529');
    }
  } else if (heroId === 'anand') {
    pxRect(ctx, txPos, tyPos + 10, tw, 7, '#0077b6');
    pxRect(ctx, txPos + 2, tyPos + 12, tw - 4, 2, '#ffd166');
    pxRect(ctx, txPos, tyPos, tw, 10, '#f8f9fa');
    pxRect(ctx, txPos, tyPos, 5, 10, '#f59e0b');
  } else {
    pxRect(ctx, txPos, tyPos + 11, tw, 6, '#1d3557');
    pxRect(ctx, txPos + 2, tyPos + 12, 3, 3, '#e9c46a');
    pxRect(ctx, txPos + tw - 5, tyPos + 13, 3, 2, '#e76f51');
    pxRect(ctx, txPos, tyPos + 10, tw, 2, '#3d2516');
    pxRect(ctx, 0, tyPos + 10, 4, 2, '#ffd166');
    pxRect(ctx, txPos, tyPos, tw, 10, '#e9ecef');
    pxRect(ctx, txPos + 4, tyPos + 1, tw - 6, 8, '#ffffff');
    if (fat) {
      pxRect(ctx, -8, tyPos + 5, 17, 6, '#e09f6d');
      pxRect(ctx, -5, tyPos + 6, 12, 4, '#f3ba8c');
      dot(ctx, 3, tyPos + 8, '#9b5835');
    }
  }

  const ribbonCol = heroId === 'anand' ? '#ff9f1c' : heroId === 'mei_ling' ? '#ffd166' : '#d62828';
  const headSet = art.heroHeads[heroId] || art.heroHeads.ah_keong;
  const headSprite = pose === 'eat' ? headSet.eat : pose === 'attack' || pose === 'spin' ? headSet.roar : headSet.normal;
  ctx.drawImage(headSprite, -11, tyPos - 18);

  const armReach = pose === 'attack' || pose === 'spin' ? 4 : 0;
  pxRect(ctx, -1 + armReach, tyPos + 2, 10, 6, '#140f1d');
  pxRect(ctx, 0 + armReach, tyPos + 3, 6, 4, legSkin);
  pxRect(ctx, 5 + armReach, tyPos + 3, 3, 4, ribbonCol);
  pxRect(ctx, 7 + armReach, tyPos + 2, 3, 5, '#ced4da');

  if (pose === 'hurt' && hurtFlash > 0.14) {
    const hurtAlpha = G.reduceFlashing ? 0.275 : 0.55;
    pxRect(ctx, -10, tyPos - 14, 20, 42, `rgba(255, 255, 255, ${hurtAlpha})`);
  }

  ctx.restore();

  if (!p.isPreview && p.playerIndex === 1) {
    ctx.fillStyle = '#72efdd';
    ctx.font = 'bold 7px monospace';
    ctx.fillText('2P', -5, -49);
  }
  ctx.restore();
}

export function drawHeroSilhouetteRim(ctx, p, time, isAttacking = false) {
  if (!ctx || !p) return;
  if (p.vehicle && p.vehicle.hp > 0) {
    drawVehicleSilhouetteRim(ctx, p.vehicle, time, p);
    return;
  }

  const heroId = p.heroId || 'ah_keong';
  const hdSpr = hdAssets.sprites[`hero_${heroId}`];
  const params = resolveHeroDrawParams(p, time, isAttacking);
  const { facing, pose, squashX, squashY, stridePhase, bob, lean } = params;
  const xform = computeHeroPoseTransform(p, params, time);
  const { fat, tx, ty, sx, sy, tilt, moving, useArticulatedLegs } = xform;

  if (hdSpr && hdSpr.silhouetteRim) {
    ctx.save();
    ctx.translate(Math.round(p.x), Math.round(p.y));
    drawHeroRibbon(ctx, p, heroId, time, params, true);

    ctx.save();
    ctx.translate(tx, ty);
    ctx.scale(sx, sy);
    ctx.rotate(tilt);

    const rim = hdSpr.silhouetteRim;
    const dw = rim.width * 0.5;
    const dh = rim.height * 0.5;

    if (useArticulatedLegs) {
      const prof = HERO_LEG_PROFILES[heroId] || HERO_LEG_PROFILES.ah_keong;
      const cutH = Math.min(prof.hipCutPx, rim.height);
      drawHeroPoseLegPair(ctx, prof, pose, stridePhase, moving, true);
      ctx.drawImage(rim, 0, 0, rim.width, cutH, -dw * 0.5, -dh + 1, dw, cutH * 0.5);
    } else {
      ctx.drawImage(rim, -dw * 0.5, -dh + 1, dw, dh);
    }

    ctx.restore();
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(Math.round(p.x), Math.round(p.y));
  drawHeroRibbon(ctx, p, heroId, time, params, true);

  ctx.save();
  const lungeX = pose === 'attack' ? 3 : pose === 'hurt' ? -2.5 : 0;
  ctx.translate(Math.round(lungeX * facing), 0);
  ctx.scale(facing * squashX, squashY);
  ctx.rotate(lean + (pose === 'hurt' ? -0.14 : 0));

  const procMoving = Math.abs(p.vx || 0) > 8 && p.onGround;
  const stride = procMoving ? Math.sin(stridePhase) * 6 : pose === 'jump_rise' ? 4 : 0;
  const liftL = procMoving ? Math.max(0, -Math.cos(stridePhase) * 4) : pose === 'jump_fall' ? 3 : 0;
  const liftR = procMoving ? Math.max(0, Math.cos(stridePhase) * 4) : pose === 'jump_rise' ? 5 : 0;

  const bx = Math.round(-5 - stride);
  const by = Math.round(-12 - liftL);
  drawOutlineBox(ctx, bx - 1, by - 1, 7, 11, '#0e0918');
  drawOutlineBox(ctx, bx - 1, by + 9, 9, 3, '#0e0918');

  const fx = Math.round(1 + stride);
  const fy = Math.round(-12 - liftR);
  drawOutlineBox(ctx, fx - 1, fy - 1, 7, 11, '#0e0918');
  drawOutlineBox(ctx, fx - 1, fy + 9, 9, 3, '#0e0918');

  const tw = fat ? 22 : 14;
  const txPos = fat ? -11 : -7;
  const tyPos = Math.round(-29 - bob);
  const rimCol = p.playerIndex === 1 ? 'rgba(114, 239, 221, 0.55)' : 'rgba(255, 214, 102, 0.55)';
  drawOutlineBox(ctx, txPos - 1, tyPos - 1, tw + 2, 19, '#0e0918');
  drawOutlineBox(ctx, txPos, tyPos, tw, 17, rimCol);
  drawOutlineBox(ctx, -11, tyPos - 18, 22, 19, '#0e0918');
  drawOutlineBox(ctx, -10, tyPos - 17, 20, 17, rimCol);

  const armReach = pose === 'attack' || pose === 'spin' ? 4 : 0;
  drawOutlineBox(ctx, -1 + armReach, tyPos + 2, 10, 6, '#0e0918');

  ctx.restore();
  ctx.restore();
}

function drawSpokedWheel(ctx, cx, cy, radius, angle, dark = false, silhouetteOnly = false) {
  const rx = Math.round(cx);
  const ry = Math.round(cy);

  if (silhouetteOnly) {
    ctx.strokeStyle = '#0e0918';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(rx, ry, radius, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }

  ctx.fillStyle = '#140f1d';
  ctx.beginPath();
  ctx.arc(rx, ry, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = dark ? '#1b1924' : '#2b2d42';
  ctx.beginPath();
  ctx.arc(rx, ry, Math.max(2, radius - 1.5), 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = dark ? '#495057' : '#adb5bd';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(rx, ry, Math.max(1.5, radius - 2.6), 0, Math.PI * 2);
  ctx.stroke();

  const spokeR = Math.max(1.5, radius - 2.6);
  ctx.strokeStyle = dark ? '#6c757d' : '#dee2e6';
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const a = angle + (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + Math.cos(a) * spokeR, ry + Math.sin(a) * spokeR);
    ctx.stroke();
  }

  ctx.fillStyle = dark ? '#6c757d' : '#ffd166';
  ctx.beginPath();
  ctx.arc(rx, ry, Math.max(1.5, radius * 0.25), 0, Math.PI * 2);
  ctx.fill();

  const lugX = rx + Math.cos(angle) * (radius * 0.42);
  const lugY = ry + Math.sin(angle) * (radius * 0.42);
  pxRect(ctx, lugX - 1, lugY - 1, 2, 2, dark ? '#adb5bd' : '#ffffff');
}

function drawSuspensionStrut(ctx, topX, topY, botX, botY) {
  ctx.strokeStyle = '#140f1d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(Math.round(topX), Math.round(topY));
  ctx.lineTo(Math.round(botX), Math.round(botY));
  ctx.stroke();

  ctx.strokeStyle = '#adb5bd';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(Math.round(topX), Math.round(topY));
  ctx.lineTo(Math.round(botX), Math.round(botY));
  ctx.stroke();

  const midY = (topY + botY) * 0.5;
  pxRect(ctx, topX - 2, midY - 1, 4, 2, '#ffbe0b');
}

function drawMechLeg(ctx, hipX, hipY, footX, footY, isBack, flash, silhouetteOnly = false) {
  const kneeX = (hipX + footX) * 0.5 + 3.5;
  const kneeY = (hipY + footY) * 0.5 - 2;
  const thighX = Math.min(hipX, kneeX) - 3;
  const thighW = Math.abs(kneeX - hipX) + 8;
  const shinTop = Math.min(kneeY, footY - 4);
  const shinH = Math.max(6, Math.abs(footY - 3 - kneeY) + 4);

  if (silhouetteOnly) {
    drawOutlineBox(ctx, thighX, hipY - 1, thighW, 9, '#0e0918');
    drawOutlineBox(ctx, kneeX - 4, shinTop - 1, 8, shinH + 1, '#0e0918');
    drawOutlineBox(ctx, kneeX - 3, kneeY - 2, 6, 5, '#0e0918');
    drawOutlineBox(ctx, footX - 6, footY - 5, 14, 5, '#0e0918');
    return;
  }

  const armorCol = flash ? '#ffffff' : isBack ? '#495057' : '#6c757d';
  const pistonCol = flash ? '#ffffff' : isBack ? '#adb5bd' : '#dee2e6';
  const trimCol = flash ? '#ffffff' : isBack ? '#ca8a04' : '#ffbe0b';

  pxRect(ctx, thighX, hipY - 1, thighW, 9, '#140f1d');
  pxRect(ctx, thighX + 1, hipY, thighW - 2, 7, armorCol);
  pxRect(ctx, hipX - 2, hipY + 1, 4, 3, trimCol);

  pxRect(ctx, kneeX - 4, shinTop - 1, 8, shinH + 1, '#140f1d');
  pxRect(ctx, kneeX - 3, shinTop, 6, shinH, armorCol);
  pxRect(ctx, kneeX - 1, shinTop + 1, 2, Math.max(2, shinH - 2), pistonCol);

  pxRect(ctx, kneeX - 3, kneeY - 2, 6, 5, '#140f1d');
  pxRect(ctx, kneeX - 2, kneeY - 1, 4, 3, trimCol);

  pxRect(ctx, footX - 6, footY - 5, 14, 5, '#140f1d');
  pxRect(ctx, footX - 5, footY - 4, 12, 3, armorCol);
  pxRect(ctx, footX + 1, footY - 4, 6, 3, trimCol);
}

function drawVehicleRiderHead(ctx, art, rider, x, y, bobY, isActive) {
  const headSet = art.heroHeads[rider.heroId || 'ah_keong'] || art.heroHeads.ah_keong;
  const spr = isActive ? headSet.roar : headSet.normal;
  const dw = spr.width * 0.58;
  const dh = spr.height * 0.58;
  ctx.drawImage(spr, Math.round(x), Math.round(y + bobY), Math.round(dw), Math.round(dh));
}

function resolveVehicleDrawParams(v, time, rider) {
  const anim = v.anim || null;
  const facing = (v.facing || 1) >= 0 ? 1 : -1;
  const moving = Math.abs(v.vx || 0) > 8;
  const suspY = anim
    ? anim.suspensionY
    : rider
    ? Math.sin(time * (v.type === 'wok_mech' ? 16 : 34)) * (moving ? 1.8 : 0.6)
    : 0;
  const pitch = anim ? anim.pitchAngle : 0;
  const wheelAngle = anim ? anim.wheelAngle : (v.vx || 0) * time * 0.1;
  const stridePhase = anim ? anim.stridePhase : moving ? time * 14 : 0;
  const recoilOffset = anim ? anim.recoilOffset : v.muzzleTimer > 0 ? -3.5 : 0;
  const riderBobY = anim ? anim.riderBobY : suspY * 0.5;
  const flash = v.hitFlash > 0;
  const airHeight = v.onGround ? 0 : Math.max(0, Math.min(110, GROUND_Y - v.y));
  return {
    anim,
    facing,
    moving,
    suspY,
    pitch,
    wheelAngle,
    stridePhase,
    recoilOffset,
    riderBobY,
    flash,
    airHeight
  };
}

function drawVehicleSilhouetteRim(ctx, v, time, rider = null) {
  if (!ctx || !v) return;
  const hdKey = v.type === 'wok_mech' ? 'vehicle_wokmech' : 'vehicle_trishaw';
  const hdVeh = hdAssets.sprites[hdKey];
  const { facing, suspY, pitch, wheelAngle, stridePhase, recoilOffset, riderBobY } =
    resolveVehicleDrawParams(v, time, rider);

  ctx.save();
  ctx.translate(Math.round(v.x), Math.round(v.y));

  ctx.save();
  ctx.scale(facing, 1);

  if (v.type === 'wok_mech') {
    const stride = v.onGround ? Math.sin(stridePhase) * 7.5 : 3.5;
    const liftBack = v.onGround ? Math.max(0, -Math.cos(stridePhase)) * 5 : 4;
    const liftFront = v.onGround ? Math.max(0, Math.cos(stridePhase)) * 5 : 2;
    drawMechLeg(ctx, -7, -18 + suspY, -7 - stride, -liftBack, true, false, true);

    ctx.save();
    ctx.translate(0, Math.round(suspY));
    ctx.translate(0, -24);
    ctx.rotate(pitch);
    ctx.translate(0, 24);
    if (hdVeh && hdVeh.silhouetteRim) {
      const rim = hdVeh.silhouetteRim;
      const dw = rim.width * 0.5;
      const dh = rim.height * 0.5;
      const splitY = Math.min(92, rim.height);
      const wokX = Math.min(92, rim.width);
      const wokW = Math.max(0, rim.width - wokX);
      const wokH = Math.max(0, Math.min(24, rim.height - splitY));
      if (rider) {
        drawOutlineBox(ctx, -6, Math.round(-63 + riderBobY), 14, 13, '#0e0918');
      }
      ctx.drawImage(rim, 0, 0, rim.width, splitY, -dw * 0.5, -dh + 2, dw, splitY * 0.5);
      if (wokW > 0 && wokH > 0) {
        ctx.drawImage(
          rim,
          wokX,
          splitY,
          wokW,
          wokH,
          -dw * 0.5 + wokX * 0.5,
          -dh + 2 + splitY * 0.5,
          wokW * 0.5,
          wokH * 0.5
        );
      }
    } else {
      if (rider) {
        drawOutlineBox(ctx, -7, Math.round(-56 + riderBobY), 14, 13, '#0e0918');
      }
      drawOutlineBox(ctx, -26, -50, 52, 34, '#0e0918');
    }
    ctx.restore();

    drawMechLeg(ctx, 3, -17 + suspY, 3 + stride, -liftFront, false, false, true);
  } else {
    const wheelDroop = v.onGround ? 0 : 1.5;
    const localWheelAngle = wheelAngle * facing;
    drawSpokedWheel(ctx, -7, -6.5 + wheelDroop, 6.5, localWheelAngle, true, true);
    drawSpokedWheel(ctx, 21, -7.5 + wheelDroop, 6.5, localWheelAngle * 1.25, true, true);

    ctx.save();
    ctx.translate(0, Math.round(suspY));
    ctx.translate(0, -16);
    ctx.rotate(pitch);
    ctx.translate(0, 16);
    if (hdVeh && hdVeh.silhouetteRim) {
      const rim = hdVeh.silhouetteRim;
      const dw = rim.width * 0.5;
      const dh = rim.height * 0.5;
      const hullH = Math.min(86, rim.height);
      ctx.drawImage(rim, 0, 0, rim.width, hullH, -dw * 0.5, -dh + 2, dw, hullH * 0.5);
      if (rider) {
        drawOutlineBox(ctx, -21, Math.round(-40 + riderBobY), 14, 13, '#0e0918');
      }
    } else {
      if (rider) {
        drawOutlineBox(ctx, -10, Math.round(-40 + riderBobY), 14, 13, '#0e0918');
      }
      drawOutlineBox(ctx, -32, -44, 64, 34, '#0e0918');
    }
    ctx.restore();

    drawSpokedWheel(ctx, -20, -9.5 + wheelDroop, 9.5, localWheelAngle, false, true);
    drawSpokedWheel(ctx, 9.5, -7.5 + wheelDroop, 7.5, localWheelAngle * 1.25, false, true);
  }

  ctx.restore();

  if (rider) {
    const aim = v.aimAngle !== undefined ? v.aimAngle : facing > 0 ? 0 : Math.PI;
    ctx.save();
    ctx.translate(0, Math.round(-30 + suspY));
    ctx.rotate(aim);
    drawOutlineBox(ctx, -5, -5, 10, 10, '#0e0918');
    drawOutlineBox(ctx, 2 + recoilOffset, -4, 22, 8, '#0e0918');
    ctx.restore();
  }

  ctx.restore();
}

export function drawVehicle(ctx, v, time, rider = null) {
  const art = getArtCache();
  const hdKey = v.type === 'wok_mech' ? 'vehicle_wokmech' : 'vehicle_trishaw';
  const hdVeh = hdAssets.sprites[hdKey];
  const {
    anim,
    facing,
    moving,
    suspY,
    pitch,
    wheelAngle,
    stridePhase,
    recoilOffset,
    riderBobY,
    flash,
    airHeight
  } = resolveVehicleDrawParams(v, time, rider);

  ctx.save();
  ctx.translate(Math.round(v.x), Math.round(v.y));

  drawContactShadow(ctx, 0, airHeight, 58, airHeight);

  if (!rider && v.hp > 0) {
    const bounce = Math.round(Math.sin(time * 9) * 3);
    pxRect(ctx, -23, -64 + bounce, 46, 12, 'rgba(14, 9, 24, 0.92)');
    pxRect(ctx, -23, -64 + bounce, 46, 2, '#ffd166');
    ctx.fillStyle = Math.floor(time * 6) % 2 === 0 ? '#ffd166' : '#a3e635';
    ctx.font = 'bold 8px monospace';
    ctx.fillText('RIDE [F]', -19, -55 + bounce);
  }

  ctx.save();
  ctx.scale(facing, 1);

  if (v.type === 'wok_mech') {
    const stride = v.onGround ? Math.sin(stridePhase) * 7.5 : 3.5;
    const liftBack = v.onGround ? Math.max(0, -Math.cos(stridePhase)) * 5 : 4;
    const liftFront = v.onGround ? Math.max(0, Math.cos(stridePhase)) * 5 : 2;

    drawMechLeg(ctx, -7, -18 + suspY, -7 - stride, -liftBack, true, flash);

    if (!v.onGround) {
      const flicker = Math.round(Math.sin(time * 40) * 2);
      pxRect(ctx, -22, -18 + suspY, 10, 15 + flicker, '#ff9f1c');
      pxRect(ctx, -19, -15 + suspY, 5, 10 + flicker, '#ffffff');
    }

    ctx.save();
    ctx.translate(0, Math.round(suspY));
    ctx.translate(0, -24);
    ctx.rotate(pitch);
    ctx.translate(0, 24);

    if (hdVeh && hdVeh.normal) {
      const dw = hdVeh.normal.width * 0.5;
      const dh = hdVeh.normal.height * 0.5;
      const splitY = Math.min(92, hdVeh.normal.height);
      const wokX = Math.min(92, hdVeh.normal.width);
      const wokW = Math.max(0, hdVeh.normal.width - wokX);
      const wokH = Math.max(0, Math.min(24, hdVeh.normal.height - splitY));
      if (rider) {
        pxRect(ctx, -7, -53, 16, 6, '#140f1d');
        pxRect(ctx, -6, -52, 14, 4, '#343a40');
        drawVehicleRiderHead(ctx, art, rider, -6, -63, riderBobY, v.muzzleTimer > 0 || moving);
      }
      drawHdSpriteWithFlash(ctx, hdVeh.normal, hdVeh.flash, flash, [
        0,
        0,
        hdVeh.normal.width,
        splitY,
        -dw * 0.5,
        -dh + 2,
        dw,
        splitY * 0.5
      ]);
      if (wokW > 0 && wokH > 0) {
        drawHdSpriteWithFlash(ctx, hdVeh.normal, hdVeh.flash, flash, [
          wokX,
          splitY,
          wokW,
          wokH,
          -dw * 0.5 + wokX * 0.5,
          -dh + 2 + splitY * 0.5,
          wokW * 0.5,
          wokH * 0.5
        ]);
      }
    } else {
      if (flash) ctx.filter = G.reduceFlashing ? 'brightness(1.5)' : 'brightness(2.2)';
      if (rider) {
        drawVehicleRiderHead(ctx, art, rider, -7, -56, riderBobY, v.muzzleTimer > 0 || moving);
      }
      ctx.drawImage(art.vehicles.wokMechTorso, -26, -50);
    }
    ctx.restore();

    drawMechLeg(ctx, 3, -17 + suspY, 3 + stride, -liftFront, false, flash);
  } else {
    const wheelDroop = v.onGround ? 0 : 1.5;
    const localWheelAngle = wheelAngle * facing;

    drawSpokedWheel(ctx, -7, -6.5 + wheelDroop, 6.5, localWheelAngle, true);
    drawSpokedWheel(ctx, 21, -7.5 + wheelDroop, 6.5, localWheelAngle * 1.25, true);
    drawSuspensionStrut(ctx, -20, -14 + suspY, -20, -9.5 + wheelDroop);
    drawSuspensionStrut(ctx, 9.5, -12 + suspY, 9.5, -7.5 + wheelDroop);

    ctx.save();
    ctx.translate(0, Math.round(suspY));
    ctx.translate(0, -16);
    ctx.rotate(pitch);
    ctx.translate(0, 16);

    if (hdVeh && hdVeh.normal) {
      const dw = hdVeh.normal.width * 0.5;
      const dh = hdVeh.normal.height * 0.5;
      const hullH = Math.min(86, hdVeh.normal.height);
      drawHdSpriteWithFlash(ctx, hdVeh.normal, hdVeh.flash, flash, [
        0,
        0,
        hdVeh.normal.width,
        hullH,
        -dw * 0.5,
        -dh + 2,
        dw,
        hullH * 0.5
      ]);
      if (rider) {
        pxRect(ctx, -22, -31, 14, 5, '#140f1d');
        drawVehicleRiderHead(ctx, art, rider, -21, -40, riderBobY, v.muzzleTimer > 0 || moving);
      }
    } else {
      if (flash) ctx.filter = G.reduceFlashing ? 'brightness(1.5)' : 'brightness(2.2)';
      if (rider) {
        drawVehicleRiderHead(ctx, art, rider, -10, -40, riderBobY, v.muzzleTimer > 0 || moving);
      }
      ctx.drawImage(art.vehicles.trishawHull, -32, -44);
    }
    ctx.restore();

    drawSpokedWheel(ctx, -20, -9.5 + wheelDroop, 9.5, localWheelAngle, false);
    drawSpokedWheel(ctx, 9.5, -7.5 + wheelDroop, 7.5, localWheelAngle * 1.25, false);
  }

  ctx.restore();

  if (rider) {
    const aim = v.aimAngle !== undefined ? v.aimAngle : facing > 0 ? 0 : Math.PI;
    const recoil = recoilOffset;
    ctx.save();
    ctx.translate(0, Math.round(-30 + suspY));
    ctx.rotate(aim);

    pxRect(ctx, -5, -5, 10, 10, '#140f1d');
    pxRect(ctx, -4, -4, 8, 8, '#495057');
    pxRect(ctx, 2 + recoil, -4, 22, 8, '#140f1d');
    pxRect(
      ctx,
      3 + recoil,
      -3,
      20,
      2.5,
      v.type === 'wok_mech' ? '#ff9f1c' : '#eab308'
    );
    pxRect(
      ctx,
      3 + recoil,
      0.5,
      20,
      2.5,
      v.type === 'wok_mech' ? '#fb5607' : '#fde047'
    );
    pxRect(ctx, 18 + recoil, -4.5, 3, 9, '#adb5bd');

    if (anim && anim.casingTimer > 0 && v.type !== 'wok_mech') {
      pxRect(ctx, -2 + recoil * 0.4, -7, 3, 2, '#fde047');
    }

    if (v.muzzleTimer > 0) {
      const fx = 24 + recoil * 0.35;
      pxRect(ctx, fx, -5, 13, 10, '#fff3b0');
      pxRect(ctx, fx + 3, -2.5, 15, 5, '#ff9f1c');
      pxRect(ctx, fx + 1, -1.5, 8, 3, '#ffffff');
    }
    ctx.restore();

    const tagY = Math.round(-68 + suspY * 0.5 - Math.sin(time * 7) * 1.5);
    const tagCol = rider.playerIndex === 1 ? '#72efdd' : '#ffd166';
    pxRect(ctx, -8, tagY - 7, 16, 8, 'rgba(14, 9, 24, 0.85)');
    ctx.fillStyle = tagCol;
    ctx.font = 'bold 6px monospace';
    ctx.fillText(rider.playerIndex === 1 ? '2P' : '1P', -5, tagY - 1);
  }

  ctx.restore();
}

function evalQuadSpline(nodes, u) {
  const n = nodes.length;
  const clampedU = Math.min(1, Math.max(0, u));
  if (n === 2) {
    const dx = nodes[1].x - nodes[0].x;
    const dy = nodes[1].y - nodes[0].y;
    return {
      x: nodes[0].x + dx * clampedU,
      y: nodes[0].y + dy * clampedU,
      tx: dx,
      ty: dy
    };
  }

  const segCount = n - 1;
  const scaled = clampedU * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const t = scaled - idx;

  if (idx === segCount - 1) {
    const start = {
      x: (nodes[n - 2].x + nodes[n - 1].x) * 0.5,
      y: (nodes[n - 2].y + nodes[n - 1].y) * 0.5
    };
    const dx = nodes[n - 1].x - start.x;
    const dy = nodes[n - 1].y - start.y;
    return {
      x: start.x + dx * t,
      y: start.y + dy * t,
      tx: dx,
      ty: dy
    };
  }

  const nodeIdx = idx + 1;
  const p0 = idx === 0
    ? nodes[0]
    : {
        x: (nodes[nodeIdx - 1].x + nodes[nodeIdx].x) * 0.5,
        y: (nodes[nodeIdx - 1].y + nodes[nodeIdx].y) * 0.5
      };
  const p1 = nodes[nodeIdx];
  const p2 = {
    x: (nodes[nodeIdx].x + nodes[nodeIdx + 1].x) * 0.5,
    y: (nodes[nodeIdx].y + nodes[nodeIdx + 1].y) * 0.5
  };

  const inv = 1 - t;
  return {
    x: inv * inv * p0.x + 2 * inv * t * p1.x + t * t * p2.x,
    y: inv * inv * p0.y + 2 * inv * t * p1.y + t * t * p2.y,
    tx: 2 * inv * (p1.x - p0.x) + 2 * t * (p2.x - p1.x),
    ty: 2 * inv * (p1.y - p0.y) + 2 * t * (p2.y - p1.y)
  };
}

function strokeSplinePath(ctx, nodes) {
  const n = nodes.length;
  ctx.beginPath();
  ctx.moveTo(nodes[0].x, nodes[0].y);
  if (n === 2) {
    ctx.lineTo(nodes[1].x, nodes[1].y);
    ctx.stroke();
    return;
  }
  for (let i = 1; i < n - 1; i++) {
    const mx = (nodes[i].x + nodes[i + 1].x) * 0.5;
    const my = (nodes[i].y + nodes[i + 1].y) * 0.5;
    ctx.quadraticCurveTo(nodes[i].x, nodes[i].y, mx, my);
  }
  ctx.lineTo(nodes[n - 1].x, nodes[n - 1].y);
  ctx.stroke();
}

function fillRibbonSlice(ctx, pts, startIdx, widthScale, fillStyle, tipExtend) {
  const endIdx = pts.length - 1;
  if (endIdx - startIdx < 1) return;

  const leftPts = [];
  const rightPts = [];
  for (let i = startIdx; i <= endIdx; i++) {
    const prev = pts[Math.max(startIdx, i - 1)];
    const next = pts[Math.min(endIdx, i + 1)];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const len = Math.hypot(tx, ty);
    if (len < 1e-4) {
      tx = 1;
      ty = 0;
    } else {
      tx /= len;
      ty /= len;
    }
    const nx = -ty;
    const ny = tx;
    const t = (i - startIdx) / Math.max(1, endIdx - startIdx);
    const w = pts[i].halfW * widthScale * Math.pow(t, 0.85);
    leftPts.push({ x: pts[i].x + nx * w, y: pts[i].y + ny * w });
    rightPts.push({ x: pts[i].x - nx * w, y: pts[i].y - ny * w });
  }

  const tipPrev = pts[endIdx - 1];
  const tipCur = pts[endIdx];
  const tipDx = tipCur.x - tipPrev.x;
  const tipDy = tipCur.y - tipPrev.y;
  const tipLen = Math.hypot(tipDx, tipDy);
  const noseX = tipLen > 1e-4 ? tipCur.x + (tipDx / tipLen) * tipExtend : tipCur.x;
  const noseY = tipLen > 1e-4 ? tipCur.y + (tipDy / tipLen) * tipExtend : tipCur.y;

  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  ctx.moveTo(leftPts[0].x, leftPts[0].y);
  for (let i = 1; i < leftPts.length - 1; i++) {
    const mx = (leftPts[i].x + leftPts[i + 1].x) * 0.5;
    const my = (leftPts[i].y + leftPts[i + 1].y) * 0.5;
    ctx.quadraticCurveTo(leftPts[i].x, leftPts[i].y, mx, my);
  }
  const lastL = leftPts[leftPts.length - 1];
  const lastR = rightPts[rightPts.length - 1];
  ctx.lineTo(lastL.x, lastL.y);
  ctx.quadraticCurveTo(noseX, noseY, lastR.x, lastR.y);
  for (let i = rightPts.length - 2; i >= 1; i--) {
    const mx = (rightPts[i].x + rightPts[i - 1].x) * 0.5;
    const my = (rightPts[i].y + rightPts[i - 1].y) * 0.5;
    ctx.quadraticCurveTo(rightPts[i].x, rightPts[i].y, mx, my);
  }
  ctx.lineTo(rightPts[0].x, rightPts[0].y);
  ctx.lineTo(leftPts[0].x, leftPts[0].y);
  ctx.fill();
}

function drawFlailSmearRibbon(ctx, flail, variety, isOverheat, trail, tension, tipSpeed) {
  if (!Array.isArray(trail) || trail.length < 2) return;
  if (tipSpeed <= 150 && tension <= 0.48) return;

  const speedFactor = 0.62 + 0.38 * Math.min(1, tipSpeed / 560);
  const baseRadius = (flail.radius || 9) * (isOverheat ? 1.32 : 0.96) * speedFactor;
  const pts = [];
  for (let i = 0; i < trail.length; i++) {
    const tr = trail[i];
    if (!tr || !Number.isFinite(tr.x) || !Number.isFinite(tr.y)) continue;
    pts.push({ x: tr.x, y: tr.y, halfW: baseRadius });
  }
  if (Number.isFinite(flail.x) && Number.isFinite(flail.y)) {
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(flail.x - last.x, flail.y - last.y) > 0.5) {
      pts.push({ x: flail.x, y: flail.y, halfW: baseRadius });
    }
  }
  if (pts.length < 3) return;

  const outerAlpha = Math.min(0.42, 0.22 + (tipSpeed / 950) * 0.18 + (isOverheat ? 0.08 : 0));
  fillRibbonSlice(
    ctx,
    pts,
    0,
    1.0,
    variety.trailColor.replace('ALPHA', outerAlpha.toFixed(2)),
    baseRadius * 0.45
  );

  const midStart = Math.max(0, Math.floor(pts.length * 0.32));
  const midAlpha = Math.min(0.55, outerAlpha * 1.25);
  fillRibbonSlice(
    ctx,
    pts,
    midStart,
    0.72,
    variety.trailColor.replace('ALPHA', midAlpha.toFixed(2)),
    baseRadius * 0.35
  );

  if (tipSpeed > 310 || tension > 0.62 || isOverheat) {
    const coreStart = Math.max(0, Math.floor(pts.length * 0.48));
    const coreAlpha = Math.min(0.88, 0.44 + tension * 0.36 + (isOverheat ? 0.14 : 0));
    fillRibbonSlice(
      ctx,
      pts,
      coreStart,
      0.34,
      `rgba(255, 252, 232, ${coreAlpha.toFixed(2)})`,
      baseRadius * 0.25
    );
  }
}

function drawVerletChainLinks(ctx, art, nodes, tension, isOverheat, variety) {
  const heat = Math.max(
    isOverheat ? 0.85 : 0,
    tension > 0.55 ? Math.min(1, (tension - 0.55) / 0.45) : 0
  );

  ctx.strokeStyle = 'rgba(20, 15, 29, 0.72)';
  ctx.lineWidth = 3;
  strokeSplinePath(ctx, nodes);

  if (heat > 0.05) {
    const glowAlpha = Math.min(0.85, 0.32 + heat * 0.5);
    ctx.strokeStyle = isOverheat
      ? `rgba(255, 190, 11, ${glowAlpha.toFixed(2)})`
      : variety.trailColor.replace('ALPHA', glowAlpha.toFixed(2));
    ctx.lineWidth = 3.2 + heat * 1.4;
    strokeSplinePath(ctx, nodes);

    ctx.strokeStyle = `rgba(255, 250, 224, ${(0.28 + heat * 0.55).toFixed(2)})`;
    ctx.lineWidth = 1.2;
    strokeSplinePath(ctx, nodes);
  }

  const linkCount = Math.max(nodes.length + 1, 8);
  for (let i = 1; i < linkCount; i++) {
    const u = i / linkCount;
    const sample = evalQuadSpline(nodes, u);
    const linkSpr = art.chains[i & 1];
    const angle = Math.hypot(sample.tx, sample.ty) > 1e-4
      ? Math.atan2(sample.ty, sample.tx)
      : 0;

    ctx.save();
    ctx.translate(Math.round(sample.x), Math.round(sample.y));
    ctx.rotate(angle);
    ctx.drawImage(linkSpr, -(linkSpr.width >> 1), -(linkSpr.height >> 1));
    if (heat > 0.18) {
      pxRect(ctx, -2, -1, 4, 2, `rgba(255, 236, 158, ${(heat * 0.75).toFixed(2)})`);
    }
    ctx.restore();
  }
}

export function drawDurianFlail(ctx, heroX, heroY, flail, variety, isOverheat, time, heroId = 'ah_keong') {
  if (!flail) return;
  const art = getArtCache();
  const handOffsetX = flail.handOffsetX ?? 8;
  const handX = heroX + handOffsetX;
  const handY = heroY - 24;
  const chain = flail.chain;
  const hasVerlet = Boolean(chain && Array.isArray(chain.nodes) && chain.nodes.length >= 2);

  if (hasVerlet) {
    drawFlailSmearRibbon(
      ctx,
      flail,
      variety,
      isOverheat,
      chain.trail,
      chain.tension || 0,
      chain.tipSpeed ?? flail.speed ?? 0
    );
  } else if (flail.speed > 170 && Array.isArray(flail.trail) && flail.trail.length > 1) {
    for (let i = 0; i < flail.trail.length; i++) {
      const tr = flail.trail[i];
      const alpha = ((i + 1) / flail.trail.length) * 0.34;
      ctx.fillStyle = variety.trailColor.replace('ALPHA', alpha.toFixed(2));
      ctx.beginPath();
      ctx.arc(Math.round(tr.x), Math.round(tr.y), flail.radius * (isOverheat ? 1.35 : 0.9), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Auntie Mei Ling's Blazing Wok Deflect Ring during spin!
  if (heroId === 'mei_ling' && flail.state === 'spin') {
    ctx.strokeStyle = 'rgba(255, 159, 28, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(Math.round(heroX), Math.round(heroY - 22), 46, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (hasVerlet) {
    drawVerletChainLinks(ctx, art, chain.nodes, chain.tension || 0, isOverheat, variety);
    if (isOverheat || (chain.tension || 0) > 0.72) {
      const auraAlpha = isOverheat ? 0.34 : ((chain.tension - 0.72) / 0.28) * 0.28;
      ctx.fillStyle = `rgba(255, 240, 170, ${auraAlpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(Math.round(flail.x), Math.round(flail.y), (flail.radius || 9) * 1.45, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const dx = flail.x - handX;
    const dy = flail.y - handY;
    const links = 8;
    for (let i = 1; i < links; i++) {
      const t = i / links;
      const sag = flail.state === 'idle' ? Math.sin(t * Math.PI) * 6 : 0;
      const lx = Math.round(handX + dx * t);
      const ly = Math.round(handY + dy * t + sag);
      const linkSpr = art.chains[i & 1];
      ctx.drawImage(linkSpr, lx - (linkSpr.width >> 1), ly - (linkSpr.height >> 1));
    }
  }

  drawDurianBall(ctx, flail.x, flail.y, variety, (flail.angle || 0) + time * 6, isOverheat);
}

export function drawDurianBall(ctx, x, y, variety, rotAngle, big = false) {
  const hdDur = hdAssets.durians[variety.id];
  if (hdDur) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(rotAngle);
    const sc = big ? 0.62 : 0.44;
    const dw = hdDur.width * sc;
    const dh = hdDur.height * sc;
    ctx.drawImage(hdDur, -dw * 0.5, -dh * 0.5, dw, dh);
    ctx.restore();
    return;
  }

  const art = getArtCache();
  const key = big ? `${variety.id}_big` : variety.id;
  const spr = art.durians[key] || art.durians.kampung;

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  const snapped = Math.round(rotAngle / (Math.PI / 8)) * (Math.PI / 8);
  ctx.rotate(snapped);
  ctx.drawImage(spr, -(spr.width >> 1), -(spr.height >> 1));
  ctx.restore();
}

export function drawPOWUncle(ctx, pow, time) {
  const hdPow = hdAssets.sprites.pow_uncle;
  if (hdPow && hdPow.normal) {
    ctx.save();
    ctx.translate(Math.round(pow.x), Math.round(pow.y));
    pxRect(ctx, -11, -2, 22, 4, 'rgba(0,0,0,0.5)');

    const img = hdPow.normal;
    const dw = img.width * 0.48;
    const dh = img.height * 0.48;

    if (pow.state === 'tied') {
      const shiver = Math.round(Math.sin(time * 30) * 1);
      ctx.drawImage(img, -dw * 0.5 + shiver, -dh + 1, dw, dh);
      // Hemp rope coils around tied-up Uncle!
      for (const ry of [-22, -18, -14]) {
        pxRect(ctx, -9 + shiver, ry, 18, 2.5, '#140f1d');
        pxRect(ctx, -8 + shiver, ry + 0.5, 16, 1.5, '#e9c46a');
      }
      if (Math.floor(time * 4) % 2 === 0) {
        pxRect(ctx, -22, -52, 44, 10, 'rgba(14, 9, 24, 0.88)');
        ctx.fillStyle = '#ffd166';
        ctx.font = 'bold 8px monospace';
        ctx.fillText('TOLONG!', -19, -44);
      }
    } else {
      const hop = Math.abs(Math.sin(time * 16)) * 5;
      ctx.drawImage(img, -dw * 0.5, -dh + 1 - hop, dw, dh);
    }
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(Math.round(pow.x), Math.round(pow.y));
  pxRect(ctx, -9, -2, 18, 3, 'rgba(0,0,0,0.42)');

  if (pow.state === 'tied') {
    const shiver = Math.round(Math.sin(time * 30) * 1);
    pxRect(ctx, -7 + shiver, -26, 14, 25, '#140f1d');
    pxRect(ctx, -6 + shiver, -13, 12, 11, '#bc4749');
    pxRect(ctx, -4 + shiver, -11, 8, 3, '#f2e8cf');
    pxRect(ctx, -4 + shiver, -6, 8, 2, '#386641');
    pxRect(ctx, -6 + shiver, -24, 12, 11, '#f8edeb');

    for (const ry of [-21, -18, -15]) {
      pxRect(ctx, -7 + shiver, ry, 14, 2, '#ddb892');
      pxRect(ctx, -6 + shiver, ry + 1, 12, 1, '#9c6644');
    }

    pxRect(ctx, -6 + shiver, -37, 13, 12, '#140f1d');
    pxRect(ctx, -5 + shiver, -36, 11, 10, '#d49a6a');
    pxRect(ctx, -6 + shiver, -35, 3, 5, '#e9ecef');
    pxRect(ctx, 1 + shiver, -34, 4, 1, '#ffffff');
    pxRect(ctx, 2 + shiver, -33, 3, 2, '#140f1d');
    pxRect(ctx, 1 + shiver, -30, 5, 2, '#6c757d');
    pxRect(ctx, 2 + shiver, -28, 3, 2, '#6a040f');

    const sw = (time * 12) % 6;
    pxRect(ctx, -9 - sw, -36 - sw * 0.5, 2, 2, '#90e0ef');
    pxRect(ctx, 8 + sw, -35 - sw * 0.5, 2, 2, '#90e0ef');

    if (Math.floor(time * 4) % 2 === 0) {
      ctx.fillStyle = '#140f1d';
      ctx.font = 'bold 8px monospace';
      ctx.fillText('TOLONG!', -17, -41);
      ctx.fillStyle = '#ffd166';
      ctx.fillText('TOLONG!', -18, -42);
    }
  } else {
    const hop = pow.state === 'salute' ? Math.abs(Math.sin(time * 12)) * 5 : Math.abs(Math.sin(time * 22)) * 4;
    const yOff = Math.round(-hop);
    pxRect(ctx, -7, -26 + yOff, 14, 25, '#140f1d');
    pxRect(ctx, -6, -13 + yOff, 12, 11, '#bc4749');
    pxRect(ctx, -4, -10 + yOff, 8, 3, '#f2e8cf');
    pxRect(ctx, -6, -24 + yOff, 12, 11, '#f8edeb');
    pxRect(ctx, -6, -37 + yOff, 13, 12, '#140f1d');
    pxRect(ctx, -5, -36 + yOff, 11, 10, '#d49a6a');
    pxRect(ctx, 1, -30 + yOff, 5, 2, '#6c757d');
    pxRect(ctx, 2, -28 + yOff, 3, 1, '#ffffff');
    pxRect(ctx, 5, -33 + yOff, 6, 5, '#140f1d');
    pxRect(ctx, 6, -32 + yOff, 4, 3, '#d49a6a');
  }

  ctx.restore();
}

function drawBossPartCore(ctx, pt, time) {
  const pulse = Math.floor(time * 10 + pt.ox) % 2 === 0;
  const flash = pt.hitFlash > 0;
  const x = Math.round(pt.ox);
  const y = Math.round(pt.oy);

  if (pt.broken) {
    pxRect(ctx, x - 7, y - 7, 14, 14, '#140f1d');
    pxRect(ctx, x - 5, y - 5, 10, 10, '#2b2d42');
    pxRect(ctx, x - 3, y - 2, 6, 4, '#140f1d');
    if (Math.floor(time * 18 + pt.ox) % 3 === 0) {
      pxRect(ctx, x - 1, y - 4, 3, 3, '#ff9f1c');
      pxRect(ctx, x + 2, y + 1, 2, 2, '#ff0054');
    }
    return;
  }

  if (pt.id === 'left_cannon' || pt.id === 'right_cannon') {
    pxRect(ctx, x - 9, y - 8, 18, 16, '#140f1d');
    pxRect(ctx, x - 7, y - 6, 14, 12, flash ? '#ffffff' : '#5a189a');
    pxRect(ctx, x - 5, y - 4, 10, 4, flash ? '#ffffff' : '#f72585');
    pxRect(ctx, x - 4, y + 4, 8, 6, '#140f1d');
    pxRect(ctx, x - 3, y + 5, 6, 4, pulse ? '#70e000' : '#00f5d4');
  } else if (pt.id === 'jade_horn') {
    pxRect(ctx, x - 6, y - 12, 12, 22, '#140f1d');
    pxRect(ctx, x - 4, y - 10, 8, 18, flash ? '#ffffff' : '#2d6a4f');
    pxRect(ctx, x - 2, y - 14, 4, 6, '#ffd166');
    pxRect(ctx, x - 3, y - 6, 6, 8, pulse ? '#a3e635' : '#52b788');
  } else if (pt.id === 'top_pod' || pt.id === 'bot_pod') {
    pxRect(ctx, x - 8, y - 8, 16, 16, '#140f1d');
    pxRect(ctx, x - 6, y - 6, 12, 12, flash ? '#ffffff' : '#1b263b');
    pxRect(ctx, x - 7, y - 1, 5, 4, pulse ? '#00f5d4' : '#f72585');
    pxRect(ctx, x + 1, y - 4, 4, 8, '#ffbe0b');
  } else if (pt.id === 'mortar_deck') {
    pxRect(ctx, x - 12, y - 7, 24, 14, '#140f1d');
    pxRect(ctx, x - 10, y - 5, 20, 10, flash ? '#ffffff' : '#457b9d');
    pxRect(ctx, x - 7, y - 13, 5, 8, '#140f1d');
    pxRect(ctx, x - 6, y - 12, 3, 6, '#adb5bd');
    pxRect(ctx, x + 2, y - 13, 5, 8, '#140f1d');
    pxRect(ctx, x + 3, y - 12, 3, 6, '#adb5bd');
    pxRect(ctx, x - 8, y + 1, 16, 3, pulse ? '#fb5607' : '#ffbe0b');
  } else {
    pxRect(ctx, x - 10, y - 9, 20, 18, '#140f1d');
    pxRect(ctx, x - 8, y - 7, 16, 14, flash ? '#ffffff' : '#7b2cbf');
    pxRect(ctx, x - 6, y - 11, 4, 5, '#fde047');
    pxRect(ctx, x + 2, y - 11, 4, 5, '#fde047');
    pxRect(ctx, x - 4, y - 3, 8, 6, pulse ? '#ff0054' : '#ffbe0b');
  }

  if (pt.hp < pt.maxHp) {
    const ratio = Math.max(0, Math.min(1, pt.hp / pt.maxHp));
    const barY = y - pt.r - 4;
    pxRect(ctx, x - 11, barY, 22, 4, '#140f1d');
    pxRect(ctx, x - 10, barY + 1, Math.round(20 * ratio), 2, ratio < 0.4 ? '#ff0054' : '#ffbe0b');
  }
}

function drawBossParts(ctx, e, time) {
  if (!e || !Array.isArray(e.parts) || e.parts.length === 0) return;
  if (e.type === 'boss_emperor' && e.coreExposed) {
    const pulse = Math.floor(time * 14) % 2 === 0;
    pxRect(ctx, -9, -46, 18, 18, 'rgba(255, 0, 84, 0.38)');
    pxRect(ctx, -5, -42, 10, 10, pulse ? '#ffffff' : '#ffbe0b');
  }
  for (const pt of e.parts) {
    drawBossPartCore(ctx, pt, time);
  }
}

function getEnemyStunVisual(e, time) {
  const stunned = (e.hitStun || 0) > 0 && !e.type.startsWith('boss');
  const recoilDir = e.knockDir || (e.vx !== 0 ? Math.sign(e.vx) : -(e.facing || -1));
  const stunRatio = stunned ? Math.min(1, e.hitStun / 0.22) : 0;
  const recoilTilt = stunned ? recoilDir * 0.24 * (0.45 + 0.55 * stunRatio) : 0;
  const stunJitterX = stunned ? Math.round(Math.sin(time * 75 + (e.seed || 0)) * 1.5) : 0;
  return { stunned, recoilDir, recoilTilt, stunJitterX };
}

function drawHitStunStars(ctx, e, time, recoilDir) {
  const headY = -(e.h || 28) - 7;
  for (let i = 0; i < 3; i++) {
    const a = time * 11 + (i * Math.PI * 2) / 3;
    const sx = Math.round(Math.cos(a) * 11);
    const sy = Math.round(headY + Math.sin(a) * 3);
    const col = i % 2 === 0 ? '#ffd166' : '#ffffff';
    pxRect(ctx, sx - 2, sy - 1, 5, 3, '#140f1d');
    pxRect(ctx, sx - 1, sy - 2, 3, 5, '#140f1d');
    pxRect(ctx, sx - 1, sy, 3, 1, col);
    pxRect(ctx, sx, sy - 1, 1, 3, col);
  }
  const dropOff = Math.round((time * 42) % 8);
  const dx = recoilDir * (8 + dropOff);
  pxRect(ctx, dx - 1, headY + 6, 3, 4, '#140f1d');
  pxRect(ctx, dx, headY + 7, 2, 2, '#ffbe0b');
  pxRect(ctx, -recoilDir * (7 + (dropOff >> 1)), headY + 10, 2, 2, '#ffffff');
}

function drawBurnFlames(ctx, e, time) {
  if (!e || !(e.burnTimer > 0)) return;
  const flick = Math.floor(time * 16 + (e.seed || 0)) % 3;
  const bodyH = Math.min(56, (e.h || 28) + 6);
  const bodyW = Math.min(36, (e.w || 22) + 4);
  ctx.fillStyle = flick === 0 ? 'rgba(255, 90, 20, 0.34)' : 'rgba(255, 190, 11, 0.28)';
  ctx.fillRect(-bodyW * 0.5, -bodyH, bodyW, bodyH * 0.7);
  for (let i = -1; i <= 1; i++) {
    const tongue = 5 + ((flick + i + 3) % 3) * 3;
    const fx = i * 6;
    const fy = -bodyH * 0.55 - tongue;
    pxRect(ctx, fx - 2, fy, 4, tongue, i === 0 ? '#ffbe0b' : '#fb5607');
    pxRect(ctx, fx - 1, fy - 2, 2, 2, '#fff3bf');
  }
}

function applyDownedHeroPose(ctx, p) {
  if (!p || p.isPreview || p.hp > 0) return;
  const dir = (p.facing || 1) >= 0 ? 1 : -1;
  ctx.rotate(dir * 1.05);
  ctx.translate(0, 8);
}

export function drawEnemy(ctx, e, time) {
  const hdMap = {
    mars_grunt: 'enemy_mars_grunt',
    ufo: 'enemy_ufo',
    crab_mech: 'enemy_crab_mech',
    shield_brute: 'enemy_shield_brute',
    jetpack_raider: 'enemy_jetpack',
    mortar_bug: 'enemy_mortar_bug',
    kamikaze_jelly: 'enemy_jelly',
    sniper_drone: 'enemy_drone',
    boss: 'boss_kraken',
    boss_naga: 'boss_naga',
    boss_wafer: 'boss_wafer',
    boss_leviathan: 'boss_leviathan',
    boss_emperor: 'boss_emperor'
  };
  const hdEntry = hdAssets.sprites[hdMap[e.type]];

  const rattleX = e.dying ? Math.round(Math.sin(time * 95) * 3) : 0;
  const rattleY = e.dying ? Math.round(Math.cos(time * 82) * 2) : 0;
  const { stunned, recoilDir, recoilTilt, stunJitterX } = getEnemyStunVisual(e, time);

  if (hdEntry && hdEntry.normal) {
    ctx.save();
    ctx.translate(Math.round(e.x) + rattleX + stunJitterX, Math.round(e.y) + rattleY);

    const poisoned = e.poisonTimer > 0;
    const frozen = e.freezeTimer > 0;
    const flash = e.hitFlash > 0;
    const isAir =
      e.type === 'ufo' ||
      e.type === 'jetpack_raider' ||
      e.type === 'kamikaze_jelly' ||
      e.type === 'sniper_drone' ||
      e.type.startsWith('boss');

    if (!isAir || e.type === 'boss_leviathan') {
      pxRect(ctx, -(e.w * 0.45), -2, e.w * 0.9, 4, 'rgba(0,0,0,0.55)');
    }

    // Sniper drone visible red laser telegraph!
    if (e.type === 'sniper_drone' && e.aimTelegraph > 0 && !frozen) {
      ctx.save();
      ctx.strokeStyle = Math.floor(time * 24) % 2 === 0 ? 'rgba(255, 0, 84, 0.9)' : 'rgba(255, 234, 0, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(Math.cos(e.aimAngle || Math.PI) * 260, -10 + Math.sin(e.aimAngle || Math.PI) * 260);
      ctx.stroke();
      ctx.restore();
    }

    let sprBase = hdEntry.normal;
    if (e.type === 'boss_emperor' && e.hp < e.maxHp * 0.65 && hdEntry.mutated) sprBase = hdEntry.mutated;
    else if (poisoned) sprBase = hdEntry.poison;

    const bob = frozen
      ? 0
      : isAir
      ? Math.sin(time * 6 + (e.seed || 0)) * 3.5
      : Math.abs(Math.sin(time * 12 + (e.seed || 0))) * 1.8;

    ctx.save();
    if (recoilTilt !== 0) {
      ctx.rotate(recoilTilt);
    }
    // All generated enemy/boss sprites face LEFT natively; flip when facing RIGHT (+1)!
    const faceFlip = e.type === 'ufo' || e.type === 'kamikaze_jelly' ? 1 : (e.facing || -1) < 0 ? 1 : -1;
    ctx.scale(faceFlip, 1);

    const dw = hdEntry.normal.width * 0.5;
    const dh = hdEntry.normal.height * 0.5;
    // Align flying boss visual body center directly with its collision hitbox center (e.y - e.h * 0.5)!
    const yAnchor =
      e.type.startsWith('boss') && e.type !== 'boss_leviathan'
        ? -(e.h * 0.5) - dh * 0.5 + bob
        : -dh + 2 - bob;
    drawHdSpriteWithFlash(ctx, sprBase, hdEntry.flash, flash, [-dw * 0.5, yAnchor, dw, dh]);

    if (poisoned && !flash) {
      const tear = Math.floor(time * 20) % 5;
      pxRect(ctx, -6, yAnchor + dh * 0.35 + tear, 2.5, 6, '#4cc9f0');
      pxRect(ctx, 4, yAnchor + dh * 0.38 + tear, 2.5, 6, '#caf0f8');
    }
    ctx.restore();

    if (e.type === 'boss_leviathan') {
      for (let wx = -58; wx <= 48; wx += 14) {
        const foam = Math.round(Math.sin(time * 10 + wx) * 2);
        pxRect(ctx, wx, 2 + foam, 12, 4, '#caf0f8');
      }
    }

    if (e.type === 'boss_emperor' && e.hp < e.maxHp * 0.65) {
      for (const side of [-1, 1]) {
        const ox = side * 62 + Math.cos(time * 4 + side) * 8;
        const oy = -14 + Math.sin(time * 4 + side) * 12;
        drawDurianBall(ctx, ox, oy, { id: 'blackthorn' }, time * 5, false);
      }
    }

    if (frozen) {
      const iw = Math.min(72, (e.w || 24) + 8);
      const ih = Math.min(62, (e.h || 28) + 6);
      ctx.fillStyle = 'rgba(103, 232, 249, 0.45)';
      ctx.fillRect(-iw / 2, -ih, iw, ih);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.fillRect(-iw / 2 + 2, -ih + 2, iw - 4, 2);
    }

    if (stunned) {
      if (!flash) {
        const tintW = Math.min(48, (e.w || 24) + 2);
        const tintH = Math.min(44, (e.h || 28) + 2);
        ctx.fillStyle = 'rgba(255, 190, 11, 0.24)';
        ctx.fillRect(-tintW * 0.5, -tintH, tintW, tintH);
      }
      drawHitStunStars(ctx, e, time, recoilDir);
    }

    drawBossParts(ctx, e, time);
    drawBurnFlames(ctx, e, time);
    ctx.restore();
    return;
  }

  const art = getArtCache();
  ctx.save();
  ctx.translate(Math.round(e.x) + rattleX + stunJitterX, Math.round(e.y) + rattleY);
  if (recoilTilt !== 0) {
    ctx.save();
    ctx.rotate(recoilTilt);
  }

  const poisoned = e.poisonTimer > 0;
  const frozen = e.freezeTimer > 0;
  const flash = e.hitFlash > 0;

  if (e.type === 'mars_grunt') {
    const wobble = frozen ? 0 : Math.round(Math.sin(time * 12 + e.seed) * 2);
    pxRect(ctx, -10, -2, 20, 4, 'rgba(0,0,0,0.42)');
    ctx.scale(e.facing || -1, 1);

    const tentBase = flash ? '#ffffff' : poisoned ? '#38b000' : '#5a189a';
    const tentHi = flash ? '#ffffff' : poisoned ? '#9ef01a' : '#9d4edd';
    for (let t = -2; t <= 1; t++) {
      const wave = frozen ? 0 : Math.round(Math.sin(time * 16 + t * 1.5 + e.seed) * 3);
      const tx = t * 5 + 2;
      pxRect(ctx, tx - 2, -13, 5, 11, '#140f1d');
      pxRect(ctx, tx - 1, -12, 3, 9, tentBase);
      pxRect(ctx, tx - 2 + wave, -5, 5, 5, '#140f1d');
      pxRect(ctx, tx - 1 + wave, -4, 3, 3, tentHi);
    }

    const head = flash
      ? art.enemies.marsFlash
      : poisoned
      ? art.enemies.marsPoison
      : art.enemies.marsNormal;
    ctx.drawImage(head, -13, -34 + wobble);

    if (!flash) {
      pxRect(ctx, 1, -21 + wobble, 7, 6, '#140f1d');
      pxRect(ctx, 2, -20 + wobble, 5, 4, '#ffea00');
      pxRect(ctx, 4, -19 + wobble, 2, 2, '#140f1d');
      pxRect(ctx, 5, -14 + wobble, 8, 4, '#140f1d');
      pxRect(ctx, 6, -13 + wobble, 6, 2, '#adb5bd');
      pxRect(ctx, 11, -14 + wobble, 2, 4, '#ff006e');
      if (poisoned) {
        const tear = Math.floor(time * 20) % 4;
        pxRect(ctx, 3, -16 + wobble, 3, 8, '#4cc9f0');
        pxRect(ctx, 2, -8 + wobble + tear, 2, 2, '#caf0f8');
      }
    }
  } else if (e.type === 'jetpack_raider') {
    // Airborne Jetpack Alien Commando!
    ctx.scale(e.facing || -1, 1);
    const jet = Math.floor(time * 24) % 2 === 0 ? '#00b4d8' : '#fef08a';
    pxRect(ctx, -12, -26, 7, 14, '#140f1d');
    pxRect(ctx, -11, -25, 5, 12, '#adb5bd');
    pxRect(ctx, -11, -12, 5, 8, jet); // jet flame!
    const head = flash ? art.enemies.marsFlash : poisoned ? art.enemies.marsPoison : art.enemies.marsNormal;
    ctx.drawImage(head, -11, -36);
    if (!flash) {
      pxRect(ctx, 1, -24, 9, 5, '#00f5d4'); // cyber visor!
      pxRect(ctx, 6, -15, 9, 4, '#ffbe0b'); // plasma carbine
    }
  } else if (e.type === 'shield_brute') {
    // Heavy Armored Riot-Shield Goliath!
    pxRect(ctx, -14, -2, 28, 4, 'rgba(0,0,0,0.45)');
    ctx.scale(e.facing || -1, 1);
    const col = flash ? '#fff' : poisoned ? '#65a30d' : '#4a4e69';
    pxRect(ctx, -12, -38, 22, 36, '#140f1d');
    pxRect(ctx, -10, -36, 18, 32, col);
    pxRect(ctx, -6, -34, 12, 8, flash ? '#fff' : '#9d4edd');
    pxRect(ctx, 2, -31, 4, 3, '#ffbe0b');
    // Glowing Frontal Energy Riot Shield (unless broken!)
    if ((e.shieldHp || 0) > 0) {
      pxRect(ctx, 8, -38, 6, 36, '#140f1d');
      pxRect(ctx, 9, -37, 4, 34, '#00f5d4');
      pxRect(ctx, 11, -34, 2, 28, '#ffffff');
    }
  } else if (e.type === 'mortar_bug') {
    // Bio-Plasma Bombardier Beetle!
    pxRect(ctx, -16, -2, 32, 4, 'rgba(0,0,0,0.45)');
    const pulse = Math.round(Math.sin(time * 10 + e.seed) * 2);
    pxRect(ctx, -15, -24, 30, 20, '#140f1d');
    pxRect(ctx, -13, -22, 26, 16, flash ? '#fff' : poisoned ? '#84cc16' : '#6a040f');
    // Glowing dorsal plasma sac!
    pxRect(ctx, -8, -30 - pulse, 16, 10, flash ? '#fff' : '#ff9e00');
    pxRect(ctx, -5, -28 - pulse, 10, 6, '#fff3b0');
    for (const lx of [-12, -4, 4, 12]) {
      pxRect(ctx, lx - 1, -6, 3, 6, '#140f1d');
    }
  } else if (e.type === 'kamikaze_jelly') {
    // Floating Spore Kamikaze Jellyfish (can be batted back like a pinball!)
    const pulse = Math.round(Math.sin(time * 16 + e.seed) * 2);
    const bodyCol = e.batted ? '#ffd166' : flash ? '#ffffff' : '#f72585';
    pxRect(ctx, -11, -13 - pulse, 22, 16, '#140f1d');
    pxRect(ctx, -9, -11 - pulse, 18, 12, bodyCol);
    pxRect(ctx, -5, -9 - pulse, 8, 4, '#ffffff');
    for (let t = -6; t <= 6; t += 4) {
      pxRect(ctx, t, 3 - pulse, 2, 7, '#72efdd');
    }
  } else if (e.type === 'sniper_drone') {
    // Laser-Sight Prism Drone!
    const hover = Math.round(Math.sin(time * 9 + e.seed) * 2);
    if (e.aimTelegraph > 0 && !frozen) {
      ctx.save();
      ctx.strokeStyle = Math.floor(time * 24) % 2 === 0 ? 'rgba(255, 0, 84, 0.85)' : 'rgba(255, 234, 0, 0.75)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, hover);
      ctx.lineTo(Math.cos(e.aimAngle || Math.PI) * 260, hover + Math.sin(e.aimAngle || Math.PI) * 260);
      ctx.stroke();
      ctx.restore();
    }
    pxRect(ctx, -12, -12 + hover, 24, 18, '#140f1d');
    pxRect(ctx, -10, -10 + hover, 20, 14, flash ? '#fff' : '#3a0ca3');
    pxRect(ctx, -4, -6 + hover, 8, 6, '#ff0054');
    pxRect(ctx, -2, -4 + hover, 4, 2, '#ffffff');
  } else if (e.type === 'ufo') {
    const hover = frozen ? 0 : Math.round(Math.sin(time * 8 + e.seed) * 3);
    const spr = flash ? art.enemies.ufoFlash : poisoned ? art.enemies.ufoPoison : art.enemies.ufoNormal;
    ctx.drawImage(spr, -22, -18 + hover);
    if (!flash) {
      const step = Math.floor(time * 12) % 4;
      for (let i = 0; i < 4; i++) {
        pxRect(ctx, -14 + i * 9, -3 + hover, 3, 2, i === step ? '#ffbe0b' : '#7209b7');
      }
    }
  } else if (e.type === 'crab_mech') {
    pxRect(ctx, -22, -3, 44, 5, 'rgba(0,0,0,0.5)');
    const legCol = flash ? '#fff' : '#343a40';
    const pistonCol = flash ? '#fff' : '#adb5bd';
    for (let i = 0; i < 4; i++) {
      const side = i < 2 ? -1 : 1;
      const idx = i % 2;
      const lift = frozen ? 0 : Math.round(Math.sin(time * 11 + i * 1.6) * 3);
      const hipX = side * (10 + idx * 9);
      const kneeX = side * (16 + idx * 10);
      const footX = side * (14 + idx * 11);
      pxRect(ctx, Math.min(hipX, kneeX) - 2, -18 + lift, Math.abs(kneeX - hipX) + 5, 5, '#140f1d');
      pxRect(ctx, Math.min(hipX, kneeX) - 1, -17 + lift, Math.abs(kneeX - hipX) + 3, 3, legCol);
      pxRect(ctx, footX - 3, -14 + lift, 6, 14 - lift, '#140f1d');
      pxRect(ctx, footX - 2, -13 + lift, 4, 12 - lift, pistonCol);
    }
    const spr = flash ? art.enemies.crabFlash : poisoned ? art.enemies.crabPoison : art.enemies.crabNormal;
    ctx.save();
    ctx.scale(e.facing < 0 ? 1 : -1, 1);
    ctx.drawImage(spr, -26, -44);
    ctx.restore();
  } else if (e.type === 'boss') {
    const bob = Math.round(Math.sin(time * 4) * 4);
    for (let t = -2; t <= 2; t++) {
      let segX = t * 18;
      let segY = 12 + bob;
      for (let s = 0; s < 4; s++) {
        const sway = Math.sin(time * 5.5 + t * 0.9 + s * 0.7) * (3 + s * 2);
        segX += sway;
        segY += 8;
        const r = 6 - s;
        pxRect(ctx, segX - r - 1, segY - r - 1, r * 2 + 2, r * 2 + 2, '#140f1d');
        pxRect(ctx, segX - r, segY - r, r * 2, r * 2, flash ? '#fff' : s === 3 ? '#ff9e00' : '#7b2cbf');
      }
    }
    const spr = flash ? art.enemies.bossFlash : poisoned ? art.enemies.bossPoison : art.enemies.bossNormal;
    ctx.drawImage(spr, -59, -54 + bob);
  } else if (e.type === 'boss_naga') {
    // Stage 2 Boss: Articulated 7-Segment Cyber Pagoda Serpent!
    for (let s = 7; s >= 1; s--) {
      const sx = s * 15 + Math.sin(time * 5 - s * 0.65) * 10;
      const sy = Math.cos(time * 4 - s * 0.55) * 18 + s * 4;
      const r = Math.max(7, 15 - s);
      pxRect(ctx, sx - r - 1, sy - r - 1, r * 2 + 2, r * 2 + 2, '#140f1d');
      pxRect(ctx, sx - r, sy - r, r * 2, r * 2, flash ? '#fff' : s % 2 === 0 ? '#ca8a04' : '#2d6a4f');
      pxRect(ctx, sx - r + 2, sy - r + 2, r, 4, '#fde047');
    }
    ctx.drawImage(flash ? art.enemies.nagaFlash : art.enemies.nagaNormal, -34, -28);
  } else if (e.type === 'boss_wafer') {
    // Stage 3 Boss: Wafer Overlord 9000 + Twin Articulated Cyber-Viper Claws!
    for (const side of [-1, 1]) {
      const cxOff = side * 52 + Math.sin(time * 5 + side) * 8;
      const cyOff = 22 + Math.cos(time * 6 + side) * 10;
      pxRect(ctx, cxOff - 10, cyOff - 10, 20, 20, '#140f1d');
      pxRect(ctx, cxOff - 8, cyOff - 8, 16, 16, flash ? '#fff' : '#00b4d8');
      pxRect(ctx, cxOff - 4, cyOff + 6, 8, 8, '#ffbe0b');
    }
    ctx.drawImage(flash ? art.enemies.waferFlash : art.enemies.waferNormal, -54, -44);
  } else if (e.type === 'boss_leviathan') {
    // Stage 4 Boss: Dreadnought Belacan-X Warship pitching in sea foam!
    const pitch = Math.round(Math.sin(time * 3.5) * 4);
    ctx.drawImage(flash ? art.enemies.leviathanFlash : art.enemies.leviathanNormal, -62, -68 + pitch);
    // Churning white sea foam along waterline!
    for (let wx = -58; wx <= 48; wx += 14) {
      const foam = Math.round(Math.sin(time * 10 + wx) * 2);
      pxRect(ctx, wx, 6 + foam, 12, 4, '#caf0f8');
    }
  } else if (e.type === 'boss_emperor') {
    // Stage 5 Final Boss: Emperor Zorgon (Mutates below 65% HP!)
    const mutated = e.hp < e.maxHp * 0.65;
    const bob = Math.round(Math.sin(time * 5.2) * 5);
    // Floating Thorny Bio-Durian Satellites in Phase 2/3!
    if (mutated) {
      for (const side of [-1, 1]) {
        const ox = side * 64 + Math.cos(time * 4 + side) * 8;
        const oy = -10 + Math.sin(time * 4 + side) * 12;
        drawDurianBall(ctx, ox, oy, { id: 'blackthorn' }, time * 5, false);
      }
    }
    const spr = flash
      ? art.enemies.emperorFlash
      : mutated
      ? art.enemies.emperorMutated
      : art.enemies.emperorNormal;
    ctx.drawImage(spr, -58, -56 + bob);
  }

  // Universal Cryo-Freeze Ice Block Overlay!
  if (frozen) {
    const iw = Math.min(64, (e.w || 24) + 6);
    const ih = Math.min(54, (e.h || 28) + 4);
    ctx.fillStyle = 'rgba(103, 232, 249, 0.45)';
    ctx.fillRect(-iw / 2, -ih, iw, ih);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.fillRect(-iw / 2 + 2, -ih + 2, iw - 4, 2);
  }

  if (recoilTilt !== 0) {
    ctx.restore();
  }
  if (stunned) {
    if (!flash) {
      const tintW = Math.min(48, (e.w || 24) + 2);
      const tintH = Math.min(44, (e.h || 28) + 2);
      ctx.fillStyle = 'rgba(255, 190, 11, 0.24)';
      ctx.fillRect(-tintW * 0.5, -tintH, tintW, tintH);
    }
    drawHitStunStars(ctx, e, time, recoilDir);
  }

  drawBossParts(ctx, e, time);
  drawBurnFlames(ctx, e, time);
  ctx.restore();
}

function drawPropDamageOverlay(ctx, prop, width, height, time) {
  const crackCol = prop.type === 'cryo_vat' ? '#083344' : '#140f1d';
  const edgeCol =
    prop.type === 'cryo_vat'
      ? '#a5f3fc'
      : prop.type === 'incense_urn'
      ? '#fef08a'
      : prop.type === 'durian_tree'
      ? '#ddb892'
      : '#adb5bd';

  const cx = Math.round(-width * 0.16);
  const cy = Math.round(-height * 0.62);
  pxRect(ctx, cx, cy, 2, 5, crackCol);
  pxRect(ctx, cx + 2, cy + 4, 3, 2, crackCol);
  pxRect(ctx, cx + 4, cy + 6, 2, 6, crackCol);
  pxRect(ctx, cx + 1, cy + 1, 1, 3, edgeCol);
  pxRect(ctx, cx + 5, cy + 6, 1, 4, edgeCol);

  const bx = Math.round(width * 0.12);
  const by = Math.round(-height * 0.38);
  pxRect(ctx, bx, by, 4, 2, crackCol);
  pxRect(ctx, bx - 2, by + 2, 2, 4, crackCol);
  pxRect(ctx, bx + 1, by + 1, 2, 1, edgeCol);

  if (prop.type === 'hawker_cart' || prop.type === 'gas_tank' || prop.type === 'kopitiam_table' || prop.type === 'kopitiam_set') {
    pxRect(ctx, Math.round(-width * 0.28), Math.round(-height * 0.45), 6, 3, 'rgba(20, 15, 29, 0.55)');
  }

  const puffY = Math.round((time * 20) % 10);
  const puffCol =
    prop.type === 'cryo_vat'
      ? 'rgba(165, 243, 252, 0.68)'
      : prop.type === 'incense_urn'
      ? 'rgba(253, 224, 71, 0.62)'
      : 'rgba(108, 117, 125, 0.58)';
  pxRect(ctx, -2 + Math.round(Math.sin(time * 9 + prop.x) * 2), -height - 3 - puffY, 3, 3, puffCol);

  if ((prop.type === 'gas_tank' || prop.type === 'cryo_vat') && Math.floor(time * 14) % 2 === 0) {
    pxRect(ctx, -2, -height + 3, 4, 3, prop.type === 'cryo_vat' ? '#67e8f9' : '#ff4d6d');
  }
}

export function drawRuin(ctx, ruin, time = 0) {
  if (!ctx || !ruin) return;
  const alpha = ruin.life !== undefined && ruin.life < 3.0 ? Math.max(0, ruin.life / 3.0) : 1;
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(Math.round(ruin.x), Math.round(ruin.y));

  if (ruin.type === 'hawker_cart' || ruin.type === 'gas_tank') {
    pxRect(ctx, -18, -3, 36, 4, 'rgba(20, 15, 29, 0.72)');
    pxRect(ctx, -12, -4, 24, 2, '#343a40');
    if (ruin.type === 'hawker_cart') {
      pxRect(ctx, -15, -7, 10, 4, '#9b2226');
      pxRect(ctx, 4, -8, 9, 6, '#212529');
      pxRect(ctx, 6, -6, 5, 2, '#adb5bd');
      if (Math.floor(time * 8) % 2 === 0) {
        pxRect(ctx, -3, -5, 4, 2, '#ff9f1c');
      }
    } else {
      pxRect(ctx, -8, -6, 6, 4, '#d62828');
      pxRect(ctx, 3, -5, 5, 3, '#ffbe0b');
    }
  } else if (ruin.type === 'cryo_vat') {
    pxRect(ctx, -16, -2, 32, 3, 'rgba(34, 211, 238, 0.55)');
    pxRect(ctx, -10, -5, 20, 4, '#334155');
    pxRect(ctx, -7, -6, 5, 3, '#a5f3fc');
    pxRect(ctx, 4, -6, 4, 3, '#67e8f9');
  } else if (ruin.type === 'incense_urn') {
    pxRect(ctx, -14, -3, 28, 3, 'rgba(20, 15, 29, 0.58)');
    pxRect(ctx, -10, -7, 20, 5, '#854d0e');
    pxRect(ctx, -8, -8, 6, 3, '#eab308');
    pxRect(ctx, 3, -6, 5, 2, '#fde047');
  } else if (ruin.type === 'durian_tree') {
    pxRect(ctx, -16, -3, 32, 3, 'rgba(20, 15, 29, 0.55)');
    pxRect(ctx, -7, -11, 14, 10, '#432818');
    pxRect(ctx, -5, -10, 4, 8, '#6f4518');
    pxRect(ctx, 2, -13, 3, 4, '#8b5e34');
    pxRect(ctx, -14, -5, 6, 3, '#2d6a4f');
    pxRect(ctx, 9, -5, 6, 3, '#52b788');
  } else if (ruin.type === 'trishaw' || ruin.type === 'trishaw_decor') {
    pxRect(ctx, -20, -3, 40, 3, 'rgba(20, 15, 29, 0.62)');
    pxRect(ctx, -16, -7, 14, 5, '#7209b7');
    pxRect(ctx, -12, -9, 10, 3, '#e63946');
    pxRect(ctx, 4, -6, 12, 4, '#495057');
    pxRect(ctx, 7, -8, 6, 2, '#adb5bd');
  } else if (ruin.type === 'kopitiam_table' || ruin.type === 'kopitiam_set') {
    pxRect(ctx, -18, -3, 36, 3, 'rgba(56, 34, 15, 0.58)');
    pxRect(ctx, -14, -6, 12, 4, '#dee2e6');
    pxRect(ctx, -12, -5, 8, 2, '#adb5bd');
    pxRect(ctx, 3, -6, 8, 3, '#e63946');
    pxRect(ctx, -3, -4, 5, 2, '#212529');
  } else {
    pxRect(ctx, -14, -3, 28, 3, 'rgba(20, 15, 29, 0.52)');
    pxRect(ctx, -11, -6, 10, 3, '#bc6c25');
    pxRect(ctx, 1, -5, 11, 3, '#7f4f24');
  }

  ctx.restore();
}

export function drawProp(ctx, prop, time) {
  const maxHp = Math.max(1, prop.maxHp || prop.hp || 1);
  const damageState =
    prop.damageState ||
    (prop.hp <= 0 ? 'ruined' : prop.hp <= maxHp * 0.6 ? 'damaged' : 'pristine');

  if (damageState === 'ruined') {
    drawRuin(ctx, prop, time);
    return;
  }

  const propMap = {
    hawker_cart: 'prop_hawker_cart',
    trishaw: 'prop_trishaw_decor',
    trishaw_decor: 'prop_trishaw_decor',
    durian_tree: 'prop_durian_tree'
  };
  const restTilt = damageState === 'damaged' ? (prop.tiltDir || 1) * 0.065 : 0;
  const damagedFlutter = damageState === 'damaged' ? Math.sin(time * 18 + prop.x) * 0.014 : 0;
  const tilt = (prop.wobble || 0) + restTilt + damagedFlutter;

  const hdProp = propMap[prop.type] ? hdAssets.sprites[propMap[prop.type]] : null;
  if (hdProp && hdProp.normal) {
    ctx.save();
    ctx.translate(Math.round(prop.x), Math.round(prop.y));
    const dw = hdProp.normal.width * 0.5;
    const dh = hdProp.normal.height * 0.5;
    pxRect(ctx, -dw * 0.42, -2, dw * 0.84, 4, 'rgba(0,0,0,0.45)');
    if (tilt !== 0) ctx.rotate(tilt);
    drawHdSpriteWithFlash(ctx, hdProp.normal, hdProp.flash, prop.hitFlash > 0, [
      -dw * 0.5,
      -dh + 2,
      dw,
      dh
    ]);
    if (damageState === 'damaged') {
      drawPropDamageOverlay(ctx, prop, dw, dh, time);
    }
    ctx.restore();
    return;
  }

  const art = getArtCache();
  ctx.save();
  ctx.translate(Math.round(prop.x), Math.round(prop.y));

  const spr = art.props[prop.type] || art.props.crate;
  pxRect(ctx, -(spr.width >> 1) + 2, -2, spr.width - 4, 4, 'rgba(0,0,0,0.4)');
  if (tilt !== 0) ctx.rotate(tilt);

  if (prop.hitFlash > 0) {
    ctx.save();
    ctx.filter = G.reduceFlashing ? 'brightness(1.6)' : 'brightness(2.5)';
    ctx.drawImage(spr, -(spr.width >> 1), -spr.height);
    ctx.restore();
  } else {
    ctx.drawImage(spr, -(spr.width >> 1), -spr.height);
  }

  if (prop.type === 'hawker_cart') {
    const f1 = Math.round(Math.sin(time * 28) * 2);
    const f2 = Math.round(Math.cos(time * 34) * 2);
    pxRect(ctx, 8, -36 + f1, 12, 5, '#ff9f1c');
    pxRect(ctx, 10, -39 + f2, 7, 5, '#ffbe0b');
    pxRect(ctx, 12, -35, 4, 3, '#ffffff');
  } else if (prop.type === 'gas_tank') {
    if (Math.floor(time * 8) % 2 === 0) {
      pxRect(ctx, -1, -32, 3, 3, '#ffbe0b');
    }
  } else if (prop.type === 'incense_urn') {
    const drift = Math.round(Math.sin(time * 4) * 3);
    pxRect(ctx, -2 + drift, -42, 4, 6, 'rgba(253, 224, 71, 0.45)');
  }

  if (damageState === 'damaged') {
    drawPropDamageOverlay(ctx, prop, spr.width, spr.height, time);
  }

  ctx.restore();
}

export function drawUncleShopkeeper(ctx, x, y, time) {
  const hdCart = hdAssets.sprites.prop_hawker_cart;
  const hdUnc = hdAssets.sprites.pow_uncle;
  if (hdCart && hdCart.normal && hdUnc && hdUnc.normal) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    const wave = Math.sin(time * 7) * 2;
    ctx.drawImage(hdUnc.normal, 4, -52 + wave, hdUnc.normal.width * 0.45, hdUnc.normal.height * 0.45);
    ctx.drawImage(
      hdCart.normal,
      -hdCart.normal.width * 0.24,
      -hdCart.normal.height * 0.46,
      hdCart.normal.width * 0.48,
      hdCart.normal.height * 0.48
    );
    ctx.restore();
    return;
  }

  const art = getArtCache();
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.drawImage(art.props.hawker_cart, -31, -68);
  // Cheerful Uncle Lim waving behind counter!
  const wave = Math.round(Math.sin(time * 8) * 2);
  pxRect(ctx, -6, -54 + wave, 12, 12, '#140f1d');
  pxRect(ctx, -5, -53 + wave, 10, 10, '#d49a6a');
  pxRect(ctx, -3, -51 + wave, 6, 1, '#ffffff');
  pxRect(ctx, -2, -47 + wave, 5, 2, '#6c757d');
  ctx.restore();
}
