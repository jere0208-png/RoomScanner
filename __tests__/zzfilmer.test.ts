import { appendFileSync } from 'fs';
import { gzipSync } from 'zlib';
import { writeFileSync } from 'fs';
import { hasard } from '../tools/epreuves/scenesDuScan';
import { relever } from '../tools/epreuves/inventaire';
import { BRUITS, PIEGES, VRAIS, sceneDeRadiateur } from '../tools/epreuves/radiateurs';

it('filme', () => {
  const [part, parts] = process.env.PART!.split('/').map(Number);
  const n = Number(process.env.N), g = Number(process.env.GRAINE);
  const tout = [...Object.keys(VRAIS), ...Object.keys(PIEGES)].flatMap((nom) => BRUITS.map((b) => [nom, b]));
  tout.forEach(([nom, b], k) => {
    if (k % parts !== part) return;
    const lignes: string[] = [];
    for (let i = 0; i < n; i++) {
      const h = hasard(g + 101 * i);
      const s = sceneDeRadiateur(nom, h, i);
      const r = relever(s, h, b);
      lignes.push(JSON.stringify({ nom, b, i, cap: r.cap, lui: s.lui, piece: s.piece, brut: r.brut }));
    }
    writeFileSync(`sortie/${k}.jsonl.gz`, gzipSync(lignes.join('\n')));
    appendFileSync('sortie/fait.txt', `${nom} ${b}\n`);
  });
}, 3_600_000);
