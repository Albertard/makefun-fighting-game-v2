// Rooftop Rumble — hand-in program.
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json with the kit's buildDossier, using the
// scorer's own caps so this program fails exactly where the scorer would.
// Run: MAKEFUN_OUTPUT_DIR=out node main.ts   (outside the grader,
// MAKEFUN_OUTPUT_DIR stands in for /output).

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

// The caps the bounty scores with (competition.yaml, gate section).
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
const DOSSIER_MAX_BYTES = 1572864; // 1.5 MiB

const repoRoot = resolve(import.meta.dirname);
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || 'out');

function fail(message) {
  throw new Error(`main.ts: ${message}`);
}

function copyTree(name) {
  const from = join(repoRoot, name);
  const to = join(outDir, name);
  if (!existsSync(from)) fail(`missing ${name}/ in the repository`);
  if (lstatSync(from).isSymbolicLink()) fail(`${name}/ is a symlink`);
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true, dereference: false });
}

// The game must be plain files only — no symlinks anywhere under game/.
function assertNoSymlinks(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isSymbolicLink()) fail(`symlink found: ${path}`);
    if (entry.isDirectory()) assertNoSymlinks(path);
  }
}

mkdirSync(outDir, { recursive: true });
copyTree('game');
copyTree('screenshots');
assertNoSymlinks(join(outDir, 'game'));

const dossier = buildDossier(outDir, CAPS);
if (dossier.length > DOSSIER_MAX_BYTES) {
  fail(`dossier.json is ${dossier.length} bytes, over the 1.5 MiB cap`);
}
writeFileSync(join(outDir, 'dossier.json'), dossier);

const gameFiles = readdirSync(join(outDir, 'game'), { recursive: true });
const shotFiles = readdirSync(join(outDir, 'screenshots'));
console.log(`handed in: ${gameFiles.length} game entries, ${shotFiles.length} screenshots`);
console.log(`dossier.json: ${dossier.length} bytes`);
console.log(`output: ${outDir}`);
