// main.ts — hand-in program: copies game/ and screenshots/ to the output
// directory and writes dossier.json with the kit's buildDossier library.
// Runs on Node 22 standard library only; deterministic byte-for-byte.

import { cpSync, mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const gameDir = join(root, 'game');
const shotsDir = join(root, 'screenshots');
if (!existsSync(join(gameDir, 'index.html'))) {
  throw new Error('game/index.html is missing');
}
if (!existsSync(shotsDir)) {
  throw new Error('screenshots/ is missing');
}

mkdirSync(out, { recursive: true });
for (const name of ['game', 'screenshots', 'dossier.json']) {
  rmSync(join(out, name), { recursive: true, force: true });
}
cpSync(gameDir, join(out, 'game'), { recursive: true });
cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

// The dossier text is capped at 163,840 UTF-8 bytes (160 KiB) by the rules;
// buildDossier reads game/ and screenshots/ under the repository root and
// returns the exact dossier.json bytes.
const dossier = buildDossier(root, { text_max_bytes: 163840 });
writeFileSync(join(out, 'dossier.json'), dossier);
console.log('wrote game/, screenshots/ and dossier.json to ' + out);
