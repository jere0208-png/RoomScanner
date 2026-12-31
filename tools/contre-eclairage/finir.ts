/** Trois comptes de plus : la hauteur où la table perd sa lampe, deux lits, deux penderies face à face ; et l'interrupteur. */
import { lirePieceAEclairer } from '../../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../../src/geometry/propositionsLumiere';
import { planDuBanc, type PieceDuBanc } from '../eclairage/logements';
const idees = (p: unknown) => proposerEclairage(lirePieceAEclairer(planDuBanc({ nom: 'c', pieces: [p as PieceDuBanc] }, p as PieceDuBanc), 'piece')!);
for (const h of [3.7, 3.8, 3.85, 3.9, 3.95, 4.0]) console.log('H', h, idees({ nom: 'Séjour', forme: [5.5, 4.5], h, portes: [[0, 3.4, 0, 4.23]], meubles: [['tableRepas', 3.2, 2.0]] }).filter((q) => q.familles.includes('table')).length, 'idées avec la table');
let [n, un, deux, aucun, tete] = [0, 0, 0, 0, 0];
for (const X of [3.2, 3.6, 4.0, 4.6]) for (const Z of [3.2, 3.8]) for (const e of [1.6, 1.8, 2.0]) {
  const [a, b] = [X / 2 - e / 2, X / 2 + e / 2];
  if (a < 0.5 || b > X - 0.5) continue;
  const ps = idees({ nom: 'Chambre', forme: [X, Z], portes: [[0.2, Z, 0.93, Z]], fenetres: [[X, 1, X, 2.2]], meubles: [['lit90', a, 1.02], ['chevet', X / 2, 0.2], ['lit90', b, 1.02]] });
  ps.forEach((q, i) => {
    const m = q.points.filter((k) => k.mur && k.mur.hauteur < 1.6 || (k.couche === 'tache' && (k.luminaire.descente ?? 0) > 0));
    if (!q.familles.includes('chevets')) { aucun += 1; return; }
    n += 1;
    const s = [a, b].map((x) => m.some((k) => Math.abs(k.at.x - x) < 0.85));
    if (s[0] && s[1]) deux += 1; else un += 1;
    if (i === 0) tete += 1;
    if (i === 0 && n < 6) console.log(`  lits ${a.toFixed(2)}/${b.toFixed(2)} : ${q.nom} — ${q.raison} lampes à ${m.map((k) => k.at.x.toFixed(2))}`);
  });
}
console.log(`LITS JUMEAUX : ${n} idées avec chevet (${tete} conseillées), ${un} n'éclairent qu'un des deux lits, ${deux} les deux ; ${aucun} sans chevet`);
for (const X of [1.8, 2.0, 2.2, 2.4]) { const p = idees({ nom: 'Dressing', forme: [X, 2.6], portes: [[X / 2 - 0.37, 2.6, X / 2 + 0.36, 2.6]], meubles: [['dressing', 0.31, 1.0, 270], ['dressing', X - 0.31, 1.0, 90]] }); console.log(`dressing ${X} (axe ${(X / 2).toFixed(2)}) : ${p.slice(0, 4).map((q) => `${q.nom} ${q.note} x=${[...new Set(q.points.map((k) => k.at.x.toFixed(2)))].join('/')}`).join(' | ')}`); }
