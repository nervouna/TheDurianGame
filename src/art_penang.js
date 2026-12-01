// SNK Metal Slug-style High-Detail Multi-Biome Penang Environment Baker & Parallax Renderer
// Supports 5 iconic Penang Campaign Biomes:
//   1. georgetown   — George Town Heritage Shophouses -> Chew Jetty & Penang Bridge (Sunset)
//   2. penang_hill  — Penang Hill Funicular Viaduct -> Kek Lok Si Pagoda (Twilight Lanterns)
//   3. bayan_lepas  — Bayan Lepas Silicon Wafer Fab & Snake Temple (Neon Rainstorm)
//   4. ferry_strait — Iconic Penang Cross-Channel Ferry & Butterworth Port (Stormy Sea)
//   5. balik_pulau  — Balik Pulau Ancestral Durian Orchard -> Alien Hive Core (Crimson Eclipse)

import {
  createPixCanvas,
  bakeSprite,
  px,
  dot,
  ditherBand,
  shadedBall,
  shadedCylinder
} from './pixel_engine.js';
import { hdAssets } from './assets.js';
import { GROUND_Y } from './world.js';

export const TRANSITION_WORLD_X = (13 * 128) / 0.68;

export const PLATFORM_THEMES = {
  georgetown: { key: 'platform_georgetown', deckTopY: 3, capSrcW: 48 },
  chewjetty: { key: 'platform_chewjetty', deckTopY: 2, capSrcW: 52 },
  kekloksi: { key: 'platform_kekloksi', deckTopY: 7, capSrcW: 48 },
  bayanlepas: { key: 'platform_bayanlepas', deckTopY: 3, capSrcW: 48 },
  ferry: { key: 'platform_ferry', deckTopY: 16, capSrcW: 48 },
  orchard: { key: 'platform_orchard', deckTopY: 7, capSrcW: 52 },
  hive: { key: 'platform_hive', deckTopY: 4, capSrcW: 48 }
};

let envCache = null;

function drawBrickPatch(cx, x, y, cols, rows) {
  px(cx, x - 1, y - 1, cols * 6 + 2, rows * 3 + 2, 'rgba(30, 18, 22, 0.38)');
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 3;
    for (let c = 0; c < cols; c++) {
      const bx = x + c * 6 + off;
      const by = y + r * 3;
      if (bx + 5 > x + cols * 6) continue;
      px(cx, bx, by, 5, 2, (r + c) % 2 === 0 ? '#9e3a2b' : '#822b20');
      dot(cx, bx + 1, by, '#b84c39');
    }
  }
}

function drawPeranakanTileStrip(cx, x, y, width) {
  px(cx, x, y, width, 12, '#1d3557');
  px(cx, x, y, width, 1, '#f1faee');
  px(cx, x, y + 11, width, 1, '#0d1b2a');
  for (let tx = x + 1; tx < x + width - 5; tx += 6) {
    px(cx, tx, y + 2, 5, 8, '#2a6f97');
    px(cx, tx + 1, y + 4, 3, 4, '#ffd166');
    dot(cx, tx + 2, y + 5, '#e63946');
    dot(cx, tx, y + 2, '#a8dadc');
    dot(cx, tx + 4, y + 2, '#a8dadc');
  }
}

function drawNanyangWindow(cx, x, y, shutterMain, shutterHi, shutterDark) {
  px(cx, x - 2, y - 7, 30, 6, '#e6dfd3');
  px(cx, x + 2, y - 10, 22, 4, '#f5efe6');
  px(cx, x + 6, y - 8, 14, 4, '#2b2533');
  dot(cx, x + 12, y - 7, '#ffd166');
  px(cx, x - 3, y - 2, 32, 2, '#c7bbaa');

  px(cx, x - 1, y, 28, 38, '#1b1624');
  px(cx, x, y + 1, 13, 36, shutterMain);
  px(cx, x + 14, y + 1, 13, 36, shutterMain);
  px(cx, x + 13, y + 1, 1, 36, '#120e17');
  for (let ly = y + 4; ly < y + 34; ly += 3) {
    px(cx, x + 2, ly, 9, 1, shutterHi);
    px(cx, x + 2, ly + 1, 9, 1, shutterDark);
    px(cx, x + 16, ly, 9, 1, shutterHi);
    px(cx, x + 16, ly + 1, 9, 1, shutterDark);
  }
  px(cx, x + 11, y + 18, 4, 2, '#ffd166');
  px(cx, x - 3, y + 38, 32, 3, '#ded6c8');
  px(cx, x - 3, y + 41, 32, 2, '#8c8275');
  px(cx, x + 3, y + 43, 4, 6, 'rgba(40,35,30,0.22)');

  px(cx, x + 16, y + 34, 8, 4, '#b5482e');
  px(cx, x + 14, y + 30, 11, 4, '#2d6a4f');
  dot(cx, x + 15, y + 29, '#ff006e');
  dot(cx, x + 18, y + 30, '#ff4d8d');
  dot(cx, x + 21, y + 29, '#ff006e');
  dot(cx, x + 23, y + 31, '#ff758f');
}

function drawACUnit(cx, x, y) {
  px(cx, x, y + 14, 18, 3, 'rgba(0,0,0,0.35)');
  px(cx, x, y, 18, 14, '#ced4da');
  px(cx, x, y, 18, 2, '#f8f9fa');
  px(cx, x + 15, y, 3, 14, '#8d99ae');
  shadedBall(cx, x + 7, y + 7, 5, ['#14161f', '#212529', '#343a40', '#495057', '#6c757d']);
  px(cx, x + 18, y + 4, 4, 2, '#ca6702');
  px(cx, x + 18, y + 7, 4, 6, '#adb5bd');
}

function drawGeorgeTownBikeMural(cx, x, y) {
  shadedBall(cx, x + 6, y + 18, 5, ['#1b1924', '#2b2838', '#4a4458', '#6c657d', '#8d869e']);
  shadedBall(cx, x + 4, y + 18, 3, ['#c9b99f', '#c9b99f', '#d5c6ad', '#d5c6ad', '#d5c6ad']);
  shadedBall(cx, x + 22, y + 18, 5, ['#1b1924', '#2b2838', '#4a4458', '#6c657d', '#8d869e']);
  shadedBall(cx, x + 22, y + 18, 3, ['#c9b99f', '#c9b99f', '#d5c6ad', '#d5c6ad', '#d5c6ad']);
  px(cx, x + 7, y + 13, 14, 2, '#3d2c2e');
  px(cx, x + 19, y + 8, 2, 10, '#3d2c2e');
  px(cx, x + 17, y + 7, 5, 2, '#222');
  px(cx, x + 12, y + 6, 5, 7, '#e07a5f');
  px(cx, x + 13, y + 1, 5, 5, '#d49a6a');
  px(cx, x + 6, y + 8, 5, 6, '#81b29a');
  px(cx, x + 7, y + 4, 4, 4, '#d49a6a');
}

