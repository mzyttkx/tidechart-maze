// Tidechart entry point: wires the state, renderer, input and HUD together
// and runs the swim loop (smooth cell-to-cell gliding, jellyfish patrols).
import { LEVELS, MOVE_MS, JELLY_STEP_MS } from './config.js';
import {
  createGame, stepInto, stingCheck, showHint, revealAround,
  chartedPercent, elapsedSeconds, formatClock, loadBests, say,
} from './state.js';
import { findPath } from './maze.js';
import { drawBoard, drawMinimap, boardGeometry } from './render.js';
import { bindInput, bindBoardClick } from './input.js';
import { sfx, setSoundEnabled, soundEnabled } from './audio.js';
import { stageShot, SHOT_LEVELS } from './shots.js';

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const shotParam = params.get('shot');

const board = document.getElementById('board');
const boardCtx = board.getContext('2d');
const minimap = document.getElementById('minimap');
const minimapCtx = minimap.getContext('2d');
const el = id => document.getElementById(id);

let levelIndex = Math.min(LEVELS.length - 1, Math.max(0, Number(params.get('level') || 0) || 0));
if (shotParam && shotParam in SHOT_LEVELS) levelIndex = SHOT_LEVELS[shotParam];
let game = createGame(levelIndex, seedParam ? `tidechart-${seedParam}-${LEVELS[levelIndex].id}` : undefined);
revealAround(game);
if (shotParam) stageShot(game, shotParam, performance.now());

let moveCooldownUntil = 0;
let jellyNextAt = performance.now() + JELLY_STEP_MS;
let toastShown = '';

function startLevel(index) {
  levelIndex = index;
  game = createGame(index, seedParam ? `tidechart-${seedParam}-${LEVELS[index].id}` : undefined);
  revealAround(game);
  el('overlay').hidden = true;
  refreshDepthList();
}

function refreshDepthList() {
  const bests = loadBests();
  el('depth-list').innerHTML = LEVELS.map((level, i) => {
    const cls = i === levelIndex ? 'active' : bests[level.id] ? 'done' : '';
    const meta = bests[level.id] ? 'best ' + formatClock(bests[level.id]) : `${level.cols}×${level.rows} · ${level.keys} keys`;
    return `<li class="${cls}"><span>${i + 1}. ${level.short}</span><span class="depth-meta">${meta}</span></li>`;
  }).join('');
}

function tryStep(dx, dy, now) {
  if (now < moveCooldownUntil || game.finished || game.paused) return;
  const event = stepInto(game, game.player.x + dx, game.player.y + dy, now);
  if (event === 'blocked') { sfx.bump(); return; }
  moveCooldownUntil = now + MOVE_MS;
  if (event === 'key') sfx.key();
  else if (event === 'locked') sfx.locked();
  else if (event === 'win') { sfx.win(); showOverlay(); }
  else sfx.step();
  if (stingCheck(game, now)) sfx.sting();
}

function queueRoute(cell) {
  if (game.finished || game.paused) return;
  if (!game.explored.has(cell.x + ',' + cell.y)) {
    say(game, 'That water is uncharted — swim closer first');
    return;
  }
  const path = findPath(game.grid, game.player, cell);
  if (path && path.length) game.queue = path;
}

function showOverlay() {
  const r = game.result;
  const last = levelIndex >= LEVELS.length - 1;
  el('overlay-kicker').textContent = last ? 'ALL DEPTHS CHARTED' : 'LEVEL CLEAR';
  el('overlay-title').textContent = last ? 'You charted the drowned maze' : 'The tide lets you pass';
  el('overlay-stars').textContent = '★★★'.slice(0, r.stars) + '☆☆☆'.slice(0, 3 - r.stars);
  el('overlay-detail').innerHTML =
    `${game.level.name}<br>Time <strong>${formatClock(r.seconds)}</strong> (par ${formatClock(game.par)}) · ` +
    `${r.steps} steps · ${r.charted}% charted`;
  el('btn-next').textContent = last ? 'Back to Depth I' : 'Next depth';
  el('overlay').hidden = false;
  refreshDepthList();
}

function togglePause() {
  if (game.finished) return;
  const now = performance.now();
  if (game.paused) {
    game.paused = false;
    if (game.startedAt !== null || game.steps > 0) game.startedAt = now;
  } else {
    game.paused = true;
    if (game.startedAt) game.elapsedMs += now - game.startedAt;
    game.startedAt = null;
  }
  el('btn-pause').textContent = game.paused ? 'Resume' : 'Pause';
}

