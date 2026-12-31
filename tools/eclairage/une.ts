/** UNE pièce du tirage, rejouée et expliquée : node tools/eclairage/lancer.mjs une.ts <dossier> <graine>… */
import { mkdirSync, writeFileSync } from 'node:fs';
import { lirePieceAEclairer } from '../../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../../src/geometry/propositionsLumiere';
import { feuille } from './dessin';
import { pieceAuHasard } from './hasard';
import { planDuBanc } from './logements';
import { fautesDe } from './regles';

const [dossier, ...graines] = process.argv.slice(2);
mkdirSync(dossier, { recursive: true });
for (const g of graines.map(Number)) {
  const { l, p } = pieceAuHasard(g);
  const piece = lirePieceAEclairer(planDuBanc(l, p), 'piece')!;
  const dit: string[] = [];
  const ps = proposerEclairage(piece, { journal: (m) => dit.push(m) });
  const ecartees = new Map<string, number>();
  for (const m of dit) if (m.startsWith('écartée')) { const k = m.replace(/.* — /, '').replace(/\d+ lux/, 'lux'); ecartees.set(k, (ecartees.get(k) ?? 0) + 1); }
  const xs = piece.contour.map((q) => q.x), zs = piece.contour.map((q) => q.z);
  console.log(`== ${g} ${p.nom || 'sans nom'} (${piece.usage}) H ${piece.hauteur.toFixed(2)}, ${(Math.max(...xs) - Math.min(...xs)).toFixed(2)} × ${(Math.max(...zs) - Math.min(...zs)).toFixed(2)}, ${piece.contour.length} murs, ${p.meubles?.length} meubles : ${ps.length} idées`);
  for (const m of dit) if (!m.startsWith('écartée')) console.log(`   ${m}`);
  console.log(`   écartées : ${[...ecartees].map(([k, n]) => `${n} ${k}`).join(' ; ')}`);
  for (const q of ps) console.log(`   ${q.note} ${q.nom} ${fautesDe(piece, q).map((f) => `[${f}]`).join(' ')}`);
  writeFileSync(`${dossier}/${g}.svg`, feuille(`${g} ${p.nom} · ${piece.hauteur.toFixed(2)} m`, piece, ps));
}
