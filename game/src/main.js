// Lantern Maze: explore a generated maze, ink in your map, steal the Sun
// Key from its dead end, dodge the wardens, and escape through the gate.
import { FLOOR, findPath, generateMaze, placeTreasures } from './maze-generator.js';
import { spawnWardens, stunWarden, updateWardens, wardenTouchesPlayer } from './wardens.js';
import { drawBoard, drawMinimap, tileSizeFor } from './render-maze.js';
import { playSound, setSoundEnabled, soundEnabled } from './sound.js';

const board = document.getElementById('board');
const minimap = document.getElementById('minimap');
const boardCtx = board.getContext('2d');
const mapCtx = minimap.getContext('2d');
const el = (id) => document.getElementById(id);

const LEVEL_SIZES = [15, 19, 21, 25, 27, 31];
let state = null;
let toastTimer = 0;

function formatTime(ms) {
  const total = Math.max(0, ms) / 1000;
  const minutes = Math.floor(total / 60);
  const seconds = (total - minutes * 60).toFixed(1).padStart(4, '0');
  return minutes + ':' + seconds;
}

function showToast(message) {
  const toast = el('toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2400);
}

function markExplored(x, y) {
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < state.maze.size && ny < state.maze.size) {
        state.explored.add(nx + ',' + ny);
      }
    }
  }
}

function startLevel(level, seed) {
  const size = LEVEL_SIZES[Math.min(level - 1, LEVEL_SIZES.length - 1)];
  const maze = generateMaze(size, seed);
  const treasures = placeTreasures(maze, level);
  state = {
    level, seed, maze, treasures,
    player: { x: treasures.start.x, y: treasures.start.y, px: treasures.start.x, py: treasures.start.y },
    wardens: spawnWardens(maze, Math.min(1 + level, 5), treasures.start),
    explored: new Set(),
    gemsLeft: new Set(treasures.gems.map((g) => g.x + ',' + g.y)),
    gemsTaken: 0,
    thornsHit: new Set(),
    hasKey: false,
    moves: 0,
    hearts: 3,
    pathQueue: [],
    keysDown: new Set(),
    startedAt: performance.now(),
    penaltyMs: 0,
    finishedMs: null,
    hurtCooldownUntil: 0,
    hurrying: false,
  };
  markExplored(state.player.x, state.player.y);
  el('banner').hidden = true;
  el('seed-label').textContent = seed;
  updateHud();
}

function elapsedMs(now) {
  if (state.finishedMs !== null) return state.finishedMs;
  return now - state.startedAt + state.penaltyMs;
}

function updateHud() {
  el('hud-level').textContent = state.level;
  el('hud-moves').textContent = state.moves;
  el('hud-gems').textContent = state.gemsTaken + '/' + state.treasures.gems.length;
  el('hud-hearts').textContent = '♥'.repeat(state.hearts) + '♡'.repeat(3 - state.hearts);
  const keyEl = el('hud-key');
  keyEl.textContent = state.hasKey ? 'held ✓' : 'not yet';
  keyEl.classList.toggle('held', state.hasKey);
  const lit = Math.round((state.explored.size / (state.maze.size * state.maze.size)) * 100);
  el('map-percent').textContent = lit + '% lit';
  el('obj-key').classList.toggle('done', state.hasKey);
  el('obj-gems').classList.toggle('done', state.gemsTaken === state.treasures.gems.length);
}

function tryStep(dx, dy) {
  if (state.finishedMs !== null) return false;
  const nx = state.player.x + dx;
  const ny = state.player.y + dy;
  if (state.maze.grid[ny]?.[nx] !== FLOOR) return false;
  state.player.x = nx;
  state.player.y = ny;
  state.moves++;
  markExplored(nx, ny);
  onEnterTile(nx, ny);
  updateHud();
  return true;
}

