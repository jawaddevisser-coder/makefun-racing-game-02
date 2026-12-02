// main.ts — Titik masuk entry: menyerahkan game ke make.fun.
//
// Tugasnya tiga langkah, tanpa kejutan: (1) menyiapkan direktori output
// yang bersih, (2) menyalin game/ dan screenshots/ dari repositori ke
// sana apa adanya, (3) menulis dossier.json persis seperti yang ditulis
// buildDossier dari vendor/makefun-game.ts. Dua kali jalan harus
// menghasilkan byte yang sama persis — tidak ada waktu, tidak ada acak.
//
// Dijalankan grader sebagai `node main.ts` (Node 22, standard library
// saja). Di luar grader, MAKEFUN_OUTPUT_DIR menggantikan /output.

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = resolve(fileURLToPath(new URL('.', import.meta.url)));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Batas dossier mengikuti gate kompetisi ini (lihat RULES.txt):
// teks 160 KiB, maksimal 4 screenshot @ 256 KiB, game maksimal
// 993 entri / 48 MiB / path 1000 byte.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn() {
  // Output bersih dulu: isi lama tidak boleh bocor ke entry ini.
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  // Salin game dan screenshot apa adanya — byte demi byte.
  cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

  // Dossier ditulis dari direktori output itu sendiri, jadi isinya
  // selalu cocok dengan yang diserahkan.
  const dossier = buildDossier(outDir, DOSSIER_CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
}

handIn();
