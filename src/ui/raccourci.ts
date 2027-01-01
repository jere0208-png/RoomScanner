/**
 * LE RACCOURCI « NOUVEAU RELEVÉ » — dixième et dernière des améliorations.
 *
 * Un électricien arrive sur un chantier les mains prises. Sortir le
 * téléphone, le déverrouiller, trouver l'icône, attendre l'accueil, viser le
 * bouton : cinq gestes pour commencer ce qu'il est venu faire. « Dis Siri,
 * nouveau relevé » les remplace, et l'appui long sur l'icône aussi — le même
 * raccourci, deux chemins.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * CE QUI VIT ICI, C'EST LA DÉCISION, et elle mérite d'être à part.
 *
 * Un raccourci ne dit pas seulement « scanne » : il arrive à un moment, et
 * l'application est quelque part. Pendant un scan ou à la caméra, il ne fait
 * rien : ces écrans ne se quittent pas au milieu. Partout ailleurs, il obéit,
 * et `App` RANGE d'abord le plan en cours, comme la flèche de retour. Il
 * refusait (« Enregistrez le plan en cours… ») : une consigne pour un travail
 * que l'app sait faire seule.
 *
 * ET LE RACCOURCI NE FRANCHIT PAS LA BARRIÈRE DU PALIER GRATUIT. Il rend
 * « scanner », et c'est l'accueil qui l'exécute par SON chemin — celui du
 * bouton, garde comprise. Une porte dérobée qui contourne l'offre est un
 * défaut, pas une facilité.
 */
import { NativeModules, Platform } from 'react-native';

/** Le raccourci « Nouveau relevé ». */
export const RACCOURCI_SCAN = 'nouveau-releve';
/**
 * Un plan touché dans la recherche de l'iPhone (Spotlight) : la demande
 * porte son identifiant — voir `ui/spotlight`.
 */
export const PREFIXE_OUVRIR = 'ouvrir-plan:';

export type SuiteDuRaccourci =
  | { faire: 'scanner' }
  | { faire: 'ouvrir'; id: string }
  | { faire: 'rien' };

/**
 * Que faire d'une demande de raccourci, vu où l'on est.
 *
 * Une demande inconnue — un raccourci ajouté par une version plus récente,
 * « Ouvrir le dernier plan » par exemple — est IGNORÉE et non devinée : la
 * prendre pour un scan démarrerait un relevé que personne n'a demandé.
 */
export function suiteDuRaccourci(etat: {
  demande: string | null;
  screen: string;
}): SuiteDuRaccourci {
  // Un plan trouvé dans Spotlight ne fait pas plus quitter un relevé en cours.
  if (etat.demande?.startsWith(PREFIXE_OUVRIR)) {
    const id = etat.demande.slice(PREFIXE_OUVRIR.length);
    if (!id || etat.screen === 'scan' || etat.screen === 'camera') return { faire: 'rien' };
    return { faire: 'ouvrir', id };
  }
  if (etat.demande !== RACCOURCI_SCAN) return { faire: 'rien' };
  // On est DÉJÀ en train de scanner, ou sur le point de l'être :
  // recommencer jetterait le relevé en cours, et ces écrans ne se quittent
  // pas au milieu.
  if (etat.screen === 'scan' || etat.screen === 'camera') return { faire: 'rien' };
  return { faire: 'scanner' };
}

/**
 * Le module natif se cherche À CHAQUE APPEL, comme pour l'haptique : sur
 * appareil, l'ordre d'enregistrement des modules n'est pas garanti.
 */
const natif = (): { prendre?: () => Promise<string | null> } | undefined =>
  Platform.OS === 'ios' ? NativeModules.RoomScanRaccourci : undefined;

/**
 * PREND la demande en attente — et l'efface du même geste.
 *
 * « Prendre » et non « lire » : une demande qui reste écrite redémarre un
 * scan à chaque retour au premier plan. On quitte l'application pour prendre
 * une photo, on revient, et le relevé recommence.
 */
export async function prendreLaDemande(): Promise<string | null> {
  try {
    const m = natif();
    if (!m?.prendre) return null;
    return await m.prendre();
  } catch {
    // Jamais bloquant : un raccourci qui lève emporterait le lancement.
    return null;
  }
}