bindInput({
  onDirection: ([dx, dy]) => { game.queue = []; tryStep(dx, dy, performance.now()); },
  onHeld: ([dx, dy]) => { if (!game.queue.length) tryStep(dx, dy, performance.now()); },
  onHint: () => { if (showHint(game, performance.now())) sfx.hint(); },
  onPause: togglePause,
  onRestart: () => startLevel(levelIndex),
  onConfirm: () => { if (game.finished) startLevel((levelIndex + 1) % LEVELS.length); },
});
bindBoardClick(board, (x, y) => {
  const g = boardGeometry(board, game);
  const cx = Math.floor((x - g.ox) / g.cell);
  const cy = Math.floor((y - g.oy) / g.cell);
  return cx >= 0 && cy >= 0 && cx < g.cols && cy < g.rows ? { x: cx, y: cy } : null;
}, queueRoute);

el('btn-hint').addEventListener('click', () => { if (showHint(game, performance.now())) sfx.hint(); });
el('btn-pause').addEventListener('click', togglePause);
el('btn-restart').addEventListener('click', () => startLevel(levelIndex));
el('btn-sound').addEventListener('click', event => {
  setSoundEnabled(!soundEnabled());
  event.currentTarget.textContent = soundEnabled() ? 'Sound on' : 'Sound off';
});
el('btn-next').addEventListener('click', () => startLevel((levelIndex + 1) % LEVELS.length));
el('btn-again').addEventListener('click', () => startLevel(levelIndex));

function updateHud(now) {
  el('level-name').textContent = game.level.name;
  el('hud-time').textContent = formatClock(elapsedSeconds(game, now));
  el('hud-par').textContent = 'par ' + formatClock(game.par);
  el('hud-steps').textContent = String(game.steps);
  const best = loadBests()[game.level.id];
  el('hud-best').textContent = best ? 'best ' + formatClock(best) : 'best —';
  el('hud-keys').textContent = `${game.keysHeld} / ${game.keys.length}`;
  el('hud-charted').textContent = chartedPercent(game) + '%';
  el('objective-text').textContent = game.finished
    ? 'Depth charted. The next tide is waiting.'
    : game.keysHeld >= game.keys.length
      ? 'The coral gate is open — swim through the EXIT.'
      : `Find ${game.keys.length} brass keys, then reach the coral gate.`;
  const toast = el('toast');
  if (game.message && now < game.messageUntil) {
    if (toastShown !== game.message) { toast.textContent = game.message; toastShown = game.message; }
    toast.hidden = false;
  } else {
    toast.hidden = true;
    toastShown = '';
  }
}

function frame(now) {
  // Click-to-move queue, one cell per MOVE_MS.
  if (game.queue.length && now >= moveCooldownUntil && !game.paused && !game.finished) {
    const next = game.queue[0];
    const dx = next.x - game.player.x, dy = next.y - game.player.y;
    if (Math.abs(dx) + Math.abs(dy) === 1) {
      game.queue.shift();
      tryStep(dx, dy, now);
    } else {
      game.queue = findPath(game.grid, game.player, game.queue[game.queue.length - 1]) || [];
    }
  }
  // Jellyfish drift along their patrol loops.
  if (!game.paused && !game.finished && now >= jellyNextAt) {
    jellyNextAt = now + JELLY_STEP_MS;
    for (const jelly of game.jellies) {
      jelly.leg = (jelly.leg + 1) % jelly.route.length;
      jelly.x = jelly.route[jelly.leg].x;
      jelly.y = jelly.route[jelly.leg].y;
    }
    if (stingCheck(game, now)) sfx.sting();
  }
  // Smooth gliding toward the logical cells.
  const glide = 0.32;
  game.player.px += (game.player.x - game.player.px) * glide;
  game.player.py += (game.player.y - game.player.py) * glide;
  for (const jelly of game.jellies) {
    jelly.px += (jelly.x - jelly.px) * 0.08;
    jelly.py += (jelly.y - jelly.py) * 0.08;
  }
  drawBoard(boardCtx, board, game, now);
  drawMinimap(minimapCtx, minimap, game);
  updateHud(now);
  requestAnimationFrame(frame);
}

refreshDepthList();
if (shotParam === 'win') showOverlay();
requestAnimationFrame(frame);
