/**
 * LES MEUBLES S'ÉCARTENT D'UN PAS DEVANT LA PORTE D'UNE PIÈCE QU'ON AJOUTE.
 *
 * Constat (02/01/2027) : au studio et au T3 meublés, une paire de tuiles sur trois
 * finissait par « la porte bute sur le canapé », et c'était à la personne de le
 * pousser. La règle est celle, votée, de la porte qui arrive avec son mur (voir
 * `unPasDeCote`) : ni meuble fixe, verrouillé ou à sa tablée ; jamais devant une
 * autre porte, ni hors de sa pièce.
 */
import type { ObjectData } from 'react-native-room-scan';
import { piecesSansNom, roomOf, solDesMurs, type Pt, type RoomShape, type WallSeg } from './floorplan';
import { meublePose, pieceAMeubler } from './pieceAMeubler';
import { porteurDe } from './posesSurMeubles';
import { peutSEcarter, unPasDeCote } from './suivreLeMur';

export interface Ecart {
  /** Les meubles à leur nouvelle place. */
  meubles: ObjectData[];
  /** Le chemin fait, tous ensemble (m). */
  chemin: number;
}

/**
 * Pour une pièce du plan : ce qu'il faut écarter pour qu'une porte neuve, qui demande
 * `zones` de libre, ne bute plus sur `genent`. `null` : l'un d'eux ne peut pas.
 */
export function quiSEcarte(plan: { walls: WallSeg[]; openings: WallSeg[]; rooms: RoomShape[]; objects: ObjectData[] }, roomId: string): (zones: Pt[][], genent: readonly string[]) => Ecart | null {
  const sol = solDesMurs(plan.walls);
  const ici = plan.objects.filter((o) => roomOf(o) === roomId);
  const part = piecesSansNom(plan.walls, plan.rooms).find((p) => p.roomId === roomId);
  const nue = part ? pieceAMeubler(plan, part, [], sol) : null;
  // Ce qui est posé sur un meuble part avec lui, à la porte du magasin.
  const portes = new Map(ici.map((o) => [o.id, porteurDe(o, ici, sol)?.id]));
  const libres = new Set(ici.filter((o) => peutSEcarter(o, ici)).map((o) => o.id));
  return (zones, genent) => {
    const aBouger = genent.filter((id) => !genent.includes(portes.get(id) ?? ''));
    if (!nue || aBouger.some((id) => !libres.has(id) || portes.get(id))) return null;
    const ou = new Map<string, ObjectData>();
    let chemin = 0;
    for (const id of aBouger) {
      const o = ici.find((x) => x.id === id)!;
      const autour = ici.filter((x) => x.id !== id && !portes.get(x.id)).map((x) => meublePose(ou.get(x.id) ?? x, sol));
      const la = unPasDeCote(o, { ...nue, zones: [...nue.zones, ...zones], meubles: autour }, sol);
      if (!la) return null;
      ou.set(id, la);
      chemin += Math.hypot(la.transform[12] - o.transform[12], la.transform[14] - o.transform[14]);
    }
    return { meubles: [...ou.values()], chemin };
  };
}
