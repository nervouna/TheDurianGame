// SNK Metal Slug-style High-Detail Penang Environment Baker & Parallax Renderer
// Pre-bakes dithered skies, volumetric clouds, heritage Peranakan shophouses,
// George Town murals, Komtar, Penang Bridge, and Chew Jetty stilt houses.

import { createPixCanvas, bakeSprite, px, dot, ditherBand, shadedBall } from './pixel_engine.js?v=2';

let envCache = null;

function drawBrickPatch(cx, x, y, cols, rows) {
  // Peeling plaster shadow rim + exposed red clay bricks!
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
  // Ornate Nanyang Majolica floral dado tiles along lower shophouse pillars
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
  // Ornate white plaster arched pediment (南洋气窗雕花楣)
  px(cx, x - 2, y - 7, 30, 6, '#e6dfd3');
  px(cx, x + 2, y - 10, 22, 4, '#f5efe6');
  px(cx, x + 6, y - 8, 14, 4, '#2b2533'); // fanlight glass
  dot(cx, x + 12, y - 7, '#ffd166');
  px(cx, x - 3, y - 2, 32, 2, '#c7bbaa');

  // Deep recessed window frame
  px(cx, x - 1, y, 28, 38, '#1b1624');

  // Left & Right Louvered Timber Shutters
  px(cx, x, y + 1, 13, 36, shutterMain);
  px(cx, x + 14, y + 1, 13, 36, shutterMain);
  px(cx, x + 13, y + 1, 1, 36, '#120e17'); // center split
  // Timber louver slats with highlight + shadow
  for (let ly = y + 4; ly < y + 34; ly += 3) {
    px(cx, x + 2, ly, 9, 1, shutterHi);
    px(cx, x + 2, ly + 1, 9, 1, shutterDark);
    px(cx, x + 16, ly, 9, 1, shutterHi);
    px(cx, x + 16, ly + 1, 9, 1, shutterDark);
  }
  // Brass latch
  px(cx, x + 11, y + 18, 4, 2, '#ffd166');

  // Molded stone sill + water stain + potted bougainvillea!
  px(cx, x - 3, y + 38, 32, 3, '#ded6c8');
  px(cx, x - 3, y + 41, 32, 2, '#8c8275');
  px(cx, x + 3, y + 43, 4, 6, 'rgba(40,35,30,0.22)'); // tropical rain drip stain

  // Terracotta flower pot & bright magenta bougainvillea
  px(cx, x + 16, y + 34, 8, 4, '#b5482e');
  px(cx, x + 14, y + 30, 11, 4, '#2d6a4f');
  dot(cx, x + 15, y + 29, '#ff006e');
  dot(cx, x + 18, y + 30, '#ff4d8d');
  dot(cx, x + 21, y + 29, '#ff006e');
  dot(cx, x + 23, y + 31, '#ff758f');
}

function drawACUnit(cx, x, y) {
  // Classic bolted white split-AC compressor unit on shophouse wall!
  px(cx, x, y + 14, 18, 3, 'rgba(0,0,0,0.35)');
  px(cx, x, y, 18, 14, '#ced4da');
  px(cx, x, y, 18, 2, '#f8f9fa');
  px(cx, x + 15, y, 3, 14, '#8d99ae');
  // Circular dark fan grille
  shadedBall(cx, x + 7, y + 7, 5, ['#14161f', '#212529', '#343a40', '#495057', '#6c757d']);
  // Copper refrigerant pipes going into wall
  px(cx, x + 18, y + 4, 4, 2, '#ca6702');
  px(cx, x + 18, y + 7, 4, 6, '#adb5bd');
}

