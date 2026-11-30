// SNK / Neo-Geo Style Pixel Art Baking Engine (v1.1 HD Pixel Asset Edition)
// Provides offscreen pixel-grid canvases, automatic 1px Sel-Out dark outlines,
// Bayer 4x4 dithering, metallic/organic color ramps, elemental blasts & debris sprites.

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5]
];

export function createPixCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const cx = c.getContext('2d');
  cx.imageSmoothingEnabled = false;
  return { c, cx };
}

export function hexToRgb(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

// Bake a pixel sprite on an integer grid and optionally apply a crisp 1px dark outline (SNK style)
export function bakeSprite(w, h, drawFn, outlineHex = '#140f1d') {
  const { c, cx } = createPixCanvas(w, h);
  drawFn(cx, w, h);
  if (outlineHex) {
    applyOutline(cx, w, h, outlineHex);
  }
  return c;
}

export function applyOutline(cx, w, h, outlineHex = '#140f1d') {
  const img = cx.getImageData(0, 0, w, h);
  const d = img.data;
  const out = new Uint8ClampedArray(d);
  const [or, og, ob] = hexToRgb(outlineHex);

  const isOpaque = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return d[(y * w + x) * 4 + 3] > 128;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (d[idx + 3] <= 20) {
        if (
          isOpaque(x - 1, y) ||
          isOpaque(x + 1, y) ||
          isOpaque(x, y - 1) ||
          isOpaque(x, y + 1)
        ) {
          out[idx] = or;
          out[idx + 1] = og;
          out[idx + 2] = ob;
          out[idx + 3] = 255;
        }
      }
    }
  }
  img.data.set(out);
  cx.putImageData(img, 0, 0);
}

export function px(cx, x, y, w, h, col) {
  cx.fillStyle = col;
  cx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function dot(cx, x, y, col) {
  cx.fillStyle = col;
  cx.fillRect(Math.round(x), Math.round(y), 1, 1);
}

const DITHER_TILE_W = 64;
const DITHER_CACHE_MAX = 64;
const ditherTileCache = new Map();

function getDitherTile(h, colA, colB) {
  const key = `${h}|${colA}|${colB}`;
  if (ditherTileCache.has(key)) {
    const cached = ditherTileCache.get(key);
    ditherTileCache.delete(key);
    ditherTileCache.set(key, cached);
    return cached;
  }

  const { c, cx } = createPixCanvas(DITHER_TILE_W, h);
  if (!cx || typeof cx.createImageData !== 'function' || typeof cx.putImageData !== 'function') {
    return null;
  }

  const [r1, g1, b1] = hexToRgb(colA);
  const [r2, g2, b2] = hexToRgb(colB);
  const img = cx.createImageData(DITHER_TILE_W, h);
  const d = img.data;
  for (let py = 0; py < h; py++) {
    const t = h <= 1 ? 0.5 : py / (h - 1);
    for (let px0 = 0; px0 < DITHER_TILE_W; px0++) {
      const threshold = (BAYER4[py & 3][px0 & 3] + 0.5) / 16;
      const useB = t > threshold;
      const i = (py * DITHER_TILE_W + px0) * 4;
      d[i] = useB ? r2 : r1;
      d[i + 1] = useB ? g2 : g1;
      d[i + 2] = useB ? b2 : b1;
      d[i + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);

  if (ditherTileCache.size >= DITHER_CACHE_MAX) {
    const oldestKey = ditherTileCache.keys().next().value;
    ditherTileCache.delete(oldestKey);
  }
  ditherTileCache.set(key, c);
  return c;
}

// Draw a Bayer-dithered gradient band onto a canvas context via cached 1x offscreen tile
export function ditherBand(cx, x, y, w, h, colA, colB) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  const iw = Math.round(w);
  const ih = Math.round(h);
  if (iw <= 0 || ih <= 0) return;

  const tile = typeof document !== 'undefined' ? getDitherTile(ih, colA, colB) : null;
  if (!tile) {
    const topH = Math.ceil(ih / 2);
    cx.fillStyle = colA;
    cx.fillRect(ix, iy, iw, topH);
    if (ih > topH) {
      cx.fillStyle = colB;
      cx.fillRect(ix, iy + topH, iw, ih - topH);
    }
    return;
  }

  for (let dx = 0; dx < iw; dx += DITHER_TILE_W) {
    const sliceW = Math.min(DITHER_TILE_W, iw - dx);
    cx.drawImage(tile, 0, 0, sliceW, ih, ix + dx, iy, sliceW, ih);
  }
}

// Draw a shaded 3D-lit pixel sphere (brains, metal domes, lanterns, explosion puffs, durians!)
// ramp = [deepShadow, midShadow, base, highlight, specular]
export function shadedBall(cx, cx0, cy0, r, ramp, lightX = -0.45, lightY = -0.55) {
  const r2 = r * r;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const dist2 = dx * dx + dy * dy;
      if (dist2 > r2) continue;
      const nx = dx / r;
      const ny = dy / r;
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const lum = nx * lightX + ny * lightY + nz * 0.72;
      const bayer = ((BAYER4[(cy0 + dy) & 3][(cx0 + dx) & 3] / 16) - 0.5) * 0.18;
      const v = lum + bayer;

      let col = ramp[2];
      if (v < 0.08) col = ramp[0];
      else if (v < 0.34) col = ramp[1];
      else if (v < 0.68) col = ramp[2];
      else if (v < 0.88) col = ramp[3];
      else col = ramp[4];

      cx.fillStyle = col;
      cx.fillRect(Math.round(cx0 + dx), Math.round(cy0 + dy), 1, 1);
    }
  }
}

