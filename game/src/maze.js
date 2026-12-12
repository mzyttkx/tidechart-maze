// Maze generation: recursive-backtracker carving, then a few walls knocked
// through so the chart has loops worth choosing between (a perfect maze has
// exactly one route; Tidechart wants wrong turns that cost time).
import { makeRng, shuffled } from './random.js';

export const WALL = 1;
export const FLOOR = 0;

export function generateMaze(cols, rows, seedText) {
  const rng = makeRng(seedText);
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(WALL));
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = FLOOR;
  const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = shuffled(rng, dirs)
      .map(([dx, dy]) => ({ x: cur.x + dx, y: cur.y + dy, wx: cur.x + dx / 2, wy: cur.y + dy / 2 }))
      .filter(p => p.x > 0 && p.y > 0 && p.x < cols - 1 && p.y < rows - 1 && grid[p.y][p.x] === WALL);
    if (!options.length) { stack.pop(); continue; }
    const next = options[0];
    grid[next.wy][next.wx] = FLOOR;
    grid[next.y][next.x] = FLOOR;
    stack.push({ x: next.x, y: next.y });
  }
  // Knock through extra walls to create loops and shortcuts.
  const loops = Math.floor((cols * rows) / 55);
  for (let i = 0; i < loops; i++) {
    const x = 1 + Math.floor(rng() * (cols - 2));
    const y = 1 + Math.floor(rng() * (rows - 2));
    if (grid[y][x] !== WALL) continue;
    const horizontal = grid[y][x - 1] === FLOOR && grid[y][x + 1] === FLOOR;
    const vertical = grid[y - 1][x] === FLOOR && grid[y + 1][x] === FLOOR;
    if (horizontal !== vertical) grid[y][x] = FLOOR;
  }
  return grid;
}

export function floorCells(grid) {
  const cells = [];
  for (let y = 0; y < grid.length; y++)
    for (let x = 0; x < grid[0].length; x++)
      if (grid[y][x] === FLOOR) cells.push({ x, y });
  return cells;
}

// Breadth-first distances from one cell; -1 where unreachable.
export function distanceField(grid, from) {
  const rows = grid.length, cols = grid[0].length;
  const dist = Array.from({ length: rows }, () => new Array(cols).fill(-1));
  const queue = [from];
  dist[from.y][from.x] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
      if (grid[y][x] === WALL || dist[y][x] !== -1) continue;
      dist[y][x] = dist[cur.y][cur.x] + 1;
      queue.push({ x, y });
    }
  }
  return dist;
}

// Shortest path as a list of cells (excluding the start, including the goal),
// or null when the goal cannot be reached.
export function findPath(grid, from, to) {
  if (from.x === to.x && from.y === to.y) return [];
  const rows = grid.length, cols = grid[0].length;
  const prev = new Map();
  const seen = new Set([from.x + ',' + from.y]);
  const queue = [from];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      const key = x + ',' + y;
      if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
      if (grid[y][x] === WALL || seen.has(key)) continue;
      seen.add(key);
      prev.set(key, cur);
      if (x === to.x && y === to.y) {
        const path = [{ x, y }];
        let step = cur;
        while (!(step.x === from.x && step.y === from.y)) {
          path.unshift(step);
          step = prev.get(step.x + ',' + step.y);
        }
        return path;
      }
      queue.push({ x, y });
    }
  }
  return null;
}
