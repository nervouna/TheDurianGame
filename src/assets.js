// High-Resolution 32-Bit Pixel-Art Asset Preloader & Variant Baker
// Loads generated SNK/CPS2 style backgrounds & matted sprites, pre-baking hit-flash,
// bio-poison, and 6-variety Durian color variants once at startup for locked 60 FPS!

const BG_MANIFEST = {
  georgetown: './assets/bg/bg_georgetown.jpg?v=5',
  penang_hill: './assets/bg/bg_kekloksi.jpg?v=5',
  bayan_lepas: './assets/bg/bg_bayanlepas.jpg?v=5',
  ferry_strait: './assets/bg/bg_ferrystrait.jpg?v=5',
  balik_pulau: './assets/bg/bg_balikpulau.jpg?v=5'
};

const SPRITE_MANIFEST = {
  hero_ah_keong: './assets/sprites/hero_ah_keong.png?v=5',
  hero_mei_ling: './assets/sprites/hero_mei_ling.png?v=5',
  hero_anand: './assets/sprites/hero_anand.png?v=5',
  pow_uncle: './assets/sprites/pow_uncle.png?v=5',
  vehicle_trishaw: './assets/sprites/vehicle_trishaw.png?v=5',
  vehicle_wokmech: './assets/sprites/vehicle_wokmech.png?v=5',
  durian_head: './assets/sprites/durian_head.png?v=5',
  prop_hawker_cart: './assets/sprites/prop_hawker_cart.png?v=5',
  prop_trishaw_decor: './assets/sprites/prop_trishaw_decor.png?v=5',
  prop_durian_tree: './assets/sprites/prop_durian_tree.png?v=5',
  enemy_mars_grunt: './assets/sprites/enemy_mars_grunt.png?v=5',
  enemy_ufo: './assets/sprites/enemy_ufo.png?v=5',
  enemy_crab_mech: './assets/sprites/enemy_crab_mech.png?v=5',
  enemy_shield_brute: './assets/sprites/enemy_shield_brute.png?v=5',
  enemy_jetpack: './assets/sprites/enemy_jetpack.png?v=5',
  enemy_mortar_bug: './assets/sprites/enemy_mortar_bug.png?v=5',
  enemy_jelly: './assets/sprites/enemy_jelly.png?v=5',
  enemy_drone: './assets/sprites/enemy_drone.png?v=5',
  boss_kraken: './assets/sprites/boss_kraken.png?v=5',
  boss_naga: './assets/sprites/boss_naga.png?v=5',
  boss_wafer: './assets/sprites/boss_wafer.png?v=5',
  boss_leviathan: './assets/sprites/boss_leviathan.png?v=5',
  boss_emperor: './assets/sprites/boss_emperor.png?v=5'
};

export const hdAssets = {
  supported: false,
  total: 0,
  loaded: 0,
  bgs: {},
  sprites: {},
  durians: {}
};

function makeOffscreen(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const cx = c.getContext('2d');
  cx.imageSmoothingEnabled = false;
  return { c, cx };
}

function bakeTintedCanvas(img, tintRgb, strength = 0.5, whiteout = false) {
  const w = img.width;
  const h = img.height;
  const { c, cx } = makeOffscreen(w, h);
  cx.drawImage(img, 0, 0);

  try {
    const id = cx.getImageData(0, 0, w, h);
    const d = id.data;
    const [tr, tg, tb] = tintRgb;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 20) continue;
      if (whiteout) {
        d[i] = 255;
        d[i + 1] = 255;
        d[i + 2] = 255;
        continue;
      }
      // Keep crisp dark outlines dark so readability never muddies!
      const lum = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
      if (lum < 38) continue;
      d[i] = Math.min(255, Math.round(d[i] * (1 - strength) + tr * strength));
      d[i + 1] = Math.min(255, Math.round(d[i + 1] * (1 - strength) + tg * strength));
      d[i + 2] = Math.min(255, Math.round(d[i + 2] * (1 - strength) + tb * strength));
    }
    cx.putImageData(id, 0, 0);
  } catch (_) {}
  return c;
}

function bakeSeamlessParallaxBg(img) {
  // Creates a 2048x576 horizontally mirrored seamless loop canvas so scrolling has ZERO hard seams!
  const w = img.width || 1024;
  const h = img.height || 576;
  const { c, cx } = makeOffscreen(w * 2, h);
  cx.drawImage(img, 0, 0, w, h);
  cx.save();
  cx.translate(w * 2, 0);
  cx.scale(-1, 1);
  cx.drawImage(img, 0, 0, w, h);
  cx.restore();
  return c;
}

function bakeDurianVarietiesFromMaster(img) {
  const tints = {
    kampung: { rgb: [110, 155, 65], str: 0.22 },
    musang: { rgb: [250, 204, 21], str: 0.42 },
    bio: { rgb: [163, 230, 53], str: 0.48 },
    redprawn: { rgb: [239, 68, 52], str: 0.54 },
    blackthorn: { rgb: [217, 119, 26], str: 0.48 },
    bamboo: { rgb: [56, 218, 245], str: 0.56 }
  };
  for (const [key, cfg] of Object.entries(tints)) {
    hdAssets.durians[key] = bakeTintedCanvas(img, cfg.rgb, cfg.str, false);
  }
}

export function initHDAssets() {
  if (typeof Image === 'undefined') {
    hdAssets.supported = false;
    return;
  }
  hdAssets.supported = true;
  const bgEntries = Object.entries(BG_MANIFEST);
  const sprEntries = Object.entries(SPRITE_MANIFEST);
  hdAssets.total = bgEntries.length + sprEntries.length;

  for (const [key, url] of bgEntries) {
    const img = new Image();
    img.onload = () => {
      hdAssets.bgs[key] = bakeSeamlessParallaxBg(img);
      hdAssets.loaded++;
    };
    img.onerror = () => {
      hdAssets.loaded++;
    };
    img.src = url;
  }

  for (const [key, url] of sprEntries) {
    const img = new Image();
    img.onload = () => {
      const entry = {
        normal: img,
        flash: bakeTintedCanvas(img, [255, 255, 255], 1.0, true),
        poison: bakeTintedCanvas(img, [132, 240, 38], 0.52, false)
      };
      if (key === 'boss_emperor') {
        entry.mutated = bakeTintedCanvas(img, [163, 230, 53], 0.45, false);
      }
      if (key === 'durian_head') {
        bakeDurianVarietiesFromMaster(img);
      }
      hdAssets.sprites[key] = entry;
      hdAssets.loaded++;
    };
    img.onerror = () => {
      hdAssets.loaded++;
    };
    img.src = url;
  }
}
