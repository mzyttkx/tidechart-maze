// Tidechart — make.fun "Make the best maze game" entry (Node 22, stdlib only).
// The game is the static site in game/ (index.html, one stylesheet, ES modules;
// no libraries, no network requests). This program hands the entry in: it copies
// game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json with the vendored make.fun library, unchanged.
//
// Play it locally with `node serve.ts` (http://localhost:8080). Outside the
// grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
// Mirror the entry exactly: clear any previous copy first so a local rerun into
// the same output directory can never leave stale game files or screenshots.
rmSync(join(out, 'game'), { recursive: true, force: true });
rmSync(join(out, 'screenshots'), { recursive: true, force: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the dossier bytes; the rest
// refuse an entry the scorer would refuse (over 4 screenshots, one over 256 KiB,
// over 993 entries in game/, over 48 MiB of game files, a path over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Fail loudly here, where the maker can read it, rather than at the gate:
// the judge needs 3-4 screenshots and each must fit the 256 KiB cap.
const shots = readdirSync(join(out, 'screenshots')).filter(name => !name.startsWith('.'));
if (shots.length < 3 || shots.length > 4) {
  console.error(`screenshots/ holds ${shots.length} images; the gate wants 3 or 4`);
  process.exit(1);
}
for (const name of shots) {
  const bytes = statSync(join(out, 'screenshots', name)).size;
  if (bytes > 262144) {
    console.error(`screenshots/${name} is ${bytes} bytes, over the 256 KiB cap`);
    process.exit(1);
  }
}

try {
  const dossier = buildDossier(out, caps);
  if (Buffer.byteLength(dossier, 'utf8') > DOSSIER_MAX_BYTES) {
    console.error(`dossier.json would be ${Buffer.byteLength(dossier, 'utf8')} bytes, over the ${DOSSIER_MAX_BYTES} cap`);
    process.exit(1);
  }
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log('Tidechart handed in: game/, screenshots/ and dossier.json written to', out);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('buildDossier refused this entry:', err.message);
    process.exit(1);
  }
  throw err;
}
