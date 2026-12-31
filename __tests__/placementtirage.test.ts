/**
 * MILLE PIÈCES AU HASARD — « s'adapter à toute circonstance » (le patron) ne se
 * prouve pas sur treize logements choisis. Quelle que soit la pièce : rien hors
 * d'un mur, dans une baie, au-dessus des feux ou de l'évier, l'un sur l'autre ;
 * le contrôle n'accuse aucune pose, et un second appui n'ajoute rien.
 */
import { essayer } from '../tools/placement-elec/tirage';

it('trois mille pièces, pas une faute', () => {
  const fautes: string[] = [];
  for (let g = 0; g < 3000; g++) for (const d of essayer(g)) fautes.push(`pièce ${g} : ${d}`);
  expect(fautes).toEqual([]);
}, 120_000);
