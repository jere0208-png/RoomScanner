/**
 * « POSITION » PÂLI SOUS LA FLÈCHE — vu dans la fiche d'une porte à 393 points
 * (1/01/2027) : le dernier mot d'une page finissait dans le dégradé qui mène à
 * la flèche. Un mot entier ne suffit pas : il doit être net d'un bout à l'autre.
 */
import { FONDU, RESERVE, pagesDeGestes } from '../src/ui/pagesDeGestes';

const RANGEES = [
  [56, 40, 58, 44, 46, 52, 50, 48],
  [62, 38, 40, 48, 44],
  [52, 52, 52, 52, 52, 52, 52],
  [60, 62, 58, 66, 62, 60],
];

it('à toute largeur, aucun geste ne s’arrête ni ne commence dans le dégradé', () => {
  const pales: string[] = [];
  for (const largeurs of RANGEES) {
    for (let large = 200; large <= 420; large++) {
      const { gauches, arrets } = pagesDeGestes(largeurs, large);
      arrets.forEach((x, p) => {
        // Net jusqu'au dégradé ; caché, il est tout entier sous l'aplat de la flèche.
        const [net0, cache0] = p === 0 ? [x, x] : [x + FONDU, x + RESERVE];
        const [net1, cache1] = p === arrets.length - 1 ? [x + large, x + large] : [x + large - FONDU, x + large - RESERVE];
        largeurs.forEach((l, k) => {
          const [a, b] = [gauches[k], gauches[k] + l];
          const net = a >= net0 - 0.01 && b <= net1 + 0.01;
          const cache = a >= cache1 - 0.01 || b <= cache0 + 0.01;
          if (!net && !cache) pales.push(`${large} : geste ${k}, page ${p}`);
        });
      });
    }
  }
  expect(pales).toEqual([]);
});
