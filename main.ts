// Tallyhouse hand-in program (Node 22, standard library only).
//
// The entry itself is the static site under app/: plain HTML, CSS and ES
// modules that a browser opens straight from app/index.html, with every
// figure computed on the visitor's own machine and nothing fetched from
// the network. This program is only the courier. It copies app/ and
// screenshots/ into the output directory and writes dossier.json there
// with buildDossier from the vendored make.fun library, exactly as the
// scorer will rebuild it, so the two dossiers agree byte for byte.
// vendor/makefun-frontend.ts must stay untouched for that to hold.
//
// Run it the way the grader does, or locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// MAKEFUN_OUTPUT_DIR stands in for /output outside the grader.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const repoDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoDir, 'app'), join(outputDir, 'app'), { recursive: true });

const shotsDir = join(outputDir, 'screenshots');
mkdirSync(shotsDir, { recursive: true });
if (existsSync(join(repoDir, 'screenshots'))) {
  cpSync(join(repoDir, 'screenshots'), shotsDir, { recursive: true });
}

// The caps below mirror the scorer's gate: at most 4 screenshots of
// 256 KiB each, at most 993 files and directories in app/ totalling
// 16 MiB, and a dossier text capped at 160 KiB. buildDossier refuses
// anything past them, which is what we want: better to fail here than
// at the gate.
const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
