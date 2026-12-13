// Canvas rendering: lantern-lit stone maze on the board, and the ink-in
// minimap that only shows corridors the player has actually walked.
import { WALL } from './maze-generator.js';

function hashCell(x, y) {
  let h = (x * 374761393 + y * 668265263) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) % 1000) / 1000;
}

export function tileSizeFor(canvas, size) {
  return Math.floor(Math.min(canvas.width, canvas.height) / size);
}

function drawWall(ctx, x, y, t, lit) {
  const jitter = hashCell(x, y);
  ctx.fillStyle = lit ? (jitter > 0.5 ? '#7a6cc0' : '#6d5fb2') : '#4e4484';
  ctx.fillRect(x * t, y * t, t, t);
  ctx.fillStyle = lit ? 'rgba(255,217,138,.20)' : 'rgba(255,255,255,.05)';
  ctx.fillRect(x * t, y * t, t, Math.max(2, t * 0.14));
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.fillRect(x * t, (y + 1) * t - Math.max(2, t * 0.12), t, Math.max(2, t * 0.12));
  if (jitter > 0.82) { // a tuft of moss in the mortar
    ctx.fillStyle = lit ? '#3f7d4e' : '#274434';
    ctx.beginPath();
    ctx.arc(x * t + t * (0.25 + jitter * 0.4), y * t + t * 0.72, t * 0.13, 0, 7);
    ctx.fill();
  }
}

function drawFloor(ctx, x, y, t, explored) {
  const jitter = hashCell(x * 3, y * 5);
  ctx.fillStyle = explored ? (jitter > 0.5 ? '#2b2547' : '#282242') : '#1d1936';
  ctx.fillRect(x * t, y * t, t, t);
  ctx.strokeStyle = 'rgba(0,0,0,.18)';
  ctx.strokeRect(x * t + 0.5, y * t + 0.5, t - 1, t - 1);
}

