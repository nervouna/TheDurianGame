import { G, W } from '../core/state.js';
import { getFixtureTipPosition } from '../sim/cables.js';

function finiteOr(value, fallback) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function drawCableStrand(ctx, cable) {
  const nodes = cable.nodes;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.strokeStyle = cable.strandDark;
  ctx.lineWidth = cable.biome === 'bayan_lepas' ? 3 : 2;
  ctx.beginPath();
  ctx.moveTo(Math.round(nodes[0].x), Math.round(nodes[0].y));
  for (let i = 1; i < nodes.length; i++) {
    ctx.lineTo(Math.round(nodes[i].x), Math.round(nodes[i].y));
  }
  ctx.stroke();

  ctx.strokeStyle = cable.strandCol;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(Math.round(nodes[0].x), Math.round(nodes[0].y));
  for (let i = 1; i < nodes.length; i++) {
    ctx.lineTo(Math.round(nodes[i].x), Math.round(nodes[i].y));
  }
  ctx.stroke();

  if (cable.biome === 'bayan_lepas') {
    for (let i = 1; i < nodes.length - 1; i += 2) {
      ctx.fillStyle = '#00b4d8';
      ctx.fillRect(Math.round(nodes[i].x) - 1, Math.round(nodes[i].y), 2, 1);
    }
  }

  for (const [ax, ay] of [
    [cable.x1, cable.y1],
    [cable.x2, cable.y2]
  ]) {
    const px = Math.round(ax);
    const py = Math.round(ay);
    ctx.fillStyle = '#140f1d';
    ctx.fillRect(px - 2, py - 8, 4, 10);
    ctx.fillStyle = cable.biome === 'bayan_lepas' ? '#64748b' : '#ca8a04';
    ctx.fillRect(px - 1, py - 7, 2, 7);
  }
}

function drawCableFixture(ctx, cable, fx, time) {
  const pos = getFixtureTipPosition(cable, fx);
  if (!pos) return;

  const ax = Math.round(pos.ax);
  const ay = Math.round(pos.ay);
  const tx = Math.round(pos.x);
  const ty = Math.round(pos.y);

  if (fx.kind === 'flag') {
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(pos.angle * 0.75);
    ctx.fillStyle = '#140f1d';
    ctx.fillRect(-3, 0, 7, 7);
    ctx.fillStyle = fx.color;
    ctx.fillRect(-2, 1, 5, 5);
    ctx.fillStyle = fx.coreColor;
    ctx.fillRect(-1, 2, 3, 1);
    ctx.fillStyle = '#140f1d';
    ctx.fillRect(-2, 6, 5, 1);
    ctx.restore();
    return;
  }

  ctx.strokeStyle = cable.strandDark;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(tx, ty - 2);
  ctx.stroke();

  if (fx.kind === 'lantern') {
    const pulse = 0.20 + 0.06 * Math.sin(time * 4 + fx.nodeIdx + cable.id);
    ctx.fillStyle = `rgba(255, 190, 90, ${pulse.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(tx, ty + 2, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#140f1d';
    ctx.fillRect(tx - 4, ty - 2, 8, 9);
    ctx.fillStyle = fx.color;
    ctx.fillRect(tx - 3, ty - 1, 6, 7);
    ctx.fillStyle = fx.coreColor;
    ctx.fillRect(tx - 2, ty + 1, 4, 3);
    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(tx - 2, ty - 2, 4, 1);
    ctx.fillRect(tx - 2, ty + 6, 4, 1);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(tx, ty + 7, 1, 2);
    return;
  }

  if (fx.kind === 'neon_node') {
    const pulse = 0.24 + 0.1 * Math.sin(time * 6 + fx.nodeIdx + cable.id);
    ctx.fillStyle = fx.color;
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.arc(tx, ty + 1, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(tx - 3, ty - 3, 6, 8);
    ctx.fillStyle = fx.color;
    ctx.fillRect(tx - 2, ty - 2, 4, 6);
    ctx.fillStyle = fx.coreColor;
    ctx.fillRect(tx - 1, ty, 2, 2);
    return;
  }

  const pulse = 0.22 + 0.08 * Math.sin(time * 3.5 + fx.nodeIdx + cable.id);
  ctx.fillStyle = `rgba(163, 230, 53, ${pulse.toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(tx, ty + 2, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#140f1d';
  ctx.fillRect(tx - 3, ty - 1, 6, 7);
  ctx.fillStyle = cable.inHive ? '#5a189a' : '#2d6a4f';
  ctx.fillRect(tx - 2, ty - 1, 4, 2);
  ctx.fillStyle = fx.color;
  ctx.fillRect(tx - 2, ty + 1, 4, 4);
  ctx.fillStyle = fx.coreColor;
  ctx.fillRect(tx - 1, ty + 2, 2, 2);
}

/**
 * Draw overhead Verlet cables in world coordinates translated by -Math.round(camX).
 */
export function drawCables(ctx, camX = G.camX, time = G.time, cables = G.cables) {
  if (!ctx || !Array.isArray(cables) || cables.length === 0) return;
  const cx = finiteOr(camX, 0);
  const tNow = finiteOr(time, 0);

  ctx.save();
  ctx.translate(-Math.round(cx), 0);

  for (let c = 0; c < cables.length; c++) {
    const cable = cables[c];
    if (!cable || !Array.isArray(cable.nodes) || cable.nodes.length < 2) continue;
    if (cable.x2 < cx - 64 || cable.x1 > cx + W + 64) continue;

    drawCableStrand(ctx, cable);
    for (const fx of cable.fixtures) {
      drawCableFixture(ctx, cable, fx, tNow);
    }
  }

  ctx.restore();
}
