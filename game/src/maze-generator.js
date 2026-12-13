// Seeded maze generation: recursive backtracker, then braiding (knocking out
// extra walls) so there are loops to outrun wardens through, not one true path.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) % 100000) / 100000;
  };
}

export const WALL = 1;
export const FLOOR = 0;
export const DIRS = [
  { x: 1, y: 0, name: 'east' },
  { x: -1, y: 0, name: 'west' },
  { x: 0, y: 1, name: 'south' },
  { x: 0, y: -1, name: 'north' },
];

export function generateMaze(size, seed) {
  const rand = makeRng(seed);
  const grid = Array.from({ length: size }, () => new Array(size).fill(WALL));
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = FLOOR;
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ x: cell.x + d.x * 2, y: cell.y + d.y * 2, wx: cell.x + d.x, wy: cell.y + d.y }))
      .filter((c) => c.x > 0 && c.y > 0 && c.x < size - 1 && c.y < size - 1 && grid[c.y][c.x] === WALL);
    if (!options.length) { stack.pop(); continue; }
    const pick = options[Math.floor(rand() * options.length)];
    grid[pick.wy][pick.wx] = FLOOR;
    grid[pick.y][pick.x] = FLOOR;
    stack.push({ x: pick.x, y: pick.y });
  }
  braidLoops(grid, size, rand, Math.floor(size * 0.7)); // generous loops: chases need escape routes
  return { grid, size, seed };
}

// Knock out interior walls that join two corridors, creating escape loops.
function braidLoops(grid, size, rand, count) {
  let opened = 0;
  let guard = 0;
  while (opened < count && guard++ < count * 40) {
    const x = 1 + Math.floor(rand() * (size - 2));
    const y = 1 + Math.floor(rand() * (size - 2));
    if (grid[y][x] !== WALL) continue;
    const horizontal = grid[y][x - 1] === FLOOR && grid[y][x + 1] === FLOOR;
    const vertical = grid[y - 1][x] === FLOOR && grid[y + 1][x] === FLOOR;
    if (horizontal !== vertical) { grid[y][x] = FLOOR; opened++; }
  }
}

export function distancesFrom(grid, size, start) {
  const dist = Array.from({ length: size }, () => new Array(size).fill(-1));
  const queue = [start];
  dist[start.y][start.x] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    for (const d of DIRS) {
      const nx = cell.x + d.x;
      const ny = cell.y + d.y;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      if (grid[ny][nx] === WALL || dist[ny][nx] !== -1) continue;
      dist[ny][nx] = dist[cell.y][cell.x] + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

export function findPath(grid, size, start, goal) {
  const prev = new Map();
  const seen = new Set([start.x + ',' + start.y]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    if (cell.x === goal.x && cell.y === goal.y) break;
    for (const d of DIRS) {
      const nx = cell.x + d.x;
      const ny = cell.y + d.y;
      const key = nx + ',' + ny;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      if (grid[ny][nx] === WALL || seen.has(key)) continue;
      seen.add(key);
      prev.set(key, cell);
      queue.push({ x: nx, y: ny });
    }
  }
  if (!seen.has(goal.x + ',' + goal.y)) return null;
  const path = [];
  let cell = goal;
  while (!(cell.x === start.x && cell.y === start.y)) {
    path.push(cell);
    cell = prev.get(cell.x + ',' + cell.y);
  }
  return path.reverse();
}

function deadEnds(grid, size) {
  const ends = [];
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      if (grid[y][x] === WALL) continue;
      const open = DIRS.filter((d) => grid[y + d.y][x + d.x] === FLOOR).length;
      if (open === 1) ends.push({ x, y });
    }
  }
  return ends;
}

// Place the exit at the farthest reachable cell, the Sun Key in a far dead
// end away from the exit, then gems and thorns in tempting side passages.
export function placeTreasures(maze, level) {
  const { grid, size } = maze;
  const rand = makeRng(maze.seed * 7 + level * 131);
  const start = { x: 1, y: 1 };
  const dist = distancesFrom(grid, size, start);
  let exit = start;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (dist[y][x] > dist[exit.y][exit.x]) exit = { x, y };
    }
  }
  const ends = deadEnds(grid, size)
    .filter((c) => !(c.x === 1 && c.y === 1) && !(c.x === exit.x && c.y === exit.y))
    .sort((a, b) => dist[b.y][b.x] - dist[a.y][a.x]);
  const key = ends[0] ?? { x: size - 2, y: 1 };
  const taken = new Set([start, exit, key].map((c) => c.x + ',' + c.y));
  const shuffledEnds = ends.slice(1).sort(() => rand() - 0.5);
  const gems = [];
  for (const cell of shuffledEnds) {
    if (gems.length >= 4 + level) break;
    if (!taken.has(cell.x + ',' + cell.y)) { gems.push(cell); taken.add(cell.x + ',' + cell.y); }
  }
  const thorns = [];
  let guard = 0;
  while (thorns.length < 3 + level && guard++ < 400) {
    const x = 1 + Math.floor(rand() * (size - 2));
    const y = 1 + Math.floor(rand() * (size - 2));
    const key2 = x + ',' + y;
    if (grid[y][x] === FLOOR && !taken.has(key2) && dist[y][x] > size * 0.6) {
      thorns.push({ x, y });
      taken.add(key2);
    }
  }
  return { start, exit, key, gems, thorns, parMoves: dist[exit.y][exit.x] + dist[key.y][key.x] };
}
