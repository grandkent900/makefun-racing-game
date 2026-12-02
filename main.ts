import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
for (const d of ["game", "screenshots"]) {
  cpSync(join(here, d), join(outDir, d), { recursive: true });
}

try {
  const dossier = await buildDossier(outDir, caps);
  writeFileSync(join(outDir, "dossier.json"), dossier);
} catch (e) {
  if (e instanceof DossierError) {
    console.error(e.message);
    process.exit(1);
  }
  throw e;
}