function bakeShophouseVariant(idx) {
  const W = 128;
  const H = 196;
  const { c, cx } = createPixCanvas(W, H);

  const palettes = [
    { wall: '#dfd3bd', wallDark: '#bfb097', wallHi: '#f2ead9', shut: '#2d6a4f', shutHi: '#52b788', shutDk: '#1b4332', signBg: '#780000', signFg: '#ffd166', title: '汕頭街粿條', neon: 'KOPI' },
    { wall: '#98c1d9', wallDark: '#749eb8', wallHi: '#bde0fe', shut: '#7f4f24', shutHi: '#b08968', shutDk: '#582f0e', signBg: '#1b4332', signFg: '#fef08a', title: '檳城貓山王', neon: 'DURIAN' },
    { wall: '#e8b4a6', wallDark: '#c98e7f', wallHi: '#f7d6cd', shut: '#264653', shutHi: '#2a9d8f', shutDk: '#142730', signBg: '#1d3557', signFg: '#ffffff', title: '順發海南茶', neon: null },
    { wall: '#e9c46a', wallDark: '#c9a247', wallHi: '#faedcd', shut: '#6b2737', shutHi: '#a44a5f', shutDk: '#421620', signBg: '#3c096c', signFg: '#ffbe0b', title: '正宗煎蕊冰', neon: 'LOKLOK' },
    { wall: '#b7e4c7', wallDark: '#8fc2a3', wallHi: '#d8f3dc', shut: '#3d405b', shutHi: '#6c7096', shutDk: '#232536', signBg: '#9b2226', signFg: '#fff3b0', title: '阿強榴槤檔', neon: null },
    { wall: '#cbb2de', wallDark: '#a68bc0', wallHi: '#e5d4f2', shut: '#2d6a4f', shutHi: '#52b788', shutDk: '#1b4332', signBg: '#003049', signFg: '#fcbf49', title: '南洋老字號', neon: 'LAKSA' }
  ];
  const p = palettes[idx % palettes.length];
  const roofY = 18 + (idx % 2) * 8;

  px(cx, 0, roofY - 14, W, 14, '#7f2b1e');
  for (let rx = 0; rx < W; rx += 5) {
    px(cx, rx, roofY - 13, 3, 12, '#a43c2a');
    px(cx, rx + 1, roofY - 12, 1, 10, '#c85a3b');
    px(cx, rx + 3, roofY - 13, 2, 12, '#591a11');
  }
  px(cx, 0, roofY - 16, W, 3, '#3d1c1a');
  px(cx, 0, roofY - 1, W, 3, '#2d6a4f');
  px(cx, 0, roofY + 2, W, 4, 'rgba(15, 10, 22, 0.45)');

  const bodyH = 112 - roofY;
  px(cx, 0, roofY + 2, W - 2, bodyH, p.wall);
  ditherBand(cx, 0, roofY + bodyH - 18, W - 2, 18, p.wall, p.wallDark);
  px(cx, 0, roofY + 2, 6, bodyH, p.wallHi);
  px(cx, W - 8, roofY + 2, 6, bodyH, p.wallDark);
  px(cx, W - 2, roofY + 2, 2, H - roofY, '#140f1d');

  drawBrickPatch(cx, 8, roofY + 28, 3, 3);
  if (idx % 2 === 0) drawBrickPatch(cx, 96, roofY + 56, 3, 4);

  drawNanyangWindow(cx, 20, roofY + 20, p.shut, p.shutHi, p.shutDk);
  drawNanyangWindow(cx, 76, roofY + 20, p.shut, p.shutHi, p.shutDk);
  if (idx % 2 === 1) drawACUnit(cx, 52, roofY + 34);

  px(cx, 0, 112, W - 2, 5, '#cfc5b4');
  px(cx, 0, 117, W - 2, 3, '#7d7365');

  px(cx, 18, 115, 92, 20, '#1a1412');
  px(cx, 19, 116, 90, 18, '#d99b26');
  px(cx, 21, 118, 86, 14, p.signBg);
  dot(cx, 23, 120, '#fff3b0');
  dot(cx, 103, 120, '#fff3b0');
  dot(cx, 23, 129, '#fff3b0');
  dot(cx, 103, 129, '#fff3b0');

  cx.fillStyle = '#120a08';
  cx.font = 'bold 11px "Noto Sans SC", monospace';
  cx.fillText(p.title, 34, 130);
  cx.fillStyle = p.signFg;
  cx.fillText(p.title, 33, 129);

  px(cx, 12, 136, W - 26, 60, '#16111f');
  px(cx, 18, 142, W - 38, 54, '#291f30');
  shadedBall(cx, 64, 152, 9, ['#291f30', '#4a3238', '#8c533e', '#e09f3e', '#fff3b0']);
  px(cx, 63, 136, 2, 11, '#111');
  px(cx, 60, 146, 8, 3, '#d99b26');

  px(cx, 46, 156, 26, 40, '#140d18');
  px(cx, 22, 174, 34, 22, '#5c3a21');
  px(cx, 22, 173, 34, 2, '#b08968');

  if (idx === 0 || idx === 3) {
    px(cx, 74, 148, 38, 46, p.wallDark);
    drawGeorgeTownBikeMural(cx, 78, 162);
  }

  px(cx, 0, 135, 16, 61, p.wall);
  px(cx, 13, 135, 3, 61, p.wallDark);
  px(cx, W - 18, 135, 16, 61, p.wall);
  px(cx, W - 18, 135, 3, 61, p.wallHi);
  px(cx, 16, 135, 12, 8, p.wallDark);
  px(cx, 16, 143, 6, 5, p.wallDark);
  px(cx, W - 30, 135, 12, 8, p.wallDark);
  px(cx, W - 24, 143, 6, 5, p.wallDark);

  drawPeranakanTileStrip(cx, 0, 180, 16);
  drawPeranakanTileStrip(cx, W - 18, 180, 16);

  if (p.neon) {
    px(cx, W - 14, 72, 12, 34, '#181424');
    px(cx, W - 13, 73, 10, 32, '#ff006e');
    px(cx, W - 12, 74, 8, 30, '#240046');
    cx.fillStyle = '#72efdd';
    cx.font = 'bold 6px monospace';
    for (let ch = 0; ch < Math.min(4, p.neon.length); ch++) {
      cx.fillText(p.neon[ch], W - 10, 81 + ch * 7);
    }
  }

  return c;
}

function bakeJettyHouseVariant(idx) {
  const W = 128;
  const H = 160;
  const { c, cx } = createPixCanvas(W, H);
  const roofY = 34 + (idx % 2) * 8;
  px(cx, 4, roofY - 12, 116, 13, '#5c677d');
  for (let rx = 6; rx < 118; rx += 4) {
    px(cx, rx, roofY - 11, 2, 11, rx % 8 === 0 ? '#8d5b4c' : '#7d8597');
    px(cx, rx + 2, roofY - 11, 1, 11, '#33415c');
  }
  px(cx, 2, roofY, 120, 3, '#2b2d42');

  for (let wy = roofY + 3; wy < 112; wy += 5) {
    const shade = (wy + idx) % 10 === 0 ? '#6f4518' : '#8b5e34';
    px(cx, 10, wy, 104, 4, shade);
    px(cx, 10, wy, 104, 1, '#a47148');
    px(cx, 10, wy + 4, 104, 1, '#432818');
  }

  px(cx, 24, roofY + 18, 24, 24, '#3d2516');
  px(cx, 26, roofY + 20, 20, 20, '#ffd166');
  px(cx, 35, roofY + 20, 2, 20, '#3d2516');
  px(cx, 26, roofY + 29, 20, 2, '#3d2516');

  px(cx, 68, roofY + 18, 26, 48, '#1f1410');
  px(cx, 63, roofY + 20, 4, 28, '#d62828');
  px(cx, 96, roofY + 20, 4, 28, '#d62828');
  px(cx, 70, roofY + 13, 22, 4, '#d62828');

  px(cx, 6, 112, 112, 6, '#582f0e');
  px(cx, 6, 112, 112, 2, '#99582a');
  for (const sx of [14, 46, 78, 108]) {
    px(cx, sx, 118, 6, 42, '#432818');
    px(cx, sx, 118, 2, 42, '#6f4518');
    px(cx, sx - 1, 138, 8, 10, '#3a5a40');
  }
  return c;
}

// Stage 2 Midground: Penang Hill Funicular Viaduct & Kek Lok Si Temple Halls!
function bakeHillViaductTile(idx) {
  const W = 128;
  const H = 180;
  const { c, cx } = createPixCanvas(W, H);
  // Lush rainforest canopy silhouettes behind granite viaduct
  for (let bx = 12; bx < 120; bx += 24) {
    shadedBall(cx, bx, 64 + (bx % 3) * 8, 20, ['#081c15', '#1b4332', '#2d6a4f', '#40916c', '#74c69d']);
  }
  if (idx % 2 === 0) {
    // Colonial Penang Hill Bungalow + Red Funicular Track Arch!
    px(cx, 20, 32, 86, 48, '#f5ebe0');
    px(cx, 16, 22, 94, 12, '#9b2226');
    px(cx, 24, 42, 18, 24, '#2d6a4f');
    px(cx, 54, 42, 18, 24, '#2d6a4f');
    px(cx, 84, 42, 14, 24, '#2d6a4f');
  }
  // Brick & Granite Funicular Railway Arch Viaduct
  px(cx, 0, 82, W, 98, '#4a4e69');
  ditherBand(cx, 0, 82, W, 16, '#6c757d', '#4a4e69');
  px(cx, 0, 78, W, 5, '#adb5bd');
  // Red steel rail guard
  px(cx, 0, 73, W, 4, '#d62828');
  // Deep arched tunnel cutout
  px(cx, 26, 108, 76, 72, '#14111f');
  shadedBall(cx, 64, 112, 36, ['#14111f', '#14111f', '#1b162a', '#1b162a', '#1b162a']);
  // Warm heritage streetlamp
  px(cx, 10, 56, 3, 24, '#212529');
  shadedBall(cx, 11, 54, 5, ['#7f4f24', '#ca8a04', '#eab308', '#fef08a', '#ffffff']);
  return c;
}

function bakeKekLokSiTile(idx) {
  const W = 128;
  const H = 196;
  const { c, cx } = createPixCanvas(W, H);
  // Sweeping Imperial Golden Pagoda Roof Eaves!
  for (let tier = 0; tier < 2; tier++) {
    const ry = 26 + tier * 54;
    const rw = tier === 0 ? 96 : 120;
    const rx = (W - rw) >> 1;
    // Upturned dragon-tail roof corners
    px(cx, rx - 6, ry - 4, 8, 6, '#eab308');
    px(cx, rx + rw - 2, ry - 4, 8, 6, '#eab308');
    px(cx, rx, ry, rw, 14, '#ca8a04');
    for (let tx = rx + 2; tx < rx + rw - 4; tx += 6) {
      px(cx, tx, ry + 1, 4, 11, '#fde047');
      px(cx, tx + 4, ry + 1, 2, 11, '#854d0e');
    }
    px(cx, rx + 4, ry + 14, rw - 8, 4, '#9b2226');
  }
  // White Octagonal Pagoda / Crimson Pillar Hall
  px(cx, 18, 40, 92, 42, '#f8f9fa');
  px(cx, 52, 48, 24, 28, '#3c096c'); // Buddha niche
  shadedBall(cx, 64, 62, 7, ['#713f12', '#ca8a04', '#eab308', '#fef08a', '#ffffff']); // Golden statue glow!

  px(cx, 8, 94, 112, 102, '#241529');
  // Vermilion temple columns
  for (const colX of [14, 44, 78, 106]) {
    shadedCylinder(cx, colX, 94, 8, 102, ['#590d22', '#9b2226', '#d62828', '#ff4d6d', '#ffb3c1']);
  }
  // Inscribed Temple Plaque
  px(cx, 38, 98, 52, 16, '#140f1d');
  px(cx, 40, 100, 48, 12, '#ffd166');
  cx.fillStyle = '#780000';
  cx.font = 'bold 9px "Noto Sans SC", monospace';
  cx.fillText(idx % 2 === 0 ? '極樂萬佛' : '鶴山寶塔', 45, 109);

  // Carved White Marble Balustrade at bottom
  px(cx, 0, 178, W, 18, '#dee2e6');
  px(cx, 0, 176, W, 3, '#ffffff');
  for (let bx = 6; bx < W - 8; bx += 12) {
    px(cx, bx, 182, 6, 10, '#6c757d');
  }
  return c;
}