function drawGeorgeTownBikeMural(cx, x, y) {
  // Tribute to Ernest Zacharevic's iconic George Town "Kids on Bicycle" mural!
  // Rear & front bicycle wheels with spokes
  shadedBall(cx, x + 6, y + 18, 5, ['#1b1924', '#2b2838', '#4a4458', '#6c657d', '#8d869e']);
  shadedBall(cx, x + 4, y + 18, 3, ['#c9b99f', '#c9b99f', '#d5c6ad', '#d5c6ad', '#d5c6ad']);
  shadedBall(cx, x + 22, y + 18, 5, ['#1b1924', '#2b2838', '#4a4458', '#6c657d', '#8d869e']);
  shadedBall(cx, x + 22, y + 18, 3, ['#c9b99f', '#c9b99f', '#d5c6ad', '#d5c6ad', '#d5c6ad']);
  // Frame
  px(cx, x + 7, y + 13, 14, 2, '#3d2c2e');
  px(cx, x + 19, y + 8, 2, 10, '#3d2c2e');
  px(cx, x + 17, y + 7, 5, 2, '#222');
  // Painted kids on wall (faded sepia/pastel mural tones)
  px(cx, x + 12, y + 6, 5, 7, '#e07a5f'); // sister shirt
  px(cx, x + 13, y + 1, 5, 5, '#d49a6a'); // head
  px(cx, x + 6, y + 8, 5, 6, '#81b29a');  // little brother hugging behind
  px(cx, x + 7, y + 4, 4, 4, '#d49a6a');
}

