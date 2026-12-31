/** Trois cuisines ouvertes avec îlot ET table, conseillée d'abord ; lits jumeaux ; H 4 m. node … cuisines.ts <dossier> */
import { mkdirSync, writeFileSync } from 'node:fs';
import { lirePieceAEclairer, poseDeLaProposition } from '../../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../../src/geometry/propositionsLumiere';
import { planDuBanc, type PieceDuBanc } from '../eclairage/logements';
import { planche, posee } from './dessin';
const d = process.argv[2]; mkdirSync(d, { recursive: true });
for (const [X, Z] of [[5.6, 4.6], [6.4, 4.6], [7.4, 4.6]]) {
  const p = { nom: 'Séjour-cuisine', forme: [X, Z], passages: [[0, 1.0, 0, 2.2]], fenetres: [[X - 3.6, Z, X - 0.6, Z]], meubles: [['frigo', 0.9, 0.33], ['meubleBas', 1.55, 0.3], ['evier', 2.25, 0.3], ['meubleBas', 2.95, 0.3], ['plaque', 3.55, 0.3], ['ilotRepas', 2.6, 1.95], ['tableRepas', X - 1.4, 1.6, 90], ['canape2', X - 1.8, Z - 0.5, 180]] } as never as PieceDuBanc;
  const plan = planDuBanc({ nom: 'c', pieces: [p] }, p);
  const ps = proposerEclairage(lirePieceAEclairer(plan, 'piece')!);
  const k = [ps[0], ...ps.slice(1).filter((q) => q.familles.includes('table')).sort((a, b) => b.note - a.note).slice(0, 2)];
  console.log(k.map((q) => `${X}x${Z} ${q.note} ${q.nom} — ${q.raison}`).join('\n'));
  writeFileSync(`${d}/cuisine-${X}x${Z}.svg`, planche(`Cuisine ouverte ${X} x ${Z}, îlot et table`, k.map((q, i) => posee(plan, poseDeLaProposition(plan, 'piece', q), `${i ? '' : '★ '}${q.nom} (${q.note})`, q.raison))));
}
