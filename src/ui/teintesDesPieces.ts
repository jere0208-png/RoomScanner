/**
 * LA TEINTE DE CHAQUE PIÈCE SUR LE PLAN — image de référence du patron
 * (30/12/2026) : un plan se lit d'un coup d'œil quand chaque usage a sa
 * couleur, très claire. Vert d'eau pour dormir, sable pour vivre, bleu pour
 * l'eau. Des pastels, jamais des aplats francs : le nom, les cotes et les
 * meubles se posent dessus. Deux usages ne se confondent jamais : la pièce
 * sans nom (`autre`) touche souvent l'entrée, et le balcon la chambre.
 */
import { roomUse, type RoomUse } from '../geometry/nfc15100';
import type { Palette } from '../theme';
import { contraste, estSombre } from './couleurLibre';
import { solSurLePlan } from './habillage';

const PASTELS: Record<RoomUse, string> = {
  sejour: '#F1E8DC',
  chambre: '#E8EFE5',
  cuisine: '#E5EDEF',
  bureau: '#ECE9F2',
  sdb: '#E1EAF4',
  wc: '#E1EAF4',
  circulation: '#F5F1EB',
  exterieur: '#E6EFCF',
  autre: '#F5E5E4',
};

/**
 * LES MÊMES, LA NUIT — un pastel éteint dans un fond noir n'est plus qu'un gris :
 * les neuf usages y tenaient dans une seule teinte (écart de 1, l'œil en veut 4).
 * Chacune garde donc sa couleur, assombrie ; toutes ont la même clarté, la plus
 * forte où l'encre rouge de l'électricité tient encore 4,5:1.
 */
const NUITS: Record<RoomUse, string> = {
  sejour: '#3E3125',
  chambre: '#25382D',
  cuisine: '#1C383C',
  bureau: '#383046',
  sdb: '#24334C',
  wc: '#24334C',
  circulation: '#353431',
  exterieur: '#33361A',
  autre: '#402D2F',
};

/** Le sol d'une pièce d'après son usage, posé sur une fiche claire ou sur `fondSombre`. */
export function pastelDeLaPiece(name: string | null | undefined, kind: string | null | undefined, fondSombre?: string): string {
  return (fondSombre ? NUITS : PASTELS)[roomUse(name ?? '', (kind ?? null) as never)];
}

/**
 * LE SOL D'UNE PIÈCE SUR LE PLAN — demande du patron (02/01/2027) : « pourquoi
 * le plan d'exemple ne possède pas les couleurs en 2D pour différencier les
 * pièces ? ». Le même au plan, sur le plan de l'électricien et dans « Mes plans ».
 * Un seul endroit le dit : le sol choisi dans « Décorer », sinon la teinte de
 * l'usage. Sous des circuits, un sol foncé s'éclaircit jusqu'à ce que leur
 * `encre` s'y lise.
 */
export function solDeLaPiece(
  piece: { name?: string; kind?: string | null; sol?: string; solTeinte?: string } | undefined,
  c: Palette,
  encre?: string,
): string {
  let part = 0.5;
  let sol = solSurLePlan(piece?.sol, c.surfaceSunken, part, piece?.solTeinte);
  while (sol && encre && part > 0.05 && contraste(sol, encre) < 4.5) {
    part -= 0.05;
    sol = solSurLePlan(piece?.sol, c.surfaceSunken, part, piece?.solTeinte);
  }
  return sol ?? pastelDeLaPiece(piece?.name, piece?.kind, estSombre(c.surface) ? c.surface : undefined);
}
