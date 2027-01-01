/**
 * LES IDÉES DE MEUBLES AU BANC : une planche par pièce, sans application ni navigateur.
 *   node tools/eclairage/lancer.mjs ../meubles/banc.ts <dossier neuf> [vide|garder]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { proposerMeubles } from '../../src/geometry/ideesDeMeubles';
import { lirePieceAVivre } from '../../src/geometry/pieceAVivre';
import { LOGEMENTS, planDuBanc, type PieceDuBanc, type LogementDuBanc } from '../eclairage/logements';
import { feuille, vignette } from './dessin';

/** Les pièces d'un appartement créé de zéro : vides, avec leurs portes et leurs fenêtres. */
export const VIDES: PieceDuBanc[] = [
  { nom: 'Séjour-cuisine', forme: [6.2, 4.4], portes: [[0.4, 4.4, 1.23, 4.4], [6.2, 0.5, 6.2, 1.33]], fenetres: [[0, 1.2, 0, 3]] },
  { nom: 'Séjour', forme: [5, 4], portes: [[0, 2.1, 0, 2.93], [2.9, 4, 3.73, 4]], fenetres: [[5, 0.8, 5, 3.2]] },
  { nom: 'Petit séjour', forme: [3.6, 3.4], portes: [[0.2, 3.4, 1.03, 3.4]], fenetres: [[1, 0, 2.6, 0]] },
  { nom: 'Grand séjour', forme: [{ x: 0, z: 0 }, { x: 8, z: 0 }, { x: 8, z: 4 }, { x: 4.5, z: 4 }, { x: 4.5, z: 6.5 }, { x: 0, z: 6.5 }], portes: [[0, 5.3, 0, 6.13], [8, 2.9, 8, 3.73]], fenetres: [[1, 0, 3, 0], [5, 0, 7, 0]] },
  { nom: 'Cuisine', forme: [3.4, 2.6], portes: [[0.2, 2.6, 1.03, 2.6]], fenetres: [[3.4, 0.7, 3.4, 1.7]] },
  { nom: 'Grande cuisine', forme: [4.6, 3.8], portes: [[0.2, 3.8, 1.03, 3.8]], fenetres: [[1.5, 0, 2.9, 0]] },
  { nom: 'Chambre', forme: [3.6, 3.3], portes: [[2.7, 3.3, 3.53, 3.3]], fenetres: [[0.8, 0, 2.2, 0]] },
  { nom: 'Chambre 2', forme: [3, 2.9], portes: [[0.1, 2.9, 0.93, 2.9]], fenetres: [[3, 0.8, 3, 2]] },
  { nom: 'Chambre enfant', forme: [3.2, 3], portes: [[0.1, 3, 0.93, 3]], fenetres: [[1, 0, 2.2, 0]] },
  { nom: 'Bureau', forme: [3, 2.8], portes: [[0.1, 2.8, 0.93, 2.8]], fenetres: [[1, 0, 2.2, 0]] },
  { nom: 'Salle de bains', forme: [2.6, 2.2], portes: [[0.1, 2.2, 0.83, 2.2]], fenetres: [[1, 0, 1.6, 0]] },
  { nom: 'Salle d’eau', forme: [1.7, 2.2], portes: [[0.1, 2.2, 0.83, 2.2]] },
  { nom: 'WC', forme: [1, 1.6], portes: [[0.1, 1.6, 0.83, 1.6]] },
  { nom: 'Entrée', forme: [1.9, 3], portes: [[0.5, 3, 1.4, 3], [1.9, 0.3, 1.9, 1.13]] },
  { nom: 'Dressing', forme: [2.4, 2.2], portes: [[0.1, 2.2, 0.83, 2.2]] },
  { nom: 'Buanderie', forme: [2, 1.9], portes: [[0.1, 1.9, 0.83, 1.9]] },
  { nom: 'Garage', forme: [5.6, 3.4], portes: [[0, 0.5, 0, 2.9]] },
  { nom: 'Terrasse', forme: [4.5, 3], portes: [[1, 0, 2.6, 0]] },
  { nom: 'Balcon', forme: [3, 1.3], portes: [[1, 0, 2, 0]] },
  { nom: 'Pièce 5', forme: [3.4, 3], portes: [[0.1, 3, 0.93, 3]], fenetres: [[1, 0, 2.2, 0]] },
];

const [dossier, quoi = 'vide', combien = '3'] = process.argv.slice(2);
if (dossier) {
  mkdirSync(dossier);
  const pieces = quoi === 'vide' ? VIDES.map((p, i): [LogementDuBanc, PieceDuBanc] => [{ nom: String(i), pieces: [] }, p]) : LOGEMENTS.flatMap((l) => l.pieces.map((p): [LogementDuBanc, PieceDuBanc] => [l, p]));
  // Des planches serrées : deux pièces par rang, trois idées chacune.
  const cases: string[] = [];
  for (const [l, p] of pieces) {
    const lue = lirePieceAVivre(planDuBanc(l, p), 'piece', quoi !== 'tout-changer');
    if (!lue) { console.log(p.nom, 'pas lue'); continue; }
    const t0 = performance.now();
    proposerMeubles(lue.piece, { max: 3 });
    const ms = performance.now() - t0;
    const idees = proposerMeubles(lue.piece);
    console.log(`${l.nom.slice(0, 12)} ${p.nom}`.padEnd(30), `${ms.toFixed(0)} ms`.padStart(8), idees.map((i) => i.nom).join(' / ') || 'RIEN');
    for (let k = 0; k < Number(combien); k++) cases.push(vignette(lue.piece, idees[k] ?? null, 260, 250, k ? '' : `${l.nom} ${p.nom} : `));
  }
  for (let k = 0; k * 42 < cases.length; k++) writeFileSync(`${dossier}/planche-${k}.svg`, feuille(quoi, cases.slice(k * 42, k * 42 + 42), 6, 260, 250));
}
