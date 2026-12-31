import type { AbordsDeBaie, DevantDeMur, ScanResult } from 'react-native-room-scan';
import { enRendantLaMain, type ParEtapes } from '../geometry/parEtapes';
import { bilanDesRetours, type BilanDesRetours } from '../geometry/reliefs';
import { lireLesMurs } from '../geometry/retours';
import { retoursABlanc } from '../store/scanStore';
import { enregistrerPanne, usePannes } from '../ui/journalPannes';
import { garderLeReleveBrut, garderLesPoints, type ModeDuReleve } from '../ui/relevesBruts';

/** Le temps que la page de fin s'ouvre. */
const LAISSER_VOIR = 1200;

type Bilan = Omit<BilanDesRetours, 'calcul' | 'pire'>;
function* lireEtPoser(devants: readonly DevantDeMur[], releve: ScanResult): ParEtapes<{ retours: NonNullable<ScanResult['retours']>; bilan: Bilan }> {
  const retours = yield* lireLesMurs(devants);
  return { retours, bilan: { ...bilanDesRetours(retours), ...(yield* retoursABlanc(releve, retours)) } };
}

/**
 * LES RETOURS SE LISENT APRÈS LE PLAN — ils ne s'y tracent pas encore (voir
 * `RETOURS_LUS`), et lire quarante murs prend des secondes que personne n'a à
 * attendre. Rien ne change à l'écran : le compte va au diagnostic, et rejoint
 * le relevé brut. `encore` : un autre scan part, on lui laisse l'iPhone.
 */
export async function lireApresLePlan(
  devants: readonly DevantDeMur[],
  brut: ScanResult,
  releve: ScanResult,
  { mode, quand, garde, encore, abords }: { mode: ModeDuReleve; quand: number; garde: Promise<unknown>; encore: () => boolean; abords?: Record<string, AbordsDeBaie> },
): Promise<void> {
  try {
    const scan = usePannes.getState().dernierScan?.quand;
    await new Promise<void>((suite) => setTimeout(suite, LAISSER_VOIR));
    const lu = await enRendantLaMain(lireEtPoser(devants, releve), encore);
    if (!lu) return;
    usePannes.getState().noterLesRetours(scan, { ...lu.valeur.bilan, ...lu.cout });
    await garde;
    await garderLeReleveBrut({ ...brut, retours: lu.valeur.retours }, mode, quand);
    await garderLesPoints({ devants: [...devants], ...(abords ? { abords } : {}) }, quand);
  } catch (e) {
    // Un à-côté : il se note, il ne dérange personne.
    enregistrerPanne(e, { ecran: 'scan · retours', fatale: false });
  }
}
