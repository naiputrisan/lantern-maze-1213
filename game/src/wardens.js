// Wardens patrol the corridors. Each picks a far waypoint, walks the maze
// to it, then picks another. Hurrying (Shift) makes nearby wardens hunt you.
import { DIRS, FLOOR, findPath, makeRng } from './maze-generator.js';

export function spawnWardens(maze, count, avoid) {
  const rand = makeRng(maze.seed * 13 + count * 977);
  const wardens = [];
  let guard = 0;
  while (wardens.length < count && guard++ < 600) {
    const x = 1 + Math.floor(rand() * (maze.size - 2));
    const y = 1 + Math.floor(rand() * (maze.size - 2));
    if (maze.grid[y][x] !== FLOOR) continue;
    if (Math.abs(x - avoid.x) + Math.abs(y - avoid.y) < maze.size * 0.55) continue;
    if (wardens.some((w) => w.x === x && w.y === y)) continue;
    wardens.push({ x, y, px: x, py: y, path: [], stepAt: 0, stunUntil: 0, hunting: false, seed: Math.floor(rand() * 1e9) });
  }
  return wardens;
}

function randomWaypoint(maze, rand) {
  for (let tries = 0; tries < 80; tries++) {
    const x = 1 + Math.floor(rand() * (maze.size - 2));
    const y = 1 + Math.floor(rand() * (maze.size - 2));
    if (maze.grid[y][x] === FLOOR) return { x, y };
  }
  return { x: 1, y: 1 };
}

export function updateWardens(wardens, maze, player, now, playerHurrying) {
  for (const warden of wardens) {
    // Smooth glide toward the current tile.
    warden.px += (warden.x - warden.px) * 0.16;
    warden.py += (warden.y - warden.py) * 0.16;
    if (now < warden.stunUntil || now < warden.stepAt) continue;
    const nearPlayer = Math.abs(warden.x - player.x) + Math.abs(warden.y - player.y) <= 5;
    warden.hunting = nearPlayer && playerHurrying;
    if (warden.hunting) {
      const chase = findPath(maze.grid, maze.size, warden, player);
      warden.path = chase ? chase.slice(0, 3) : [];
    }
    if (!warden.path.length) {
      const rand = makeRng(warden.seed + Math.floor(now / 1000));
      const goal = randomWaypoint(maze, rand);
      warden.path = findPath(maze.grid, maze.size, warden, goal) ?? [];
      if (!warden.path.length) continue;
    }
    const next = warden.path.shift();
    if (maze.grid[next.y][next.x] === FLOOR) { warden.x = next.x; warden.y = next.y; }
    warden.stepAt = now + (warden.hunting ? 310 : 470); // patrol slower than the player, hunt almost as fast
  }
}

export function wardenTouchesPlayer(wardens, player) {
  return wardens.find((w) => w.x === player.x && w.y === player.y) ?? null;
}

export function stunWarden(warden, now) {
  warden.stunUntil = now + 2600;
  warden.path = [];
  // Step back the way it came so the player can slip away.
  for (const d of DIRS) warden.path.push({ x: warden.x + d.x, y: warden.y + d.y });
  warden.path = warden.path.slice(0, 1);
}