// Stage 3 Midground: Bayan Lepas Cyber-Fab & Snake Temple!
function bakeCyberFabTile(idx) {
  const W = 128;
  const H = 196;
  const { c, cx } = createPixCanvas(W, H);
  // Brushed dark-steel cleanroom factory facade
  px(cx, 2, 22, W - 4, 174, '#1b263b');
  ditherBand(cx, 2, 22, W - 4, 24, '#2b3a55', '#1b263b');
  px(cx, 0, 18, W, 6, '#415a77');
  // Yellow/Black hazard gantry beam
  for (let hx = 0; hx < W; hx += 8) {
    px(cx, hx, 98, 4, 6, '#ffbe0b');
    px(cx, hx + 4, 98, 4, 6, '#140f1d');
  }
  // Glowing Cyan Cleanroom Wafer Windows or Green Bio-Viper Vat!
  if (idx % 2 === 0) {
    px(cx, 16, 44, 40, 42, '#003566');
    px(cx, 18, 46, 36, 38, '#00b4d8');
    px(cx, 22, 50, 28, 4, '#caf0f8');
    // Robotic wafer arm silhouette inside window
    px(cx, 32, 58, 6, 26, '#1b263b');
    px(cx, 24, 64, 20, 4, '#ffbe0b');

    px(cx, 70, 44, 42, 42, '#240046');
    px(cx, 72, 46, 38, 38, '#7209b7');
    cx.fillStyle = '#72efdd';
    cx.font = 'bold 8px monospace';
    cx.fillText('FAB-08', 76, 62);
    cx.fillStyle = '#ffbe0b';
    cx.fillText('PENANG', 76, 74);
  } else {
    // Snake Temple Cyber-Shrine Crossover!
    px(cx, 22, 34, 84, 56, '#102a20');
    px(cx, 26, 38, 76, 48, '#1b4332');
    // Glowing Neon Green Coiled Temple Viper Totem!
    shadedBall(cx, 64, 58, 15, ['#1b4332', '#38b000', '#70e000', '#ccff33', '#ffffff']);
    px(cx, 58, 55, 4, 3, '#ff0054');
    px(cx, 66, 55, 4, 3, '#ff0054');
  }
  // Heavy vertical cryo pipes & industrial blast doors
  shadedCylinder(cx, 10, 108, 12, 88, ['#141b29', '#2b3a55', '#415a77', '#778da9', '#e0e1dd']);
  shadedCylinder(cx, 104, 108, 12, 88, ['#1b4332', '#2d6a4f', '#52b788', '#95d5b2', '#ffffff']);
  px(cx, 34, 120, 58, 76, '#0d1321');
  px(cx, 38, 124, 50, 72, '#222b3d');
  px(cx, 62, 124, 2, 72, '#ff006e');
  return c;
}

// Stage 4 Midground: Iconic Penang Yellow Ferry & Butterworth Container Cranes!
function bakePenangFerrySprite() {
  return bakeSprite(148, 74, (cx) => {
    // Iconic Upper & Lower Deck Penang Cross-Channel Ferry ("PULAU PINANG")!
    px(cx, 14, 46, 120, 20, '#d97706'); // lower orange-gold hull
    px(cx, 18, 46, 112, 5, '#fbbf24');
    px(cx, 8, 26, 132, 20, '#fef08a');  // upper passenger deck
    px(cx, 10, 24, 128, 4, '#ffffff');
    // Open car/passenger viewing windows
    for (let wx = 18; wx < 126; wx += 12) {
      px(cx, wx, 30, 8, 10, '#1d3557');
      px(cx, wx, 52, 8, 8, '#14213d');
    }
    // Central Captain Wheelhouse & Funnel!
    px(cx, 54, 10, 40, 14, '#ffffff');
    px(cx, 58, 13, 32, 6, '#0077b6');
    px(cx, 68, 2, 12, 9, '#eab308');
    px(cx, 68, 2, 12, 3, '#140f1d');
  }, '#140f1d');
}

function bakeContainerStackTile(idx) {
  const W = 128;
  const H = 168;
  const { c, cx } = createPixCanvas(W, H);
  // Giant Red Port Gantry Legs behind stacked corrugated steel shipping containers
  px(cx, 14, 6, 8, 162, '#9b2226');
  px(cx, 104, 6, 8, 162, '#9b2226');
  px(cx, 0, 12, W, 10, '#d62828');

  const cols = [
    ['#1d3557', '#2a6f97', '#0d1b2a'],
    ['#9b2226', '#e63946', '#590d22'],
    ['#2d6a4f', '#52b788', '#1b4332'],
    ['#ca8a04', '#eab308', '#713f12']
  ];
  for (let row = 0; row < 2; row++) {
    const [base, hi, dk] = cols[(idx + row) % cols.length];
    const cy = 84 + row * 42;
    px(cx, 6, cy, 114, 40, base);
    px(cx, 6, cy, 114, 3, hi);
    px(cx, 6, cy + 37, 114, 3, dk);
    for (let rx = 12; rx < 114; rx += 6) {
      px(cx, rx, cy + 5, 2, 30, hi);
      px(cx, rx + 2, cy + 5, 2, 30, dk);
    }
  }
  return c;
}

// Stage 5 Midground: Balik Pulau Durian Orchard -> Alien Biomech Hive Core!
function bakeOrchardTile(idx) {
  const W = 128;
  const H = 196;
  const { c, cx } = createPixCanvas(W, H);
  // Giant Ancestral Balik Pulau Durian Tree Trunk & Canopy!
  shadedCylinder(cx, 52, 54, 24, 142, ['#2b190e', '#432818', '#6f4518', '#8b5e34', '#a47148']);
  // Spreading branches
  px(cx, 18, 56, 92, 10, '#432818');
  const leafRamp = ['#081c15', '#1b4332', '#2d6a4f', '#52b788', '#95d5b2'];
  for (const [lx, ly, lr] of [[30, 38, 22], [64, 28, 26], [98, 40, 22], [48, 46, 18], [82, 48, 18]]) {
    shadedBall(cx, lx, ly, lr, leafRamp, -0.3, -0.6);
  }
  // Golden Musang King & Black Thorn Durians hanging under branches!
  for (const dx of [26, 46, 84, 102]) {
    px(cx, dx, 62, 1, 8, '#3d2516');
    shadedBall(cx, dx, 73, 5, ['#31572c', '#4f772d', '#ca8a04', '#fde047', '#ffffff']);
  }
  if (idx % 2 === 0) {
    // Traditional Balik Pulau Wooden Kampung Orchard Hut + Safety Harvest Net!
    px(cx, 8, 128, 46, 42, '#7f4f24');
    px(cx, 4, 118, 54, 12, '#bc6c25');
    px(cx, 22, 140, 16, 30, '#ffd166');
  }
  return c;
}

function bakeHiveCoreTile(idx) {
  const W = 128;
  const H = 196;
  const { c, cx } = createPixCanvas(W, H);
  px(cx, 0, 0, W, H, '#120524');
  // Biomechanical alien rib pillars
  for (let rx = 8; rx < W; rx += 32) {
    shadedCylinder(cx, rx, 10, 14, 186, ['#10002b', '#240046', '#3c096c', '#7b2cbf', '#c77dff']);
  }
  // Pressurized Alien Bio-Incubation Pod!
  px(cx, 34, 44, 60, 108, '#003566');
  shadedCylinder(cx, 38, 48, 52, 100, ['#03045e', '#0077b6', '#00b4d8', '#90e0ef', '#caf0f8']);
  shadedBall(cx, 64, 96 + (idx % 2) * 8, 16, ['#2b4c08', '#4d7c0f', '#84cc16', '#bef264', '#ffffff']);
  px(cx, 30, 38, 68, 8, '#5a189a');
  px(cx, 30, 150, 68, 10, '#5a189a');
  return c;
}

function bakeSkyByBiome(width, height, bands) {
  const { c, cx } = createPixCanvas(width, height);
  for (const [y0, y1, c1, c2] of bands) {
    ditherBand(cx, 0, y0, width, y1 - y0, c1, c2);
  }
  return c;
}

function bakeCloudBank(ramp, shadowCol) {
  return bakeSprite(180, 56, (cx) => {
    const puffs = [
      [32, 36, 14], [52, 28, 18], [78, 22, 21], [106, 26, 19],
      [130, 33, 15], [148, 39, 11], [18, 41, 10], [66, 36, 16], [94, 37, 16]
    ];
    for (const [x, y, r] of puffs) {
      shadedBall(cx, x, y, r, ramp, -0.25, -0.75);
    }
    px(cx, 10, 44, 150, 12, shadowCol);
    ditherBand(cx, 12, 41, 144, 5, ramp[1], shadowCol);
  }, null);
}

function bakeSampanBoat() {
  return bakeSprite(56, 22, (cx) => {
    px(cx, 6, 11, 44, 6, '#7f4f24');
    px(cx, 2, 8, 50, 4, '#9c6644');
    px(cx, 10, 16, 36, 3, '#264653');
    px(cx, 4, 8, 46, 1, '#ddb892');
    px(cx, 20, 2, 16, 6, '#bc4749');
    px(cx, 22, 4, 12, 4, '#3d2516');
  }, '#140f1d');
}

