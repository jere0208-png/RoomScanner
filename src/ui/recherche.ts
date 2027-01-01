/**
 * LA RECHERCHE DE L'ACCUEIL — un plan, une pièce, ou une fonction.
 *
 * On tape ce qu'on veut faire avec ses mots (« pdf », « peinture », « prises »)
 * sans savoir où l'app l'a rangé. Les accents et les majuscules ne comptent
 * pas ; chaque mot tapé doit se retrouver.
 */
import { niveauDe } from '../geometry/floorplan';
import { NOM_EXEMPLE } from '../data/exemple';
import type { SavedScan } from '../store/scanStore';
import { nomEnClair } from './nomDuPlan';

/**
 * QUAND ON Y A TOUCHÉ, enregistré ou non — agent « casseur » : en mode
 * électricité, ce qu'on ajoute attend à côté du plan sans changer sa date ;
 * l'accueil proposait, et envoyait, le plan d'un AUTRE client.
 */
export const toucheLe = (p: { updatedAt: number; retouche?: { at: number } }): number =>
  Math.max(p.updatedAt, p.retouche?.at ?? 0);

/** L'exemple qu'on a touché, gardé quelques heures : ce n'est pas « votre » plan. */
export const exempleGarde = (p: { name?: string; supprimeLe?: number }): boolean =>
  !!p.supprimeLe && p.name === NOM_EXEMPLE;

/** Le plan sur lequel on travaillait. */
export const dernierPlan = <T extends { name?: string; updatedAt: number; supprimeLe?: number; retouche?: { at: number } }>(
  plans: T[],
): T | undefined =>
  plans.reduce<T | undefined>((a, b) => (exempleGarde(b) || (a && toucheLe(a) >= toucheLe(b)) ? a : b), undefined);

export const sansAccents = (t: string): string =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').toLowerCase().trim();

const enMots = (t: string): string[] => sansAccents(t).split(/[^a-z0-9]+/).filter(Boolean);

/** On parle en phrases : « la chambre du haut », « envoyer à l'artisan ». */
const PETITS_MOTS = new Set('le la les l un une d du de des a au aux et ou en dans sur pour mon ma mes je veux'.split(' '));

/** Par le DÉBUT des mots (« porte » n'est pas dans « exporter »), pluriel ou non. */
const repond = (texte: string, quete: string): boolean => {
  const foin = enMots(texte);
  const tous = enMots(quete);
  const utiles = tous.filter((mot) => !PETITS_MOTS.has(mot));
  return (utiles.length ? utiles : tous).every((mot) => {
    const racine = mot.length > 3 ? mot.replace(/[sx]$/, '') : mot;
    return foin.some((f) => f.startsWith(racine));
  });
};

export interface PlanTrouve {
  id: string;
  nom: string;
  /** Ce qui l'a fait trouver, ou de quoi le reconnaître. */
  detail: string;
  /** L'étage de la pièce trouvée, quand c'est elle qu'on cherchait. */
  niveau?: number;
}

type PlanCherche = Pick<SavedScan, 'id' | 'name' | 'updatedAt' | 'client' | 'address'> & {
  rooms: { name?: string; niveau?: number }[];
  retouche?: { at: number; plan: Partial<Pick<SavedScan, 'name' | 'client' | 'address'>> & { rooms?: { name?: string; niveau?: number }[] } };
};

/** Du plus récent au plus ancien ; sans quête, les derniers. */
export function plansTrouves(plans: PlanCherche[], quete: string, max: number): PlanTrouve[] {
  const tries = [...plans]
    .sort((a, b) => toucheLe(b) - toucheLe(a))
    // Ce qu'on rouvrira : les modifications gardées comprises.
    .map((p) => (p.retouche ? { ...p, ...p.retouche.plan, rooms: p.retouche.plan.rooms ?? p.rooms } : p));
  const sortie: PlanTrouve[] = [];
  for (const p of tries) {
    if (sortie.length >= max) break;
    const pieces = p.rooms.map((r) => r.name ?? '').filter(Boolean);
    const motsDesPieces = p.rooms.filter((r) => r.name).map(motsDeLaPiece);
    const infos = [p.client, p.address].filter(Boolean).join(' · ');
    if (!quete.trim()) {
      sortie.push({ id: p.id, nom: nomEnClair(p.name), detail: infos || resumePieces(pieces) });
      continue;
    }
    if (!repond([p.name, nomEnClair(p.name), p.client, p.address, ...motsDesPieces].filter(Boolean).join(' '), quete)) continue;
    const piece = repond([p.name, nomEnClair(p.name), infos].join(' '), quete) ? undefined : p.rooms.find((r) => r.name && repond(motsDeLaPiece(r), quete));
    sortie.push({
      id: p.id,
      nom: nomEnClair(p.name),
      detail: piece?.name ?? (infos || resumePieces(pieces)),
      ...(piece ? { niveau: niveauDe(piece) } : {}),
    });
  }
  return sortie;
}

/** Une pièce se cherche aussi par son étage : « chambre du haut ». */
const motsDeLaPiece = (r: { name?: string; niveau?: number }): string =>
  `${r.name ?? ''}${niveauDe(r) > 0 ? ' etage haut' : niveauDe(r) < 0 ? ' sous sol bas cave' : ''}`;

const resumePieces = (noms: string[]): string =>
  noms.length === 0 ? '' : noms.length > 3 ? `${noms.slice(0, 3).join(', ')}…` : noms.join(', ');

export const correspond = (f: { titre: string; mots: string }, quete: string): boolean =>
  repond(`${f.titre} ${f.mots}`, quete);
