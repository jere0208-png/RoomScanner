/**
 * LE BANDEAU D'UNE PIÈCE POSÉE dit ce qui a VRAIMENT été posé : « Chambre
 * posée », « Chambre posée, sans fenêtre » (choix 50). On ne nomme que ce qui
 * manque et qu'on attendait : des toilettes sans fenêtre n'ont rien d'étonnant.
 */
import { perceeDans } from '../geometry/apresLeGeste';
import { fenetresPour } from '../geometry/baiesDeLaPiece';
import { niveauDe, type WallSeg } from '../geometry/floorplan';
import { roomUse } from '../geometry/nfc15100';

interface Plan {
  walls: WallSeg[];
  openings: WallSeg[];
  rooms: { id: string; name: string; wallIds?: string[] }[];
}

/** Elle touche une voisine ; on y entre ; elle a une fenêtre. */
export function ceQuElleA(plan: Plan, roomId: string): { accolee: boolean; porte: boolean; fenetre: boolean } {
  const siens = new Set(plan.rooms.find((r) => r.id === roomId)?.wallIds ?? []);
  const miens = plan.walls.filter((w) => siens.has(w.id));
  const niveau = miens.length > 0 ? plan.walls.filter((w) => niveauDe(w) === niveauDe(miens[0])) : [];
  const a = (fenetre: boolean) =>
    plan.openings.some((o) => (o.type === 'window') === fenetre && miens.some((w) => perceeDans(o, w, niveau)));
  return {
    accolee: plan.rooms.some((r) => r.id !== roomId && r.wallIds?.some((id) => siens.has(id))),
    porte: a(false),
    fenetre: a(true),
  };
}

/** Le genre et le nombre des noms de la liste ; un nom tapé, on ne sait pas : « Pièce posée ». */
const ACCORDS: [RegExp, string][] = [
  [/^wc\b|^toilettes/i, 'posés'],
  [/^(chambre|cuisine|salle|entrée|buanderie|pièce)\b/i, 'posée'],
  [/^(séjour|salon|couloir|bureau|dressing|cellier|garage)\b/i, 'posé'],
];

export function motDeLaPiece(
  nom: string,
  quoi: { accolee: boolean; porte: boolean; fenetre: boolean },
  { seule = false }: { seule?: boolean } = {},
): string {
  const accord = ACCORDS.find(([r]) => r.test(nom))?.[1];
  const mot = accord ? `${nom} ${accord}` : 'Pièce posée';
  if (seule) return mot;
  const la = accord === 'posés' ? 'les' : accord === 'posé' ? 'le' : 'la';
  if (!quoi.accolee) return `${mot} à côté. Glissez-${la} contre un mur.`;
  const manque = [!quoi.porte && 'porte', !quoi.fenetre && fenetresPour(roomUse(nom), nom).length > 0 && 'fenêtre'].filter(Boolean);
  return manque.length > 0 ? `${mot}, sans ${manque.join(' ni ')}` : mot;
}
