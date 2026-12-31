/**
 * LE SCAN COUPÉ NET, RELU — des développeurs rapportent que RoomPlan ferme
 * l'app en plein balayage (iOS 27.0 à 27.2). Le natif recopie la dernière pièce
 * vue toutes les dix secondes (`RoomScanSecours.swift`) ; on la relit au
 * lancement, et elle revient par le « Reprendre » de l'accueil.
 *
 * UNE COPIE ILLISIBLE NE BLOQUE RIEN : tout échoue ici en `null`. Le natif la
 * rend deux fois au plus : si la relire faisait tomber l'app, les lancements
 * suivants repartiraient sans elle. Qui l'a prise dit donc ce qu'elle devient :
 * `effacerLaCopie` quand le relevé est écrit, `garderLaCopie` quand le disque
 * n'en a pas voulu.
 */
import { RoomScan, type ScanResult } from 'react-native-room-scan';
import { sansCeQuOnAVuParLaPorte } from '../geometry/traversee';

/** Le natif répond en quelques millisecondes ; s'il est occupé, l'accueil n'attend pas pour toujours. */
const ATTENTE = 4000;

/** Un binaire d'avant (ou un banc) ne connaît pas ces méthodes. */
const natif = RoomScan as Partial<Pick<typeof RoomScan, 'prendreLeSecours' | 'effacerLeSecours' | 'garderLeSecours'>> | undefined;

const ID = (x: { id?: unknown }) => typeof x?.id === 'string';
const matrice = (t: unknown) => Array.isArray(t) && t.length === 16 && t.every((v) => Number.isFinite(v));
/** La même chose vue par deux passages garde son dernier état. */
const sansRedite = <T extends { id: string }>(liste: T[]): T[] => [...new Map(liste.map((x) => [x.id, x])).values()];
const liste = (x: unknown): any[] => (Array.isArray(x) ? x : []);

/** Le relevé d'une copie, sans rien de ce qui ne se dessine pas ; `null` si elle ne donne rien. */
export function lireLaCopie(brut: string): { at: number; releve: ScanResult } | null {
  const c = JSON.parse(brut);
  const surfaces = sansRedite(
    liste(c?.surfaces).filter((s) => ID(s) && matrice(s.transform) && s.length > 0 && s.height > 0),
  );
  if (!surfaces.some((s) => s.type === 'wall')) return null;
  const releve = {
    modelPath: '',
    surfaces,
    objects: sansRedite(liste(c.objects).filter((o) => ID(o) && matrice(o.transform) && o.width > 0 && o.depth > 0)),
    sections: liste(c.sections),
    sols: liste(c.sols).filter((s) => Array.isArray(s?.coins)),
    trajet: liste(c.trajet),
  } as ScanResult;
  // La pièce aperçue par la porte n'est pas plus relevée ici qu'à « Terminer ».
  return { at: Number.isFinite(c.at) ? c.at : Date.now(), releve: sansCeQuOnAVuParLaPorte(releve).releve };
}

export async function prendreLaCopie(): Promise<ReturnType<typeof lireLaCopie>> {
  if (!natif?.prendreLeSecours) return null;
  try {
    const brut = await Promise.race([
      natif.prendreLeSecours(),
      new Promise<null>((r) => setTimeout(() => r(null), ATTENTE)),
    ]);
    return typeof brut === 'string' ? lireLaCopie(brut) : null;
  } catch {
    return null;
  }
}

export function effacerLaCopie(): void {
  natif?.effacerLeSecours?.();
}

export function garderLaCopie(): void {
  natif?.garderLeSecours?.();
}