function bakeShophouseVariant(idx) {
  const W = 128;
  const H = 196; // Drawn from y=44..240 in screen/world space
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

  // 1. Pitched Chinese Terracotta Tile Roof (红瓦屋顶)
  px(cx, 0, roofY - 14, W, 14, '#7f2b1e');
  // Individual barrel tile columns!
  for (let rx = 0; rx < W; rx += 5) {
    px(cx, rx, roofY - 13, 3, 12, '#a43c2a');
    px(cx, rx + 1, roofY - 12, 1, 10, '#c85a3b');
    px(cx, rx + 3, roofY - 13, 2, 12, '#591a11');
  }
  // Roof ridge beam & green glazed ceramic trim
  px(cx, 0, roofY - 16, W, 3, '#3d1c1a');
  px(cx, 0, roofY - 1, W, 3, '#2d6a4f');
  px(cx, 0, roofY + 2, W, 4, 'rgba(15, 10, 22, 0.45)'); // eaves shadow

  // 2. Upper Shophouse Plaster Wall + Dithered Aging
  const bodyH = 112 - roofY;
  px(cx, 0, roofY + 2, W - 2, bodyH, p.wall);
  ditherBand(cx, 0, roofY + bodyH - 18, W - 2, 18, p.wall, p.wallDark);
  // Moulded cornice & pilaster borders
  px(cx, 0, roofY + 2, 6, bodyH, p.wallHi);
  px(cx, W - 8, roofY + 2, 6, bodyH, p.wallDark);
  px(cx, W - 2, roofY + 2, 2, H - roofY, '#140f1d'); // crisp building seam!

  // Exposed brick patches for Metal Slug gritty urban texture!
  drawBrickPatch(cx, 8, roofY + 28, 3, 3);
  if (idx % 2 === 0) drawBrickPatch(cx, 96, roofY + 56, 3, 4);

  // 3. Twin Nanyang Louvered Windows + AC Unit
  drawNanyangWindow(cx, 20, roofY + 20, p.shut, p.shutHi, p.shutDk);
  drawNanyangWindow(cx, 76, roofY + 20, p.shut, p.shutHi, p.shutDk);
  if (idx % 2 === 1) {
    drawACUnit(cx, 52, roofY + 34);
  }

  // 4. Mid-level Cornice Ledge & Heritage Gold-Leaf Signboard
  px(cx, 0, 112, W - 2, 5, '#cfc5b4');
  px(cx, 0, 117, W - 2, 3, '#7d7365');

  // Ornate Carved Plaque
  px(cx, 18, 115, 92, 20, '#1a1412');
  px(cx, 19, 116, 90, 18, '#d99b26');
  px(cx, 21, 118, 86, 14, p.signBg);
  // Corner gold studs
  dot(cx, 23, 120, '#fff3b0');
  dot(cx, 103, 120, '#fff3b0');
  dot(cx, 23, 129, '#fff3b0');
  dot(cx, 103, 129, '#fff3b0');

  cx.fillStyle = '#120a08';
  cx.font = 'bold 11px "Noto Sans SC", monospace';
  cx.fillText(p.title, 34, 130);
  cx.fillStyle = p.signFg;
  cx.fillText(p.title, 33, 129);

  // 5. Ground-floor Five-Foot-Way Colonnade (五脚基深邃内景!)
  px(cx, 12, 136, W - 26, 60, '#16111f');
  // Warm interior kopitiam back-wall & glowing lamp
  px(cx, 18, 142, W - 38, 54, '#291f30');
  shadedBall(cx, 64, 152, 9, ['#291f30', '#4a3238', '#8c533e', '#e09f3e', '#fff3b0']);
  px(cx, 63, 136, 2, 11, '#111');
  px(cx, 60, 146, 8, 3, '#d99b26'); // lampshade

  // Interior shop counter & doorway
  px(cx, 46, 156, 26, 40, '#140d18');
  px(cx, 22, 174, 34, 22, '#5c3a21');
  px(cx, 22, 173, 34, 2, '#b08968');

  // Mural wall panel on alternating shops!
  if (idx === 0 || idx === 3) {
    px(cx, 74, 148, 38, 46, p.wallDark);
    drawGeorgeTownBikeMural(cx, 78, 162);
  }

  // Heavy Five-Foot-Way Arched Spandrels & Columns
  px(cx, 0, 135, 16, 61, p.wall);
  px(cx, 13, 135, 3, 61, p.wallDark);
  px(cx, W - 18, 135, 16, 61, p.wall);
  px(cx, W - 18, 135, 3, 61, p.wallHi);
  // Arch corners
  px(cx, 16, 135, 12, 8, p.wallDark);
  px(cx, 16, 143, 6, 5, p.wallDark);
  px(cx, W - 30, 135, 12, 8, p.wallDark);
  px(cx, W - 24, 143, 6, 5, p.wallDark);

  // Peranakan Majolica floral tiles on column bases!
  drawPeranakanTileStrip(cx, 0, 180, 16);
  drawPeranakanTileStrip(cx, W - 18, 180, 16);

  // Side-projecting Vertical Neon Sign!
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
  // Chew Jetty (姓氏桥) Weathered Timber Stilt House with Rusted Zinc Roof!
  const W = 128;
  const H = 160;
  const { c, cx } = createPixCanvas(W, H);

  // Corrugated rusted zinc roof
  const roofY = 34 + (idx % 2) * 8;
  px(cx, 4, roofY - 12, 116, 13, '#5c677d');
  for (let rx = 6; rx < 118; rx += 4) {
    px(cx, rx, roofY - 11, 2, 11, rx % 8 === 0 ? '#8d5b4c' : '#7d8597'); // rust streaks!
    px(cx, rx + 2, roofY - 11, 1, 11, '#33415c');
  }
  px(cx, 2, roofY, 120, 3, '#2b2d42');

  // Horizontal weathered timber clapboard walls
  for (let wy = roofY + 3; wy < 112; wy += 5) {
    const shade = (wy + idx) % 10 === 0 ? '#6f4518' : '#8b5e34';
    px(cx, 10, wy, 104, 4, shade);
    px(cx, 10, wy, 104, 1, '#a47148');
    px(cx, 10, wy + 4, 104, 1, '#432818');
  }

  // Warm lit wooden window + doorway with Chinese Red Couplets (春联)
  px(cx, 24, roofY + 18, 24, 24, '#3d2516');
  px(cx, 26, roofY + 20, 20, 20, '#ffd166');
  px(cx, 35, roofY + 20, 2, 20, '#3d2516');
  px(cx, 26, roofY + 29, 20, 2, '#3d2516');

  // Open jetty home doorway + red couplets
  px(cx, 68, roofY + 18, 26, 48, '#1f1410');
  px(cx, 63, roofY + 20, 4, 28, '#d62828'); // left red scroll
  px(cx, 96, roofY + 20, 4, 28, '#d62828'); // right red scroll
  px(cx, 70, roofY + 13, 22, 4, '#d62828'); // top banner

  // Timber deck & heavy barnacle-covered stilts going into sea
  px(cx, 6, 112, 112, 6, '#582f0e');
  px(cx, 6, 112, 112, 2, '#99582a');
  for (const sx of [14, 46, 78, 108]) {
    px(cx, sx, 118, 6, 42, '#432818');
    px(cx, sx, 118, 2, 42, '#6f4518');
    px(cx, sx - 1, 138, 8, 10, '#3a5a40'); // green sea moss / barnacles at waterline!
  }

  return c;
}

