/** TOUS LES NOMS QUE LA PAGE PEUT ÉCRIRE, les plus fréquents d'abord : à relire avec l'oreille de qui n'y connaît rien. `noms.ts [combien]` */
import { lirePieceAEclairer } from '../../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../../src/geometry/propositionsLumiere';
import { pieceAuHasard } from './hasard';
import { planDuBanc } from './logements';

const n = new Map<string, number>();
let [idees, pieces] = [0, 0];
for (let g = 1; g <= Number(process.argv[2] ?? 3000); g++) {
  const { l, p } = pieceAuHasard(g);
  const piece = lirePieceAEclairer(planDuBanc(l, p), 'piece');
  if (!piece) continue;
  pieces += 1;
  for (const q of proposerEclairage(piece)) { idees += 1; const k = q.nom.replace(/\d+|\b(deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze)\b/gi, 'N'); n.set(k, (n.get(k) ?? 0) + 1); }
}
console.log(`${pieces} pièces, ${idees} idées, ${n.size} noms`);
console.log([...n].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v} ${k}`).join(' | '));
