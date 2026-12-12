// Game state and rules: where the gate, keys and jellyfish sit, what a step
// costs, and when a depth counts as charted.
import { LEVELS, STING_PENALTY_SECONDS, HINT_PENALTY_SECONDS, SAVE_KEY } from './config.js';
import { generateMaze, floorCells, distanceField, findPath, FLOOR } from './maze.js';
import { makeRng, shuffled } from './random.js';

export function createGame(levelIndex, seedText) {
  const level = LEVELS[levelIndex];
  const seed = seedText || ('tidechart-' + level.id);
  const grid = generateMaze(level.cols, level.rows, seed);
  const rng = makeRng(seed + ':placement');
  const start = { x: 1, y: 1 };
  const fromStart = distanceField(grid, start);

  // The coral gate sits in the far corner region: the reachable cell with the
  // longest swim from the start, preferring the bottom-right.
  let gate = start, gateScore = -1;
  for (const cell of floorCells(grid)) {
    const d = fromStart[cell.y][cell.x];
    if (d < 0) continue;
    const score = d + (cell.x + cell.y) * 0.35;
    if (score > gateScore) { gateScore = score; gate = cell; }
  }

  // Keys are spread into dead ends and far pockets, never on the direct route.
  const route = new Set((findPath(grid, start, gate) || []).map(c => c.x + ',' + c.y));
  const pockets = shuffled(rng, floorCells(grid).filter(cell => {
    const d = fromStart[cell.y][cell.x];
    return d >= 8 && !(cell.x === gate.x && cell.y === gate.y) && !route.has(cell.x + ',' + cell.y);
  })).sort((a, b) => fromStart[b.y][b.x] - fromStart[a.y][a.x]);
  const keys = [];
  for (const cell of pockets) {
    if (keys.length >= level.keys) break;
    if (keys.every(k => Math.abs(k.x - cell.x) + Math.abs(k.y - cell.y) >= 7)) {
      keys.push({ x: cell.x, y: cell.y, taken: false });
    }
  }
  while (keys.length < level.keys && pockets.length) {
    const cell = pockets.pop();
    if (!keys.some(k => k.x === cell.x && k.y === cell.y)) keys.push({ x: cell.x, y: cell.y, taken: false });
  }

  // Jellyfish patrol short loops in corridors away from the start.
  const jellies = [];
  const patrolStarts = shuffled(rng, floorCells(grid).filter(c => fromStart[c.y][c.x] >= 10));
  for (const cell of patrolStarts) {
    if (jellies.length >= level.jellies) break;
    if (jellies.some(j => Math.abs(j.x - cell.x) + Math.abs(j.y - cell.y) < 8)) continue;
    if (keys.some(k => k.x === cell.x && k.y === cell.y)) continue;
    jellies.push(makeJelly(grid, cell, rng));
  }

  const par = computePar(grid, start, keys, gate, level);
  return {
    level, levelIndex, seed, grid, start, gate, keys, jellies, par,
    player: { x: start.x, y: start.y, px: start.x, py: start.y, face: 1 },
    queue: [],               // cells still to swim (click-to-move)
    explored: new Set(),     // "x,y" cells the chart has filled in
    steps: 0,
    keysHeld: 0,
    penaltySeconds: 0,
    startedAt: null,         // ms timestamp of the first step
    elapsedMs: 0,            // frozen when paused or finished
    paused: false,
    finished: false,
    hintPath: null,
    hintUntil: 0,
    stingFlashUntil: 0,
    message: '',
    messageUntil: 0,
  };
}

function makeJelly(grid, cell, rng) {
  // Patrol between this cell and a reachable cell 4-7 steps away.
  const dist = distanceField(grid, cell);
  const far = floorCells(grid).filter(c => dist[c.y][c.x] >= 4 && dist[c.y][c.x] <= 7);
  const target = far.length ? far[Math.floor(rng() * far.length)] : cell;
  const there = findPath(grid, cell, target) || [];
  const back = findPath(grid, target, cell) || [];
  return {
    x: cell.x, y: cell.y, px: cell.x, py: cell.y,
    route: [cell, ...there, ...back.slice(0, -1)],
    leg: 0, phase: rng() * Math.PI * 2,
  };
}

// Par: swim the keys in the cheapest order, then the gate, at a brisk pace
// with room for two wrong turns. Never below the level floor.
function computePar(grid, start, keys, gate, level) {
  const spots = [start, ...keys, gate];
  const fields = spots.map(s => distanceField(grid, s));
  const order = keys.map((_, i) => i);
  let best = Infinity;
  const permute = (arr, rest) => {
    if (!rest.length) {
      let total = 0, at = 0;
      for (const i of arr) { total += fields[at][keys[i].y][keys[i].x]; at = i + 1; }
      total += fields[at][gate.y][gate.x];
      best = Math.min(best, total);
      return;
    }
    for (let i = 0; i < rest.length; i++) permute([...arr, rest[i]], rest.filter((_, j) => j !== i));
  };
  permute([], order);
  const swimSeconds = best * 0.42;
  return Math.max(level.parFloor, Math.round(swimSeconds + 18));
}

export function isOpen(game, x, y) {
  return y >= 0 && y < game.grid.length && x >= 0 && x < game.grid[0].length && game.grid[y][x] === FLOOR;
}

