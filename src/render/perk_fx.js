import { G } from '../core/state.js';
import { DURIAN_VARIETIES } from '../world.js';
import { pxRect, drawDurianBall } from '../sprites.js';
import { getActivePlayers, getPylonTetherPairs, hasSynergy } from '../sim/perks.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function drawVortexFields(ctx, time) {
  if (!Array.isArray(G.vortexFields) || G.vortexFields.length === 0) return;
  for (const vf of G.vortexFields) {
    const cx = Math.round(vf.x);
    const cy = Math.round(vf.y);

    if (vf.blast) {
      const progress = 1 - clamp(vf.life / Math.max(0.01, vf.maxLife || 0.42), 0, 1);
      const alpha = clamp(vf.life / Math.max(0.01, vf.maxLife || 0.42), 0, 1);
      const curR = Math.round(vf.radius * (0.25 + progress * 0.75));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, curR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(4, Math.round(curR * 0.68)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    const r = Math.round(vf.radius || 96);
    const charge = clamp(vf.charge || 0, 0, 1);
    ctx.save();
    ctx.fillStyle = `rgba(168, 85, 247, ${(0.08 + charge * 0.1).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    for (let k = 0; k < 3; k++) {
      const phase = (time * 2.2 + k * 0.333) % 1;
      const ringR = Math.max(10, Math.round(r * (1 - phase)));
      const aStart = time * (5.5 + k * 1.8) + k * 2.1;
      ctx.strokeStyle = k % 2 === 0 ? '#ffd166' : '#c084fc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, aStart, aStart + Math.PI * 0.85);
      ctx.stroke();
    }

    ctx.strokeStyle = charge >= 0.9 ? '#ffffff' : '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 18 + Math.round(charge * 6), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.15, charge));
    ctx.stroke();
    ctx.restore();
  }
}

function drawPylonsAndTethers(ctx, time) {
  if (!Array.isArray(G.pylons) || G.pylons.length === 0) return;

  const pairs = getPylonTetherPairs(G.pylons);
  for (const [a, b] of pairs) {
    const x1 = Math.round(a.x);
    const y1 = Math.round(a.y - 18);
    const x2 = Math.round(b.x);
    const y2 = Math.round(b.y - 18);
    const segs = 6;

    ctx.save();
    for (const [col, width, yOff] of [
      ['rgba(56, 189, 248, 0.45)', 4, 0],
      ['#fef08a', 1.5, 0],
      ['rgba(251, 146, 60, 0.75)', 1.5, 8]
    ]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x1, y1 + yOff);
      for (let s = 1; s < segs; s++) {
        const t = s / segs;
        const jitter = Math.sin(time * 42 + s * 2.7 + x1 + yOff) * 5;
        ctx.lineTo(Math.round(x1 + (x2 - x1) * t), Math.round(y1 + (y2 - y1) * t + yOff + jitter));
      }
      ctx.lineTo(x2, y2 + yOff);
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const py of G.pylons) {
    if (py.life < 1.8 && Math.floor(time * 16) % 2 === 0) continue;
    const px = Math.round(py.x);
    const pyY = Math.round(py.y);
    const spark = Math.sin(time * 28 + px) > 0;

    pxRect(ctx, px - 7, pyY - 4, 14, 4, '#140f1d');
    pxRect(ctx, px - 6, pyY - 3, 12, 2, '#fb923c');
    pxRect(ctx, px - 3, pyY - 22, 6, 19, '#140f1d');
    pxRect(ctx, px - 2, pyY - 21, 4, 17, '#495057');
    pxRect(ctx, px - 1, pyY - 20, 2, 14, spark ? '#38bdf8' : '#fef08a');

    pxRect(ctx, px - 5, pyY - 26, 10, 9, '#140f1d');
    pxRect(ctx, px - 4, pyY - 25, 8, 7, '#78350f');
    pxRect(ctx, px - 2, pyY - 23, 4, 3, spark ? '#ffffff' : '#fb923c');
  }
}

function drawOrbitals(ctx, time) {
  if (!Array.isArray(G.orbitals) || G.orbitals.length === 0) return;
  const players = getActivePlayers();

  for (const p of players) {
    const hasOwn = G.orbitals.some((o) => o.ownerIndex === p.playerIndex);
    if (!hasOwn) continue;
    const cx = Math.round(p.x);
    const cy = Math.round(p.y - (p.vehicle ? 26 : 22));
    const col = hasSynergy('cryo_orbit') ? 'rgba(103, 232, 249, 0.35)' : 'rgba(255, 209, 102, 0.32)';
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI * 2) / 12 + time * 1.5;
      pxRect(ctx, cx + Math.cos(a) * 34 - 1, cy + Math.sin(a) * 20 - 1, 2, 2, col);
    }
  }

  for (const orb of G.orbitals) {
    const ox = Math.round(orb.x);
    const oy = Math.round(orb.y);
    const glowCol = orb.cryo ? 'rgba(103, 232, 249, 0.38)' : 'rgba(255, 209, 102, 0.36)';
    const flashBoost = orb.flashTimer > 0 ? 4 : 0;

    ctx.save();
    ctx.fillStyle = glowCol;
    ctx.beginPath();
    ctx.arc(ox, oy, 11 + flashBoost, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const style = orb.cryo ? DURIAN_VARIETIES.bamboo : DURIAN_VARIETIES.musang;
    drawDurianBall(ctx, ox, oy, style, time * 8 + orb.slot * Math.PI, false);
  }
}

function drawParryBeams(ctx, time) {
  if (!Array.isArray(G.parryBeams) || G.parryBeams.length === 0) return;
  const flashScale = G.reduceFlashing ? 0.5 : 1;
  for (const beam of G.parryBeams) {
    const maxL = Math.max(0.01, beam.maxLife || 0.36);
    const alpha = clamp(beam.life / maxL, 0, 1);
    const leftX = Math.round(Math.min(beam.x1, beam.x2));
    const beamW = Math.max(12, Math.round(Math.abs(beam.x2 - beam.x1)));
    const by = Math.round(beam.y);
    const outerH = Math.max(6, Math.round(24 * alpha));
    const midH = Math.max(4, Math.round(12 * alpha));
    const coreH = Math.max(2, Math.round(5 * alpha));

    ctx.save();
    ctx.globalAlpha = alpha * flashScale;
    pxRect(ctx, leftX, by - (outerH >> 1), beamW, outerH, 'rgba(56, 189, 248, 0.42)');
    pxRect(ctx, leftX, by - (midH >> 1), beamW, midH, '#ffd166');
    pxRect(ctx, leftX, by - (coreH >> 1), beamW, coreH, '#ffffff');

    const ox = Math.round(beam.x1);
    pxRect(ctx, ox - 6, by - 14, 12, 28, '#ffd166');
    pxRect(ctx, ox - 3, by - 10, 6, 20, '#ffffff');

    if (Math.floor(time * 30) % 2 === 0) {
      for (let sx = leftX + 20; sx < leftX + beamW - 20; sx += 56) {
        pxRect(ctx, sx, by - outerH, 16, 2, '#38bdf8');
        pxRect(ctx, sx + 22, by + outerH - 2, 16, 2, '#fef08a');
      }
    }
    ctx.restore();
  }
}

function drawNukeMushroomFlashes(ctx) {
  if (!Array.isArray(G.shockwaves)) return;
  const flashScale = G.reduceFlashing ? 0.5 : 1;
  for (const sw of G.shockwaves) {
    if (!sw.nuke || sw.life <= 0) continue;
    const maxL = Math.max(0.01, sw.maxLife || 0.56);
    const alpha = clamp(sw.life / maxL, 0, 1);
    const nx = Math.round(sw.x);
    const ny = Math.round(sw.y);

    ctx.save();
    ctx.globalAlpha = alpha * 0.55 * flashScale;
    pxRect(ctx, nx - 18, ny - 92, 36, 92, '#ffbe0b');
    pxRect(ctx, nx - 10, ny - 88, 20, 88, '#ffffff');
    ctx.fillStyle = '#f72585';
    ctx.beginPath();
    ctx.arc(nx, ny - 92, Math.round(44 + (1 - alpha) * 24), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(nx, ny - 96, Math.round(28 + (1 - alpha) * 14), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawPerkEffects(ctx, time = G.time) {
  if (!ctx) return;
  drawVortexFields(ctx, time);
  drawPylonsAndTethers(ctx, time);
  drawOrbitals(ctx, time);
  drawParryBeams(ctx, time);
  drawNukeMushroomFlashes(ctx);
}