// Draw a 5-tone shaded metallic/stone cylinder (great for cannons, temple pillars, pipes, boilers)
export function shadedCylinder(cx, x, y, w, h, ramp, horizontal = false) {
  if (horizontal) {
    for (let row = 0; row < h; row++) {
      const t = h <= 1 ? 0.5 : row / (h - 1);
      const col =
        t < 0.16 ? ramp[2] :
        t < 0.34 ? ramp[4] :
        t < 0.55 ? ramp[3] :
        t < 0.80 ? ramp[1] : ramp[0];
      px(cx, x, y + row, w, 1, col);
    }
  } else {
    for (let colIdx = 0; colIdx < w; colIdx++) {
      const t = w <= 1 ? 0.5 : colIdx / (w - 1);
      const col =
        t < 0.16 ? ramp[2] :
        t < 0.34 ? ramp[4] :
        t < 0.55 ? ramp[3] :
        t < 0.80 ? ramp[1] : ramp[0];
      px(cx, x + colIdx, y, 1, h, col);
    }
  }
}

function bakeBillowSequence(ramps, outlineUntil = 6) {
  const frames = [];
  const blobs = [
    { ox: 0, oy: 0, r: 12 },
    { ox: -7, oy: 3, r: 9 },
    { ox: 8, oy: 2, r: 9 },
    { ox: -4, oy: -7, r: 8 },
    { ox: 5, oy: -6, r: 8 }
  ];

  for (let f = 0; f < ramps.length; f++) {
    const grow = 1 + f * 0.14;
    const sprite = bakeSprite(48, 48, (cx) => {
      for (const b of blobs) {
        const bx = 24 + b.ox * grow;
        const by = 26 + b.oy * grow - f * 1.4;
        const br = Math.max(2, Math.round(b.r * (f < 5 ? 1 + f * 0.06 : 1.3 - (f - 4) * 0.18)));
        if (f >= 6 && Math.abs(b.ox) > 6) continue;
        shadedBall(cx, bx, by, br, ramps[f], -0.3, -0.6);
      }
    }, f < outlineUntil ? '#140c1c' : null);
    frames.push(sprite);
  }
  return frames;
}

