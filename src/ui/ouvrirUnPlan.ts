/**
 * OUVRIR UN PLAN DEPUIS L'ACCUEIL, À L'ENDROIT VOULU — le plan lui-même, sa
 * maquette, « Décorer », ou la feuille « Exporter » (l'image y est gratuite :
 * aller droit au PDF menait à un cadenas).
 *
 * La même garde que la bibliothèque : ni le relevé interrompu ni le travail
 * non enregistré ne se perdent (`sansPerdreLeReleve`, `rangerLeTravail`).
 */
import { useScanStore } from '../store/scanStore';
import { rangerLeTravail } from './miseDeCote';
import { sansPerdreLeReleve } from './releveInterrompu';

export type GesteDOuverture = 'plan' | '3d' | 'decorer' | 'envoyer';

export function ouvrirUnPlan(id: string, geste: GesteDOuverture = 'plan', niveau?: number): void {
  const nom = useScanStore.getState().saves.find((x) => x.id === id)?.name;
  sansPerdreLeReleve(
    () => {
      const s = useScanStore.getState();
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
