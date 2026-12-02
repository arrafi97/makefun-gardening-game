// KEBUN SENJA — hand-in program, v2 (Node 22, standard library only).
//
// What it does: copy this repo's game/ and screenshots/ into the output
// directory, then write dossier.json with the kit's vendored buildDossier,
// so the sealed gate can re-derive the same dossier byte for byte. It is
// pure copying: the same input files always produce the same output bytes,
// which is what makes the entry reproducible.
//
// v2 note: the game art changed (bigger crops, corner status pills, a
// fuller title screen and an end screen that keeps the garden visible),
// but this program is unchanged in behaviour — it still copies the same
// two directories and calls buildDossier with the same caps.
//
// Run outside the grader with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the competition.yaml gate states: 4 screenshots at most 256 KiB,
// game/ at most 993 entries and 48 MiB, paths at most 1,000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function isDirectory(path) {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function listDir(path) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    return [];
  }
}

function isPngOrJpeg(buffer) {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buffer.subarray(0, 8).equals(png)) return true;
  return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
}

// Walk game/ and screenshots/ the way buildDossier would, and collect every
// problem at once, so one local run reports all of them instead of the
// first one buildDossier happens to meet.
function collectProblems(root) {
  const problems = [];
  const gameDir = join(root, 'game');
  const shotsDir = join(root, 'screenshots');
  if (!isDirectory(gameDir)) {
    problems.push('game/ is missing or is not a directory');
  } else {
    let totalEntries = 0;
    let totalBytes = 0;
    let indexBytes = -1;
    const pending = [''];
    while (pending.length > 0) {
      const rel = pending.pop();
      const dir = rel === '' ? gameDir : join(gameDir, rel);
      for (const entry of listDir(dir)) {
        const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
        if (Buffer.byteLength(relPath) > caps.game_path_max_bytes) {
          problems.push(`game/${relPath}: path is ${Buffer.byteLength(relPath)} bytes (max ${caps.game_path_max_bytes})`);
        }
        totalEntries += 1;
        const full = join(gameDir, relPath);
        const stat = lstatSync(full);
        if (stat.isDirectory()) pending.push(relPath);
        else if (stat.isFile()) {
          totalBytes += stat.size;
          if (relPath === 'index.html') indexBytes = stat.size;
        } else {
          problems.push(`game/${relPath} is not a plain file`);
        }
      }
    }
    if (totalEntries > caps.game_max_files) problems.push(`game/ holds ${totalEntries} entries (max ${caps.game_max_files})`);
    if (totalBytes > caps.game_max_bytes) problems.push(`game/ files total ${totalBytes} bytes (max ${caps.game_max_bytes})`);
    if (indexBytes < 0) problems.push('game/index.html is missing');
    else if (indexBytes > INDEX_HTML_MAX_BYTES) problems.push(`game/index.html is ${indexBytes} bytes (max ${INDEX_HTML_MAX_BYTES})`);
  }
  if (!isDirectory(shotsDir)) {
    problems.push('screenshots/ is missing or is not a directory');
  } else {
    const shots = listDir(shotsDir)
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('screenshots/ holds no image');
    if (shots.length > Math.min(caps.screenshots.max, DOSSIER_MAX_IMAGES)) {
      problems.push(`screenshots/ holds ${shots.length} images (max ${Math.min(caps.screenshots.max, DOSSIER_MAX_IMAGES)})`);
    }
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`screenshots/${name}: bad name (letters, digits, . _ -)`);
      }
      const full = join(shotsDir, name);
      const size = lstatSync(full).size;
      const limit = Math.min(caps.screenshots.max_bytes, DOSSIER_MAX_BYTES);
      if (size > limit) problems.push(`screenshots/${name} is ${size} bytes (max ${limit})`);
      if (!isPngOrJpeg(readFileSync(full))) problems.push(`screenshots/${name} is neither PNG nor JPEG`);
    }
  }
  return problems;
}

// Copy one directory tree into the output directory, creating the
// destination first. Screenshots are copied only when the repo has them,
// so a missing screenshots/ is reported by buildDossier, not by us.
function copyTree(source, dest) {
  mkdirSync(dest, { recursive: true });
  cpSync(source, dest, { recursive: true });
}

mkdirSync(outDir, { recursive: true });
copyTree(join(repoRoot, 'game'), join(outDir, 'game'));
if (existsSync(join(repoRoot, 'screenshots'))) {
  copyTree(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'));
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const problems = collectProblems(outDir);
  const lines = ['main.ts: no dossier.json written — buildDossier refuses this entry.'];
  for (const p of problems) lines.push(`  - ${p}`);
  lines.push(`(buildDossier stopped at the first it met: ${err.message})`);
  console.error(lines.join('\n'));
  process.exitCode = 1;
}
