/**
 * OUVRIR UN PLAN DEPUIS L'ACCUEIL, À L'ENDROIT VOULU — le plan lui-même, sa
 * maquette, « Décorer », ou l'envoi du dossier.
 *
 * La même garde que la bibliothèque : ni le relevé interrompu ni le travail
 * non enregistré ne se perdent (`sansPerdreLeReleve`, `rangerLeTravail`).
 */
import { useScanStore } from '../store/scanStore';
import { rangerLeTravail } from './miseDeCote';
import { sansPerdreLeReleve } from './releveInterrompu';

export type GesteDOuverture = 'plan' | '3d' | 'decorer' | 'envoyer';

export function ouvrirUnPlan(id: string, geste: GesteDOuverture = 'plan'): void {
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
        gesteDOuverture: geste === '3d' || geste === 'decorer' ? geste : null,
        ...(geste === 'envoyer' ? { screen: 'export' as const } : {}),
      });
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