// Bake Metal Slug signature 8-frame billowing fireball -> dark smoke explosion sheet!
export function bakeExplosionFrames() {
  return bakeBillowSequence([
    ['#ff9e00', '#ffbe0b', '#fff3b0', '#ffffff', '#ffffff'],
    ['#d00000', '#fb5607', '#ffbe0b', '#fff3b0', '#ffffff'],
    ['#6a040f', '#d00000', '#fb5607', '#ffbe0b', '#fff3b0'],
    ['#370617', '#6a040f', '#dc2f02', '#f48c06', '#ffba08'],
    ['#241926', '#3d2638', '#9d0208', '#e85d04', '#faa307'],
    ['#1b1521', '#2d2433', '#4a3b4f', '#9d0208', '#dc2f02'],
    ['#16121c', '#25202e', '#3c3547', '#564d63', '#6c627a'],
    ['#16121c', '#201b29', '#2f293b', '#413a4f', '#413a4f']
  ], 6);
}

// Bake Elemental Reaction Explosion Frames (Thermobaric Bio-Flame & Cryo Shatter!)
export function bakeSpecialExplosionSets() {
  return {
    // Bio-Gas + Fire = Purple-Lime-Gold Thermobaric Blast!
    thermobaric: bakeBillowSequence([
      ['#a3e635', '#bef264', '#fef08a', '#ffffff', '#ffffff'],
      ['#7209b7', '#b5179e', '#a3e635', '#fef08a', '#ffffff'],
      ['#3c096c', '#7209b7', '#f72585', '#a3e635', '#fff3b0'],
      ['#240046', '#5a189a', '#b5179e', '#ff9e00', '#fde047'],
      ['#1b1528', '#3c096c', '#7b2cbf', '#e85d04', '#ffbe0b'],
      ['#161224', '#2b1e3d', '#5a189a', '#9d4edd', '#f72585'],
      ['#14101f', '#221a30', '#3d3154', '#5c4b7d', '#7b68a1'],
      ['#14101f', '#1c1629', '#2d2440', '#3f3459', '#3f3459']
    ], 6),
    // Cryo Freeze Shatter Burst!
    cryo: bakeBillowSequence([
      ['#00b4d8', '#90e0ef', '#caf0f8', '#ffffff', '#ffffff'],
      ['#0077b6', '#00b4d8', '#90e0ef', '#ffffff', '#ffffff'],
      ['#023e8a', '#0077b6', '#48cae4', '#caf0f8', '#ffffff'],
      ['#03045e', '#023e8a', '#0096c7', '#90e0ef', '#caf0f8'],
      ['#141b38', '#1d2d5c', '#0077b6', '#48cae4', '#90e0ef'],
      ['#141b38', '#1b2647', '#2b3d6b', '#48cae4', '#90e0ef'],
      ['#121629', '#1c233d', '#2b3559', '#41507d', '#5c6f9e'],
      ['#121629', '#191f36', '#252d4a', '#323d61', '#323d61']
    ], 5)
  };
}

