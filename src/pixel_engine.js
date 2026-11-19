// SNK / Neo-Geo Style Pixel Art Baking Engine
// Provides offscreen pixel-grid canvases, automatic 1px Sel-Out dark outlines,
// Bayer 4x4 dithering, metallic/organic color ramps, and Metal Slug fireball sprites.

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

// Draw a Bayer-dithered gradient band onto a canvas context
export function ditherBand(cx, x, y, w, h, colA, colB) {
  const [r1, g1, b1] = hexToRgb(colA);
  const [r2, g2, b2] = hexToRgb(colB);
  const img = cx.getImageData(x, y, w, h);
  const d = img.data;
  for (let py = 0; py < h; py++) {
    const t = h <= 1 ? 0.5 : py / (h - 1);
    for (let px0 = 0; px0 < w; px0++) {
      const threshold = (BAYER4[py & 3][px0 & 3] + 0.5) / 16;
      const useB = t > threshold;
      const i = (py * w + px0) * 4;
      d[i] = useB ? r2 : r1;
      d[i + 1] = useB ? g2 : g1;
      d[i + 2] = useB ? b2 : b1;
      d[i + 3] = 255;
    }
  }
  cx.putImageData(img, x, y);
}

// Draw a shaded 3D-lit pixel sphere (great for brains, metal domes, lanterns, explosion puffs, durians!)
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
      // Lambert + dither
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

// Bake Metal Slug signature 8-frame billowing fireball -> dark smoke explosion sheet!
export function bakeExplosionFrames() {
  const frames = [];
  const ramps = [
    ['#ff9e00', '#ffbe0b', '#fff3b0', '#ffffff', '#ffffff'],
    ['#d00000', '#fb5607', '#ffbe0b', '#fff3b0', '#ffffff'],
    ['#6a040f', '#d00000', '#fb5607', '#ffbe0b', '#fff3b0'],
    ['#370617', '#6a040f', '#dc2f02', '#f48c06', '#ffba08'],
    ['#241926', '#3d2638', '#9d0208', '#e85d04', '#faa307'],
    ['#1b1521', '#2d2433', '#4a3b4f', '#9d0208', '#dc2f02'],
    ['#16121c', '#25202e', '#3c3547', '#564d63', '#6c627a'],
    ['#16121c', '#201b29', '#2f293b', '#413a4f', '#413a4f']
  ];

  const blobs = [
    { ox: 0, oy: 0, r: 12 },
    { ox: -7, oy: 3, r: 9 },
    { ox: 8, oy: 2, r: 9 },
    { ox: -4, oy: -7, r: 8 },
    { ox: 5, oy: -6, r: 8 }
  ];

  for (let f = 0; f < 8; f++) {
    const grow = 1 + f * 0.14;
    const sprite = bakeSprite(48, 48, (cx) => {
      for (const b of blobs) {
        const bx = 24 + b.ox * grow;
        const by = 26 + b.oy * grow - f * 1.4;
        const br = Math.max(2, Math.round(b.r * (f < 5 ? 1 + f * 0.06 : 1.3 - (f - 4) * 0.18)));
        // Erode outer blobs on late smoke frames
        if (f >= 6 && Math.abs(b.ox) > 6) continue;
        shadedBall(cx, bx, by, br, ramps[f], -0.3, -0.6);
      }
    }, f < 6 ? '#140c1c' : null);
    frames.push(sprite);
  }
  return frames;
}

// Bake flying pixel debris sprites (steel rivets, frying wok, plastic kopitiam stool, durian husk, wood plank!)
export function bakeDebrisSprites() {
  return {
    rivet: bakeSprite(8, 8, (cx) => {
      px(cx, 2, 2, 4, 4, '#6c757d');
      px(cx, 2, 2, 2, 2, '#dee2e6');
    }),
    wood: bakeSprite(10, 6, (cx) => {
      px(cx, 1, 1, 8, 4, '#bc6c25');
      px(cx, 2, 2, 6, 1, '#dda15e');
    }),
    stool: bakeSprite(12, 12, (cx) => {
      // Iconic Malaysian red plastic hawker stool flying in the air!
      px(cx, 2, 2, 8, 3, '#e63946');
      px(cx, 3, 2, 6, 1, '#ff758f');
      px(cx, 3, 5, 2, 5, '#c1121f');
      px(cx, 7, 5, 2, 5, '#9b2226');
    }),
    wok: bakeSprite(14, 10, (cx) => {
      // Penang Char Koay Teow black iron wok!
      px(cx, 2, 4, 10, 4, '#343a40');
      px(cx, 4, 7, 6, 2, '#212529');
      px(cx, 3, 4, 4, 1, '#adb5bd');
      px(cx, 1, 3, 2, 2, '#495057');
      px(cx, 11, 3, 2, 2, '#495057');
    }),
    husk: bakeSprite(10, 10, (cx) => {
      // Cracked thorny durian shell chunk!
      px(cx, 2, 3, 6, 5, '#4f772d');
      px(cx, 3, 5, 4, 2, '#fef08a');
      dot(cx, 2, 2, '#31572c');
      dot(cx, 5, 1, '#31572c');
      dot(cx, 7, 2, '#31572c');
    })
  };
}
