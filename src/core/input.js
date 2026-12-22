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
  active: false,
  moved: false
};

const padKeys = {};
const padJustPressed = {};
const prevPadButtons = new Map();
const latchedJustPressed = {};
let latchedMouseLeft = false;
let latchedMouseRight = false;
let inputOverride = null;
let overrideSnapshot = null;
let physicalInputHandler = null;
let boundWindow = false;
const boundCanvases = new WeakSet();

const EDGE_SKIP_CODES = new Set(['KeyM', 'Escape', 'KeyP', 'KeyR', 'KeyV', 'F3']);

const PREVENT_SCROLL_CODES = new Set([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Tab',
  'F3'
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

export function hasInputOverride() {
  return inputOverride !== null;
}

export function setPhysicalInputHandler(handler) {
  physicalInputHandler = typeof handler === 'function' ? handler : null;
}

export function hasActiveInput() {
  const ov = overrideSnapshot || resolveOverride();
  if (ov) {
    if (ov.keys && Object.values(ov.keys).some(Boolean)) return true;
    if (ov.justPressed && Object.values(ov.justPressed).some(Boolean)) return true;
    if (ov.mouse && (ov.mouse.leftDown || ov.mouse.leftJust || ov.mouse.rightJust)) return true;
  }
  for (const k in keys) {
    if (keys[k]) return true;
  }
  for (const k in justPressed) {
    if (justPressed[k]) return true;
  }
  for (const k in padKeys) {
    if (padKeys[k]) return true;
  }
  for (const k in padJustPressed) {
    if (padJustPressed[k]) return true;
  }
  return Boolean(mouse.leftDown || mouse.leftJust || mouse.rightJust);
}

function clearLatchedEdges() {
  for (const k in latchedJustPressed) delete latchedJustPressed[k];
  latchedMouseLeft = false;
  latchedMouseRight = false;
}

export function resetInputState() {
  clearInputOverride();
  clearLatchedEdges();
  for (const k in keys) delete keys[k];
  for (const k in justPressed) delete justPressed[k];
  for (const k in padKeys) delete padKeys[k];
  for (const k in padJustPressed) delete padJustPressed[k];
  prevPadButtons.clear();
  mouse.leftDown = false;
  mouse.leftJust = false;
  mouse.rightJust = false;
  mouse.active = false;
  mouse.moved = false;
}

export function clearHeldInputs() {
  for (const k in keys) keys[k] = false;
  for (const k in padKeys) padKeys[k] = false;
  clearLatchedEdges();
  mouse.leftDown = false;
  mouse.leftJust = false;
  mouse.rightJust = false;
}

function rememberEdgeCode(code) {
  if (!code || EDGE_SKIP_CODES.has(code)) return;
  latchedJustPressed[code] = true;
}

export function latchUnconsumedEdges() {
  for (const k in justPressed) {
    if (justPressed[k]) rememberEdgeCode(k);
  }
  for (const k in padJustPressed) {
    if (padJustPressed[k]) rememberEdgeCode(k);
  }
  if (mouse.leftJust) latchedMouseLeft = true;
  if (mouse.rightJust) latchedMouseRight = true;
}

export function releaseLatchedEdges() {
  for (const k in latchedJustPressed) {
    if (latchedJustPressed[k]) justPressed[k] = true;
    delete latchedJustPressed[k];
  }
  if (latchedMouseLeft) {
    mouse.leftJust = true;
    latchedMouseLeft = false;
  }
  if (latchedMouseRight) {
    mouse.rightJust = true;
    latchedMouseRight = false;
  }
}

function setGamepadCode(code, pressed) {
  if (pressed && !padKeys[code]) {
    if (physicalInputHandler && physicalInputHandler({ kind: 'gamepad', code }) === true) {
      return true;
    }
    padJustPressed[code] = true;
  }
  padKeys[code] = pressed;
  return false;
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

    let consumedByAttract = false;
    for (const [btnIdx, code] of GAMEPAD_MAP) {
      const pressed = Boolean(pad.buttons?.[btnIdx]?.pressed);
      next[code] = pressed;
      if (pressed !== Boolean(prev[code])) {
        if (setGamepadCode(code, pressed)) {
          consumedByAttract = true;
          break;
        }
      } else if (pressed) {
        padKeys[code] = true;
      }
    }
    if (consumedByAttract) {
      prevPadButtons.set(i, next);
      break;
    }

    const ax = pad.axes?.[0] ?? 0;
    const ay = pad.axes?.[1] ?? 0;
    const stickLeft = ax < -0.35;
    const stickRight = ax > 0.35;
    const stickUp = ay < -0.45;
    const stickDown = ay > 0.45;

    if (
      setGamepadCode('KeyA', next.KeyA || stickLeft) ||
      setGamepadCode('KeyD', next.KeyD || stickRight) ||
      setGamepadCode('KeyW', next.KeyW || stickUp) ||
      setGamepadCode('KeyS', next.KeyS || stickDown)
    ) {
      prevPadButtons.set(i, next);
      break;
    }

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
      active: ov.mouse.active ?? true,
      moved: Boolean(ov.mouse.moved)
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

export function handlePhysicalKeyDown(e) {
  const code = e?.code || '';
  if (code && PREVENT_SCROLL_CODES.has(code) && typeof e?.preventDefault === 'function') {
    e.preventDefault();
  }
  sfx.init();
  if (physicalInputHandler && physicalInputHandler({ kind: 'keydown', code, event: e }) === true) {
    return true;
  }
  if (code) {
    if (!keys[code] && !e?.repeat) {
      justPressed[code] = true;
    }
    keys[code] = true;
  }
  return false;
}

export function handlePhysicalKeyUp(e) {
  const code = e?.code || '';
  if (code) {
    keys[code] = false;
  }
}

export function handleCanvasMouseMove(e, canvas) {
  let nx = mouse.x;
  let ny = mouse.y;
  if (canvas && typeof canvas.getBoundingClientRect === 'function') {
    const rect = canvas.getBoundingClientRect();
    nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
    ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * H;
  }
  if (nx !== mouse.x || ny !== mouse.y) {
    mouse.x = nx;
    mouse.y = ny;
    mouse.moved = true;
  }
  mouse.active = true;
  if (physicalInputHandler) {
    physicalInputHandler({ kind: 'mousemove', event: e });
  }
}

export function handleCanvasMouseDown(e) {
  if (typeof e?.preventDefault === 'function') e.preventDefault();
  sfx.init();
  mouse.active = true;
  const button = e?.button ?? 0;
  if (physicalInputHandler && physicalInputHandler({ kind: 'mousedown', button, event: e }) === true) {
    return true;
  }
  if (button === 0) {
    mouse.leftDown = true;
    mouse.leftJust = true;
  } else if (button === 2) {
    mouse.rightJust = true;
  }
  return false;
}

export function bindInput(canvas) {
  if (!boundWindow && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    boundWindow = true;
    window.addEventListener('keydown', handlePhysicalKeyDown);
    window.addEventListener('keyup', handlePhysicalKeyUp);
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) mouse.leftDown = false;
    });
    window.addEventListener('blur', clearHeldInputs);
    if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') clearHeldInputs();
      });
    }
  }

  if (canvas && !boundCanvases.has(canvas) && typeof canvas.addEventListener === 'function') {
    boundCanvases.add(canvas);
    canvas.addEventListener('mousemove', (e) => handleCanvasMouseMove(e, canvas));
    canvas.addEventListener('mousedown', handleCanvasMouseDown);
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
  mouse.moved = false;
  overrideSnapshot = null;
}
