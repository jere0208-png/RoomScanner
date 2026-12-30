/**
 * OUVRIR UN PLAN DEPUIS L'ACCUEIL, À L'ENDROIT VOULU — le plan lui-même, sa
 * maquette, « Décorer », ou la feuille « Exporter » (l'image y est gratuite :
 * aller droit au PDF menait à un cadenas).
 *
 * La même garde que la bibliothèque : ni le relevé interrompu ni le travail
 * non enregistré ne se perdent (`sansPerdreLeReleve`, `rangerLeTravail`).
 */
import { horsCorbeille, useScanStore } from '../store/scanStore';
import { rangerLeTravail } from './miseDeCote';
import { dernierPlan, exempleGarde } from './recherche';
import { quandLu, sansPerdreLeReleve } from './releveInterrompu';

export type GesteDOuverture = 'plan' | '3d' | 'ra' | 'decorer' | 'envoyer' | 'visiter' | 'meubler';

export function ouvrirUnPlan(id: string, geste: GesteDOuverture = 'plan', niveau?: number): void {
  const { saves, brouillon } = useScanStore.getState();
  // Le plan en cours EST ce plan : le reprendre, et non l'opposer à lui-même.
  if (brouillon?.saveId === id) {
    ouvrirLePlanEnCours(geste);
    return;
  }
  const nom = saves.find((x) => x.id === id)?.name;
  sansPerdreLeReleve(
    () => {
      const s = useScanStore.getState();
      // Échu pendant que la question était posée : on ne jette rien pour lui.
      if (!s.saves.some((x) => x.id === id)) return;
      s.oublierBrouillon();
      rangerLeTravail();
      s.openSave(id);
      useScanStore.setState({
        // « Retour » ramène d'où l'on vient : l'accueil, pas la bibliothèque.
        resultOrigin: 'scan',
        gesteDOuverture: geste === 'plan' ? null : geste,
      });
      // Une pièce de l'étage cherchée par son nom : on arrive à son étage.
      if (niveau !== undefined) s.allerAuNiveau(niveau);
    },
    nom ? `Le plan « ${nom} »` : 'Ce plan',
    'Ouvrir',
  );
}

/**
 * LE PLAN EN COURS, AU MÊME ENDROIT — c'est lui qu'on décore ou qu'on envoie
 * tant qu'il attend. « Décorer » visait le dernier plan ENREGISTRÉ et
 * proposait, pour y aller, d'effacer celui qu'on tenait.
 *
 * Sans mur, ou un tracé à la main encore ouvert, il n'y a rien à montrer
 * ailleurs que sur le plan : on le reprend, simplement.
 */
export function ouvrirLePlanEnCours(geste: GesteDOuverture = 'plan'): void {
  const b = useScanStore.getState().brouillon;
  if (!b) return;
  const montrable = b.walls.length > 0 && !b.trace;
  useScanStore.getState().reprendreBrouillon();
  useScanStore.setState({ gesteDOuverture: geste === 'plan' || !montrable ? null : geste });
}

/** L'appartement d'exemple, au même endroit : on essaie sans avoir de plan. */
export function ouvrirLExemple(geste: Exclude<GesteDOuverture, 'envoyer'> = 'plan'): void {
  sansPerdreLeReleve(
    () => {
      useScanStore.getState().ouvrirExemple();
      useScanStore.setState({ gesteDOuverture: geste === 'plan' ? null : geste });
    },
    'L’exemple',
    'Voir l’exemple',
  );
}

/**
 * LE PLAN DONT PARLE L'ACCUEIL : celui qui attend d'être fini, sinon le
 * dernier, sinon l'exemple. Choisi au moment d'ouvrir, une fois le disque lu.
 *
 * L'exemple qu'on a déjà meublé ou décoré se rouvre tel quel : un neuf à
 * chaque appui, et l'essai d'avant semblait perdu.
 */
export function surLePlanCourant(geste: Exclude<GesteDOuverture, 'envoyer'>): void {
  quandLu(() => {
    const { brouillon, saves } = useScanStore.getState();
    const plans = horsCorbeille(saves);
    const dernier = dernierPlan(plans) ?? plans.find(exempleGarde);
    if (brouillon) ouvrirLePlanEnCours(geste);
    else if (dernier) ouvrirUnPlan(dernier.id, geste);
    else ouvrirLExemple(geste);
  });
}