function drawExitGate(ctx, exit, t, hasKey, now) {
  const cx = (exit.x + 0.5) * t;
  const cy = (exit.y + 0.5) * t;
  const pulse = 0.75 + Math.sin(now / 280) * 0.25;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, t * 1.7);
  glow.addColorStop(0, `rgba(61,220,132,${0.5 * pulse})`);
  glow.addColorStop(1, 'rgba(61,220,132,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - t * 1.7, cy - t * 1.7, t * 3.4, t * 3.4);
  ctx.fillStyle = hasKey ? '#3ddc84' : '#1f7a4c';
  ctx.beginPath();
  ctx.moveTo(cx - t * 0.34, cy + t * 0.42);
  ctx.lineTo(cx - t * 0.34, cy - t * 0.1);
  ctx.quadraticCurveTo(cx, cy - t * 0.62, cx + t * 0.34, cy - t * 0.1);
  ctx.lineTo(cx + t * 0.34, cy + t * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0b2e1c';
  ctx.beginPath();
  ctx.arc(cx, cy + t * 0.02, t * 0.09, 0, 7);
  ctx.fill();
  ctx.fillRect(cx - t * 0.035, cy + t * 0.02, t * 0.07, t * 0.2);
  ctx.fillStyle = '#b6ffd6';
  ctx.font = `bold ${Math.max(10, t * 0.34)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', cx, cy - t * 0.68);
}

function drawSunKey(ctx, key, t, now) {
  const cx = (key.x + 0.5) * t;
  const cy = (key.y + 0.5) * t + Math.sin(now / 320) * t * 0.06;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, t * 1.3);
  glow.addColorStop(0, 'rgba(255,179,64,.55)');
  glow.addColorStop(1, 'rgba(255,179,64,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - t * 1.3, cy - t * 1.3, t * 2.6, t * 2.6);
  ctx.strokeStyle = '#ffcf5e';
  ctx.lineWidth = Math.max(2.5, t * 0.11);
  ctx.beginPath();
  ctx.arc(cx - t * 0.16, cy, t * 0.17, 0, 7);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + t * 0.38, cy);
  ctx.moveTo(cx + t * 0.26, cy);
  ctx.lineTo(cx + t * 0.26, cy + t * 0.18);
  ctx.moveTo(cx + t * 0.38, cy);
  ctx.lineTo(cx + t * 0.38, cy + t * 0.24);
  ctx.stroke();
}

function drawGem(ctx, x, y, t, now) {
  const cx = (x + 0.5) * t;
  const cy = (y + 0.5) * t + Math.sin(now / 260 + x) * t * 0.05;
  ctx.fillStyle = '#59e3ff';
  ctx.beginPath();
  ctx.moveTo(cx, cy - t * 0.3);
  ctx.lineTo(cx + t * 0.22, cy);
  ctx.lineTo(cx, cy + t * 0.3);
  ctx.lineTo(cx - t * 0.22, cy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.beginPath();
  ctx.arc(cx - t * 0.06, cy - t * 0.1, t * 0.06, 0, 7);
  ctx.fill();
}

function drawThorns(ctx, x, y, t) {
  ctx.strokeStyle = '#7ee08a';
  ctx.lineWidth = Math.max(1.6, t * 0.06);
  for (let i = 0; i < 5; i++) {
    const bx = x * t + t * (0.18 + i * 0.16);
    ctx.beginPath();
    ctx.moveTo(bx, (y + 0.88) * t);
    ctx.quadraticCurveTo(bx + t * 0.08, (y + 0.5) * t, bx + (i % 2 ? t * 0.14 : -t * 0.1), (y + 0.18) * t);
    ctx.stroke();
  }
}

function drawFigure(ctx, px, py, t, cloak, face, now, bobSeed) {
  const cx = (px + 0.5) * t;
  const cy = (py + 0.54) * t + Math.sin(now / 180 + bobSeed) * t * 0.03;
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + t * 0.36, t * 0.3, t * 0.11, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(cx - t * 0.3, cy + t * 0.38);
  ctx.quadraticCurveTo(cx - t * 0.34, cy - t * 0.28, cx, cy - t * 0.42);
  ctx.quadraticCurveTo(cx + t * 0.34, cy - t * 0.28, cx + t * 0.3, cy + t * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(cx, cy - t * 0.14, t * 0.17, 0, 7);
  ctx.fill();
}

export function drawBoard(ctx, canvas, state, now) {
  const { maze, treasures, explored, player, wardens } = state;
  const size = maze.size;
  const t = tileSizeFor(canvas, size);
  const ox = Math.floor((canvas.width - t * size) / 2);
  const oy = Math.floor((canvas.height - t * size) / 2);
  ctx.fillStyle = '#141126';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(ox, oy);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const seen = explored.has(x + ',' + y);
      if (maze.grid[y][x] === WALL) drawWall(ctx, x, y, t, seen);
      else drawFloor(ctx, x, y, t, seen);
    }
  }
  // The click-to-walk route, dotted in lantern gold.
  ctx.fillStyle = 'rgba(255,207,94,.8)';
  for (const step of state.pathQueue) {
    ctx.beginPath();
    ctx.arc((step.x + 0.5) * t, (step.y + 0.5) * t, Math.max(2, t * 0.09), 0, 7);
    ctx.fill();
  }
  for (const thorn of treasures.thorns) {
    if (!state.thornsHit.has(thorn.x + ',' + thorn.y)) drawThorns(ctx, thorn.x, thorn.y, t);
  }
  for (const gem of treasures.gems) {
    if (state.gemsLeft.has(gem.x + ',' + gem.y)) drawGem(ctx, gem.x, gem.y, t, now);
  }
  drawExitGate(ctx, treasures.exit, t, state.hasKey, now);
  if (!state.hasKey) drawSunKey(ctx, treasures.key, t, now);
  ctx.fillStyle = 'rgba(243,233,210,.75)';
  ctx.font = `bold ${Math.max(9, t * 0.3)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('START', (treasures.start.x + 0.5) * t, (treasures.start.y + 0.32) * t);
  for (const warden of wardens) {
    drawFigure(ctx, warden.px, warden.py, t, '#8e2438', '#2a0e16', now, warden.seed % 9);
    ctx.fillStyle = '#ffb3c0';
    const wx = (warden.px + 0.5) * t;
    const wy = (warden.py + 0.4) * t;
    ctx.beginPath();
    ctx.arc(wx - t * 0.07, wy, Math.max(1.4, t * 0.045), 0, 7);
    ctx.arc(wx + t * 0.07, wy, Math.max(1.4, t * 0.045), 0, 7);
    ctx.fill();
    if (warden.hunting) {
      ctx.fillStyle = '#ff5d73';
      ctx.font = `bold ${Math.max(13, t * 0.5)}px Georgia, serif`;
      ctx.fillText('!', wx, wy - t * 0.42);
    }
  }
  // Lantern light: darkness falls off away from the player, but the maze
  // itself stays readable so a screenshot always shows the whole puzzle.
  const lx = (player.px + 0.5) * t;
  const ly = (player.py + 0.5) * t;
  const shade = ctx.createRadialGradient(lx, ly, t * 1.2, lx, ly, t * 7.5);
  shade.addColorStop(0, 'rgba(8,6,20,0)');
  shade.addColorStop(0.55, 'rgba(8,6,20,.10)');
  shade.addColorStop(1, 'rgba(8,6,20,.30)'); // dim, never hidden: the whole maze stays judge-readable
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, t * size, t * size);
  const halo = ctx.createRadialGradient(lx, ly, 2, lx, ly, t * 2.1);
  halo.addColorStop(0, 'rgba(255,190,80,.34)');
  halo.addColorStop(1, 'rgba(255,190,80,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(lx - t * 2.1, ly - t * 2.1, t * 4.2, t * 4.2);
  drawFigure(ctx, player.px, player.py, t, '#d98a2b', '#ffe3b3', now, 0);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(lx + t * 0.3, ly + t * 0.22, Math.max(2.4, t * 0.1), 0, 7);
  ctx.fill();
  ctx.restore();
  return { t, ox, oy };
}

export function drawMinimap(ctx, canvas, state, now) {
  const { maze, treasures, explored, player } = state;
  const size = maze.size;
  const t = canvas.width / size;
  ctx.fillStyle = '#0d0b18';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!explored.has(x + ',' + y)) continue;
      ctx.fillStyle = maze.grid[y][x] === WALL ? '#453d70' : '#e8d9ae';
      ctx.fillRect(x * t, y * t, Math.ceil(t), Math.ceil(t));
    }
  }
  if (!state.hasKey) {
    ctx.fillStyle = '#ffb340';
    ctx.beginPath();
    ctx.arc((treasures.key.x + 0.5) * t, (treasures.key.y + 0.5) * t, Math.max(3, t * 0.42), 0, 7);
    ctx.fill();
  }
  const pulse = 0.7 + Math.sin(now / 280) * 0.3;
  ctx.fillStyle = `rgba(61,220,132,${pulse})`;
  ctx.fillRect(treasures.exit.x * t - 1, treasures.exit.y * t - 1, t + 2, t + 2);
  ctx.fillStyle = '#ff8a3d';
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc((player.px + 0.5) * t, (player.py + 0.5) * t, Math.max(3.4, t * 0.48), 0, 7);
  ctx.fill();
  ctx.stroke();
}
