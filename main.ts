// Gilded Tide — Card Duel entry packager.
// Copies game/ and screenshots/ into the output directory and writes
// dossier.json with the official make.fun kit. Node standard library only.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || join(root, 'out');

mkdirSync(out, { recursive: true });
for (const dir of ['game', 'screenshots']) {
  const src = join(root, dir);
  if (!existsSync(src)) throw new Error('missing required directory: ' + dir);
  cpSync(src, join(out, dir), { recursive: true });
}

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log('Gilded Tide dossier written to ' + join(out, 'dossier.json'));
console.log('Entry: game/index.html (offline) + screenshots/ (4 renders)');
