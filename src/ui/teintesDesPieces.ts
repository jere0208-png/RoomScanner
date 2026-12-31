/**
 * LA TEINTE DE CHAQUE PIÈCE SUR LE PLAN — image de référence du patron
 * (30/12/2026) : un plan se lit d'un coup d'œil quand chaque usage a sa
 * couleur, très claire. Vert d'eau pour dormir, sable pour vivre, bleu pour
 * l'eau. Des pastels, jamais des aplats francs : le nom, les cotes et les
 * meubles se posent dessus.
 */
import { roomUse, type RoomUse } from '../geometry/nfc15100';
import { meler } from './habillage';

const PASTELS: Record<RoomUse, string> = {
  sejour: '#F1E8DC',
  chambre: '#E8EFE5',
  cuisine: '#E5EDEF',
  bureau: '#ECE9F2',
  sdb: '#E1EAF4',
  wc: '#E1EAF4',
  circulation: '#F5F1EB',
  exterieur: '#E9F0E2',
  autre: '#F3EDE8',
};

/** Le sol d'une pièce d'après son usage. En sombre, la même teinte, éteinte dans le fond : à 0,2 la surface écrite dessus tombait à 4,4:1. */
export function pastelDeLaPiece(name: string | null | undefined, kind: string | null | undefined, fondSombre?: string): string {
  const p = PASTELS[roomUse(name ?? '', (kind ?? null) as never)];
  return fondSombre ? meler(p, fondSombre, 0.18) : p;
}
