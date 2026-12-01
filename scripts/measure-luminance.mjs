import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser'
].filter(Boolean);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

const SEED = 6102;
const TOTAL_FRAMES = 2100;
const PRESETS = ['FULL', 'CLEAN'];
const LUMA_THRESHOLD = 0.92;
const WHITE_FRAC_LIMIT = 0.25;
const MAX_CONSEC_OVER_LIMIT = 3;

function findChromeBinary() {
  for (const candidate of CHROME_CANDIDATES) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      let relPath = decodeURIComponent(reqUrl.pathname);
      if (relPath === '/') relPath = '/index.html';
      const filePath = path.resolve(rootDir, `.${relPath}`);
      if (!filePath.startsWith(rootDir + path.sep) && filePath !== rootDir) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      fs.readFile(filePath, (err, data) => {
        if (err) {
          res.writeHead(err.code === 'ENOENT' ? 404 : 500);
          res.end(err.code === 'ENOENT' ? 'Not Found' : 'Server Error');
          return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/` });
    });
  });
}

function launchChrome(chromePath, userDataDir) {
  return new Promise((resolve, reject) => {
    const args = [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--window-size=1280,800',
      'about:blank'
    ];
    const proc = spawn(chromePath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    let settled = false;

    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error(`Timed out waiting for Chrome DevTools endpoint.\n${stderr}`));
      }
    }, 15000);

    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      const match = stderr.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:(\d+)\/[^\s]+)/);
      if (match && !settled) {
        settled = true;
        clearTimeout(timeout);
        resolve({ proc, port: Number(match[2]), browserWsUrl: match[1] });
      }
    });

    proc.on('exit', (code, signal) => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        reject(new Error(`Chrome exited prematurely (code=${code}, signal=${signal}).\n${stderr}`));
      }
    });

    proc.on('error', (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        reject(err);
      }
    });
  });
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    http
      .get(url, (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (d) => {
          body += d;
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch (err) {
            reject(err);
          }
        });
      })
      .on('error', reject);
  });
}

function createCdpClient(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let nextId = 1;
    const pending = new Map();
    const waiters = new Map();

    ws.addEventListener('open', () => {
      resolve({
        send(method, params = {}, timeoutMs = 90000) {
          return new Promise((res, rej) => {
            const id = nextId++;
            const timer = setTimeout(() => {
              pending.delete(id);
              rej(new Error(`CDP timeout waiting for ${method}`));
            }, timeoutMs);
            pending.set(id, { res, rej, timer });
            ws.send(JSON.stringify({ id, method, params }));
          });
        },
        waitForEvent(method, timeoutMs = 15000) {
          return new Promise((res, rej) => {
            const timer = setTimeout(() => {
              waiters.delete(method);
              rej(new Error(`Timed out waiting for CDP event ${method}`));
            }, timeoutMs);
            waiters.set(method, { res, timer });
          });
        },
        close() {
          for (const entry of pending.values()) {
            clearTimeout(entry.timer);
            entry.rej(new Error('CDP connection closed'));
          }
          pending.clear();
          for (const w of waiters.values()) {
            clearTimeout(w.timer);
          }
          waiters.clear();
          try {
            ws.close();
          } catch (_) {}
        }
      });
    });

    ws.addEventListener('message', (evt) => {
      const msg = JSON.parse(String(evt.data));
      if (msg.id !== undefined) {
        const entry = pending.get(msg.id);
        if (!entry) return;
        pending.delete(msg.id);
        clearTimeout(entry.timer);
        if (msg.error) {
          entry.rej(new Error(`CDP ${msg.error.message || JSON.stringify(msg.error)}`));
        } else {
          entry.res(msg.result);
        }
        return;
      }
      if (msg.method && waiters.has(msg.method)) {
        const w = waiters.get(msg.method);
        waiters.delete(msg.method);
        clearTimeout(w.timer);
        w.res(msg.params || {});
      }
    });

    ws.addEventListener('error', (err) => {
      reject(err?.error || new Error('WebSocket error'));
    });
  });
}

async function evaluateJson(cdp, expression, timeoutMs = 90000) {
  const res = await cdp.send(
    'Runtime.evaluate',
    {
      expression,
      awaitPromise: true,
      returnByValue: true
    },
    timeoutMs
  );
  if (res.exceptionDetails) {
    throw new Error(
      `Browser evaluation error: ${
        res.exceptionDetails.exception?.description || res.exceptionDetails.text
      }`
    );
  }
  return res.result?.value;
}

async function runMeasurement() {
  const chromePath = findChromeBinary();
  if (!chromePath) {
    throw new Error('Google Chrome binary not found. Set CHROME_PATH or install Chrome.');
  }

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'durian-luminance-'));
  let serverInfo = null;
  let chromeInfo = null;
  let cdp = null;

  try {
    serverInfo = await startStaticServer(ROOT);
    chromeInfo = await launchChrome(chromePath, userDataDir);

    let pageTarget = null;
    for (let i = 0; i < 20; i++) {
      const targets = await fetchJson(`http://127.0.0.1:${chromeInfo.port}/json/list`);
      pageTarget = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (pageTarget) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    if (!pageTarget) {
      throw new Error('No debuggable Chrome page target found.');
    }

    cdp = await createCdpClient(pageTarget.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: 'window.requestAnimationFrame = () => 0;'
    });

    const loadDone = cdp.waitForEvent('Page.loadEventFired', 20000);
    await cdp.send('Page.navigate', { url: serverInfo.url });
    await loadDone;

    const readiness = await evaluateJson(
      cdp,
      `(async () => {
        const deadline = Date.now() + 20000;
        const { hdAssets } = await import('/src/assets.js');
        while (Date.now() < deadline) {
          if (
            window.__DURIAN_GAME__ &&
            hdAssets.total > 0 &&
            hdAssets.loaded >= hdAssets.total
          ) {
            return {
              ready: true,
              loaded: hdAssets.loaded,
              total: hdAssets.total,
              renderInfo: window.__DURIAN_GAME__.getRenderInfo()
            };
          }
          await new Promise((r) => setTimeout(r, 40));
        }
        return {
          ready: false,
          loaded: hdAssets.loaded,
          total: hdAssets.total,
          hasBridge: Boolean(window.__DURIAN_GAME__)
        };
      })()`
    );

    if (!readiness?.ready) {
      throw new Error(`Game/assets failed to finish loading: ${JSON.stringify(readiness)}`);
    }
    if (readiness.renderInfo?.backend !== 'webgl2' || !readiness.renderInfo?.webglAvailable) {
      throw new Error(`Expected WebGL2 backend, got ${JSON.stringify(readiness.renderInfo)}`);
    }

    const results = {};
    for (const preset of PRESETS) {
      const report = await evaluateJson(
        cdp,
        `(() => {
          const api = window.__DURIAN_GAME__;
          const canvas = document.getElementById('gameCanvas');
          const gl = canvas && canvas.getContext('webgl2');
          if (!gl) {
            throw new Error('Missing WebGL2 context on #gameCanvas');
          }
          const w = canvas.width;
          const h = canvas.height;
          if (w !== 1024 || h !== 576) {
            throw new Error('Expected 1024x576 canvas, got ' + w + 'x' + h);
          }

          api.setSeed(${SEED});
          api.setFxPreset(${JSON.stringify(preset)});
          api.startAttractMode();

          const totalPixels = w * h;
          const pixels = new Uint8Array(totalPixels * 4);
          const lumaCutoff = ${LUMA_THRESHOLD} * 255;

          let maxWhiteFrac = 0;
          let maxFrame = 0;
          let framesOver25 = 0;
          let consecOver25 = 0;
          let maxConsecOver25 = 0;

          let wasInVehicle = false;
          let ejectStartFrame = null;
          let ejectPeakWhiteFrac = 0;

          for (let frame = 1; frame <= ${TOTAL_FRAMES}; frame++) {
            api.stepFrames(1);
            gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);

            let whiteCount = 0;
            for (let i = 0; i < pixels.length; i += 4) {
              const luma255 = 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
              if (luma255 > lumaCutoff) {
                whiteCount++;
              }
            }
            const whiteFrac = whiteCount / totalPixels;

            if (whiteFrac > maxWhiteFrac) {
              maxWhiteFrac = whiteFrac;
              maxFrame = frame;
            }
            if (whiteFrac > ${WHITE_FRAC_LIMIT}) {
              framesOver25++;
              consecOver25++;
              if (consecOver25 > maxConsecOver25) {
                maxConsecOver25 = consecOver25;
              }
            } else {
              consecOver25 = 0;
            }

            const snap = api.getSnapshot();
            const inVeh = Boolean(snap.hero && snap.hero.inVehicle);
            if (wasInVehicle && !inVeh && ejectStartFrame === null) {
              ejectStartFrame = frame;
            }
            wasInVehicle = inVeh;

            if (ejectStartFrame !== null && frame >= ejectStartFrame && frame <= ejectStartFrame + 45) {
              if (whiteFrac > ejectPeakWhiteFrac) {
                ejectPeakWhiteFrac = whiteFrac;
              }
            }
          }

          return {
            preset: api.getRenderInfo().preset,
            backend: api.getRenderInfo().backend,
            width: w,
            height: h,
            seed: ${SEED},
            frames: ${TOTAL_FRAMES},
            maxWhiteFrac: Number(maxWhiteFrac.toFixed(6)),
            maxFrame,
            framesOver25,
            maxConsecOver25,
            ejectStartFrame,
            ejectPeakWhiteFrac: Number(ejectPeakWhiteFrac.toFixed(6))
          };
        })()`,
        120000
      );
      results[preset] = report;
    }

    const summary = {
      seed: SEED,
      frames: TOTAL_FRAMES,
      resolution: '1024x576',
      lumaThreshold: LUMA_THRESHOLD,
      whiteFracLimit: WHITE_FRAC_LIMIT,
      maxConsecOverLimit: MAX_CONSEC_OVER_LIMIT,
      presets: results
    };

    console.log(JSON.stringify(summary, null, 2));

    for (const preset of PRESETS) {
      const r = results[preset];
      if (!r || r.maxConsecOver25 > MAX_CONSEC_OVER_LIMIT) {
        throw new Error(
          `Luminance ceiling violated on ${preset}: maxConsecOver25=${r?.maxConsecOver25} > ${MAX_CONSEC_OVER_LIMIT} (maxWhiteFrac=${r?.maxWhiteFrac} at f${r?.maxFrame})`
        );
      }
    }
  } finally {
    if (cdp) cdp.close();
    if (chromeInfo?.proc) {
      try {
        chromeInfo.proc.kill('SIGKILL');
      } catch (_) {}
    }
    if (serverInfo?.server) {
      try {
        serverInfo.server.close();
      } catch (_) {}
    }
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch (_) {}
  }
}

runMeasurement().catch((err) => {
  console.error('[FAIL]', err?.message || err);
  process.exit(1);
});
