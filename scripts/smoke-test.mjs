// Headless ESM smoke test (compatible with both Node.js CI and GJS SpiderMonkey):
// Boots game.js and simulates all 5 Penang Campaign Missions, 3 Heroes, Vehicles,
// 6 Durian varieties, Kopitiam Shop/Perks, Endless Survival, and 5-Boss Rush!

function makeMockCanvas(width = 64, height = 64) {
  return {
    width,
    height,
    addEventListener() {},
    getBoundingClientRect() {
      return { left: 0, top: 0, width, height };
    },
    getContext() {
      return {
        imageSmoothingEnabled: false,
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 1,
        font: '',
        globalAlpha: 1,
        filter: 'none',
        textAlign: 'left',
        save() {},
        restore() {},
        translate() {},
        scale() {},
        rotate() {},
        fillRect() {},
        strokeRect() {},
        fillText() {},
        drawImage() {},
        beginPath() {},
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        arc() {},
        stroke() {},
        fill() {},
        getImageData(_x, _y, w, h) {
          return { data: new Uint8ClampedArray(w * h * 4) };
        },
        putImageData() {}
      };
    }
  };
}

const keyDownListeners = [];
const keyUpListeners = [];

if (!globalThis.window) {
  globalThis.window = {};
}
globalThis.window.AudioContext = null;
globalThis.window.addEventListener = (type, fn) => {
  if (type === 'keydown') keyDownListeners.push(fn);
  if (type === 'keyup') keyUpListeners.push(fn);
};

if (!globalThis.localStorage) {
  globalThis.localStorage = {
    _store: {},
    getItem(k) {
      return Object.prototype.hasOwnProperty.call(this._store, k) ? this._store[k] : null;
    },
    setItem(k, v) {
      this._store[k] = String(v);
    }
  };
}

globalThis.document = {
  createElement() {
    return makeMockCanvas(64, 64);
  },
  getElementById() {
    return makeMockCanvas(512, 288);
  }
};

if (!globalThis.performance) {
  globalThis.performance = { now: () => 0 };
}

function tapKey(code) {
  for (const fn of keyDownListeners) fn({ code, preventDefault() {} });
  for (const fn of keyUpListeners) fn({ code, preventDefault() {} });
}

let rafCallback = null;
let simTime = 0;
globalThis.requestAnimationFrame = (cb) => {
  rafCallback = cb;
};

function stepFrames(count) {
  for (let i = 0; i < count; i++) {
    simTime += 16.67;
    if (rafCallback) rafCallback(simTime);
  }
}

await import('../src/game.js');

const api = globalThis.window.__DURIAN_GAME__;
if (!api) throw new Error('Missing __DURIAN_GAME__ test bridge');

// 1. Step Title -> Hero Select -> Campaign Mission 1
stepFrames(3);
tapKey('KeyJ');
stepFrames(2);
tapKey('KeyJ');
stepFrames(2);
tapKey('KeyJ');
stepFrames(10);

// 2. Test all 5 Campaign Missions & Bosses across all 3 Heroes + 6 Durians + Vehicles!
const heroes = ['ah_keong', 'mei_ling', 'anand'];
for (let m = 0; m < 5; m++) {
  const h = heroes[m % heroes.length];
  api.loadMission(m, h);
  stepFrames(5);

  // Cycle durians, swing, throw sub-weapon, eat durian
  tapKey(`Digit${(m % 6) + 1}`);
  tapKey('KeyJ');
  stepFrames(6);
  tapKey('KeyU');
  tapKey('KeyL');
  stepFrames(8);

  // Advance to boss trigger zone & simulate boss combat + rendering!
  const bossTriggerX = [2850, 3100, 3300, 3500, 3780][m];
  api.setHeroX(bossTriggerX);
  stepFrames(20);

  const st = api.getState();
  if (st.enemies < 1) {
    throw new Error(`Mission ${m + 1} failed to spawn boss wave!`);
  }
}

// 2b. Explicitly test Vehicle Mounting + Upward Anti-Air Shooting (W + J & W + U)!
api.loadMission(0, 'ah_keong');
api.setHeroX(935);
stepFrames(2);
tapKey('KeyF'); // Mount Trishaw Slug!
for (const fn of keyDownListeners) {
  fn({ code: 'KeyW', preventDefault() {} });
  fn({ code: 'KeyJ', preventDefault() {} });
  fn({ code: 'KeyU', preventDefault() {} });
}
stepFrames(8);
for (const fn of keyUpListeners) {
  fn({ code: 'KeyW', preventDefault() {} });
  fn({ code: 'KeyJ', preventDefault() {} });
  fn({ code: 'KeyU', preventDefault() {} });
}

// 3. Test Kopitiam Shop & Roguelite Perk Draft
api.openShopPreview();
stepFrames(4);
tapKey('Digit1'); // Pick perk 1
stepFrames(4);
tapKey('KeyJ');   // Buy first shop item
stepFrames(4);

// 4. Test Kimberley Endless Survival (Wave 1 & Boss Wave 5)
api.startEndless(1);
stepFrames(15);
api.startEndless(5);
stepFrames(15);

// 5. Test 5-Boss Rush Mode
for (let b = 0; b < 5; b++) {
  api.startBossRush(b);
  stepFrames(12);
}

console.log(`[OK] Comprehensive smoke test simulated ${Math.round(simTime / 16.67)} frames across 5 Missions, 3 Heroes, Shop, Endless & Boss Rush!`);
