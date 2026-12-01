// Starfall Defender — the entrypoint that hands the game in (Node 22+,
// standard library only). It does exactly three things: copy game/ and
// screenshots/ from beside this file to /output, and write /output/dossier.json
// with buildDossier from the vendored make.fun library. It never edits, builds
// or generates anything — the game is static files, handed in as they are.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, so a local run refuses exactly what the gate refuses.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(localRefusals(out));
  process.exitCode = 1;
}

// A short local report of what buildDossier would refuse, so a failed run
// says why in plain numbers instead of one terse line. Reads only directory
// listings and file sizes — no game file is opened here.
function localRefusals(dir: string): string {
  const lines: string[] = [];
  const countTree = (root: string): { entries: number; bytes: number } => {
    let entries = 0;
    let bytes = 0;
    const walk = (path: string): void => {
      for (const e of readdirSync(path, { withFileTypes: true })) {
        entries += 1;
        const full = join(path, e.name);
        if (e.isDirectory()) walk(full);
        else if (e.isFile()) bytes += statSync(full).size;
        else lines.push(`dossier: ${full} is not a plain file`);
      }
    };
    walk(root);
    return { entries, bytes };
  };
  try {
    const game = countTree(join(dir, 'game'));
    if (game.entries > 993) lines.push(`dossier cap: game/ has ${game.entries} entries (max 993)`);
    if (game.bytes > 50331648) lines.push(`dossier cap: game/ is ${game.bytes} bytes (max 50331648)`);
    const index = join(dir, 'game', 'index.html');
    if (!existsSync(index)) lines.push('dossier: game/index.html is missing');
    else if (statSync(index).size > 1048576) lines.push('dossier: game/index.html is over 1 MiB');
  } catch {
    lines.push('dossier: game/ cannot be read');
  }
  try {
    const shots = readdirSync(join(dir, 'screenshots')).filter((n) => !n.startsWith('.'));
    if (shots.length === 0) lines.push('dossier: screenshots/ holds no image');
    if (shots.length > Math.min(4, DOSSIER_MAX_IMAGES)) {
      lines.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    }
    for (const name of shots) {
      const size = statSync(join(dir, 'screenshots', name)).size;
      if (size > Math.min(262144, DOSSIER_MAX_BYTES)) {
        lines.push(`dossier cap: screenshots/${name} is ${size} bytes (max 262144)`);
      }
    }
  } catch {
    lines.push('dossier: screenshots/ cannot be read');
  }
  return lines.length > 0 ? lines.join('\n') : '(no further local detail — see the message above)';
}
