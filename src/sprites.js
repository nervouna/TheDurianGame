// High-Detail SNK Metal Slug-Style Pixel Art Characters, Durians, Vehicles, Aliens & Boss
import {
  bakeSprite,
  px,
  dot,
  shadedBall,
  bakeExplosionFrames,
  bakeDebrisSprites
} from './pixel_engine.js?v=2';
import {
  renderPenangParallax,
  renderPenangGroundAndForeground
} from './art_penang.js?v=2';

export function pxRect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function drawPenangBackground(ctx, camX, width, height, time) {
  renderPenangParallax(ctx, camX, width, height, 236, time);
}

export function drawGround(ctx, camX, width, groundY, height, time) {
  renderPenangGroundAndForeground(ctx, camX, width, height, groundY, time);
}

// Lazy-baked sprite cache (created once on first frame)
let cache = null;

function bakeDurianSprite(variety, big = false) {
  const size = big ? 38 : 28;
  const c = size >> 1;
  const r = big ? 12 : 8;

  const ramps = {
    kampung: ['#1e3518', '#31572c', '#4f772d', '#90a955', '#ecf39e'],
    musang: ['#713f12', '#a16207', '#eab308', '#fde047', '#ffffff'],
    bio: ['#2b4c08', '#4d7c0f', '#84cc16', '#bef264', '#f3e8ff'],
    redprawn: ['#590d22', '#9b2226', '#e63946', '#ff9f1c', '#fff3b0']
  };
  const ramp = ramps[variety] || ramps.kampung;

  return bakeSprite(size, size, (cx) => {
    // 12 sharp pyramidal thorns radiating around shell!
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      const tx = Math.round(c + Math.cos(a) * (r + 3));
      const ty = Math.round(c + Math.sin(a) * (r + 3));
      const mx = Math.round(c + Math.cos(a) * (r + 1));
      const my = Math.round(c + Math.sin(a) * (r + 1));
      px(cx, mx - 1, my - 1, 3, 3, ramp[1]);
      px(cx, tx - 1, ty - 1, 2, 2, ramp[3]);
      dot(cx, tx, ty, ramp[4]);
    }

    // 3D shaded thorny sphere
    shadedBall(cx, c, c, r, ramp, -0.45, -0.55);

    // Interior spiky texture dots
    for (let dy = -r + 3; dy <= r - 3; dy += 3) {
      for (let dx = -r + 3; dx <= r - 3; dx += 3) {
        if (dx * dx + dy * dy < (r - 2) * (r - 2)) {
          dot(cx, c + dx, c + dy, ramp[0]);
          dot(cx, c + dx - 1, c + dy - 1, ramp[3]);
        }
      }
    }

    // Split golden / toxic / fiery pulp seam!
    const pulpCol =
      variety === 'bio' ? '#c084fc' : variety === 'redprawn' ? '#ffbe0b' : '#fde047';
    const pulpHi = variety === 'bio' ? '#f3e8ff' : '#ffffff';
    px(cx, c - r + 3, c - 1, (r - 3) * 2, 3, pulpCol);
    px(cx, c - r + 5, c, (r - 5) * 2, 1, pulpHi);

    // Forged steel shackle collar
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
  // 3 expressive SNK heads: 'normal', 'roar' (swinging!), 'eat' (stuffing golden durian!)
  const makeHead = (mode) =>
    bakeSprite(24, 22, (cx) => {
      // Spiky black messy hair with blue-slate anime/SNK highlights
      px(cx, 5, 2, 13, 6, '#1a1826');
      px(cx, 3, 4, 4, 4, '#1a1826');
      px(cx, 7, 0, 4, 3, '#1a1826');
      px(cx, 13, 1, 4, 3, '#1a1826');
      px(cx, 8, 2, 3, 1, '#4a4e69');
      px(cx, 13, 3, 2, 1, '#4a4e69');

      // Face skin with warm 3-tone shading
      px(cx, 6, 7, 12, 12, '#e09f6d');
      px(cx, 6, 7, 3, 12, '#ba7a4c'); // back jaw shadow
      px(cx, 15, 9, 3, 8, '#f3ba8c'); // cheekbone highlight
      px(cx, 18, 12, 2, 3, '#e09f6d'); // nose!

      // Iconic Red Rambo Headband across forehead!
      px(cx, 5, 6, 14, 3, '#d62828');
      px(cx, 8, 6, 9, 1, '#ff595e');
      px(cx, 4, 7, 3, 3, '#9b2226'); // side knot

      if (mode === 'eat') {
        // Happy squinted eye + HUGE stuffed cheeks + golden durian pulp in mouth!
        px(cx, 13, 10, 4, 1, '#140f1d');
        px(cx, 12, 13, 8, 6, '#800f2f');
        px(cx, 15, 13, 6, 5, '#fde047'); // chunk of Musang King!
        px(cx, 16, 14, 4, 2, '#ffffff');
      } else if (mode === 'roar') {
        // Fierce angled brow + wide battle eye + roaring Metal Slug mouth!
        px(cx, 12, 9, 5, 1, '#140f1d');
        px(cx, 13, 10, 4, 3, '#ffffff');
        px(cx, 15, 11, 2, 2, '#140f1d');
        // Wide battle shout mouth with white teeth!
        px(cx, 12, 14, 6, 5, '#6a040f');
        px(cx, 13, 14, 4, 1, '#ffffff');
        px(cx, 13, 18, 4, 1, '#ff758f');
      } else {
        // Determined Marco-style eyes & confident grin
        px(cx, 12, 9, 5, 1, '#140f1d');
        px(cx, 13, 10, 4, 3, '#ffffff');
        px(cx, 15, 10, 2, 3, '#140f1d');
        px(cx, 13, 16, 4, 1, '#ffffff'); // smirk teeth glint
        dot(cx, 12, 15, '#9b5835');
      }
    });

  return {
    normal: makeHead('normal'),
    roar: makeHead('roar'),
    eat: makeHead('eat')
  };
}

function bakePropSprites() {
  // 1. Detailed Penang Char Koay Teow Hawker Stall Cart!
  const hawker_cart = bakeSprite(62, 68, (cx) => {
    // Striped Hawker Umbrella Canopy!
    px(cx, 29, 12, 3, 32, '#6c757d');
    for (let ux = 4; ux < 56; ux += 8) {
      px(cx, ux, 4, 4, 8, '#d62828');
      px(cx, ux + 4, 4, 4, 8, '#f8f9fa');
      px(cx, ux, 12, 4, 2, '#9b2226');
      px(cx, ux + 4, 12, 4, 2, '#ced4da');
    }
    px(cx, 10, 2, 40, 3, '#e63946');

    // Hanging fluorescent tube light + chili/garlic strings!
    px(cx, 12, 16, 36, 2, '#e0fbfc');
    px(cx, 10, 18, 2, 9, '#d62828'); // hanging red chilies
    px(cx, 13, 18, 2, 7, '#f8f9fa'); // garlic string

    // Glass ingredient showcase cabinet (left side) + soy sauce bottles
    px(cx, 8, 30, 20, 12, '#48cae4');
    px(cx, 9, 31, 18, 10, '#1d3557');
    px(cx, 10, 36, 8, 4, '#ffd166'); // yellow noodles pile!
    px(cx, 19, 37, 6, 3, '#e63946'); // sambal chili bowl!
    px(cx, 29, 35, 3, 7, '#582f0e'); // dark soy bottle
    px(cx, 33, 36, 3, 6, '#e63946'); // chili bottle

    // Black cast-iron Wok on right burner!
    px(cx, 38, 37, 16, 5, '#212529');
    px(cx, 40, 38, 6, 1, '#adb5bd');

    // Stainless steel counter body + Red Penang Sign Banner
    px(cx, 6, 42, 50, 8, '#ced4da');
    px(cx, 6, 42, 50, 2, '#ffffff');
    px(cx, 6, 50, 50, 12, '#b5171e');
    px(cx, 8, 51, 46, 10, '#d62828');
    px(cx, 9, 52, 44, 8, '#ffd166');
    px(cx, 10, 53, 42, 6, '#9b2226');

    // Spoked Wooden/Steel Cart Wheels!
    shadedBall(cx, 16, 61, 5, ['#111', '#222', '#495057', '#adb5bd', '#fff']);
    shadedBall(cx, 46, 61, 5, ['#111', '#222', '#495057', '#adb5bd', '#fff']);
  });

  // 2. Pressurized LPG Cooking Gas Cylinder!
  const gas_tank = bakeSprite(20, 30, (cx) => {
    // Brass valve collar
    px(cx, 6, 2, 8, 5, '#adb5bd');
    px(cx, 8, 4, 4, 3, '#ffd166');
    // Cylindrical shaded red/teal steel body
    for (let y = 7; y < 27; y++) {
      px(cx, 3, y, 14, 1, '#9b2226');
      px(cx, 4, y, 10, 1, '#d62828');
      px(cx, 5, y, 4, 1, '#ff4d6d');
      px(cx, 6, y, 2, 1, '#ffb3c1'); // specular vertical sheen!
    }
    // Yellow hazard band
    px(cx, 3, 15, 14, 4, '#ffbe0b');
    px(cx, 5, 16, 3, 2, '#140f1d');
    px(cx, 11, 16, 3, 2, '#140f1d');
    // Base foot ring
    px(cx, 4, 27, 12, 2, '#495057');
  });

  // 3. Stenciled Wooden Durian Supply Crate
  const crate = bakeSprite(28, 28, (cx) => {
    px(cx, 2, 2, 24, 24, '#7f4f24');
    px(cx, 4, 4, 20, 20, '#b07d4f');
    // Horizontal planks
    for (let y = 8; y < 24; y += 5) {
      px(cx, 4, y, 20, 1, '#582f0e');
      px(cx, 4, y + 1, 20, 1, '#ddb892');
    }
    // Outer frame & diagonal brace
    px(cx, 2, 2, 24, 3, '#9c6644');
    px(cx, 2, 23, 24, 3, '#582f0e');
    px(cx, 2, 2, 3, 24, '#9c6644');
    px(cx, 23, 2, 3, 24, '#582f0e');
    // Mini green durian stencil icon in middle!
    shadedBall(cx, 14, 14, 4, ['#1e3518', '#31572c', '#4f772d', '#90a955', '#ecf39e']);
  });

  // 4. Penang Heritage Floral Trishaw (槟城花布人力三轮车)!
  const trishaw = bakeSprite(54, 44, (cx) => {
    // Floral passenger sun-hood canopy!
    px(cx, 8, 4, 24, 12, '#e63946');
    px(cx, 10, 6, 20, 8, '#ff4d6d');
    dot(cx, 13, 8, '#ffd166');
    dot(cx, 19, 9, '#a3e635');
    dot(cx, 25, 7, '#ffd166');
    // Cushioned passenger cab
    px(cx, 8, 16, 22, 14, '#7209b7');
    px(cx, 10, 18, 18, 8, '#f72585');
    px(cx, 8, 28, 36, 4, '#2b2d42'); // chassis frame
    // Rider saddle & handlebars behind/front
    px(cx, 36, 18, 6, 2, '#582f0e');
    px(cx, 41, 13, 3, 16, '#adb5bd');
    px(cx, 39, 12, 6, 2, '#ffd166'); // brass bell!
    // Spoked wheels with whitewall tires
    shadedBall(cx, 18, 35, 7, ['#14161f', '#343a40', '#adb5bd', '#dee2e6', '#ffffff']);
    shadedBall(cx, 18, 35, 4, ['#1b1924', '#2b2d42', '#495057', '#6c757d', '#adb5bd']);
    shadedBall(cx, 42, 35, 7, ['#14161f', '#343a40', '#adb5bd', '#dee2e6', '#ffffff']);
    shadedBall(cx, 42, 35, 4, ['#1b1924', '#2b2d42', '#495057', '#6c757d', '#adb5bd']);
  });

  // 5. Kopitiam Marble Table & Plastic Stools!
  const kopitiam_set = bakeSprite(44, 28, (cx) => {
    // Left & right red plastic stools
    px(cx, 2, 16, 9, 3, '#e63946');
    px(cx, 3, 19, 2, 7, '#9b2226');
    px(cx, 8, 19, 2, 7, '#9b2226');

    px(cx, 33, 16, 9, 3, '#e63946');
    px(cx, 34, 19, 2, 7, '#9b2226');
    px(cx, 39, 19, 2, 7, '#9b2226');

    // Round white marble kopitiam table!
    px(cx, 11, 10, 22, 4, '#f8f9fa');
    px(cx, 11, 13, 22, 2, '#adb5bd');
    px(cx, 20, 15, 4, 11, '#495057');
    px(cx, 15, 25, 14, 2, '#343a40');

    // Iced Kopi Peng glass with green straw + plate of Kaya Toast on top!
    px(cx, 15, 4, 4, 6, '#6f4518');
    px(cx, 15, 4, 4, 2, '#f8f9fa');
    px(cx, 17, 1, 1, 4, '#52b788'); // straw
    px(cx, 22, 7, 7, 3, '#dda15e'); // kaya toast!
  });

  return { hawker_cart, gas_tank, crate, trishaw, kopitiam_set };
}

function bakeEnemySprites() {
  // 1. Mars Squid Alien Head (normal purple vs poisoned green!)
  const makeMarsHead = (poisoned, flash) =>
    bakeSprite(26, 26, (cx) => {
      const ramp = flash
        ? ['#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff']
        : poisoned
        ? ['#1b4332', '#38b000', '#70e000', '#b5e48c', '#ffffff']
        : ['#3c096c', '#5a189a', '#7b2cbf', '#c77dff', '#f3d5ff'];
      shadedBall(cx, 13, 13, 10, ramp, -0.4, -0.6);
      if (!flash) {
        // Wrinkled alien cerebral grooves!
        px(cx, 7, 8, 10, 1, ramp[0]);
        px(cx, 6, 12, 11, 1, ramp[0]);
        px(cx, 8, 6, 3, 2, ramp[4]); // wet specular brain shine!
      }
    });

  // 2. UFO Saucer
  const makeUfo = (flash, poisoned) =>
    bakeSprite(44, 26, (cx) => {
      const domeRamp = flash
        ? ['#fff', '#fff', '#fff', '#fff', '#fff']
        : ['#0077b6', '#00b4d8', '#90e0ef', '#caf0f8', '#ffffff'];
      shadedBall(cx, 22, 11, 9, domeRamp, -0.4, -0.6);
      if (!flash) {
        // Little green alien pilot silhouette inside glass dome!
        shadedBall(cx, 22, 11, 4, ['#1b4332', '#2d6a4f', '#52b788', '#95d5b2', '#d8f3dc']);
        dot(cx, 21, 11, '#111');
        dot(cx, 23, 11, '#111');
      }
      // Metallic riveted saucer chassis
      const hullMain = flash ? '#fff' : poisoned ? '#84cc16' : '#6c757d';
      const hullDark = flash ? '#fff' : '#343a40';
      const hullHi = flash ? '#fff' : '#dee2e6';
      px(cx, 3, 13, 38, 6, hullMain);
      px(cx, 6, 12, 32, 2, hullHi);
      px(cx, 5, 17, 34, 3, hullDark);
      px(cx, 14, 20, 16, 3, '#ff006e'); // underside plasma emitter
    });

  // 3. Heavy Dieselpunk Alien Crab-Tank Chassis!
  const makeCrabChassis = (flash, poisoned) =>
    bakeSprite(52, 38, (cx) => {
      const ramp = flash
        ? ['#fff', '#fff', '#fff', '#fff', '#fff']
        : poisoned
        ? ['#2b4c08', '#4d7c0f', '#65a30d', '#a3e635', '#ecfccb']
        : ['#1d2029', '#343a40', '#495057', '#8d99ae', '#edf2f4'];

      // Twin rear diesel/plasma exhaust stacks
      px(cx, 36, 2, 5, 10, ramp[1]);
      px(cx, 42, 4, 5, 8, ramp[1]);

      // Heavy armored dome & hull
      shadedBall(cx, 26, 20, 15, ramp, -0.45, -0.55);
      px(cx, 6, 16, 40, 16, ramp[2]);
      px(cx, 8, 14, 36, 3, ramp[3]);
      px(cx, 6, 28, 40, 4, ramp[0]);

      if (!flash) {
        // SNK Yellow-Black Hazard Stripes along lower skirt!
        for (let hx = 8; hx < 42; hx += 6) {
          px(cx, hx, 28, 3, 3, '#ffbe0b');
          px(cx, hx + 3, 28, 3, 3, '#140f1d');
        }
        // Steel rivets
        for (let rx = 10; rx <= 42; rx += 8) {
          dot(cx, rx, 16, ramp[4]);
          dot(cx, rx, 17, ramp[0]);
        }
        // Glowing Cyclops Cannon Lens!
        shadedBall(cx, 16, 22, 5, ['#590d22', '#a4133c', '#ff0054', '#ffbe0b', '#ffffff']);
      }
    });

  // 4. Colossal Biomechanical Kraken-Mothership Boss Hull!
  const makeBossHull = (flash, poisoned) =>
    bakeSprite(118, 76, (cx) => {
      const hullRamp = flash
        ? ['#fff', '#fff', '#fff', '#fff', '#fff']
        : poisoned
        ? ['#1b4332', '#2d6a4f', '#52b788', '#95d5b2', '#ffffff']
        : ['#10002b', '#240046', '#3c096c', '#7b2cbf', '#e0aaff'];

      // Upper Pressurized Glass Brain-Vat!
      shadedBall(cx, 59, 24, 20, ['#03045e', '#0077b6', '#00b4d8', '#90e0ef', '#ffffff'], -0.4, -0.6);
      if (!flash) {
        // Giant pulsating alien brain floating inside the tank!
        shadedBall(cx, 59, 25, 13, ['#590d22', '#a4133c', '#f72585', '#ff758f', '#ffffff'], -0.3, -0.5);
        px(cx, 51, 23, 16, 1, '#590d22');
        px(cx, 53, 27, 12, 1, '#590d22');
      }

      // Colossal Armored Saucer Hull
      px(cx, 12, 34, 94, 26, hullRamp[2]);
      px(cx, 4, 40, 110, 16, hullRamp[1]);
      px(cx, 16, 32, 86, 5, hullRamp[3]);
      px(cx, 22, 32, 42, 2, hullRamp[4]); // top armor sheen
      px(cx, 14, 56, 90, 6, hullRamp[0]);

      if (!flash) {
        // Armor seam panels + rivets + warning vents
        for (let rx = 18; rx < 102; rx += 14) {
          px(cx, rx, 35, 1, 22, hullRamp[0]);
          dot(cx, rx + 3, 37, hullRamp[4]);
          dot(cx, rx + 3, 53, hullRamp[4]);
        }
        // Flanking green bio-plasma vents
        shadedBall(cx, 24, 47, 5, ['#1b4332', '#38b000', '#70e000', '#ccff33', '#ffffff']);
        shadedBall(cx, 94, 47, 5, ['#1b4332', '#38b000', '#70e000', '#ccff33', '#ffffff']);

        // Central Menacing Armored Cyclops Laser Eye!
        shadedBall(cx, 59, 47, 11, ['#10002b', '#590d22', '#ff0054', '#ffbe0b', '#ffffff'], -0.2, -0.3);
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
    bossFlash: makeBossHull(true, false)
  };
}

export function getArtCache() {
  if (cache) return cache;
  cache = {
    durians: {
      kampung: bakeDurianSprite('kampung', false),
      musang: bakeDurianSprite('musang', false),
      bio: bakeDurianSprite('bio', false),
      redprawn: bakeDurianSprite('redprawn', false),
      kampung_big: bakeDurianSprite('kampung', true),
      musang_big: bakeDurianSprite('musang', true),
      bio_big: bakeDurianSprite('bio', true),
      redprawn_big: bakeDurianSprite('redprawn', true)
    },
    chains: bakeChainLinks(),
    heroHeads: bakeHeroHeads(),
    props: bakePropSprites(),
    enemies: bakeEnemySprites(),
    explosions: bakeExplosionFrames(),
    debris: bakeDebrisSprites()
  };
  return cache;
}

// ============================================================================
// DYNAMIC ARTICULATED CHARACTER RENDERERS
// ============================================================================

export function drawHero(ctx, p, time, isAttacking = false) {
  const art = getArtCache();
  ctx.save();
  ctx.translate(Math.round(p.x), Math.round(p.y));

  if (p.invuln > 0 && Math.floor(time * 24) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }

  const fat = p.overheatTimer > 0;
  ctx.scale(p.facing, 1);

  // Ground contact shadow
  pxRect(ctx, -11, -2, 22, 4, 'rgba(0,0,0,0.42)');

  const moving = Math.abs(p.vx) > 8 && p.onGround;
  const phase = time * 18;
  const stride = moving ? Math.sin(phase) * 6 : 0;
  const liftL = moving ? Math.max(0, -Math.cos(phase) * 4) : 0;
  const liftR = moving ? Math.max(0, Math.cos(phase) * 4) : 0;
  const bob = moving ? Math.abs(Math.cos(phase)) * 2 : Math.sin(time * 4) * 0.6;

  // Fiery golden aura in Fat Marco "Super Jelak" mode!
  if (fat) {
    const f = Math.sin(time * 28) * 2;
    pxRect(ctx, -16, -42 + f, 32, 40, 'rgba(255, 140, 20, 0.25)');
  }

  // Back Leg + Penang Flip-Flop (with dark outline!)
  const bx = Math.round(-5 - stride);
  const by = Math.round(-12 - liftL);
  pxRect(ctx, bx - 1, by - 1, 7, 11, '#140f1d');
  pxRect(ctx, bx, by, 5, 9, '#b87a4e');
  pxRect(ctx, bx - 1, by + 9, 9, 3, '#140f1d');
  pxRect(ctx, bx, by + 10, 7, 2, '#2a9d8f');

  // Front Leg + Penang Flip-Flop
  const fx = Math.round(1 + stride);
  const fy = Math.round(-12 - liftR);
  pxRect(ctx, fx - 1, fy - 1, 7, 11, '#140f1d');
  pxRect(ctx, fx, fy, 5, 9, '#e09f6d');
  pxRect(ctx, fx + 3, fy, 2, 9, '#f3ba8c');
  pxRect(ctx, fx - 1, fy + 9, 9, 3, '#140f1d');
  pxRect(ctx, fx, fy + 10, 7, 2, '#52b788');

  // Batik Shorts + Leather Belt + Outlined Torso!
  const tw = fat ? 22 : 14;
  const tx = fat ? -11 : -7;
  const ty = Math.round(-29 - bob);

  // Outer silhouette black outline around shorts & torso
  pxRect(ctx, tx - 1, ty - 1, tw + 2, 19, '#140f1d');

  // Nanyang Batik Shorts
  pxRect(ctx, tx, ty + 11, tw, 6, '#1d3557');
  pxRect(ctx, tx + 2, ty + 12, 3, 3, '#e9c46a');
  pxRect(ctx, tx + tw - 5, ty + 13, 3, 2, '#e76f51');
  // Belt + Brass Buckle
  pxRect(ctx, tx, ty + 10, tw, 2, '#3d2516');
  pxRect(ctx, 0, ty + 10, 4, 2, '#ffd166');

  // White Kopitiam Singlet with 3-tone cloth folds!
  pxRect(ctx, tx, ty, tw, 10, '#e9ecef');
  pxRect(ctx, tx, ty, 3, 10, '#adb5bd'); // back shadow
  pxRect(ctx, tx + 4, ty + 1, tw - 6, 8, '#ffffff');
  if (fat) {
    // Hilarious round durian-stuffed belly peeking out!
    pxRect(ctx, -8, ty + 5, 17, 6, '#e09f6d');
    pxRect(ctx, -5, ty + 6, 12, 4, '#f3ba8c');
    dot(ctx, 3, ty + 8, '#9b5835'); // belly button!
  } else {
    // Muscular tanned shoulder strap cutout
    pxRect(ctx, -4, ty + 1, 4, 4, '#e09f6d');
  }

  // Flowing Red Headband Ribbon Tails behind head!
  const wave1 = Math.round(Math.sin(time * 15) * 2);
  const wave2 = Math.round(Math.cos(time * 15) * 3);
  pxRect(ctx, -14, ty - 11 + wave1, 8, 4, '#140f1d');
  pxRect(ctx, -13, ty - 10 + wave1, 7, 2, '#d62828');
  pxRect(ctx, -19, ty - 10 + wave2, 6, 4, '#140f1d');
  pxRect(ctx, -18, ty - 9 + wave2, 5, 2, '#9b2226');

  // Baked Expressive SNK Head!
  const headSprite =
    p.eatAnim > 0
      ? art.heroHeads.eat
      : isAttacking
      ? art.heroHeads.roar
      : art.heroHeads.normal;
  ctx.drawImage(headSprite, -11, ty - 18);

  // Muscular Front Arm + Bracer gripping iron chain handle!
  const armReach = isAttacking ? 4 : 0;
  pxRect(ctx, -1 + armReach, ty + 2, 10, 6, '#140f1d');
  pxRect(ctx, 0 + armReach, ty + 3, 6, 4, '#e09f6d');
  pxRect(ctx, 1 + armReach, ty + 3, 4, 2, '#f3ba8c');
  pxRect(ctx, 5 + armReach, ty + 3, 3, 4, '#9b2226'); // wrist sweatband!
  pxRect(ctx, 7 + armReach, ty + 2, 3, 5, '#ced4da'); // iron handle

  ctx.restore();
}

export function drawDurianFlail(ctx, heroX, heroY, flail, variety, isOverheat, time) {
  const art = getArtCache();
  const handX = heroX + flail.handOffsetX;
  const handY = heroY - 24;
  const dx = flail.x - handX;
  const dy = flail.y - handY;

  // Motion smear arc when swinging fast or spinning!
  if (flail.speed > 170 && flail.trail.length > 1) {
    for (let i = 0; i < flail.trail.length; i++) {
      const tr = flail.trail[i];
      const alpha = ((i + 1) / flail.trail.length) * 0.34;
      ctx.fillStyle = variety.trailColor.replace('ALPHA', alpha.toFixed(2));
      ctx.beginPath();
      ctx.arc(Math.round(tr.x), Math.round(tr.y), flail.radius * (isOverheat ? 1.35 : 0.9), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Draw 8 outlined metallic iron chain links
  const links = 8;
  for (let i = 1; i < links; i++) {
    const t = i / links;
    const sag = flail.state === 'idle' ? Math.sin(t * Math.PI) * 6 : 0;
    const lx = Math.round(handX + dx * t);
    const ly = Math.round(handY + dy * t + sag);
    const linkSpr = art.chains[i & 1];
    ctx.drawImage(linkSpr, lx - (linkSpr.width >> 1), ly - (linkSpr.height >> 1));
  }

  drawDurianBall(ctx, flail.x, flail.y, variety, flail.angle + time * 6, isOverheat);
}

export function drawDurianBall(ctx, x, y, variety, rotAngle, big = false) {
  const art = getArtCache();
  const key = big ? `${variety.id}_big` : variety.id;
  const spr = art.durians[key] || art.durians.kampung;

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  // Quantize rotation to 16 arcade angles so pixels stay razor crisp!
  const snapped = Math.round(rotAngle / (Math.PI / 8)) * (Math.PI / 8);
  ctx.rotate(snapped);
  ctx.drawImage(spr, -(spr.width >> 1), -(spr.height >> 1));
  ctx.restore();
}

export function drawPOWUncle(ctx, pow, time) {
  ctx.save();
  ctx.translate(Math.round(pow.x), Math.round(pow.y));
  pxRect(ctx, -9, -2, 18, 3, 'rgba(0,0,0,0.42)');

  if (pow.state === 'tied') {
    const shiver = Math.round(Math.sin(time * 30) * 1);
    // Outlined Checkered Sarong + Kopitiam Singlet
    pxRect(ctx, -7 + shiver, -26, 14, 25, '#140f1d');
    pxRect(ctx, -6 + shiver, -13, 12, 11, '#bc4749');
    pxRect(ctx, -4 + shiver, -11, 8, 3, '#f2e8cf');
    pxRect(ctx, -4 + shiver, -6, 8, 2, '#386641');
    pxRect(ctx, -6 + shiver, -24, 12, 11, '#f8edeb');

    // Heavy Hemp Rope Coils + Knot!
    for (const ry of [-21, -18, -15]) {
      pxRect(ctx, -7 + shiver, ry, 14, 2, '#ddb892');
      pxRect(ctx, -6 + shiver, ry + 1, 12, 1, '#9c6644');
    }

    // Expressive Penang Uncle Head (bushy white brows, mustache, panicked yelling mouth!)
    pxRect(ctx, -6 + shiver, -37, 13, 12, '#140f1d');
    pxRect(ctx, -5 + shiver, -36, 11, 10, '#d49a6a');
    pxRect(ctx, -6 + shiver, -35, 3, 5, '#e9ecef'); // grey side hair tuft
    pxRect(ctx, 1 + shiver, -34, 4, 1, '#ffffff');  // bushy white brow
    pxRect(ctx, 2 + shiver, -33, 3, 2, '#140f1d');  // wide panicked eye
    pxRect(ctx, 1 + shiver, -30, 5, 2, '#6c757d');  // uncle mustache
    pxRect(ctx, 2 + shiver, -28, 3, 2, '#6a040f');  // yelling mouth!

    // Flying panic sweat drops!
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
    // Freed! Joyful bounce + salute / high-knee Metal Slug sprint!
    const hop = pow.state === 'salute' ? Math.abs(Math.sin(time * 12)) * 5 : Math.abs(Math.sin(time * 22)) * 4;
    const yOff = Math.round(-hop);
    pxRect(ctx, -7, -26 + yOff, 14, 25, '#140f1d');
    pxRect(ctx, -6, -13 + yOff, 12, 11, '#bc4749');
    pxRect(ctx, -4, -10 + yOff, 8, 3, '#f2e8cf');
    pxRect(ctx, -6, -24 + yOff, 12, 11, '#f8edeb');
    // Head smiling + Salute arm!
    pxRect(ctx, -6, -37 + yOff, 13, 12, '#140f1d');
    pxRect(ctx, -5, -36 + yOff, 11, 10, '#d49a6a');
    pxRect(ctx, 1, -30 + yOff, 5, 2, '#6c757d');
    pxRect(ctx, 2, -28 + yOff, 3, 1, '#ffffff'); // happy grin!
    // Raised thumbs-up / salute arm
    pxRect(ctx, 5, -33 + yOff, 6, 5, '#140f1d');
    pxRect(ctx, 6, -32 + yOff, 4, 3, '#d49a6a');
  }

  ctx.restore();
}

export function drawEnemy(ctx, e, time) {
  const art = getArtCache();
  ctx.save();
  ctx.translate(Math.round(e.x), Math.round(e.y));

  const poisoned = e.poisonTimer > 0;
  const flash = e.hitFlash > 0;

  if (e.type === 'mars_grunt') {
    const wobble = Math.round(Math.sin(time * 12 + e.seed) * 2);
    pxRect(ctx, -10, -2, 20, 4, 'rgba(0,0,0,0.42)');

    const dir = e.facing || -1;
    ctx.scale(dir, 1);

    // 4 Articulated Coiling Tentacles with Suction Cups!
    const tentBase = flash ? '#ffffff' : poisoned ? '#38b000' : '#5a189a';
    const tentHi = flash ? '#ffffff' : poisoned ? '#9ef01a' : '#9d4edd';
    for (let t = -2; t <= 1; t++) {
      const wave = Math.round(Math.sin(time * 16 + t * 1.5 + e.seed) * 3);
      const tx = t * 5 + 2;
      pxRect(ctx, tx - 2, -13, 5, 11, '#140f1d');
      pxRect(ctx, tx - 1, -12, 3, 9, tentBase);
      pxRect(ctx, tx - 2 + wave, -5, 5, 5, '#140f1d');
      pxRect(ctx, tx - 1 + wave, -4, 3, 3, tentHi);
    }

    // Baked Glistening Wrinkled Alien Brain-Head!
    const head = flash
      ? art.enemies.marsFlash
      : poisoned
      ? art.enemies.marsPoison
      : art.enemies.marsNormal;
    ctx.drawImage(head, -13, -34 + wobble);

    // Big Expressive Yellow Mars-People Saucer Eyes!
    if (!flash) {
      pxRect(ctx, 1, -21 + wobble, 7, 6, '#140f1d');
      pxRect(ctx, 2, -20 + wobble, 5, 4, '#ffea00');
      pxRect(ctx, 4, -19 + wobble, 2, 2, '#140f1d');
      // Raygun held forward
      pxRect(ctx, 5, -14 + wobble, 8, 4, '#140f1d');
      pxRect(ctx, 6, -13 + wobble, 6, 2, '#adb5bd');
      pxRect(ctx, 11, -14 + wobble, 2, 4, '#ff006e');

      if (poisoned) {
        // Comical Gushing Pixel Tear Waterfalls when choking on Durian Gas!!
        const tear = Math.floor(time * 20) % 4;
        pxRect(ctx, 3, -16 + wobble, 3, 8, '#4cc9f0');
        pxRect(ctx, 2, -8 + wobble + tear, 2, 2, '#caf0f8');
      }
    }
  } else if (e.type === 'ufo') {
    const hover = Math.round(Math.sin(time * 8 + e.seed) * 3);
    const spr = flash
      ? art.enemies.ufoFlash
      : poisoned
      ? art.enemies.ufoPoison
      : art.enemies.ufoNormal;
    ctx.drawImage(spr, -22, -18 + hover);

    // Animated Chasing Rim Lights!
    if (!flash) {
      const step = Math.floor(time * 12) % 4;
      for (let i = 0; i < 4; i++) {
        const lx = -14 + i * 9;
        pxRect(ctx, lx, -3 + hover, 3, 2, i === step ? '#ffbe0b' : '#7209b7');
      }
    }
  } else if (e.type === 'crab_mech') {
    pxRect(ctx, -22, -3, 44, 5, 'rgba(0,0,0,0.5)');

    // 4 Articulated Hydraulic Piston Crab Legs!
    const legCol = flash ? '#fff' : '#343a40';
    const pistonCol = flash ? '#fff' : '#adb5bd';
    for (let i = 0; i < 4; i++) {
      const side = i < 2 ? -1 : 1;
      const idx = i % 2;
      const lift = Math.round(Math.sin(time * 11 + i * 1.6) * 3);
      const hipX = side * (10 + idx * 9);
      const kneeX = side * (16 + idx * 10);
      const footX = side * (14 + idx * 11);

      // Upper & lower armored leg segments with 1px dark outline
      pxRect(ctx, Math.min(hipX, kneeX) - 2, -18 + lift, Math.abs(kneeX - hipX) + 5, 5, '#140f1d');
      pxRect(ctx, Math.min(hipX, kneeX) - 1, -17 + lift, Math.abs(kneeX - hipX) + 3, 3, legCol);
      pxRect(ctx, footX - 3, -14 + lift, 6, 14 - lift, '#140f1d');
      pxRect(ctx, footX - 2, -13 + lift, 4, 12 - lift, pistonCol);
    }

    const spr = flash
      ? art.enemies.crabFlash
      : poisoned
      ? art.enemies.crabPoison
      : art.enemies.crabNormal;
    ctx.save();
    ctx.scale(e.facing < 0 ? 1 : -1, 1); // Cannon faces player!
    ctx.drawImage(spr, -26, -44);
    ctx.restore();
  } else if (e.type === 'boss') {
    const bob = Math.round(Math.sin(time * 4) * 4);

    // 5 Articulated Multi-Jointed Biomechanical Kraken Tentacles Underneath!
    for (let t = -2; t <= 2; t++) {
      let segX = t * 18;
      let segY = 12 + bob;
      for (let s = 0; s < 4; s++) {
        const sway = Math.sin(time * 5.5 + t * 0.9 + s * 0.7) * (3 + s * 2);
        segX += sway;
        segY += 8;
        const r = 6 - s;
        pxRect(ctx, segX - r - 1, segY - r - 1, r * 2 + 2, r * 2 + 2, '#140f1d');
        pxRect(
          ctx,
          segX - r,
          segY - r,
          r * 2,
          r * 2,
          flash ? '#fff' : s === 3 ? '#ff9e00' : '#7b2cbf'
        );
        if (!flash && s < 3) {
          pxRect(ctx, segX - r + 1, segY - r + 1, 2, 2, '#e0aaff');
        }
      }
    }

    const spr = flash
      ? art.enemies.bossFlash
      : poisoned
      ? art.enemies.bossPoison
      : art.enemies.bossNormal;
    ctx.drawImage(spr, -59, -54 + bob);
  }

  ctx.restore();
}

export function drawProp(ctx, prop, time) {
  const art = getArtCache();
  ctx.save();
  ctx.translate(Math.round(prop.x), Math.round(prop.y));

  if (prop.hitFlash > 0) {
    ctx.filter = 'brightness(2.5)';
  }

  const spr = art.props[prop.type] || art.props.crate;
  pxRect(ctx, -(spr.width >> 1) + 2, -2, spr.width - 4, 4, 'rgba(0,0,0,0.4)');
  ctx.drawImage(spr, -(spr.width >> 1), -spr.height);

  // Live Animated Wok-Hei Flames on Char Koay Teow Cart!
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
  }

  ctx.restore();
}