function bakeGroundTiles() {
  // 1. George Town Street
  const street = createPixCanvas(32, 64);
  px(street.cx, 0, 0, 32, 3, '#c9b89e');
  px(street.cx, 0, 3, 32, 4, '#8d7b68');
  px(street.cx, 15, 0, 1, 7, '#5c4f42');
  px(street.cx, 0, 7, 32, 2, '#1b1724');
  ditherBand(street.cx, 0, 9, 32, 16, '#363344', '#282534');
  px(street.cx, 0, 25, 32, 39, '#23202e');
  dot(street.cx, 5, 14, '#4a465c');
  dot(street.cx, 19, 18, '#181521');

  // 2. Chew Jetty / Ferry Timber Deck
  const jetty = createPixCanvas(32, 64);
  for (let x = 0; x < 32; x += 8) {
    px(jetty.cx, x, 0, 7, 7, x % 16 === 0 ? '#9c5a2b' : '#8a4d22');
    px(jetty.cx, x, 0, 7, 2, '#bd7b46');
    px(jetty.cx, x + 7, 0, 1, 8, '#1e120a');
    dot(jetty.cx, x + 2, 3, '#2b190e');
  }
  px(jetty.cx, 0, 7, 32, 5, '#4a2912');
  px(jetty.cx, 0, 12, 32, 2, '#1a0e07');

  // 3. Kek Lok Si Granite Temple Flagstone
  const temple = createPixCanvas(32, 64);
  px(temple.cx, 0, 0, 32, 4, '#e9ecef');
  px(temple.cx, 0, 4, 32, 5, '#adb5bd');
  px(temple.cx, 15, 0, 2, 9, '#495057');
  ditherBand(temple.cx, 0, 9, 32, 18, '#4a4e69', '#22223b');
  px(temple.cx, 0, 27, 32, 37, '#19192b');
  px(temple.cx, 4, 12, 24, 3, '#ca8a04'); // golden border inlay

  // 4. Bayan Lepas / Port Steel Hazard Grating
  const cyber = createPixCanvas(32, 64);
  for (let x = 0; x < 32; x += 8) {
    px(cyber.cx, x, 0, 4, 4, '#ffbe0b');
    px(cyber.cx, x + 4, 0, 4, 4, '#140f1d');
  }
  px(cyber.cx, 0, 4, 32, 5, '#6c757d');
  px(cyber.cx, 0, 9, 32, 55, '#141b29');
  for (let gx = 3; gx < 32; gx += 8) {
    px(cyber.cx, gx, 12, 4, 14, '#00b4d8');
  }

  // 5. Balik Pulau Lush Terraced Orchard Earth & Grass
  const orchard = createPixCanvas(32, 64);
  px(orchard.cx, 0, 0, 32, 4, '#52b788');
  px(orchard.cx, 0, 4, 32, 4, '#2d6a4f');
  ditherBand(orchard.cx, 0, 8, 32, 18, '#6f4518', '#3d2516');
  px(orchard.cx, 0, 26, 32, 38, '#2b190e');

  // 6. Alien Biomechanical Hive Floor
  const hive = createPixCanvas(32, 64);
  px(hive.cx, 0, 0, 32, 3, '#c77dff');
  px(hive.cx, 0, 3, 32, 5, '#5a189a');
  ditherBand(hive.cx, 0, 8, 32, 20, '#3c096c', '#10002b');
  px(hive.cx, 0, 28, 32, 36, '#10002b');
  px(hive.cx, 8, 12, 16, 3, '#84cc16');

  return {
    street: street.c,
    jetty: jetty.c,
    temple: temple.c,
    cyber: cyber.c,
    orchard: orchard.c,
    hive: hive.c
  };
}

export function ensureEnvBaked(width, height) {
  if (envCache) return envCache;
  envCache = {
    skies: {
      georgetown: bakeSkyByBiome(width, height, [
        [0, 36, '#171029', '#2b193d'],
        [36, 78, '#2b193d', '#5c2545'],
        [78, 122, '#5c2545', '#a84239'],
        [122, 164, '#a84239', '#e3823d'],
        [164, 212, '#e3823d', '#f6ca56']
      ]),
      penang_hill: bakeSkyByBiome(width, height, [
        [0, 44, '#0b091e', '#19143b'],
        [44, 96, '#19143b', '#2e225c'],
        [96, 152, '#2e225c', '#5e3a73'],
        [152, 212, '#5e3a73', '#c97a53']
      ]),
      bayan_lepas: bakeSkyByBiome(width, height, [
        [0, 48, '#050814', '#0d1b2a'],
        [48, 108, '#0d1b2a', '#1b263b'],
        [108, 168, '#1b263b', '#283c59'],
        [168, 212, '#283c59', '#005f73']
      ]),
      ferry_strait: bakeSkyByBiome(width, height, [
        [0, 44, '#090d1c', '#14213d'],
        [44, 100, '#14213d', '#1d3557'],
        [100, 162, '#1d3557', '#2a6f97'],
        [162, 212, '#2a6f97', '#468faf']
      ]),
      balik_pulau: bakeSkyByBiome(width, height, [
        [0, 44, '#1a041c', '#3c0938'],
        [44, 100, '#3c0938', '#6a040f'],
        [100, 156, '#6a040f', '#9d0208'],
        [156, 212, '#9d0208', '#e85d04']
      ])
    },
    clouds: {
      sunset: bakeCloudBank(['#592941', '#8c3b4a', '#cf6545', '#f4a259', '#fde68a'], '#432038'),
      storm: bakeCloudBank(['#0d1b2a', '#1b263b', '#415a77', '#778da9', '#caf0f8'], '#09111e'),
      crimson: bakeCloudBank(['#240046', '#590d22', '#9b2226', '#f72585', '#ffbe0b'], '#1a0526')
    },
    shops: Array.from({ length: 6 }, (_, i) => bakeShophouseVariant(i)),
    jettyHouses: [bakeJettyHouseVariant(0), bakeJettyHouseVariant(1)],
    hillViaducts: [bakeHillViaductTile(0), bakeHillViaductTile(1)],
    kekLokSi: [bakeKekLokSiTile(0), bakeKekLokSiTile(1)],
    cyberFab: [bakeCyberFabTile(0), bakeCyberFabTile(1)],
    ferry: bakePenangFerrySprite(),
    containers: [bakeContainerStackTile(0), bakeContainerStackTile(1)],
    orchard: [bakeOrchardTile(0), bakeOrchardTile(1)],
    hive: [bakeHiveCoreTile(0), bakeHiveCoreTile(1)],
    sampan: bakeSampanBoat(),
    ground: bakeGroundTiles()
  };
  return envCache;
}

export function computeJettyBackdropBlend(camX, viewW = 512) {
  const cx = Number.isFinite(camX) ? camX : 0;
  const vw = Number.isFinite(viewW) && viewW > 0 ? viewW : 512;
  const viewCenterX = cx + vw * 0.5;
  const raw = (viewCenterX - (TRANSITION_WORLD_X - 100)) / 200;
  const t = Math.max(0, Math.min(1, raw));
  return t * t * (3 - 2 * t);
}

function drawSeamlessHdBackdrop(ctx, hdBg, camX, W, H) {
  const srcH = hdBg.height || 576;
  const singleW = (hdBg.width || 2048) >> 1;
  const loopLogicalW = W * 2;
  const scroll = ((camX * 0.42) % loopLogicalW + loopLogicalW) % loopLogicalW;

  const firstX = -scroll;
  for (let ox = firstX; ox < W; ox += loopLogicalW) {
    ctx.drawImage(hdBg, 0, 0, singleW * 2, srcH, ox, 0, loopLogicalW, H);
  }
}

