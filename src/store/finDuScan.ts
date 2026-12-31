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
import { useScanStore } from './scanStore';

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
  /** Une précision qui n'enlève rien au plan : la pièce vue par la porte. */
  precision?: string;
  /** Le plan enregistré par ce scan : c'est lui que « Refaire le scan » remplace. */
  plan: string | null;
  /** Son nom : un autre à l'écran, et la page n'est plus la sienne. */
  nom: string;
}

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

/*
  UN AUTRE PLAN S'OUVRE, OU L'ON REVIENT À L'ACCUEIL (Siri, Spotlight, un lien
  peuvent le faire pendant qu'on lit la page) : la page s'en va avec le sien.
  Un scan neuf la laisse : c'est lui qu'on refait peut-être, et `stop` la
  remplacera.
*/
useScanStore.subscribe((st, avant) => {
  const { fin, fermer } = useFinDuScan.getState();
  if (!fin) return;
  const quitte = st.screen !== avant.screen && !['result', 'scan', 'camera'].includes(st.screen);
  // Un plan pas encore rangé prend son identifiant en s'enregistrant : ce n'est pas un autre.
  const autre = st.screen === 'result' && ((fin.plan !== null && st.currentSaveId !== fin.plan) || st.scanName !== fin.nom);
  if (quitte || autre) fermer();
});
