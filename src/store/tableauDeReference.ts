/**
 * LE TABLEAU DE RÉFÉRENCE, POUR TOUS LES DESSINS — la 3D, le mur, la visite,
 * le rendu réaliste et l'écran du plan lisent ce crochet, et lui seul (voir
 * `tableauDeReference`). Deux dessins qui calculeraient chacun le leur
 * finiraient par montrer deux tableaux : c'est exactement ce que le patron a
 * vu sur le plan d'exemple.
 */
import { useMemo } from 'react';
import { organesDuTableau } from '../geometry/coffret';
import type { TableauExistant } from '../geometry/existant';
import { circuitsDuLogement, surfaceDuLogement, tableauDeReference } from '../geometry/tableauFini';
import { useFigePendantLeGeste } from './geste';
import { useScanStore } from './scanStore';

export function useTableauDeReference(): { tableau: TableauExistant | null; projete: boolean } {
  const existant = useScanStore((s) => s.existant);
  const walls = useScanStore((s) => s.walls);
  const rooms = useScanStore((s) => s.rooms);
  const fixtures = useScanStore((s) => s.fixtures);
  const ceiling = useScanStore((s) => s.ceiling);
  const reperes = useScanStore((s) => s.reperes);
  // Ils disent où est la cuisine ouverte. Figés pendant un geste : glisser un
  // meuble ne doit pas refaire les circuits de la maison à chaque image.
  const objects = useFigePendantLeGeste(useScanStore((s) => s.objects));
  return useMemo(() => {
    if (existant) return { tableau: existant, projete: false };
    const tableau = tableauDeReference(
      null,
      circuitsDuLogement(walls, rooms, fixtures, ceiling, objects, reperes),
      surfaceDuLogement(walls, rooms) || undefined,
      organesDuTableau(fixtures, ceiling),
      reperes,
    );
    return { tableau, projete: tableau !== null };
  }, [existant, walls, rooms, fixtures, ceiling, objects, reperes]);
}