export function renderPenangParallax(ctx, camX, W, H, groundY, time, biome = 'georgetown') {
  // Prefer Generated 32-Bit HD Seamless Penang Parallax Painting when loaded!
  const hdBg = hdAssets.bgs[biome];
  if (hdBg) {
    const jettyBg = biome === 'georgetown' ? hdAssets.bgs.chewjetty : null;
    const blend = jettyBg ? computeJettyBackdropBlend(camX, W) : 0;

    if (blend <= 0.001) {
      drawSeamlessHdBackdrop(ctx, hdBg, camX, W, H);
    } else if (blend >= 0.999) {
      drawSeamlessHdBackdrop(ctx, jettyBg, camX, W, H);
    } else {
      drawSeamlessHdBackdrop(ctx, hdBg, camX, W, H);
      ctx.globalAlpha = blend;
      drawSeamlessHdBackdrop(ctx, jettyBg, camX, W, H);
      ctx.globalAlpha = 1;
    }

    // CRITICAL READABILITY LAYER:
    // Subtle atmospheric dusk/night veil pushes background contrast back ~26%
    // so foreground heroes, enemies, platforms & bullets pop with 100% clarity!
    const veilCol =
      biome === 'bayan_lepas'
        ? 'rgba(8, 16, 28, 0.30)'
        : biome === 'balik_pulau'
        ? 'rgba(20, 6, 22, 0.28)'
        : 'rgba(14, 10, 26, 0.24)';
    ctx.fillStyle = veilCol;
    ctx.fillRect(0, 0, W, groundY);
    return;
  }

  const env = ensureEnvBaked(W, H);
  const sky = env.skies[biome] || env.skies.georgetown;
  ctx.drawImage(sky, 0, 0);

  // Cloud bank selection
  const cloudSpr =
    biome === 'bayan_lepas' || biome === 'ferry_strait'
      ? env.clouds.storm
      : biome === 'balik_pulau'
      ? env.clouds.crimson
      : env.clouds.sunset;

  const cloudScroll = (camX * 0.06 + time * 4.0) % 220;
  for (let i = -1; i < 4; i++) {
    ctx.drawImage(cloudSpr, Math.round(i * 220 - cloudScroll), 38 + (i % 2) * 14);
  }

  const farX = -(camX * 0.15);
  const shopW = 128;
  const parallaxX = camX * 0.68;
  const firstIdx = Math.floor(parallaxX / shopW) - 1;

  if (biome === 'georgetown') {
    for (let x = 0; x < W; x += 3) {
      const wx = x - farX;
      if (wx < 580) {
        const h = 36 + Math.sin(wx * 0.011) * 18 + Math.cos(wx * 0.029) * 8;
        px(ctx, x, 198 - h, 3, h + 18, '#2b1d3b');
      }
    }
    const kx = Math.round(230 + farX);
    if (kx > -60 && kx < W + 60) {
      px(ctx, kx, 72, 32, 130, '#3a2952');
      px(ctx, kx + 4, 72, 10, 130, '#4e396b');
      px(ctx, kx + 22, 72, 10, 130, '#261938');
      px(ctx, kx + 3, 66, 26, 6, '#5c447d');
      px(ctx, kx + 15, 56, 2, 10, '#ffd166');
      for (let wy = 78; wy < 190; wy += 6) {
        px(ctx, kx + 6, wy, 14, 2, wy % 18 === 0 ? '#ffd166' : '#7b5c94');
      }
    }

    px(ctx, 0, 188, W, 50, '#1d3557');
    ditherBand(ctx, 0, 188, W, 10, '#3d315b', '#1d3557');

    const bx = Math.round(540 + farX);
    if (bx > -300 && bx < W + 240) {
      px(ctx, bx - 220, 178, 480, 3, '#3b2d4f');
      px(ctx, bx - 220, 178, 480, 1, '#77598a');
      px(ctx, bx, 108, 6, 80, '#533e6b');
      px(ctx, bx + 16, 108, 6, 80, '#3d2c52');
      px(ctx, bx, 126, 22, 4, '#533e6b');
      px(ctx, bx, 152, 22, 4, '#533e6b');
      ctx.strokeStyle = 'rgba(160, 125, 175, 0.55)';
      ctx.lineWidth = 1;
      for (let c = 1; c <= 6; c++) {
        ctx.beginPath();
        ctx.moveTo(bx + 3, 112 + c * 6);
        ctx.lineTo(bx - c * 28, 178);
        ctx.moveTo(bx + 19, 112 + c * 6);
        ctx.lineTo(bx + 22 + c * 28, 178);
        ctx.stroke();
      }
      for (let car = 0; car < 5; car++) {
        const cxPos = bx - 180 + ((time * 22 + car * 88) % 400);
        px(ctx, cxPos, 176, 3, 2, '#ffd166');
      }
    }

    for (let i = firstIdx; i <= firstIdx + 6; i++) {
      if (i < -1) continue;
      const drawX = Math.round(i * shopW - parallaxX);
      if (i < 13) {
        const tile = env.shops[Math.abs(i) % env.shops.length];
        ctx.drawImage(tile, drawX, groundY - 196);
        ctx.strokeStyle = '#140f1d';
        ctx.beginPath();
        ctx.moveTo(drawX, groundY - 122);
        ctx.quadraticCurveTo(drawX + 64, groundY - 110, drawX + 128, groundY - 122);
        ctx.stroke();
        for (const lx of [34, 92]) {
          const sway = Math.sin(time * 2.6 + i + lx) * 1.8;
          shadedBall(ctx, drawX + lx + sway, groundY - 111, 5, ['#590d22', '#a4133c', '#ff4d6d', '#ff758f', '#ffd166']);
        }
      } else {
        if (i % 2 === 0) {
          const jTile = env.jettyHouses[(i >> 1) % env.jettyHouses.length];
          ctx.drawImage(jTile, drawX, groundY - 126);
        } else {
          const bob = Math.sin(time * 3 + i) * 2.5;
          ctx.drawImage(env.sampan, drawX + 28, Math.round(groundY - 16 + bob));
        }
      }
    }
  } else if (biome === 'penang_hill') {
    // Twinkling George Town city panorama far below in the night valley!
    px(ctx, 0, 172, W, 68, '#120d26');
    for (let lx = 0; lx < W; lx += 9) {
      const glint = (lx + Math.floor(time * 6)) % 5 === 0 ? '#ffffff' : '#ffd166';
      px(ctx, lx, 180 + ((lx * 7) % 34), 2, 2, glint);
      px(ctx, (lx + 4) % W, 192 + ((lx * 13) % 24), 3, 1, '#ff758f');
    }
    // Distant Golden Ban Po Thar Pagoda Spire!
    const pxPagoda = Math.round(460 + farX);
    if (pxPagoda > -60 && pxPagoda < W + 60) {
      for (let tier = 0; tier < 5; tier++) {
        const tw = 38 - tier * 6;
        const ty = 152 - tier * 20;
        px(ctx, pxPagoda - (tw >> 1), ty, tw, 16, '#f8f9fa');
        px(ctx, pxPagoda - (tw >> 1) - 4, ty - 3, tw + 8, 5, '#eab308');
      }
      px(ctx, pxPagoda - 2, 42, 4, 14, '#fde047');
    }

    for (let i = firstIdx; i <= firstIdx + 6; i++) {
      if (i < -1) continue;
      const drawX = Math.round(i * shopW - parallaxX);
      if (i < 11) {
        ctx.drawImage(env.hillViaducts[Math.abs(i) % 2], drawX, groundY - 180);
      } else {
        ctx.drawImage(env.kekLokSi[Math.abs(i) % 2], drawX, groundY - 196);
        // Floating golden temple lanterns!
        const bob = Math.sin(time * 3 + i) * 3;
        shadedBall(ctx, drawX + 64, groundY - 135 + bob, 6, ['#780000', '#d62828', '#ffbe0b', '#fef08a', '#ffffff']);
      }
    }
  } else if (biome === 'bayan_lepas') {
    // Distant Penang Second Bridge & occasional lightning flash!
    if (Math.sin(time * 4.3) > 0.96) {
      px(ctx, 0, 0, W, 140, 'rgba(202, 240, 248, 0.24)');
    }
    px(ctx, 0, 178, W, 60, '#091322');
    for (let i = firstIdx; i <= firstIdx + 6; i++) {
      if (i < -1) continue;
      const drawX = Math.round(i * shopW - parallaxX);
      ctx.drawImage(env.cyberFab[Math.abs(i) % 2], drawX, groundY - 196);
    }
  } else if (biome === 'ferry_strait') {
    // Choppy Malacca Strait Sea + Pitching Penang Yellow Ferries in Background!
    ditherBand(ctx, 0, 158, W, 80, '#1d3557', '#0d1b2a');
    for (let f = 0; f < 2; f++) {
      const fx = Math.round(140 + f * 260 + farX * 1.4 + Math.sin(time * 1.2 + f) * 14);
      const fy = Math.round(112 + Math.sin(time * 2.6 + f * 2) * 4);
      if (fx > -160 && fx < W + 60) {
        ctx.drawImage(env.ferry, fx, fy);
      }
    }
    for (let i = firstIdx; i <= firstIdx + 6; i++) {
      if (i < -1) continue;
      const drawX = Math.round(i * shopW - parallaxX);
      if (i >= 11) {
        ctx.drawImage(env.containers[Math.abs(i) % 2], drawX, groundY - 168);
      } else if (i % 2 === 0) {
        const bob = Math.sin(time * 3.4 + i) * 3;
        ctx.drawImage(env.sampan, drawX + 30, Math.round(groundY - 22 + bob));
      }
    }
  } else if (biome === 'balik_pulau') {
    // Alien Eclipse Sun + Distant Mothership Tractor Beams!
    shadedBall(ctx, Math.round(380 + farX * 0.35), 62, 24, ['#10002b', '#240046', '#9d0208', '#ff0054', '#ffbe0b']);
    const beamX = Math.round(210 + farX * 0.7);
    if (beamX > -40 && beamX < W + 40) {
      ctx.fillStyle = 'rgba(132, 204, 22, 0.18)';
      ctx.fillRect(beamX, 40, 26, 170);
    }
    for (let i = firstIdx; i <= firstIdx + 6; i++) {
      if (i < -1) continue;
      const drawX = Math.round(i * shopW - parallaxX);
      if (i < 13) {
        ctx.drawImage(env.orchard[Math.abs(i) % 2], drawX, groundY - 196);
      } else {
        ctx.drawImage(env.hive[Math.abs(i) % 2], drawX, groundY - 196);
      }
    }
  }
}

export function resolvePlatformTheme(pl, biome) {
  const pxX = Number(pl?.x) || 0;
  if (biome === 'georgetown') {
    return pxX >= TRANSITION_WORLD_X ? 'chewjetty' : 'georgetown';
  }
  if (biome === 'penang_hill') return 'kekloksi';
  if (biome === 'bayan_lepas') return 'bayanlepas';
  if (biome === 'ferry_strait') return 'ferry';
  if (biome === 'balik_pulau') {
    return pxX >= TRANSITION_WORLD_X ? 'hive' : 'orchard';
  }
  return 'georgetown';
}

function drawVerticalColumn(ctx, x, topY, botY, width, palette) {
  const h = Math.round(botY - topY);
  if (h <= 0 || width < 3) return;
  const rx = Math.round(x);
  const ry = Math.round(topY);
  const [outer, hi, mid, dark] = palette;
  px(ctx, rx, ry, width, h, outer);
  px(ctx, rx + 1, ry, 1, h, hi);
  if (width > 4) {
    px(ctx, rx + 2, ry, width - 4, h, mid);
  }
  if (width >= 4) {
    px(ctx, rx + width - 2, ry, 1, h, dark);
  }
}

