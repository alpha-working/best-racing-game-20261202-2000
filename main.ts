import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
};

function stageEntryFiles() {
  mkdirSync(outputDir, { recursive: true });
  for (const name of ['game', 'screenshots']) {
    rmSync(join(outputDir, name), { recursive: true, force: true });
    cpSync(join(here, name), join(outputDir, name), { recursive: true });
  }
}

stageEntryFiles();
const dossier = buildDossier(outputDir, caps);
writeFileSync(join(outputDir, 'dossier.json'), dossier);
