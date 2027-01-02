/**
 * LE BANDEAU D'UNE PIÈCE POSÉE dit ce qui a VRAIMENT été posé : « Chambre
 * posée », « Chambre posée, sans fenêtre » (choix 50). On ne nomme que ce qui
 * manque et qu'on attendait : des toilettes sans fenêtre n'ont rien d'étonnant.
 */
import { perceeDans } from '../geometry/apresLeGeste';
import { fenetresPour, sePasse } from '../geometry/baiesDeLaPiece';
import { niveauDe, solDesMurs, type WallSeg } from '../geometry/floorplan';
import { roomUse } from '../geometry/nfc15100';

interface Plan {
  walls: WallSeg[];
  openings: WallSeg[];
  rooms: { id: string; name: string; wallIds?: string[]; baiesPosees?: { id: string }[] }[];
}

/**
 * Elle touche une voisine ; elle a une porte ; elle a une fenêtre. `entree` :
 * par où l'on y entre, à changer d'un appui — sa porte, à défaut le passage
 * sans porte qu'elle a trouvé là.
 */
export function ceQuElleA(plan: Plan, roomId: string): { accolee: boolean; porte: boolean; fenetre: boolean; entree: string | null; dehors: boolean } {
  const elle = plan.rooms.find((r) => r.id === roomId);
  const siens = new Set(elle?.wallIds ?? []);
  const miens = plan.walls.filter((w) => siens.has(w.id));
  const niveau = miens.length > 0 ? plan.walls.filter((w) => niveauDe(w) === niveauDe(miens[0])) : [];
  const les = plan.openings.filter((o) => miens.some((w) => perceeDans(o, w, niveau)));
  const aUneVoisine = (w: WallSeg) => plan.rooms.some((r) => r.id !== roomId && r.wallIds?.includes(w.id));
  const sol = solDesMurs(niveau);
  // Une porte-fenêtre en est une : un balcon n'en a pas d'autre.
  const surLaCloison = (o: WallSeg) => miens.some((w) => aUneVoisine(w) && perceeDans(o, w, niveau));
  const portes = les.filter((o) => o.type === 'door' || (o.type === 'window' && sePasse(o, sol) && surLaCloison(o)));
  const sienne = portes.find((o) => elle?.baiesPosees?.some((b) => b.id === o.id)) ?? portes[0];
  return {
    accolee: miens.some(aUneVoisine),
    porte: portes.length > 0,
    fenetre: les.some((o) => o.type === 'window'),
    entree: (sienne ?? les.find((o) => o.type === 'opening'))?.id ?? null,
    // Pas la place sur la cloison : ses portes donnent toutes dehors.
    dehors: portes.length > 0 && !les.some((o) => sePasse(o, sol) && surLaCloison(o)),
  };
}

/** Le genre et le nombre des noms de la liste ; un nom tapé, on ne sait pas : « Pièce posée ». */
const ACCORDS: [RegExp, string][] = [
  [/^wc\b|^toilettes/i, 'posés'],
  [/^(chambre|cuisine|salle|entrée|buanderie|pièce|terrasse|loggia)\b/i, 'posée'],
  [/^(séjour|salon|couloir|bureau|dressing|cellier|garage|balcon|placard)\b/i, 'posé'],
];

export function motDeLaPiece(
  nom: string,
  quoi: { accolee: boolean; porte: boolean; fenetre: boolean; dehors: boolean },
  { seule = false }: { seule?: boolean } = {},
): string {
  const accord = ACCORDS.find(([r]) => r.test(nom))?.[1];
  const mot = accord ? `${nom} ${accord}` : 'Pièce posée';
  const la = accord === 'posés' ? 'les' : accord === 'posé' ? 'le' : 'la';
  if (!quoi.accolee && !seule) return `${mot} à côté. Glissez-${la} contre un mur.`;
  const manque = [!quoi.porte && 'porte', !quoi.fenetre && fenetresPour(roomUse(nom), nom).length > 0 && 'fenêtre'].filter(Boolean);
  // Court : sur deux lignes à côté de « Changer la porte », il ne couvre pas la pièce qu'on vient de poser.
  if (quoi.dehors && !seule) return `${accord ? nom : 'Pièce posée'} : porte dehors${quoi.fenetre || manque.length === 0 ? '' : ', sans fenêtre'}`;
  return manque.length > 0 ? `${mot}, sans ${manque.join(' ni ')}` : mot;
}