export function revealAround(game) {
  // The chart inks a tighter circle than the clear water around the swimmer,
  // so the map genuinely fills in over a run instead of all at once.
  const sight = game.level.sight * 0.68;
  const { x, y } = game.player;
  const r = Math.ceil(sight);
  for (let cy = y - r; cy <= y + r; cy++) {
    for (let cx = x - r; cx <= x + r; cx++) {
      if (cy < 0 || cx < 0 || cy >= game.grid.length || cx >= game.grid[0].length) continue;
      const d = Math.hypot(cx - x, cy - y);
      if (d <= sight) game.explored.add(cx + ',' + cy);
    }
  }
}

export function chartedPercent(game) {
  // Charted share of swimmable water, not of reef stone.
  let floor = 0, seenFloor = 0;
  for (let y = 0; y < game.grid.length; y++) {
    for (let x = 0; x < game.grid[0].length; x++) {
      if (game.grid[y][x] !== FLOOR) continue;
      floor++;
      if (game.explored.has(x + ',' + y)) seenFloor++;
    }
  }
  return floor ? Math.round((seenFloor / floor) * 100) : 0;
}

export function elapsedSeconds(game, now) {
  const base = game.startedAt && !game.paused && !game.finished
    ? game.elapsedMs + (now - game.startedAt)
    : game.elapsedMs;
  return base / 1000 + game.penaltySeconds;
}

// One cell of swimming. Returns an event name for sound and toasts.
export function stepInto(game, x, y, now) {
  if (game.finished || game.paused || !isOpen(game, x, y)) return 'blocked';
  if (!game.startedAt) game.startedAt = now;
  game.player.face = x > game.player.x ? 1 : x < game.player.x ? -1 : game.player.face;
  game.player.x = x;
  game.player.y = y;
  game.steps++;
  revealAround(game);

  const key = game.keys.find(k => !k.taken && k.x === x && k.y === y);
  if (key) {
    key.taken = true;
    game.keysHeld++;
    say(game, game.keysHeld >= game.keys.length
      ? 'All keys held — the coral gate is open!'
      : `Brass key ${game.keysHeld} of ${game.keys.length}`);
    return 'key';
  }
  if (x === game.gate.x && y === game.gate.y) {
    if (game.keysHeld >= game.keys.length) {
      finishRun(game, now);
      return 'win';
    }
    say(game, `The gate needs ${game.keys.length - game.keysHeld} more key${game.keys.length - game.keysHeld === 1 ? '' : 's'}`);
    return 'locked';
  }
  return 'step';
}

export function stingCheck(game, now) {
  if (game.finished || now < game.stingFlashUntil) return false;
  const hit = game.jellies.some(j => j.x === game.player.x && j.y === game.player.y);
  if (!hit) return false;
  game.penaltySeconds += STING_PENALTY_SECONDS;
  game.stingFlashUntil = now + 1400;
  game.queue = [];
  // Pushed back along the way you came: the nearest open cell behind you.
  const back = [[-game.player.face, 0], [0, 1], [0, -1], [game.player.face, 0]]
    .map(([dx, dy]) => ({ x: game.player.x + dx, y: game.player.y + dy }))
    .find(c => isOpen(game, c.x, c.y) && !game.jellies.some(j => j.x === c.x && j.y === c.y));
  if (back) { game.player.x = back.x; game.player.y = back.y; revealAround(game); }
  say(game, `Jellyfish sting! +${STING_PENALTY_SECONDS}s`);
  return true;
}

export function showHint(game, now) {
  if (game.finished) return null;
  const targets = game.keys.filter(k => !k.taken);
  const goal = targets.length
    ? targets.sort((a, b) =>
        (findPath(game.grid, game.player, a) || []).length -
        (findPath(game.grid, game.player, b) || []).length)[0]
    : game.gate;
  const path = findPath(game.grid, game.player, goal);
  if (!path || !path.length) return null;
  game.penaltySeconds += HINT_PENALTY_SECONDS;
  game.hintPath = path;
  game.hintUntil = now + 4200;
  say(game, targets.length ? `Hint trail to the nearest key (+${HINT_PENALTY_SECONDS}s)` : `Hint trail to the gate (+${HINT_PENALTY_SECONDS}s)`);
  return path;
}

function finishRun(game, now) {
  game.finished = true;
  if (game.startedAt) game.elapsedMs += now - game.startedAt;
  game.startedAt = null;
  game.queue = [];
  const seconds = Math.round(elapsedSeconds(game, now));
  const stars = seconds <= game.par ? 3 : seconds <= game.par * 1.5 ? 2 : 1;
  game.result = { seconds, steps: game.steps, stars, charted: chartedPercent(game) };
  if (!game.noSave) saveBest(game.level.id, seconds);
}

export function say(game, text) {
  game.message = text;
  game.messageUntil = performance.now() + 2600;
}

export function loadBests() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'); } catch { return {}; }
}
function saveBest(levelId, seconds) {
  try {
    const bests = loadBests();
    if (!bests[levelId] || seconds < bests[levelId]) {
      bests[levelId] = seconds;
      localStorage.setItem(SAVE_KEY, JSON.stringify(bests));
    }
  } catch { /* private mode: bests simply do not persist */ }
}

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
