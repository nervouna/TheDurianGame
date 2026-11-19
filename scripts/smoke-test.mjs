// Headless Node ESM smoke test: boots game.js and simulates 5 frames of update + render.

function makeMockCanvas(width = 64, height = 64) {
  return {
    width,
    height,
    addEventListener() {},
    getBoundingClientRect() {
      return { left: 0, top: 0, width, height };
    },
    getContext() {
      const self = this;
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

const keyListeners = [];
globalThis.window = {
  AudioContext: null,
  addEventListener(type, fn) {
    if (type === 'keydown') keyListeners.push(fn);
  }
};

globalThis.document = {
  createElement() {
    return makeMockCanvas(64, 64);
  },
  getElementById() {
    return makeMockCanvas(512, 288);
  }
};

globalThis.performance = globalThis.performance || { now: () => 0 };

let frame = 0;
globalThis.requestAnimationFrame = (cb) => {
  if (frame === 1 && keyListeners[0]) {
    // Trigger game start from title screen + swing durian!
    keyListeners[0]({ code: 'KeyJ', preventDefault() {} });
  }
  if (frame < 5) {
    frame++;
    cb(frame * 16.67);
  }
};

await import('../src/game.js');
console.log(`[OK] Smoke test simulated ${frame} frames cleanly.`);
