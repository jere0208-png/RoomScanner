/** node tools/eclairage/lancer.mjs ../contre-eclairage/planches.ts <dossier> [filtre] */
import { mkdirSync, writeFileSync } from 'node:fs';
import { lirePieceAEclairer, poseDeLaProposition } from '../../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../../src/geometry/propositionsLumiere';
import { planDuBanc } from '../eclairage/logements';
import { planche, posee } from './dessin';
import { PIECES } from './pieces';

const [dossier, filtre = ''] = process.argv.slice(2);
mkdirSync(dossier, { recursive: true });
for (const p of PIECES) {
  if (filtre && !new RegExp(filtre, 'i').test(p.nom)) continue;
  const plan = planDuBanc({ nom: 'contre', pieces: [p] }, p);
  const piece = lirePieceAEclairer(plan, 'piece');
  if (!piece) { console.log(`${p.nom} : ILLISIBLE`); continue; }
  const t = performance.now();
  const ps = proposerEclairage(piece);
  const ms = performance.now() - t;
  const cle = p.nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-');
  console.log(`== ${p.nom} (${piece.usage}${piece.cuisineOuverte ? ', ouverte' : ''}) H ${piece.hauteur.toFixed(2)} ${ps.length} idées ${ms.toFixed(0)} ms`);
  for (const q of ps) console.log(`   ${q.note} ${q.lux} lx  ${q.nom} — ${q.raison}  [${q.points.length} pts ${q.familles.join('+')}]`);
  writeFileSync(`${dossier}/${cle}.svg`, planche(`${p.nom} · ${piece.usage} · H ${piece.hauteur.toFixed(2)}`, ps.length ? ps.map((q, i) => posee(plan, poseDeLaProposition(plan, 'piece', q), `${i ? '' : '★ '}${q.nom} (${q.note})`, q.raison)) : [posee(plan, null, 'AUCUNE IDÉE', '')]));
}
