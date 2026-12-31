/**
 * QUI EST DE TRAVERS AVEC QUI ? Deux points presque sur la même ligne (3 à 17 cm d'écart), comptés par sortes.
 *   node tools/eclairage/lancer.mjs alignes.ts [combien] [première graine]
 */
import { lirePieceAEclairer } from '../../src/geometry/pieceAEclairer';
import { proposerEclairage, type PointPropose } from '../../src/geometry/propositionsLumiere';
import { pieceAuHasard } from './hasard';
import { planDuBanc } from './logements';
import { pairesPresqueAlignees } from './regles';

const [N = '3000', premiere = '1'] = process.argv.slice(2);
const sortes = new Map<string, number[]>();
let [total, touchees, tetes, pieces] = [0, 0, 0, 0];
const sorte = (q: PointPropose) => `${q.couche}/${q.kind}${q.rang === undefined ? ' seul' : ''}`;
for (let g = +premiere; g < +premiere + +N; g++) {
  const { l, p } = pieceAuHasard(g);
  const piece = lirePieceAEclairer(planDuBanc(l, p), 'piece');
  if (!piece) continue;
  const ps = proposerEclairage(piece);
  pieces += 1;
  ps.forEach((q, i) => {
    total += 1;
    const paires = pairesPresqueAlignees(piece, q);
    if (!paires.length) return;
    touchees += 1;
    if (!i) tetes += 1;
    for (const k of new Set(paires.map(([a, b]) => [sorte(a), sorte(b)].sort().join(' + ')))) sortes.set(k, [...(sortes.get(k) ?? []), g]);
  });
}
console.log(`${total} idées, ${touchees} de travers (${((100 * touchees) / total).toFixed(1)} %) ; conseillées : ${tetes} sur ${pieces}`);
for (const [k, v] of [...sortes].sort((a, b) => b[1].length - a[1].length)) console.log(`${String(v.length).padStart(5)}  ${k} — ${v.slice(0, 5).join(' ')}`);
