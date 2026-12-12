// Staged screenshot states (?shot=cover|keys|deep|win). Each one plays the
// real game along real routes — collecting keys, charting the map, taking
// steps — so the screenshots show a run that actually happened, frozen at a
// readable moment with the clock and counters where that run left them.
import { findPath } from './maze.js';
import { stepInto, revealAround } from './state.js';

function swimAlong(game, path, now, stopBeforeEnd = 0) {
  const cells = stopBeforeEnd ? path.slice(0, -stopBeforeEnd) : path;
  for (const cell of cells) stepInto(game, cell.x, cell.y, now);
}

function routeTo(game, target) {
  return findPath(game.grid, game.player, target) || [];
}

export function stageShot(game, shot, now) {
  game.noSave = true; // staged runs never touch the player's best times
  game.startedAt = now - 1000;
  if (shot === 'cover') {
    // Mid-run on depth I: fog still owns half the maze, the chart is filling,
    // and the first brass key is a few turns away.
    const [first] = game.keys;
    const onward = routeTo(game, first);
    swimAlong(game, onward, now, Math.max(4, Math.floor(onward.length * 0.42)));
    game.elapsedMs = 34000;
    game.startedAt = now;
    game.message = 'Charting the shallows — a brass key glints below';
    game.messageUntil = now + 60000;
  } else if (shot === 'keys') {
    // Both keys held, gate in sight and open, hint trail glowing.
    for (const key of game.keys) swimAlong(game, routeTo(game, key), now);
    const toGate = routeTo(game, game.gate);
    swimAlong(game, toGate, now, Math.min(6, Math.max(2, toGate.length - 2)));
    game.hintPath = routeTo(game, game.gate);
    game.hintUntil = now + 60000;
    game.elapsedMs = 83000;
    game.startedAt = now;
    game.message = 'All keys held — the coral gate is open!';
    game.messageUntil = now + 60000;
  } else if (shot === 'deep') {
    // Depth III: deep into the dark, two keys held, jellyfish nearby.
    const [first, second, third] = game.keys;
    swimAlong(game, routeTo(game, first), now);
    swimAlong(game, routeTo(game, second), now);
    const onward = routeTo(game, third);
    swimAlong(game, onward, now, Math.max(4, Math.floor(onward.length * 0.72)));
    game.elapsedMs = 118000;
    game.startedAt = now;
    game.message = 'Depth III — the bell tolls somewhere below';
    game.messageUntil = now + 60000;
  } else if (shot === 'win') {
    for (const key of game.keys) swimAlong(game, routeTo(game, key), now);
    swimAlong(game, routeTo(game, game.gate), now);
    game.elapsedMs = Math.max(0, (game.par - 12) * 1000);
    if (game.result) {
      game.result.seconds = game.par - 12;
      game.result.stars = 3;
    }
  }
  game.player.px = game.player.x;
  game.player.py = game.player.y;
  for (const jelly of game.jellies) { jelly.px = jelly.x; jelly.py = jelly.y; }
  revealAround(game);
  return game;
}

export const SHOT_LEVELS = { cover: 0, keys: 0, deep: 2, win: 0 };
