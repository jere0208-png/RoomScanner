/**
 * LE BANC : une image par pièce, avec toutes ses propositions.
 *   node tools/eclairage/lancer.mjs <dossier> [filtre] [style]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { lirePieceAEclairer, poseDeLaProposition } from '../../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../../src/geometry/propositionsLumiere';
import { feuille } from './dessin';
import { LOGEMENTS, planDuBanc } from './logements';

const [dossier, filtre = '', style] = process.argv.slice(2);
mkdirSync(dossier, { recursive: true });
for (const l of LOGEMENTS) {
  for (const p of l.pieces) {
    const nom = `${l.nom} — ${p.nom}`;
    if (filtre && !new RegExp(filtre, 'i').test(nom)) continue;
    const plan = planDuBanc(l, p);
    const piece = lirePieceAEclairer(plan, 'piece');
    if (!piece) { console.log(`${nom} : ILLISIBLE`); continue; }
    const t = performance.now();
    const ps = proposerEclairage(piece, { style: (style || undefined) as never, ...(process.env.JOURNAL ? { journal: (m: string) => console.log(`      − ${m}`) } : {}) });
    const ms = performance.now() - t;
    const poses = ps.map((q) => poseDeLaProposition(plan, 'piece', q));
    const liees = poses.every((q) => [...q.ceiling, ...q.fixtures.filter((x) => x.kind === 'applique')].every((x) => x.commands?.length));
    const perdus = poses.some((q, i) => q.ceiling.length + q.fixtures.filter((x) => x.kind === 'applique').length !== ps[i].points.length);
    console.log(`${nom.padEnd(38)} ${piece.usage.padEnd(12)} ${String(ps.length).padStart(2)} ${ms.toFixed(0).padStart(4)} ms ${liees ? '' : 'SANS COMMANDE '}${perdus ? 'POINT PERDU' : ''} ${ps.map((q) => `${q.nom}(${q.note})`).join(' | ')}`);
    writeFileSync(`${dossier}/${nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-')}.svg`, feuille(`${nom} · ${piece.usage} · ${piece.hauteur.toFixed(2)} m`, piece, ps));
  }
}