function bakeSkyAndClouds(width, height) {
  const { c, cx } = createPixCanvas(width, height);
  const bands = [
    [0, 36, '#171029', '#2b193d'],
    [36, 78, '#2b193d', '#5c2545'],
    [78, 122, '#5c2545', '#a84239'],
    [122, 164, '#a84239', '#e3823d'],
    [164, 208, '#e3823d', '#f6ca56']
  ];
  for (const [y0, y1, c1, c2] of bands) {
    ditherBand(cx, 0, y0, width, y1 - y0, c1, c2);
  }
  return c;
}

function bakeCloudBank() {
  // Sculpted SNK 5-tone sunset cumulus clouds!
  return bakeSprite(180, 56, (cx) => {
    const ramp = ['#592941', '#8c3b4a', '#cf6545', '#f4a259', '#fde68a'];
    const puffs = [
      [32, 36, 14], [52, 28, 18], [78, 22, 21], [106, 26, 19],
      [130, 33, 15], [148, 39, 11], [18, 41, 10], [66, 36, 16], [94, 37, 16]
    ];
    for (const [x, y, r] of puffs) {
      shadedBall(cx, x, y, r, ramp, -0.25, -0.75);
    }
    // Crisp flat cloud base shadow
    px(cx, 10, 44, 150, 12, '#432038');
    ditherBand(cx, 12, 41, 144, 5, '#8c3b4a', '#432038');
  }, null);
}

function bakeSampanBoat() {
  // Traditional Penang wooden fishing boat with outboard motor
  return bakeSprite(56, 22, (cx) => {
    px(cx, 6, 11, 44, 6, '#7f4f24');
    px(cx, 2, 8, 50, 4, '#9c6644');
    px(cx, 10, 16, 36, 3, '#264653'); // painted hull bottom
    px(cx, 4, 8, 46, 1, '#ddb892');
    // Small cabin canopy
    px(cx, 20, 2, 16, 6, '#bc4749');
    px(cx, 22, 4, 12, 4, '#3d2516');
  }, '#140f1d');
}

function bakeGroundTiles() {
  // 1. George Town Street Tile (32px repeatable)
  const street = createPixCanvas(32, 64);
  const sc = street.cx;
  // Five-foot-way terracotta curb & storm drain border
  px(sc, 0, 0, 32, 3, '#c9b89e');
  px(sc, 0, 3, 32, 4, '#8d7b68');
  px(sc, 15, 0, 1, 7, '#5c4f42');
  px(sc, 0, 7, 32, 2, '#1b1724');
  // Gritty asphalt road with Bayer texture + cracks
  ditherBand(sc, 0, 9, 32, 16, '#363344', '#282534');
  px(sc, 0, 25, 32, 39, '#23202e');
  // Subtle road pebbles
  dot(sc, 5, 14, '#4a465c');
  dot(sc, 19, 18, '#181521');
  dot(sc, 26, 12, '#4a465c');
  dot(sc, 11, 32, '#343042');

  // 2. Chew Jetty Timber Boardwalk Tile (32px repeatable)
  const jetty = createPixCanvas(32, 64);
  const jc = jetty.cx;
  // Wooden planks nailed crosswise
  for (let x = 0; x < 32; x += 8) {
    px(jc, x, 0, 7, 7, x % 16 === 0 ? '#9c5a2b' : '#8a4d22');
    px(jc, x, 0, 7, 2, '#bd7b46');
    px(jc, x + 7, 0, 1, 8, '#1e120a');
    dot(jc, x + 2, 3, '#2b190e'); // iron nail head!
    dot(jc, x + 5, 3, '#2b190e');
  }
  // Support cross-beam under planks
  px(jc, 0, 7, 32, 5, '#4a2912');
  px(jc, 0, 12, 32, 2, '#1a0e07');

  return { street: street.c, jetty: jetty.c };
}

