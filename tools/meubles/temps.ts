/** LE TEMPS D'UN SÉJOUR-CUISINE, en tout et pour le plus long morceau sans rendre la main. */
import { ideesUneAUne } from '../../src/geometry/ideesDeMeubles';
import { lirePieceAVivre } from '../../src/geometry/pieceAVivre';
import { planDuBanc } from '../eclairage/logements';
const lue = lirePieceAVivre(planDuBanc({ nom: 'x', pieces: [] }, { nom: 'Séjour-cuisine', forme: [6.2, 4.4], portes: [[0.4, 4.4, 1.23, 4.4], [6.2, 0.5, 6.2, 1.33]], fenetres: [[0, 1.2, 0, 3]] }), 'piece')!;
let [tout, pire, premiere, morceaux, n] = [0, 0, 0, 0, 0];
const suite = ideesUneAUne(lue.piece);
for (;;) {
  const t = performance.now();
  const pas = suite.next();
  const ms = performance.now() - t;
  tout += ms; pire = Math.max(pire, ms); morceaux++;
  if (pas.done) break;
  if (pas.value && ++n === 3) premiere = tout;
}
console.log(`${n} idées en ${tout.toFixed(0)} ms (trois en ${premiere.toFixed(0)}), ${morceaux} morceaux, le plus long ${pire.toFixed(1)} ms`);
