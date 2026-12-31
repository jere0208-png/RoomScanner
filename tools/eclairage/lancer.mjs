/** Compile le banc en mémoire et le lance : ni application, ni navigateur. */
import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = dirname(fileURLToPath(import.meta.url));
const sortie = join(mkdtempSync(join(tmpdir(), 'eclairage-')), 'banc.cjs');
const r = spawnSync(join(ici, '../essai-web/node_modules/.bin/esbuild'), [join(ici, 'banc.ts'), '--bundle', '--platform=node', `--outfile=${sortie}`, '--log-level=error'], { stdio: 'inherit' });
if (r.status) process.exit(r.status);
process.exit(spawnSync('node', [sortie, ...process.argv.slice(2)], { stdio: 'inherit' }).status ?? 1);