function drawSegmentedStalk(ctx, centerX, topY, botY, width, palette, phase, nodeCol = null) {
  const startY = Math.round(topY);
  const endY = Math.round(botY);
  if (endY <= startY) return;
  const stepH = 6;
  let step = 0;
  for (let sy = startY; sy < endY; sy += stepH) {
    const segH = Math.min(stepH, endY - sy);
    const sway = Math.round(Math.sin(step * 1.15 + phase) * 1);
    const sx = Math.round(centerX - width * 0.5 + sway);
    drawVerticalColumn(ctx, sx, sy, sy + segH, width, palette);
    if (nodeCol && step % 2 === 1 && segH >= 3) {
      px(ctx, sx + 1, sy + 2, Math.max(1, width - 2), 1, nodeCol);
    }
    step++;
  }
}

function drawDiagonalBeam(ctx, x1, y1, x2, y2, thickness, color, outlineColor) {
  ctx.save();
  ctx.lineCap = 'square';
  ctx.strokeStyle = outlineColor;
  ctx.lineWidth = thickness + 2;
  ctx.beginPath();
  ctx.moveTo(Math.round(x1), Math.round(y1));
  ctx.lineTo(Math.round(x2), Math.round(y2));
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = thickness;
  ctx.beginPath();
  ctx.moveTo(Math.round(x1), Math.round(y1));
  ctx.lineTo(Math.round(x2), Math.round(y2));
  ctx.stroke();
  ctx.restore();
}

function drawPlatformSupports(ctx, x, y, w, theme) {
  const groundY = GROUND_Y;
  if (theme === 'georgetown') {
    const leftX = x + 4;
    const rightX = x + w - 8;
    const topY = y + 18;
    const plateH = Math.min(22, Math.max(4, groundY - topY));
    for (const cx of [leftX, rightX]) {
      px(ctx, cx - 1, topY, 6, plateH, '#140f1d');
      px(ctx, cx, topY + 1, 4, Math.max(1, plateH - 2), '#2b2233');
      drawVerticalColumn(ctx, cx, topY, groundY, 4, ['#140f1d', '#543c35', '#3d2a26', '#251a1d']);
      px(ctx, cx - 1, groundY - 3, 6, 3, '#140f1d');
      px(ctx, cx, groundY - 2, 4, 2, '#3c3144');
    }
    return;
  }

  if (theme === 'chewjetty') {
    const leftX = x + 6;
    const rightX = x + w - 12;
    const topY = y + 44;
    const botY = groundY + 4;
    if (botY - topY >= 10 && w >= 64) {
      drawDiagonalBeam(ctx, leftX + 3, topY + 4, rightX + 3, botY - 6, 2, '#582f0e', '#140f1d');
      drawDiagonalBeam(ctx, rightX + 3, topY + 4, leftX + 3, botY - 6, 2, '#582f0e', '#140f1d');
    }
    for (const sx of [leftX, rightX]) {
      drawVerticalColumn(ctx, sx, topY, botY, 6, ['#140f1d', '#8a5f38', '#6b4628', '#432818']);
      px(ctx, sx + 1, groundY - 4, 4, 7, '#2d6a4f');
      px(ctx, sx + 1, groundY - 2, 4, 2, '#40916c');
    }
    return;
  }

  if (theme === 'kekloksi') {
    const leftX = x + 13;
    const rightX = x + w - 19;
    const topY = y + 14;
    for (const pxPos of [leftX, rightX]) {
      drawVerticalColumn(ctx, pxPos, topY, groundY, 6, ['#140f1d', '#d62828', '#9b2226', '#590d22']);
      px(ctx, pxPos + 1, topY + 3, 4, 2, '#d97706');
      px(ctx, pxPos + 1, topY + 3, 2, 1, '#fde047');
      px(ctx, pxPos - 2, groundY - 5, 10, 5, '#140f1d');
      px(ctx, pxPos - 1, groundY - 4, 8, 3, '#6c757d');
      px(ctx, pxPos - 1, groundY - 4, 8, 1, '#adb5bd');
    }
    return;
  }

  if (theme === 'bayanlepas') {
    const leftX = x + 5;
    const rightX = x + w - 11;
    const topY = y + 16;
    if (y < 145) {
      for (const rx of [x + 6, x + w - 8]) {
        px(ctx, rx, 0, 2, y, '#140f1d');
        px(ctx, rx, 0, 1, y, '#6c757d');
        for (let ly = 4; ly < y; ly += 6) {
          px(ctx, rx, ly, 2, 1, '#adb5bd');
        }
      }
    }
    for (const cx of [leftX, rightX]) {
      drawVerticalColumn(ctx, cx, topY, groundY, 6, ['#140f1d', '#495867', '#2b3544', '#1d2633']);
      for (let ry = topY + 6; ry < groundY - 6; ry += 10) {
        px(ctx, cx + 2, ry, 2, 1, '#778da9');
      }
      px(ctx, cx - 2, groundY - 4, 10, 4, '#140f1d');
      px(ctx, cx - 1, groundY - 3, 8, 2, '#495867');
      px(ctx, cx + 2, groundY - 3, 2, 1, '#00b4d8');
    }
    return;
  }

  if (theme === 'ferry') {
    const cols = w >= 96 ? [x + 8, x + Math.floor(w * 0.5) - 2, x + w - 13] : [x + 8, x + w - 13];
    const topY = y + 28;
    for (const cx of cols) {
      drawVerticalColumn(ctx, cx, topY, groundY, 5, ['#140f1d', '#415a77', '#1d3557', '#0d1b2a']);
      px(ctx, cx - 2, groundY - 4, 9, 4, '#140f1d');
      px(ctx, cx - 1, groundY - 3, 7, 2, '#415a77');
      px(ctx, cx + 1, groundY - 3, 3, 1, '#e9c46a');
    }
    return;
  }

  if (theme === 'orchard') {
    const leftX = x + 19;
    const rightX = x + w - 20;
    const topY = y + 36;
    drawSegmentedStalk(ctx, leftX, topY, groundY, 5, ['#140f1d', '#7f5539', '#5c3a21', '#3d2516'], 0.2);
    drawSegmentedStalk(ctx, rightX, topY, groundY, 5, ['#140f1d', '#7f5539', '#5c3a21', '#3d2516'], 1.9);
    for (const rx of [leftX, rightX]) {
      px(ctx, rx - 5, groundY - 4, 10, 4, '#140f1d');
      px(ctx, rx - 4, groundY - 3, 8, 3, '#3d2516');
      px(ctx, rx - 3, groundY - 3, 4, 1, '#5c3a21');
      px(ctx, rx - 4, groundY - 5, 3, 2, '#2d6a4f');
      px(ctx, rx + 2, groundY - 5, 3, 2, '#2d6a4f');
    }
    return;
  }

  if (theme === 'hive') {
    const leftX = x + 23;
    const centerX = x + Math.floor(w * 0.5);
    const rightX = x + w - 19;
    drawSegmentedStalk(ctx, leftX, y + 24, groundY, 4, ['#140f1d', '#5a189a', '#3c096c', '#240046'], 0.4, '#4c6b22');
    drawSegmentedStalk(ctx, centerX, y + 32, groundY, 4, ['#140f1d', '#5a189a', '#3c096c', '#240046'], 1.6, '#4c6b22');
    drawSegmentedStalk(ctx, rightX, y + 28, groundY, 4, ['#140f1d', '#5a189a', '#3c096c', '#240046'], 2.8, '#4c6b22');
    for (const tx of [leftX, centerX, rightX]) {
      px(ctx, tx - 4, groundY - 3, 8, 3, '#140f1d');
      px(ctx, tx - 3, groundY - 2, 6, 2, '#240046');
    }
  }
}

function drawPlatform3Slice(ctx, img, x, y, w, theme) {
  const cfg = PLATFORM_THEMES[theme] || PLATFORM_THEMES.georgetown;
  const sw = img.width;
  const sh = img.height;
  const drawY = Math.round(y - cfg.deckTopY * 0.5);
  const drawH = Math.round(sh * 0.5);
  const capSrcW = Math.min(cfg.capSrcW, Math.floor(sw * 0.4));
  const capW = Math.min(Math.floor(w * 0.35), Math.round(capSrcW * 0.5));
  const midSrcX = capSrcW;
  const midSrcW = Math.max(2, sw - capSrcW * 2);
  const midTotalW = Math.max(0, w - capW * 2);
  const tileLogicalW = Math.max(1, Math.floor(midSrcW * 0.5));

  if (capW > 0) {
    ctx.drawImage(img, 0, 0, capSrcW, sh, x, drawY, capW, drawH);
  }
  let drawn = 0;
  while (drawn < midTotalW) {
    const stepLogical = Math.min(tileLogicalW, midTotalW - drawn);
    const stepSrc = Math.max(1, Math.min(midSrcW, Math.round(stepLogical * 2)));
    ctx.drawImage(img, midSrcX, 0, stepSrc, sh, x + capW + drawn, drawY, stepLogical, drawH);
    drawn += stepLogical;
  }
  if (capW > 0) {
    ctx.drawImage(img, sw - capSrcW, 0, capSrcW, sh, x + w - capW, drawY, capW, drawH);
  }
}

