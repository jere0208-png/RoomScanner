/**
 * LA PAGE DE FIN DE SCAN, tant qu'on n'a pas dit « Continuer ».
 *
 * Demande du patron (30/12/2026) : « une page très professionnelle présentant
 * le plan avec la possibilité de refaire un scan ou alors de continuer avec
 * celui-ci ». Elle est l'écran du plan lui-même, dépouillé (voir `enFin` dans
 * `ResultScreen`) : le plan qu'on y voit est celui qu'on gardera, dessiné une
 * seule fois.
 *
 * Un petit magasin à part : l'écrire dans le grand magasin du plan
 * réveillerait tous ceux qui l'écoutent. Il survit au scan qu'on refait :
 * l'annuler ramène à la page, avec le relevé d'avant.
 */
import { create } from 'zustand';
import { pageDeFin, useScanStore, type PhotoDuPlan } from './scanStore';

export interface FinDuScan {
  /**
   * Ce qu'on vient de scanner — et donc ce que « Refaire » refait : tout le
   * plan, un seul niveau, ou la seule pièce ajoutée. Jamais plus.
   */
  genre: 'neuf' | 'etage' | 'complement';
  /** Le niveau relevé. */
  niveau: number;
  /** Il manque quelque chose au plan : « Refaire » passe devant. */
  incomplet: boolean;
  /** Le titre quand la page ne peut pas le déduire du plan (« Une pièce de moins »). */
  titre?: string;
  /** Ce qui manque, en une phrase : les traits du plan la remplacent, s'ils le montrent. */
  phrase?: string;
  /** Sauf celle-ci : aucun trait ne dit « une pièce de moins ». */
  phraseDAbord?: boolean;
  /** Un passage a été écarté : on scanne ce qui manque, au lieu de tout refaire. */
  completer?: boolean;
  /** Les pièces que l'iPhone n'a pas su réunir, posées à côté : « Continuer » ouvre la première, prête à glisser. */
  aCote?: string[];
  /** Une précision qui n'enlève rien au plan : la pièce vue par la porte. */
  precision?: string;
  /** Le plan enregistré par ce scan. */
  plan: string | null;
  /** Son nom : un autre à l'écran, et la page n'est plus la sienne. */
  nom: string;
  /** Le relevé qu'on a refait, gardé de côté jusqu'à ce qu'on choisisse. Un seul, jamais une pile. */
  avant?: ReleveDAvant;
}

/**
 * LE RELEVÉ D'AVANT, ENTIER — demande du 31/12/2026 : un scan complet, refait
 * en dix secondes, donnait deux murs, et le bon plan était déjà supprimé. Il
 * ne part plus qu'à « Continuer avec ce plan ».
 */
export interface ReleveDAvant {
  fin: Omit<FinDuScan, 'avant'>;
  /** Le numéro sous lequel l'iPhone garde ses passages (voir `mettreDeCote`). */
  jeton: number;
  photo: PhotoDuPlan;
}

/** Le nouveau scan est moins bon que l'ancien : la page propose de garder celui-ci. */
export const moinsBonQuAvant = (fin: FinDuScan): boolean => fin.incomplet && !!fin.avant && !fin.avant.fin.incomplet;

/**
 * On refait un étage ou une pièce, et l'on n'a pas encore choisi. Le nouveau
 * est à l'écran et sur le disque, à part (`choixGarde`) ; l'entrée de la
 * bibliothèque porte l'ancien, et rien ne doit l'écraser d'ici là.
 */
export const choixEnAttente = (): boolean => {
  const fin = useFinDuScan.getState().fin;
  return !!fin?.avant && fin.genre !== 'neuf';
};

interface EtatDeLaFin {
  fin: FinDuScan | null;
  montrer: (f: FinDuScan) => void;
  fermer: () => void;
}

export const useFinDuScan = create<EtatDeLaFin>((set) => ({
  fin: null,
  montrer: (fin) => set({ fin }),
  fermer: () => set({ fin: null }),
}));

// Le magasin du plan écrit la page sur le disque, et la rouvre.
pageDeFin.lire = () => {
  const { fin } = useFinDuScan.getState();
  if (!fin?.avant || !choixEnAttente()) return null;
  const { avant, ...page } = fin;
  return { fin: page, finDAvant: avant.fin, jeton: avant.jeton };
};
pageDeFin.rouvrir = ({ fin, finDAvant, jeton, photo }) => {
  const { currentSaveId: plan, scanName: nom } = useScanStore.getState();
  useFinDuScan.getState().montrer({
    ...(fin as Omit<FinDuScan, 'avant'>),
    plan,
    nom,
    avant: { fin: finDAvant as ReleveDAvant['fin'], jeton, photo },
  });
};

/**
 * ON S'EN VA SANS AVOIR CHOISI : le nouveau relevé attend à l'accueil, et le
 * plan enregistré reste l'ancien. À l'écran, plus rien n'est à enregistrer ; et
 * l'iPhone tient les passages du nouveau, que l'ancien ne doit pas prendre
 * pour les siens.
 */
export function laisserLeChoix(): void {
  if (choixEnAttente()) {
    useScanStore.getState().ecrireBrouillon();
    useScanStore.setState({ dirty: false, passagesNatifs: null });
  }
  useFinDuScan.getState().fermer();
}

/*
  UN AUTRE PLAN S'OUVRE, OU L'ON REVIENT À L'ACCUEIL (Siri, Spotlight, un lien
  peuvent le faire pendant qu'on lit la page) : la page s'en va avec le sien.
  Un scan neuf la laisse : c'est lui qu'on refait peut-être, et `stop` la
  remplacera.
*/
let enPartant = false;
useScanStore.subscribe((st, avant) => {
  const { fin, fermer } = useFinDuScan.getState();
  if (!fin || enPartant) return;
  const quitte = st.screen !== avant.screen && !['result', 'scan', 'camera'].includes(st.screen);
  // Un plan pas encore rangé prend son identifiant en s'enregistrant : ce n'est pas un autre.
  const autre = st.screen === 'result' && ((fin.plan !== null && st.currentSaveId !== fin.plan) || st.scanName !== fin.nom);
  if (autre) fermer();
  else if (quitte) {
    enPartant = true;
    laisserLeChoix();
    enPartant = false;
  }
});