// Bake flying pixel debris sprites
export function bakeDebrisSprites() {
  const ice = bakeSprite(9, 9, (cx) => {
    px(cx, 2, 2, 5, 5, '#22d3ee');
    px(cx, 3, 1, 3, 6, '#a5f3fc');
    px(cx, 4, 3, 2, 2, '#ffffff');
    dot(cx, 2, 5, '#0891b2');
  });

  const plank = bakeSprite(12, 6, (cx) => {
    px(cx, 1, 1, 10, 4, '#bc6c25');
    px(cx, 2, 1, 8, 1, '#ddb892');
    px(cx, 2, 3, 6, 1, '#7f4f24');
    dot(cx, 3, 2, '#adb5bd');
    dot(cx, 9, 2, '#adb5bd');
  });

  const tile = bakeSprite(10, 8, (cx) => {
    px(cx, 1, 2, 8, 4, '#9b2226');
    px(cx, 2, 1, 6, 3, '#ca8a04');
    px(cx, 3, 2, 4, 1, '#fde047');
    dot(cx, 4, 1, '#ffffff');
  });

  return {
    rivet: bakeSprite(8, 8, (cx) => {
      px(cx, 2, 2, 4, 4, '#6c757d');
      px(cx, 2, 2, 2, 2, '#dee2e6');
      dot(cx, 5, 5, '#343a40');
    }),
    gear: bakeSprite(11, 11, (cx) => {
      px(cx, 4, 1, 3, 9, '#6c757d');
      px(cx, 1, 4, 9, 3, '#6c757d');
      px(cx, 2, 2, 7, 7, '#adb5bd');
      px(cx, 3, 3, 5, 5, '#ca8a04');
      px(cx, 4, 4, 3, 3, '#140f1d');
      dot(cx, 3, 3, '#fde047');
    }),
    plank,
    wood: plank,
    stool: bakeSprite(12, 12, (cx) => {
      px(cx, 2, 2, 8, 3, '#e63946');
      px(cx, 3, 2, 6, 1, '#ff758f');
      px(cx, 3, 5, 2, 5, '#c1121f');
      px(cx, 7, 5, 2, 5, '#9b2226');
      dot(cx, 5, 3, '#9b2226');
    }),
    bowl: bakeSprite(11, 8, (cx) => {
      px(cx, 1, 2, 9, 3, '#f8f9fa');
      px(cx, 2, 4, 7, 2, '#dee2e6');
      px(cx, 3, 6, 5, 1, '#adb5bd');
      px(cx, 2, 2, 7, 1, '#1d3557');
      dot(cx, 5, 3, '#e63946');
      dot(cx, 4, 1, '#ffd166');
    }),
    wok: bakeSprite(14, 10, (cx) => {
      px(cx, 2, 4, 10, 4, '#343a40');
      px(cx, 4, 7, 6, 2, '#212529');
      px(cx, 3, 4, 4, 1, '#adb5bd');
      px(cx, 1, 3, 2, 2, '#495057');
      px(cx, 11, 3, 2, 2, '#495057');
      dot(cx, 1, 3, '#ca8a04');
      dot(cx, 12, 3, '#ca8a04');
    }),
    husk: bakeSprite(10, 10, (cx) => {
      px(cx, 2, 3, 6, 5, '#4f772d');
      px(cx, 3, 5, 4, 2, '#fef08a');
      dot(cx, 2, 2, '#31572c');
      dot(cx, 5, 1, '#31572c');
      dot(cx, 7, 2, '#31572c');
      dot(cx, 8, 5, '#90a955');
    }),
    ice,
    ice_shard: ice,
    wafer: bakeSprite(10, 10, (cx) => {
      // Iridescent Bayan Lepas silicon wafer shard!
      px(cx, 2, 2, 6, 6, '#3a0ca3');
      px(cx, 3, 3, 4, 2, '#4cc9f0');
      px(cx, 2, 5, 5, 1, '#f72585');
      dot(cx, 4, 4, '#ffffff');
    }),
    tile,
    tile_gold: bakeSprite(10, 7, (cx) => {
      // Kek Lok Si golden glazed pagoda tile!
      px(cx, 1, 2, 8, 3, '#ca8a04');
      px(cx, 2, 1, 6, 2, '#fde047');
      dot(cx, 4, 1, '#ffffff');
    }),
    shell_brass: bakeSprite(7, 5, (cx) => {
      px(cx, 1, 1, 5, 3, '#eab308');
      px(cx, 2, 1, 3, 1, '#ffffff');
    }),
    teacup: bakeSprite(9, 9, (cx) => {
      // Traditional Nanyang green-floral kopitiam porcelain cup!
      px(cx, 2, 2, 5, 5, '#f8f9fa');
      px(cx, 2, 4, 5, 2, '#2d6a4f');
      dot(cx, 7, 3, '#ced4da');
    })
  };
}