export function ensureEnvBaked(width, height) {
  if (envCache) return envCache;
  envCache = {
    sky: bakeSkyAndClouds(width, height),
    cloud: bakeCloudBank(),
    shops: Array.from({ length: 6 }, (_, i) => bakeShophouseVariant(i)),
    jettyHouses: [bakeJettyHouseVariant(0), bakeJettyHouseVariant(1)],
    sampan: bakeSampanBoat(),
    ground: bakeGroundTiles()
  };
  return envCache;
}

export function renderPenangParallax(ctx, camX, W, H, groundY, time) {
  const env = ensureEnvBaked(W, H);

  // 1. Dithered Sunset Sky
  ctx.drawImage(env.sky, 0, 0);

  // 2. Volumetric Drifting SNK Cumulus Clouds + Alien Invasion Fleet in Distance
  const cloudScroll = (camX * 0.06 + time * 3.5) % 220;
  for (let i = -1; i < 4; i++) {
    ctx.drawImage(env.cloud, Math.round(i * 220 - cloudScroll), 42 + (i % 2) * 14);
  }

  // Distant Penang Hill (升旗山) + Komtar Octagonal Tower + Penang Bridge!
  const farX = -(camX * 0.15);

  // Penang Hill lush ridge
  for (let x = 0; x < W; x += 3) {
    const wx = x - farX;
    if (wx < 580) {
      const h = 36 + Math.sin(wx * 0.011) * 18 + Math.cos(wx * 0.029) * 8;
      px(ctx, x, 198 - h, 3, h + 18, '#2b1d3b');
      if (x % 6 === 0) px(ctx, x, 198 - h, 3, 4, '#3d2952');
    }
  }

  // Komtar Tower (光大大厦 65层八角摩天楼!)
  const kx = Math.round(230 + farX);
  if (kx > -60 && kx < W + 60) {
    px(ctx, kx, 72, 32, 130, '#3a2952');
    px(ctx, kx + 4, 72, 10, 130, '#4e396b'); // lit bevel face
    px(ctx, kx + 22, 72, 10, 130, '#261938'); // shadow bevel face
    px(ctx, kx + 3, 66, 26, 6, '#5c447d');    // The Top skywalk crown
    px(ctx, kx + 15, 56, 2, 10, '#ffd166');   // spire antenna
    for (let wy = 78; wy < 190; wy += 6) {
      px(ctx, kx + 6, wy, 14, 2, wy % 18 === 0 ? '#ffd166' : '#7b5c94');
    }
  }

  // Straits of Malacca Distant Horizon Sea + Penang Bridge (槟威大桥)
  px(ctx, 0, 188, W, 50, '#1d3557');
  ditherBand(ctx, 0, 188, W, 10, '#3d315b', '#1d3557');

  const bx = Math.round(540 + farX);
  if (bx > -300 && bx < W + 240) {
    // Bridge highway span
    px(ctx, bx - 220, 178, 480, 3, '#3b2d4f');
    px(ctx, bx - 220, 178, 480, 1, '#77598a');
    // Twin Cable-Stayed Pylons
    px(ctx, bx, 108, 6, 80, '#533e6b');
    px(ctx, bx + 16, 108, 6, 80, '#3d2c52');
    px(ctx, bx, 126, 22, 4, '#533e6b');
    px(ctx, bx, 152, 22, 4, '#533e6b');
    // Stay cables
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
    // Tiny moving cars on Penang Bridge!
    for (let car = 0; car < 5; car++) {
      const cxPos = bx - 180 + ((time * 22 + car * 88) % 400);
      px(ctx, cxPos, 176, 3, 2, '#ffd166');
    }
  }

  // 3. Midground Parallax: George Town Shophouses -> Chew Jetty Stilt Houses!
  const shopW = 128;
  const parallaxX = camX * 0.68;
  const firstIdx = Math.floor(parallaxX / shopW) - 1;

  for (let i = firstIdx; i <= firstIdx + 6; i++) {
    if (i < -1) continue;
    const drawX = Math.round(i * shopW - parallaxX);
    if (i < 11) {
      const tile = env.shops[Math.abs(i) % env.shops.length];
      ctx.drawImage(tile, drawX, groundY - 196);

      // Overhead tangled powerlines + swaying festive Chinese lanterns between shops!
      ctx.strokeStyle = '#140f1d';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(drawX, groundY - 122);
      ctx.quadraticCurveTo(drawX + 64, groundY - 110, drawX + 128, groundY - 122);
      ctx.stroke();

      for (const lx of [34, 92]) {
        const sway = Math.sin(time * 2.6 + i + lx) * 1.8;
        shadedBall(ctx, drawX + lx + sway, groundY - 111, 5, ['#590d22', '#a4133c', '#ff4d6d', '#ff758f', '#ffd166']);
        px(ctx, drawX + lx - 2 + sway, groundY - 117, 4, 2, '#ffd166');
        px(ctx, drawX + lx - 1 + sway, groundY - 105, 2, 3, '#ffd166');
      }
    } else {
      // Chew Jetty Waterfront Stilt Houses + Bobbing Sampan Boats!
      if (i % 2 === 0) {
        const jTile = env.jettyHouses[(i >> 1) % env.jettyHouses.length];
        ctx.drawImage(jTile, drawX, groundY - 126);
      } else {
        const bob = Math.sin(time * 3 + i) * 2.5;
        ctx.drawImage(env.sampan, drawX + 28, Math.round(groundY - 16 + bob));
      }
    }
  }
}