function onEnterTile(x, y) {
  const cell = x + ',' + y;
  const { treasures } = state;
  if (state.gemsLeft.has(cell)) {
    state.gemsLeft.delete(cell);
    state.gemsTaken++;
    playSound('gem');
    showToast('Gem pocketed — ' + state.gemsTaken + ' of ' + treasures.gems.length);
  }
  if (!state.hasKey && x === treasures.key.x && y === treasures.key.y) {
    state.hasKey = true;
    playSound('key');
    showToast('Sun Key taken! The exit gate is open.');
  }
  if (!state.thornsHit.has(cell) && treasures.thorns.some((t) => t.x === x && t.y === y)) {
    state.thornsHit.add(cell);
    state.penaltyMs += 3000;
    playSound('hurt');
    showToast('Thorns! +3 seconds and a stumble.');
  }
  if (x === treasures.exit.x && y === treasures.exit.y) {
    if (state.hasKey) finishLevel();
    else {
      playSound('locked');
      showToast('The gate is locked — find the Sun Key first.');
    }
  }
}

function finishLevel() {
  state.finishedMs = elapsedMs(performance.now());
  playSound('win');
  const par = state.treasures.parMoves;
  const stars = state.moves <= par * 1.15 ? 3 : state.moves <= par * 1.6 ? 2 : 1;
  let best = null;
  try { best = Number(localStorage.getItem('lantern-maze-best')) || null; } catch { best = null; }
  const isBest = !best || state.finishedMs < best;
  if (isBest) { try { localStorage.setItem('lantern-maze-best', String(Math.round(state.finishedMs))); } catch { /* private mode */ } }
  el('best-line').textContent = 'Best escape: ' + formatTime(isBest ? state.finishedMs : best);
  el('obj-exit').classList.add('done');
  el('banner-title').textContent = 'Level ' + state.level + ' escaped!';
  el('banner-text').textContent =
    'Time ' + formatTime(state.finishedMs) + ' · ' + state.moves + ' moves (par ' + par + ')\n' +
    state.gemsTaken + '/' + state.treasures.gems.length + ' gems · ' + state.hearts + ' hearts left' +
    (isBest ? ' · new best time!' : '');
  el('banner-stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  el('banner-button').textContent = 'Level ' + (state.level + 1) + ' — bigger maze →';
  el('banner').hidden = false;
  updateHud();
}

function hurtByWarden(warden, now) {
  if (now < state.hurtCooldownUntil || state.finishedMs !== null) return;
  state.hurtCooldownUntil = now + 1800;
  state.hearts--;
  state.penaltyMs += 5000;
  stunWarden(warden, now);
  playSound('hurt');
  if (state.hearts <= 0) {
    showToast('Caught! Back to the entrance, hearts restored.');
    state.hearts = 3;
    state.player.x = state.treasures.start.x;
    state.player.y = state.treasures.start.y;
    state.pathQueue = [];
  } else {
    showToast('A warden caught you! −1 heart, +5 seconds.');
  }
  updateHud();
}

const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

window.addEventListener('keydown', (event) => {
  if (KEY_DIRS[event.code]) {
    event.preventDefault();
    state.keysDown.add(event.code);
    state.pathQueue = [];
  }
  state.hurrying = event.shiftKey;
  if (event.code === 'KeyR') startLevel(state.level, state.seed);
  if (event.code === 'KeyN') startLevel(state.level, Math.floor(Math.random() * 900000) + 1000);
  if (event.code === 'KeyM') toggleSound();
  if ((event.code === 'Enter' || event.code === 'Space') && state.finishedMs !== null) nextLevel();
});
window.addEventListener('keyup', (event) => {
  state.keysDown.delete(event.code);
  state.hurrying = event.shiftKey;
});

board.addEventListener('click', (event) => {
  if (state.finishedMs !== null) return;
  const rect = board.getBoundingClientRect();
  const t = tileSizeFor(board, state.maze.size);
  const ox = Math.floor((board.width - t * state.maze.size) / 2);
  const oy = Math.floor((board.height - t * state.maze.size) / 2);
  const gx = Math.floor(((event.clientX - rect.left) * (board.width / rect.width) - ox) / t);
  const gy = Math.floor(((event.clientY - rect.top) * (board.height / rect.height) - oy) / t);
  if (state.maze.grid[gy]?.[gx] !== FLOOR) { showToast('That is solid stone.'); return; }
  const path = findPath(state.maze.grid, state.maze.size, state.player, { x: gx, y: gy });
  if (path) {
    state.pathQueue = path;
    showToast('Path inked — ' + path.length + ' steps. Any key takes over.');
  }
});

function nextLevel() { startLevel(state.level + 1, state.seed + 7919); }
function toggleSound() {
  setSoundEnabled(!soundEnabled());
  el('btn-sound').textContent = soundEnabled() ? '♪ Sound on' : '♪ Sound off';
}
el('banner-button').addEventListener('click', nextLevel);
el('btn-restart').addEventListener('click', () => startLevel(state.level, state.seed));
el('btn-new').addEventListener('click', () => startLevel(state.level, Math.floor(Math.random() * 900000) + 1000));
el('btn-sound').addEventListener('click', toggleSound);

// Showcase states for screenshots: real game state, walked for real along
// the solution route, so the map, timer and counters tell a true story.
function walkShowcase(level, seed, fraction, presetMs, takeKeyFirst) {
  startLevel(level, seed);
  const route = [];
  if (takeKeyFirst) {
    route.push(...(findPath(state.maze.grid, state.maze.size, state.treasures.start, state.treasures.key) ?? []));
    route.push(...(findPath(state.maze.grid, state.maze.size, state.treasures.key, state.treasures.exit) ?? []));
  } else {
    route.push(...(findPath(state.maze.grid, state.maze.size, state.treasures.start, state.treasures.exit) ?? []));
  }
  const steps = Math.floor(route.length * fraction);
  state.startedAt = performance.now() - presetMs; // so a finished run reports the preset time
  // A believable run has pocketed a couple of gems on the way.
  for (const gem of state.treasures.gems.slice(0, 2)) {
    if (state.gemsLeft.delete(gem.x + ',' + gem.y)) state.gemsTaken++;
  }
  let from = state.treasures.start;
  for (let i = 0; i < steps; i++) {
    tryStep(route[i].x - from.x, route[i].y - from.y);
    from = route[i];
  }
  state.player.px = state.player.x;
  state.player.py = state.player.y;
  el('toast').hidden = true;
  updateHud();
}

function bootFromHash() {
  const hash = location.hash;
  if (hash === '#play') walkShowcase(2, 121301, 0.52, 83400, true);
  else if (hash === '#map') walkShowcase(3, 121302, 0.78, 141200, false);
  else if (hash === '#deep') walkShowcase(4, 121303, 0.45, 196700, true);
  else if (hash === '#win') walkShowcase(2, 121301, 1, 96400, true);
  else startLevel(1, Math.floor(Math.random() * 900000) + 1000);
}

let lastStepAt = 0;
function frame(now) {
  const stepEvery = state.hurrying ? 92 : 138; // brisk walk, hurrying clearly faster
  if (now - lastStepAt >= stepEvery && state.finishedMs === null) {
    let moved = false;
    for (const code of state.keysDown) {
      const [dx, dy] = KEY_DIRS[code];
      moved = tryStep(dx, dy);
      if (moved) break;
    }
    if (!moved && state.pathQueue.length) {
      const next = state.pathQueue[0];
      if (tryStep(next.x - state.player.x, next.y - state.player.y)) state.pathQueue.shift();
      else state.pathQueue = [];
      moved = true;
    }
    if (moved) { lastStepAt = now; playSound('step'); }
  }
  state.player.px += (state.player.x - state.player.px) * 0.35;
  state.player.py += (state.player.y - state.player.py) * 0.35;
  if (state.finishedMs === null) {
    updateWardens(state.wardens, state.maze, state.player, now, state.hurrying);
    const toucher = wardenTouchesPlayer(state.wardens, state.player);
    if (toucher) hurtByWarden(toucher, now);
  }
  el('hud-time').textContent = formatTime(elapsedMs(now));
  drawBoard(boardCtx, board, state, now);
  drawMinimap(mapCtx, minimap, state, now);
  requestAnimationFrame(frame);
}

bootFromHash();
requestAnimationFrame(frame);
