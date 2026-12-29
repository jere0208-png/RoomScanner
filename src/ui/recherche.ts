/**
 * LA RECHERCHE DE L'ACCUEIL — un plan, une pièce, ou une fonction.
 *
 * On tape ce qu'on veut faire avec ses mots (« pdf », « peinture », « prises »)
 * sans savoir où l'app l'a rangé. Les accents et les majuscules ne comptent
 * pas ; chaque mot tapé doit se retrouver.
 */
import { niveauDe } from '../geometry/floorplan';
import type { SavedScan } from '../store/scanStore';

export const sansAccents = (t: string): string =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').toLowerCase().trim();

const enMots = (t: string): string[] => sansAccents(t).split(/[^a-z0-9]+/).filter(Boolean);

/** Par le DÉBUT des mots (« porte » n'est pas dans « exporter »), pluriel ou non. */
const repond = (texte: string, quete: string): boolean => {
  const foin = enMots(texte);
  return enMots(quete).every((mot) => {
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
};

/** Du plus récent au plus ancien ; sans quête, les derniers. */
export function plansTrouves(plans: PlanCherche[], quete: string, max: number): PlanTrouve[] {
  const tries = [...plans].sort((a, b) => b.updatedAt - a.updatedAt);
  const sortie: PlanTrouve[] = [];
  for (const p of tries) {
    if (sortie.length >= max) break;
    const pieces = p.rooms.map((r) => r.name ?? '').filter(Boolean);
    const infos = [p.client, p.address].filter(Boolean).join(' · ');
    if (!quete.trim()) {
      sortie.push({ id: p.id, nom: p.name, detail: infos || resumePieces(pieces) });
      continue;
    }
    if (!repond([p.name, p.client, p.address, ...pieces].filter(Boolean).join(' '), quete)) continue;
    const piece = repond([p.name, infos].join(' '), quete) ? undefined : p.rooms.find((r) => r.name && repond(r.name, quete));
    sortie.push({
      id: p.id,
      nom: p.name,
      detail: piece?.name ?? (infos || resumePieces(pieces)),
      ...(piece ? { niveau: niveauDe(piece) } : {}),
    });
  }
  return sortie;
}

const resumePieces = (noms: string[]): string =>
  noms.length === 0 ? '' : noms.length > 3 ? `${noms.slice(0, 3).join(', ')}…` : noms.join(', ');

export const correspond = (f: { titre: string; mots: string }, quete: string): boolean =>
  repond(`${f.titre} ${f.mots}`, quete);