function drawPlatformFallback(ctx, x, y, w, theme) {
  if (theme === 'georgetown') {
    px(ctx, x - 1, y - 1, w + 2, 12, '#140f1d');
    px(ctx, x, y, w, 4, '#c85a3b');
    px(ctx, x, y, w, 1, '#f4a261');
    for (let sx = 0; sx < w; sx += 12) {
      px(ctx, x + sx, y + 4, Math.min(6, w - sx), 6, '#d62828');
      if (sx + 6 < w) {
        px(ctx, x + sx + 6, y + 4, Math.min(6, w - sx - 6), 6, '#f8f9fa');
      }
    }
    return;
  }

  if (theme === 'chewjetty') {
    px(ctx, x - 1, y - 1, w + 2, 12, '#140f1d');
    px(ctx, x, y, w, 6, '#8b5e34');
    px(ctx, x, y, w, 2, '#a47148');
    for (let pxX = x + 6; pxX < x + w - 2; pxX += 8) {
      px(ctx, pxX, y + 1, 1, 5, '#432818');
    }
    px(ctx, x, y + 6, w, 4, '#582f0e');
    return;
  }

  if (theme === 'kekloksi') {
    px(ctx, x - 2, y - 3, 5, 4, '#eab308');
    px(ctx, x + w - 3, y - 3, 5, 4, '#eab308');
    px(ctx, x - 1, y - 1, w + 2, 11, '#140f1d');
    px(ctx, x, y, w, 5, '#ca8a04');
    for (let tx = x + 2; tx < x + w - 3; tx += 5) {
      px(ctx, tx, y, 3, 4, '#eab308');
      px(ctx, tx, y, 2, 1, '#fde047');
    }
    px(ctx, x + 2, y + 5, w - 4, 4, '#780000');
    return;
  }

  if (theme === 'bayanlepas') {
    px(ctx, x - 1, y - 1, w + 2, 12, '#140f1d');
    px(ctx, x, y, w, 3, '#495057');
    px(ctx, x, y, w, 1, '#adb5bd');
    for (let hx = 0; hx < w; hx += 10) {
      px(ctx, x + hx, y + 3, Math.min(5, w - hx), 3, '#ffbe0b');
      if (hx + 5 < w) px(ctx, x + hx + 5, y + 3, Math.min(5, w - hx - 5), 3, '#212529');
    }
    px(ctx, x, y + 6, w, 4, '#343a40');
    px(ctx, x + 4, y + 7, w - 8, 1, '#00b4d8');
    return;
  }

  if (theme === 'ferry') {
    px(ctx, x, y - 7, w, 7, '#140f1d');
    px(ctx, x + 1, y - 6, w - 2, 1, '#adb5bd');
    px(ctx, x + 1, y - 3, w - 2, 1, '#6c757d');
    for (let rx = x + 3; rx < x + w - 3; rx += 14) {
      px(ctx, rx, y - 6, 2, 6, '#adb5bd');
    }
    px(ctx, x - 1, y - 1, w + 2, 12, '#140f1d');
    px(ctx, x, y, w, 4, '#5c6f7e');
    px(ctx, x, y, w, 1, '#e9c46a');
    px(ctx, x, y + 4, w, 3, '#ca8a04');
    px(ctx, x, y + 7, w, 3, '#1d3557');
    return;
  }

  if (theme === 'orchard') {
    px(ctx, x - 1, y - 1, w + 2, 11, '#140f1d');
    px(ctx, x, y, w, 5, '#5c3a21');
    px(ctx, x + 2, y, w - 4, 2, '#7f5539');
    px(ctx, x, y + 5, w, 4, '#3d2516');
    px(ctx, x - 2, y + 1, 6, 5, '#2d6a4f');
    px(ctx, x + w - 4, y + 1, 6, 5, '#2d6a4f');
    return;
  }

  px(ctx, x - 1, y - 1, w + 2, 11, '#140f1d');
  px(ctx, x, y, w, 4, '#3c096c');
  px(ctx, x + 2, y, w - 4, 1, '#5a189a');
  px(ctx, x, y + 4, w, 5, '#240046');
  for (let vx = x + 8; vx < x + w - 10; vx += 18) {
    px(ctx, vx, y + 4, 6, 2, '#4c6b22');
  }
}

export function renderStagePlatforms(ctx, platforms, camX, biome, time) {
  if (!platforms || platforms.length === 0) return;
  ctx.save();
  ctx.translate(-Math.round(camX), 0);

  for (const pl of platforms) {
    if (pl.x + pl.w < camX - 48 || pl.x > camX + 560) continue;
    const x = Math.round(pl.x);
    const y = Math.round(pl.y);
    const w = Math.round(pl.w);
    const theme = resolvePlatformTheme(pl, biome);
    const cfg = PLATFORM_THEMES[theme] || PLATFORM_THEMES.georgetown;

    drawPlatformSupports(ctx, x, y, w, theme);

    const hdPlatform = hdAssets.sprites[cfg.key]?.normal;
    if (hdPlatform && hdPlatform.width > 0 && hdPlatform.height > 0) {
      drawPlatform3Slice(ctx, hdPlatform, x, y, w, theme);
    } else {
      drawPlatformFallback(ctx, x, y, w, theme);
    }
  }
  ctx.restore();
}

const COOL_WATER_GLINTS = ['#90e0ef', '#caf0f8', '#e0fbfc', '#ffffff'];
const WARM_SUNSET_GLINTS = ['#f4a261', '#ffd166', '#fde68a'];