export function renderPenangGroundAndForeground(ctx, camX, W, H, groundY, time) {
  const env = ensureEnvBaked(W, H);
  const jettyWorldStart = (11 * 128) / 0.68; // ~2070px world X transitions to Chew Jetty boardwalk!

  // Animated sea water beneath Chew Jetty boardwalk
  const seaScreenStart = Math.max(0, Math.round(jettyWorldStart - camX));
  if (seaScreenStart < W) {
    ditherBand(ctx, seaScreenStart, groundY + 6, W - seaScreenStart, H - groundY - 6, '#1b4965', '#0d1b2a');
    for (let wx = seaScreenStart; wx < W; wx += 18) {
      const shimmer = Math.sin(time * 4 + wx * 0.15) * 4;
      px(ctx, wx + shimmer, groundY + 14 + (wx % 3) * 8, 10, 2, '#62b6cb');
      px(ctx, wx - shimmer, groundY + 20 + (wx % 2) * 12, 6, 1, '#ffd166');
    }
  }

  // Tile street / timber boardwalk
  const startTile = Math.floor(camX / 32) - 1;
  for (let t = startTile; t <= startTile + Math.ceil(W / 32) + 2; t++) {
    const worldX = t * 32;
    const sx = Math.round(worldX - camX);
    if (worldX < jettyWorldStart) {
      ctx.drawImage(env.ground.street, sx, groundY);
      if (t % 2 === 0) {
        px(ctx, sx + 4, groundY + 26, 18, 3, '#e9c46a');
        px(ctx, sx + 4, groundY + 28, 18, 1, '#b5892e');
      }
    } else {
      // Heavy wooden pilings plunging into the sea every 64px
      if (t % 2 === 0) {
        px(ctx, sx + 10, groundY + 8, 9, H - groundY, '#3b2110');
        px(ctx, sx + 11, groundY + 8, 3, H - groundY, '#6b3e20');
        px(ctx, sx + 9, groundY + 14, 11, 8, '#2d6a4f'); // barnacles & seaweed
      }
      ctx.drawImage(env.ground.jetty, sx, groundY);
    }
  }

  // Foreground 1.25x Parallax Overhead Night-Market Light String (adds true SNK multi-plane depth!)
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
      const warm = (b + i) % 2 === 0 ? '#ffd166' : '#ff758f';
      px(ctx, bx - 1, by, 3, 4, warm);
      dot(ctx, bx, by + 1, '#ffffff');
    }
  }
}
