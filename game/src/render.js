// Canvas rendering: reef-stone walls, sand channels, fog of war, and the
// little brass-helmeted cartographer. Everything is drawn from primitives so
// the game ships as plain files with no assets to load.
import { WALL } from './maze.js';

export function boardGeometry(canvas, game) {
  const cols = game.grid[0].length, rows = game.grid.length;
  const cell = Math.floor(Math.min(canvas.width / cols, canvas.height / rows));
  return {
    cell,
    ox: Math.floor((canvas.width - cell * cols) / 2),
    oy: Math.floor((canvas.height - cell * rows) / 2),
    cols, rows,
  };
}

function cellHash(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >> 13), 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBoard(ctx, canvas, game, now) {
  const pal = game.level.palette;
  const g = boardGeometry(canvas, game);
  const { cell, ox, oy } = g;

  // Water backdrop with a slow diagonal shimmer.
  const water = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  water.addColorStop(0, pal.water);
  water.addColorStop(1, pal.waterDeep);
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = '#ffffff';
  for (let i = -6; i < 22; i++) {
    const drift = (now / 90 + i * 67) % (canvas.width + 240) - 120;
    ctx.beginPath();
    ctx.ellipse(drift, (i * 53) % canvas.height, 90, 7, -0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const seen = (x, y) => game.explored.has(x + ',' + y);
  const nearPlayer = (x, y) =>
    Math.hypot(x - game.player.px, y - game.player.py) <= game.level.sight + 0.4;

  // Sand channels first, then reef walls standing proud of them.
  for (let y = 0; y < g.rows; y++) {
    for (let x = 0; x < g.cols; x++) {
      if (game.grid[y][x] === WALL || !seen(x, y)) continue;
      const px = ox + x * cell, py = oy + y * cell;
      ctx.fillStyle = pal.sand;
      ctx.fillRect(px, py, cell, cell);
      const speck = cellHash(x, y);
      ctx.fillStyle = pal.sandEdge;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(px + cell * (0.25 + speck * 0.5), py + cell * (0.3 + ((speck * 7) % 0.4)), Math.max(1.4, cell * 0.05), 0, Math.PI * 2);
      ctx.arc(px + cell * (0.7 - speck * 0.35), py + cell * 0.72, Math.max(1.1, cell * 0.04), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  for (let y = 0; y < g.rows; y++) {
    for (let x = 0; x < g.cols; x++) {
      if (game.grid[y][x] !== WALL || !seen(x, y)) continue;
      drawReef(ctx, ox + x * cell, oy + y * cell, cell, pal, cellHash(x * 3 + 1, y * 5 + 2));
    }
  }

  // Start buoy.
  if (seen(game.start.x, game.start.y)) {
    const cx = ox + (game.start.x + 0.5) * cell, cy = oy + (game.start.y + 0.5) * cell;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawGate(ctx, game, g, now);
  for (const key of game.keys) if (!key.taken && seen(key.x, key.y)) drawKey(ctx, key, g, now);

  for (const jelly of game.jellies) {
    if (seen(Math.round(jelly.px), Math.round(jelly.py))) drawJelly(ctx, jelly, g, now);
  }
  drawCartographer(ctx, game, g, now);

  // Fog: charted cells stay dimly readable, uncharted stay dark, and a soft
  // lantern of clear water follows the swimmer.
  for (let y = 0; y < g.rows; y++) {
    for (let x = 0; x < g.cols; x++) {
      if (nearPlayer(x, y)) continue;
      ctx.fillStyle = seen(x, y) ? pal.seenFog : pal.fog;
      ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
    }
  }
  const px = ox + (game.player.px + 0.5) * cell;
  const py = oy + (game.player.py + 0.5) * cell;
  const glow = ctx.createRadialGradient(px, py, cell * 0.4, px, py, cell * (game.level.sight + 0.6));
  glow.addColorStop(0, 'rgba(255, 236, 170, 0.20)');
  glow.addColorStop(0.75, 'rgba(255, 236, 170, 0.05)');
  glow.addColorStop(1, 'rgba(255, 236, 170, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Hint trail drawn over the fog: a dotted current to follow.
  if (game.hintPath && now < game.hintUntil) {
    ctx.save();
    ctx.fillStyle = '#ffe9a8';
    game.hintPath.forEach((c, i) => {
      const pulse = 0.55 + 0.45 * Math.sin(now / 160 - i * 0.7);
      ctx.globalAlpha = Math.max(0.25, pulse);
      ctx.beginPath();
      ctx.arc(ox + (c.x + 0.5) * cell, oy + (c.y + 0.5) * cell, cell * 0.13, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  if (now < game.stingFlashUntil) {
    ctx.fillStyle = 'rgba(244, 114, 182, 0.20)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  if (game.paused && !game.finished) {
    ctx.fillStyle = 'rgba(4, 26, 34, 0.55)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px "Avenir Next", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', canvas.width / 2, canvas.height / 2);
    ctx.font = '500 18px "Avenir Next", system-ui, sans-serif';
    ctx.fillText('Press P to keep charting', canvas.width / 2, canvas.height / 2 + 34);
  }
}

function drawReef(ctx, px, py, cell, pal, hash) {
  const pad = Math.max(1, cell * 0.045);
  ctx.fillStyle = pal.reefDark;
  roundedRect(ctx, px + pad, py + pad + cell * 0.09, cell - pad * 2, cell - pad * 2, cell * 0.24);
  ctx.fill();
  const top = ctx.createLinearGradient(px, py, px, py + cell);
  top.addColorStop(0, pal.reefTop);
  top.addColorStop(1, pal.reef);
  ctx.fillStyle = top;
  roundedRect(ctx, px + pad, py + pad, cell - pad * 2, cell - pad * 2, cell * 0.24);
  ctx.fill();
  // Coral freckles and a kelp tuft, placed by hash so walls differ.
  ctx.fillStyle = 'rgba(255, 122, 89, 0.75)';
  ctx.beginPath();
  ctx.arc(px + cell * (0.24 + hash * 0.5), py + cell * (0.3 + ((hash * 11) % 0.35)), cell * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(62, 207, 142, 0.8)';
  ctx.lineWidth = Math.max(1.6, cell * 0.05);
  ctx.lineCap = 'round';
  const kx = px + cell * (0.68 - hash * 0.3);
  ctx.beginPath();
  ctx.moveTo(kx, py + cell * 0.82);
  ctx.quadraticCurveTo(kx + cell * 0.1, py + cell * 0.55, kx - cell * 0.04, py + cell * 0.34);
  ctx.stroke();
}

function drawGate(ctx, game, g, now) {
  const { cell, ox, oy } = g;
  if (!game.explored.has(game.gate.x + ',' + game.gate.y)) return;
  const cx = ox + (game.gate.x + 0.5) * cell;
  const cy = oy + (game.gate.y + 0.5) * cell;
  const open = game.keysHeld >= game.keys.length;
  const pulse = 1 + Math.sin(now / 280) * 0.06;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(pulse, pulse);
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, cell * 0.95);
  halo.addColorStop(0, open ? 'rgba(62, 207, 142, 0.5)' : 'rgba(255, 122, 89, 0.45)');
  halo.addColorStop(1, 'rgba(255, 122, 89, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, cell * 0.95, 0, Math.PI * 2);
  ctx.fill();
  // Coral arch.
  ctx.strokeStyle = open ? '#3ecf8e' : '#ff7a59';
  ctx.lineWidth = cell * 0.16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, cell * 0.34, cell * 0.34, Math.PI, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-cell * 0.34, cell * 0.34);
  ctx.lineTo(-cell * 0.34, cell * 0.46);
  ctx.moveTo(cell * 0.34, cell * 0.34);
  ctx.lineTo(cell * 0.34, cell * 0.46);
  ctx.stroke();
  // Lock or open pearl.
  ctx.fillStyle = open ? '#eafff3' : '#ffc857';
  ctx.beginPath();
  ctx.arc(0, cell * 0.08, cell * 0.13, 0, Math.PI * 2);
  ctx.fill();
  if (!open) {
    ctx.fillStyle = '#7a4d00';
    ctx.beginPath();
    ctx.arc(0, cell * 0.05, cell * 0.045, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-cell * 0.025, cell * 0.05, cell * 0.05, cell * 0.1);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.max(10, cell * 0.3)}px "Avenir Next", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(open ? 'EXIT' : 'GATE', 0, -cell * 0.52);
  ctx.restore();
}

function drawKey(ctx, key, g, now) {
  const { cell, ox, oy } = g;
  const cx = ox + (key.x + 0.5) * cell;
  const cy = oy + (key.y + 0.5) * cell + Math.sin(now / 320 + key.x) * cell * 0.05;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.6);
  const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, cell * 0.55);
  halo.addColorStop(0, 'rgba(255, 200, 87, 0.55)');
  halo.addColorStop(1, 'rgba(255, 200, 87, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, cell * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffc857';
  ctx.lineWidth = cell * 0.11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-cell * 0.14, 0, cell * 0.15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(cell * 0.34, 0);
  ctx.moveTo(cell * 0.24, 0);
  ctx.lineTo(cell * 0.24, cell * 0.14);
  ctx.moveTo(cell * 0.34, 0);
  ctx.lineTo(cell * 0.34, cell * 0.17);
  ctx.stroke();
  ctx.restore();
}

function drawJelly(ctx, jelly, g, now) {
  const { cell, ox, oy } = g;
  const cx = ox + (jelly.px + 0.5) * cell;
  const bob = Math.sin(now / 420 + jelly.phase) * cell * 0.06;
  const cy = oy + (jelly.py + 0.5) * cell + bob;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(244, 154, 193, 0.85)';
  ctx.lineWidth = Math.max(1.6, cell * 0.05);
  ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    const sway = Math.sin(now / 300 + jelly.phase + i) * cell * 0.07;
    ctx.beginPath();
    ctx.moveTo(i * cell * 0.11, cell * 0.08);
    ctx.quadraticCurveTo(i * cell * 0.11 + sway, cell * 0.26, i * cell * 0.11 - sway, cell * 0.44);
    ctx.stroke();
  }
  const bell = ctx.createLinearGradient(0, -cell * 0.34, 0, cell * 0.14);
  bell.addColorStop(0, '#ffd3e8');
  bell.addColorStop(1, '#f472b6');
  ctx.fillStyle = bell;
  ctx.beginPath();
  ctx.arc(0, cell * 0.1, cell * 0.3, Math.PI, 0);
  ctx.quadraticCurveTo(cell * 0.18, cell * 0.2, 0, cell * 0.14);
  ctx.quadraticCurveTo(-cell * 0.18, cell * 0.2, -cell * 0.3, cell * 0.1);
  ctx.fill();
  ctx.fillStyle = '#7c1d4e';
  ctx.beginPath();
  ctx.arc(-cell * 0.11, -cell * 0.06, cell * 0.04, 0, Math.PI * 2);
  ctx.arc(cell * 0.11, -cell * 0.06, cell * 0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCartographer(ctx, game, g, now) {
  const { cell, ox, oy } = g;
  const cx = ox + (game.player.px + 0.5) * cell;
  const bob = Math.sin(now / 260) * cell * 0.035;
  const cy = oy + (game.player.py + 0.5) * cell + bob;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(game.player.face, 1);
  // Shadow on the sand.
  ctx.fillStyle = 'rgba(6, 34, 43, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, cell * 0.42, cell * 0.3, cell * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  // Scarf trailing behind.
  ctx.strokeStyle = '#ff7a59';
  ctx.lineWidth = cell * 0.13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-cell * 0.18, -cell * 0.08);
  ctx.quadraticCurveTo(-cell * 0.48, -cell * 0.16 + Math.sin(now / 200) * cell * 0.05, -cell * 0.58, cell * 0.06);
  ctx.stroke();
  // Body in a teal diving suit.
  ctx.fillStyle = '#0e7490';
  roundedRect(ctx, -cell * 0.2, -cell * 0.05, cell * 0.4, cell * 0.46, cell * 0.16);
  ctx.fill();
  ctx.fillStyle = '#ffc857';
  ctx.fillRect(-cell * 0.2, cell * 0.16, cell * 0.4, cell * 0.07);
  // Flippers kicking.
  const kick = Math.sin(now / 130) * cell * 0.07;
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.ellipse(-cell * 0.12, cell * 0.46 + kick, cell * 0.15, cell * 0.06, 0.5, 0, Math.PI * 2);
  ctx.ellipse(cell * 0.14, cell * 0.46 - kick, cell * 0.15, cell * 0.06, -0.5, 0, Math.PI * 2);
  ctx.fill();
  // Brass helmet with a glass porthole.
  const helmet = ctx.createRadialGradient(-cell * 0.1, -cell * 0.34, cell * 0.05, 0, -cell * 0.24, cell * 0.34);
  helmet.addColorStop(0, '#ffe9a8');
  helmet.addColorStop(0.6, '#ffc857');
  helmet.addColorStop(1, '#c98a1b');
  ctx.fillStyle = helmet;
  ctx.beginPath();
  ctx.arc(0, -cell * 0.24, cell * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#bfe9f5';
  ctx.beginPath();
  ctx.arc(cell * 0.06, -cell * 0.24, cell * 0.185, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a5a00';
  ctx.lineWidth = cell * 0.045;
  ctx.stroke();
  // Face in the porthole.
  ctx.fillStyle = '#5b3a1e';
  ctx.beginPath();
  ctx.arc(cell * 0.12, -cell * 0.28, cell * 0.035, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5b3a1e';
  ctx.lineWidth = cell * 0.035;
  ctx.beginPath();
  ctx.arc(cell * 0.1, -cell * 0.18, cell * 0.07, 0.15 * Math.PI, 0.75 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.beginPath();
  ctx.ellipse(-cell * 0.05, -cell * 0.36, cell * 0.07, cell * 0.035, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// The keeper's chart: only charted cells are inked, so the map visibly fills.
export function drawMinimap(ctx, canvas, game) {
  const cols = game.grid[0].length, rows = game.grid.length;
  const cell = Math.min(canvas.width / cols, canvas.height / rows);
  const ox = (canvas.width - cell * cols) / 2;
  const oy = (canvas.height - cell * rows) / 2;
  ctx.fillStyle = '#06222b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Parchment wash behind the inked region.
  ctx.fillStyle = 'rgba(242, 212, 146, 0.08)';
  ctx.fillRect(ox, oy, cell * cols, cell * rows);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!game.explored.has(x + ',' + y)) continue;
      ctx.fillStyle = game.grid[y][x] === WALL ? '#1d7a6b' : '#f2d492';
      ctx.fillRect(ox + x * cell + 0.5, oy + y * cell + 0.5, cell - 1, cell - 1);
    }
  }
  const mark = (cx, cy, color, r, square = false) => {
    ctx.fillStyle = color;
    if (square) ctx.fillRect(ox + (cx + 0.5) * cell - r, oy + (cy + 0.5) * cell - r, r * 2, r * 2);
    else { ctx.beginPath(); ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, Math.PI * 2); ctx.fill(); }
  };
  for (const key of game.keys) {
    if (!key.taken && game.explored.has(key.x + ',' + key.y)) mark(key.x, key.y, '#ffc857', Math.max(3, cell * 0.34));
  }
  if (game.explored.has(game.gate.x + ',' + game.gate.y)) {
    mark(game.gate.x, game.gate.y, game.keysHeld >= game.keys.length ? '#3ecf8e' : '#ff7a59', Math.max(3.4, cell * 0.38), true);
  }
  for (const jelly of game.jellies) {
    if (game.explored.has(jelly.x + ',' + jelly.y)) mark(jelly.x, jelly.y, '#f49ac1', Math.max(2.6, cell * 0.28));
  }
  mark(game.player.x, game.player.y, '#ffffff', Math.max(3.6, cell * 0.4));
  ctx.strokeStyle = '#ff7a59';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ox + (game.player.x + 0.5) * cell, oy + (game.player.y + 0.5) * cell, Math.max(5, cell * 0.55), 0, Math.PI * 2);
  ctx.stroke();
}