function hashWaterCell(n) {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function getSunsetColumnWeight(screenX, camX, viewW = 512) {
  const loopLogicalW = viewW * 2;
  const scroll = ((camX * 0.42) % loopLogicalW + loopLogicalW) % loopLogicalW;
  const tileX = ((screenX + scroll) % loopLogicalW + loopLogicalW) % loopLogicalW;
  const sunTileX = 435;
  const mirrorTileX = loopLogicalW - sunTileX;
  const d1 = Math.abs(tileX - sunTileX);
  const d2 = Math.abs(tileX - mirrorTileX);
  const dist = Math.min(d1, d2, loopLogicalW - d1, loopLogicalW - d2);
  const halfWidth = 55;
  if (dist >= halfWidth) return 0;
  const t = 1 - dist / halfWidth;
  return t * t * (3 - 2 * t);
}

export function renderWaterGlints(ctx, seaStart, seaEnd, groundY, H, camX, time, biome = 'georgetown') {
  const startX = Math.round(seaStart);
  const endX = Math.round(seaEnd);
  if (startX >= endX) return;

  const waterTop = groundY + 10;
  const waterBot = H - 4;
  const waterSpan = Math.max(4, waterBot - waterTop);
  const cellW = 13;
  const worldStart = camX + startX;
  const worldEnd = camX + endX;
  const firstCell = Math.floor(worldStart / cellW) - 1;
  const lastCell = Math.ceil(worldEnd / cellW) + 1;

  for (let cell = firstCell; cell <= lastCell; cell++) {
    for (let slot = 0; slot < 2; slot++) {
      const seed = cell * 31 + slot * 137;
      if (hashWaterCell(seed + 1) < 0.30) continue;

      const worldX = cell * cellW + hashWaterCell(seed + 2) * (cellW - 2);
      const depthT = hashWaterCell(seed + 3);
      const wy = Math.round(waterTop + depthT * waterSpan);
      const driftSpeed = 1.1 + hashWaterCell(seed + 4) * 1.5;
      const driftPhase = hashWaterCell(seed + 5) * Math.PI * 2;
      const drift = Math.sin(time * driftSpeed + driftPhase) * 2.5;

      const rawWidth = 2 + Math.floor(hashWaterCell(seed + 6) * 8);
      const sx = Math.round(worldX + drift - camX);
      const drawX = Math.max(startX, sx);
      const drawEnd = Math.min(endX, sx + rawWidth);
      const drawW = drawEnd - drawX;
      if (drawW <= 0) continue;

      const twinkleSpeed = 1.8 + hashWaterCell(seed + 7) * 2.9;
      const twinklePhase = hashWaterCell(seed + 8) * Math.PI * 2;
      const twinkle = Math.pow(0.5 + 0.5 * Math.sin(time * twinkleSpeed + twinklePhase), 3);
      if (twinkle < 0.08) continue;

      const sunsetWeight =
        biome === 'georgetown' ? getSunsetColumnWeight(drawX + drawW * 0.5, camX, 512) : 0;
      const isWarmSunset = sunsetWeight > 0.12 && hashWaterCell(seed + 9) < sunsetWeight * 0.9;
      const palette = isWarmSunset ? WARM_SUNSET_GLINTS : COOL_WATER_GLINTS;
      const color = palette[Math.floor(hashWaterCell(seed + 10) * palette.length) % palette.length];
      const finalW = isWarmSunset
        ? Math.max(2, Math.min(drawW, 2 + Math.floor(hashWaterCell(seed + 11) * 5)))
        : drawW;
      const glintH = twinkle > 0.84 && hashWaterCell(seed + 12) > 0.72 ? 2 : 1;

      ctx.globalAlpha = Math.min(1, 0.22 + twinkle * 0.78);
      px(ctx, drawX, wy, finalW, glintH, color);
    }
  }

  ctx.globalAlpha = 1;
}

function drawJettyQuayBulkhead(ctx, seamX, groundY, H, W) {
  if (seamX + 10 < 0 || seamX - 10 > W) return;
  const wallX = seamX - 8;
  const wallW = 14;
  const wallH = Math.max(8, H - groundY);

  px(ctx, wallX, groundY, wallW, wallH, '#140f1d');
  for (let row = 0, by = groundY + 8; by < H; by += 7, row++) {
    const blockH = Math.min(6, H - by);
    const shift = (row % 2) * 3;
    px(ctx, wallX + 1, by, wallW - 2, blockH, row % 2 === 0 ? '#5c6470' : '#495057');
    px(ctx, wallX + 1, by, wallW - 2, 1, '#8d99ae');
    px(ctx, wallX + 2 + shift, by + 1, 1, Math.max(1, blockH - 1), '#2b303a');
  }

  const mossY = groundY + 26;
  if (mossY < H) {
    px(ctx, wallX + 1, mossY, wallW - 2, H - mossY, '#2d6a4f');
    px(ctx, wallX + 1, mossY, wallW - 2, 2, '#40916c');
  }

  px(ctx, wallX, groundY, wallW + 1, 8, '#140f1d');
  px(ctx, wallX + 1, groundY + 1, wallW - 1, 6, '#6b4628');
  px(ctx, wallX + 1, groundY + 1, wallW - 1, 2, '#a47148');
  px(ctx, wallX + 1, groundY + 6, wallW - 1, 1, '#432818');
  px(ctx, wallX + 3, groundY + 3, 2, 2, '#adb5bd');
  px(ctx, wallX + 9, groundY + 3, 2, 2, '#adb5bd');
}

function drawJettyEntranceGateFallback(ctx, gateX, groundY, time) {
  const drawW = 72;
  const drawH = 71;
  const drawY = groundY + 1 - drawH;

  px(ctx, gateX + 9, drawY + 15, 9, drawH - 15, '#140f1d');
  px(ctx, gateX + 10, drawY + 16, 7, drawH - 16, '#6b4628');
  px(ctx, gateX + 11, drawY + 16, 2, drawH - 16, '#8a5f38');

  px(ctx, gateX + 44, drawY + 15, 9, drawH - 15, '#140f1d');
  px(ctx, gateX + 45, drawY + 16, 7, drawH - 16, '#6b4628');
  px(ctx, gateX + 46, drawY + 16, 2, drawH - 16, '#8a5f38');

  px(ctx, gateX + 6, drawY + 16, 50, 7, '#140f1d');
  px(ctx, gateX + 7, drawY + 17, 48, 5, '#582f0e');
  px(ctx, gateX + 20, drawY + 12, 22, 12, '#140f1d');
  px(ctx, gateX + 21, drawY + 13, 20, 10, '#432818');
  px(ctx, gateX + 22, drawY + 14, 18, 1, '#ffd166');
  px(ctx, gateX + 22, drawY + 21, 18, 1, '#ffd166');

  px(ctx, gateX + 2, drawY + 7, 58, 9, '#140f1d');
  px(ctx, gateX + 5, drawY + 4, 52, 5, '#140f1d');
  px(ctx, gateX + 4, drawY + 8, 54, 6, '#9e3a2b');
  px(ctx, gateX + 6, drawY + 5, 50, 4, '#c85a3b');
  px(ctx, gateX + 8, drawY + 4, 46, 2, '#f4a261');

  const sway = Math.round(Math.sin(time * 2.8) * 1);
  for (const lx of [gateX + 7 + sway, gateX + 52 + sway]) {
    px(ctx, lx, drawY + 17, 5, 7, '#140f1d');
    px(ctx, lx + 1, drawY + 18, 3, 5, '#d62828');
    px(ctx, lx + 2, drawY + 19, 1, 3, '#ffd166');
  }

  px(ctx, gateX + 51, groundY - 17, 21, 18, '#140f1d');
  px(ctx, gateX + 52, groundY - 14, 19, 3, '#8a5f38');
  px(ctx, gateX + 52, groundY - 8, 19, 3, '#6b4628');
  px(ctx, gateX + 59, groundY - 16, 4, 17, '#8a5f38');
  px(ctx, gateX + 67, groundY - 16, 4, 17, '#6b4628');
}

function drawJettyEntranceGate(ctx, seamX, groundY, W, time) {
  const gateX = seamX - 20;
  if (gateX + 76 < 0 || gateX - 4 > W) return;

  const gateSpr = hdAssets.sprites.prop_jetty_gate?.normal;
  if (gateSpr && gateSpr.width > 0 && gateSpr.height > 0) {
    const drawW = Math.round(gateSpr.width * 0.5);
    const drawH = Math.round(gateSpr.height * 0.5);
    const drawY = groundY + 1 - drawH;
    ctx.drawImage(gateSpr, 0, 0, gateSpr.width, gateSpr.height, gateX, drawY, drawW, drawH);
    return;
  }

  drawJettyEntranceGateFallback(ctx, gateX, groundY, time);
}

export function renderPenangGroundAndForeground(ctx, camX, W, H, groundY, time, biome = 'georgetown') {
  const env = ensureEnvBaked(W, H);
  const transitionWorldX = TRANSITION_WORLD_X;
  const seamX = Math.round(transitionWorldX - camX);

  // Animated sea water for Chew Jetty (georgetown late) & Ferry Strait (entire stage!)
  if (biome === 'georgetown' || biome === 'ferry_strait') {
    const seaStart = biome === 'ferry_strait' ? 0 : Math.max(0, seamX);
    const seaEnd = biome === 'ferry_strait' ? Math.min(W, seamX + 600) : W;
    if (seaStart < seaEnd) {
      ditherBand(ctx, seaStart, groundY + 6, seaEnd - seaStart, H - groundY - 6, '#1b4965', '#0d1b2a');
      renderWaterGlints(ctx, seaStart, seaEnd, groundY, H, camX, time, biome);
    }
  }

  const startTile = Math.floor(camX / 32) - 1;
  for (let t = startTile; t <= startTile + Math.ceil(W / 32) + 2; t++) {
    const worldX = t * 32;
    const sx = Math.round(worldX - camX);

    if (biome === 'georgetown') {
      if (worldX + 32 <= transitionWorldX) {
        ctx.drawImage(env.ground.street, sx, groundY);
        if (t % 2 === 0) {
          px(ctx, sx + 4, groundY + 26, 18, 3, '#e9c46a');
          px(ctx, sx + 4, groundY + 28, 18, 1, '#b5892e');
        }
      } else if (worldX < transitionWorldX) {
        const streetW = Math.max(1, Math.min(31, seamX - sx));
        const jettyW = 32 - streetW;
        ctx.drawImage(env.ground.street, 0, 0, streetW, 64, sx, groundY, streetW, 64);
        ctx.drawImage(env.ground.jetty, 0, 0, jettyW, 64, sx + streetW, groundY, jettyW, 64);
      } else {
        if (t % 2 === 0) {
          px(ctx, sx + 10, groundY + 8, 9, H - groundY, '#3b2110');
          px(ctx, sx + 11, groundY + 8, 3, H - groundY, '#6b3e20');
          px(ctx, sx + 9, groundY + 14, 11, 8, '#2d6a4f');
        }
        ctx.drawImage(env.ground.jetty, sx, groundY);
      }
    } else if (biome === 'penang_hill') {
      ctx.drawImage(env.ground.temple, sx, groundY);
    } else if (biome === 'bayan_lepas') {
      ctx.drawImage(env.ground.cyber, sx, groundY);
    } else if (biome === 'ferry_strait') {
      if (worldX < transitionWorldX) {
        ctx.drawImage(env.ground.jetty, sx, groundY);
      } else {
        ctx.drawImage(env.ground.cyber, sx, groundY);
      }
    } else if (biome === 'balik_pulau') {
      if (worldX < transitionWorldX) {
        ctx.drawImage(env.ground.orchard, sx, groundY);
      } else {
        ctx.drawImage(env.ground.hive, sx, groundY);
      }
    }
  }

  if (biome === 'georgetown') {
    drawJettyQuayBulkhead(ctx, seamX, groundY, H, W);
  }

  // Crisp 2px High-Contrast Curb / Horizon Line at groundY so feet & floor are unmistakable!
  ctx.fillStyle = '#0e0918';
  ctx.fillRect(0, groundY - 2, W, 2);
  ctx.fillStyle =
    biome === 'bayan_lepas'
      ? '#48cae4'
      : biome === 'balik_pulau'
      ? '#a3e635'
      : '#ffd166';
  ctx.fillRect(0, groundY, W, 1);

  if (biome === 'georgetown') {
    drawJettyEntranceGate(ctx, seamX, groundY, W, time);
  }

  // Foreground 1.25x Parallax Atmosphere!
  if (biome === 'bayan_lepas' || biome === 'ferry_strait') {
    // Slanting Tropical Monsoon Pixel Rain Streaks!
    ctx.fillStyle = biome === 'bayan_lepas' ? 'rgba(114, 239, 221, 0.36)' : 'rgba(202, 240, 248, 0.32)';
    for (let r = 0; r < 42; r++) {
      const rx = ((r * 73 - Math.floor(time * 240) - Math.floor(camX * 1.2)) % W + W) % W;
      const ry = ((r * 47 + Math.floor(time * 420)) % H);
      ctx.fillRect(rx, ry, 1, 7);
    }
  } else {
    // Overhead Night-Market / Temple Light String
    const fgSpan = 160;
    const fgOffset = (camX * 1.25) % fgSpan;
    for (let i = -1; i < 5; i++) {
      const fx = Math.round(i * fgSpan - fgOffset);
      ctx.strokeStyle = 'rgba(15, 10, 22, 0.75)';
      ctx.beginPath();
      ctx.moveTo(fx, 2);
      ctx.quadraticCurveTo(fx + fgSpan / 2, 16, fx + fgSpan, 2);
      ctx.stroke();

      for (let b = 1; b <= 3; b++) {
        const t = b / 4;
        const bx = fx + fgSpan * t;
        const by = 2 + Math.sin(t * Math.PI) * 11;
        const warm =
          biome === 'balik_pulau'
            ? '#a3e635'
            : (b + i) % 2 === 0
            ? '#ffd166'
            : '#ff758f';
        px(ctx, bx - 1, by, 3, 4, warm);
        dot(ctx, bx, by + 1, '#ffffff');
      }
    }
  }
}
