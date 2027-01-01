/**
 * LES PIÈCES MAL SERVIES, EN IMAGES : celles où une table, un îlot, reste sans lampe dans toutes les idées.
 *   node tools/eclairage/lancer.mjs pires.ts <dossier neuf> <graine>…      puis images.sh <dossier>
 * Une vignette par pièce : sa meilleure idée, et un cercle rouge sur le plateau oublié.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { lirePieceAEclairer } from '../../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../../src/geometry/propositionsLumiere';
import { vignette } from './dessin';
import { pieceAuHasard } from './hasard';
import { planDuBanc } from './logements';
import { lesPlateaux, estServi } from './regles';

const [dossier, ...graines] = process.argv.slice(2);
mkdirSync(dossier);
const [W, H, PAR] = [420, 420, 4];
for (let k = 0; k < graines.length; k += PAR * 2) {
  const lot = graines.slice(k, k + PAR * 2).map((g, i) => {
    const { l, p } = pieceAuHasard(+g);
    const piece = lirePieceAEclairer(planDuBanc(l, p), 'piece')!;
    const ps = proposerEclairage(piece);
    const xs = piece.contour.map((q) => q.x), zs = piece.contour.map((q) => q.z);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    // Le même repère que `vignette` : même échelle, même centre.
    const e = Math.min((W - 40) / (x1 - x0), (H - 74 - 30) / (z1 - z0), 95);
    const ronds = lesPlateaux(piece).filter((x) => !ps.some((q) => estServi(piece, x.m, q.points)))
      .map(({ m }) => `<circle cx="${W / 2 + (m.cx - (x0 + x1) / 2) * e}" cy="${(H - 74) / 2 + (m.cz - (z0 + z1) / 2) * e}" r="${0.35 * e}" fill="none" stroke="#E03131" stroke-width="3"/>`);
    return `<g transform="translate(${(i % PAR) * W} ${Math.floor(i / PAR) * H})">${vignette(piece, ps[0] ?? null, W, H)}${ronds.join('')}<text x="8" y="16" font-size="14" font-weight="700" fill="#E03131">${g} · H ${piece.hauteur.toFixed(2)}</text></g>`;
  });
  writeFileSync(`${dossier}/${String(k / PAR / 2 + 1).padStart(2, '0')}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${W * PAR}" height="${H * 2}" font-family="Liberation Sans">${lot.join('')}</svg>`);
}
