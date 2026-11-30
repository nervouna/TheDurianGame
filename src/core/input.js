import { W, H } from './state.js';
import { sfx } from '../audio.js';

export const keys = {};
export const justPressed = {};
export const mouse = {
  x: W / 2,
  y: H / 2,
  leftDown: false,
  leftJust: false,
  rightJust: false,
  active: false
};

const padKeys = {};
const padJustPressed = {};
const prevPadButtons = new Map();
let inputOverride = null;
let overrideSnapshot = null;
let boundWindow = false;
const boundCanvases = new WeakSet();

const PREVENT_SCROLL_CODES = new Set([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Tab'
]);

const GAMEPAD_MAP = [
  [0, 'Space'],
  [2, 'KeyJ'],
  [1, 'KeyU'],
  [3, 'KeyL'],
  [4, 'KeyE'],
  [5, 'KeyQ'],
  [8, 'KeyF'],
  [9, 'Escape'],
  [12, 'KeyW'],
  [13, 'KeyS'],
  [14, 'KeyA'],
  [15, 'KeyD']
];

function resolveOverride() {
  if (!inputOverride) {
    overrideSnapshot = null;
    return null;
  }
  overrideSnapshot = typeof inputOverride === 'function' ? inputOverride() : inputOverride;
  return overrideSnapshot;
}

export function setInputOverride(provider) {
  inputOverride = provider || null;
  overrideSnapshot = null;
}

export function clearInputOverride() {
  inputOverride = null;
  overrideSnapshot = null;
}

export function resetInputState() {
  clearInputOverride();
  for (const k in keys) delete keys[k];
  for (const k in justPressed) delete justPressed[k];
  for (const k in padKeys) delete padKeys[k];
  for (const k in padJustPressed) delete padJustPressed[k];
  prevPadButtons.clear();
  mouse.leftDown = false;
  mouse.leftJust = false;
  mouse.rightJust = false;
  mouse.active = false;
}

function setGamepadCode(code, pressed) {
  if (pressed && !padKeys[code]) {
    padJustPressed[code] = true;
  }
  padKeys[code] = pressed;
}

export function pollGamepad() {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
    return;
  }
  let pads;
  try {
    pads = navigator.getGamepads();
  } catch (_) {
    return;
  }
  if (!pads) return;

  let foundPad = false;
  for (let i = 0; i < pads.length; i++) {
    const pad = pads[i];
    if (!pad || !pad.connected) continue;
    foundPad = true;
    const prev = prevPadButtons.get(i) || {};
    const next = {};

    for (const [btnIdx, code] of GAMEPAD_MAP) {
      const pressed = Boolean(pad.buttons?.[btnIdx]?.pressed);
      next[code] = pressed;
      if (pressed !== Boolean(prev[code])) {
        setGamepadCode(code, pressed);
      } else if (pressed) {
        padKeys[code] = true;
      }
    }

    const ax = pad.axes?.[0] ?? 0;
    const ay = pad.axes?.[1] ?? 0;
    const stickLeft = ax < -0.35;
    const stickRight = ax > 0.35;
    const stickUp = ay < -0.45;
    const stickDown = ay > 0.45;

    setGamepadCode('KeyA', next.KeyA || stickLeft);
    setGamepadCode('KeyD', next.KeyD || stickRight);
    setGamepadCode('KeyW', next.KeyW || stickUp);
    setGamepadCode('KeyS', next.KeyS || stickDown);

    prevPadButtons.set(i, next);
    break;
  }

  if (!foundPad && prevPadButtons.size > 0) {
    prevPadButtons.clear();
    for (const k in padKeys) delete padKeys[k];
  }
}

export function pollInput() {
  pollGamepad();
  resolveOverride();
}

export function isKeyDown(code) {
  const ov = overrideSnapshot || resolveOverride();
  if (ov && ov.keys) {
    return Boolean(ov.keys[code]);
  }
  return Boolean(keys[code] || padKeys[code]);
}

export function wasJustPressed(code) {
  const ov = overrideSnapshot || resolveOverride();
  if (ov && ov.justPressed) {
    return Boolean(ov.justPressed[code]);
  }
  return Boolean(justPressed[code] || padJustPressed[code]);
}

export function getMouseState() {
  const ov = overrideSnapshot || resolveOverride();
  if (ov && ov.mouse) {
    return {
      x: ov.mouse.x ?? mouse.x,
      y: ov.mouse.y ?? mouse.y,
      leftDown: Boolean(ov.mouse.leftDown),
      leftJust: Boolean(ov.mouse.leftJust),
      rightJust: Boolean(ov.mouse.rightJust),
      active: ov.mouse.active ?? true
    };
  }
  return mouse;
}

export const COYOTE_TIME = 0.10;
export const JUMP_BUFFER_TIME = 0.12;

export function createJumpBufferState(coyoteWindow = COYOTE_TIME, bufferWindow = JUMP_BUFFER_TIME) {
  return {
    coyoteTimer: 0,
    bufferTimer: 0,
    coyoteWindow,
    bufferWindow
  };
}

export function tickJumpBuffer(jb, onGround, jumpPressed, dt) {
  if (!jb) return;
  if (onGround) {
    jb.coyoteTimer = jb.coyoteWindow;
  } else if (jb.coyoteTimer > 0) {
    jb.coyoteTimer = Math.max(0, jb.coyoteTimer - dt);
  }

  if (jumpPressed) {
    jb.bufferTimer = jb.bufferWindow > 0 ? jb.bufferWindow : -1;
  } else if (jb.bufferTimer > 0) {
    jb.bufferTimer = Math.max(0, jb.bufferTimer - dt);
  } else if (jb.bufferTimer < 0) {
    jb.bufferTimer = 0;
  }
}

export function hasBufferedJump(jb) {
  if (!jb) return false;
  return jb.bufferTimer > 0 || jb.bufferTimer === -1;
}

export function canCoyoteJump(jb, onGround) {
  if (onGround) return true;
  return Boolean(jb && jb.coyoteTimer > 0);
}

export function consumeBufferedJump(jb) {
  if (!jb) return;
  jb.coyoteTimer = 0;
  jb.bufferTimer = 0;
}

export function bindInput(canvas) {
  if (!boundWindow && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    boundWindow = true;
    window.addEventListener('keydown', (e) => {
      if (PREVENT_SCROLL_CODES.has(e.code) && typeof e.preventDefault === 'function') {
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

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) mouse.leftDown = false;
    });
  }

  if (canvas && !boundCanvases.has(canvas) && typeof canvas.addEventListener === 'function') {
    boundCanvases.add(canvas);
    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
      mouse.y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * H;
      mouse.active = true;
    });

    canvas.addEventListener('mousedown', (e) => {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      sfx.init();
      mouse.active = true;
      if (e.button === 0) {
        mouse.leftDown = true;
        mouse.leftJust = true;
      } else if (e.button === 2) {
        mouse.rightJust = true;
      }
    });

    canvas.addEventListener('contextmenu', (e) => {
      if (typeof e.preventDefault === 'function') e.preventDefault();
    });
  }
}

export function endInputFrame() {
  for (const k in justPressed) delete justPressed[k];
  for (const k in padJustPressed) delete padJustPressed[k];
  mouse.leftJust = false;
  mouse.rightJust = false;
  overrideSnapshot = null;
}
