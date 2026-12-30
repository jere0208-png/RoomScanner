/**
 * L'ASTUCE — un mot qui passe, et qui ne demande rien.
 *
 * Relevé du patron : « on doit rendre la chose ludique. »
 *
 * IL Y AVAIT DEUX FAÇONS DE PARLER, ET AUCUNE NE CONVENAIT. L'ALERTE arrête
 * tout et attend qu'on la referme : c'est juste pour un échec, et beaucoup
 * trop pour « au fait, vous pouvez toucher cet interrupteur ». La FEUILLE
 * demande un choix. Il manquait la troisième : celle qui dit une chose et s'en
 * va, sans qu'on ait à faire quoi que ce soit.
 *
 * C'EST LA MÊME PORTE QUE LES ALERTES, et pour la même raison : une astuce
 * naît là où le geste se produit — au fond du magasin quand un plan
 * s'enregistre, dans un écran quand un lien se noue — et pas forcément dans un
 * composant qui aurait de la place pour la porter. `astuce()` s'appelle de
 * n'importe où, y compris hors de React.
 *
 * ELLE NE FAIT QU'UNE CHOSE À LA FOIS, et la suivante attend son tour. Deux
 * pastilles empilées, c'est la seconde qui cache la première ; deux qui se
 * remplacent, c'est la première qu'on n'a pas eu le temps de lire.
 */
import { create } from 'zustand';
import type { SOLAIRES } from './solaires';

export interface DonneesAstuce {
  /** Une phrase. Pas deux : ce qui ne tient pas en une ligne est une alerte. */
  texte: string;
  /** Le dessin qui l'accompagne, pris au jeu commun. */
  icone?: keyof typeof SOLAIRES;
  /**
   * UNE FÊTE, ou une simple information.
   *
   * La différence n'est pas décorative : une astuce qui explique se pose en
   * gris, une qui félicite prend la couleur de la maison. Mélanger les deux
   * ferait d'un conseil une récompense, et l'inverse.
   */
  fete?: boolean;
  /**
   * LE GESTE QUI VA AVEC, quand il y en a un — et un seul.
   *
   * Relevé du patron : faire comprendre « qu'il faut sauvegarder son plan
   * pour ne pas risquer de le perdre », d'une façon « peu gênante ». La
   * pastille le dit, et porte de quoi le faire sur-le-champ : un appui, et
   * c'est enregistré. Sans appui, elle passe comme les autres.
   */
  action?: { label: string; faire: () => void };
  /**
   * L'AUTRE RÉPONSE, quand l'astuce est une question : « Oui » est l'action,
   * « Non » est ici. Sans réponse, elle passe comme les autres.
   */
  refus?: { label: string; faire: () => void };
  /** L'ouverture dont parle la question : le plan l'entoure tant qu'elle est affichée. */
  cible?: string;
  /**
   * UNE FAMILLE SE REMPLACE, ELLE NE FAIT PAS LA QUEUE.
   *
   * « Annulé : longueur du mur », puis « Annulé : épaisseur du mur » trois
   * appuis plus tard : c'est la dernière qui dit vrai. Une astuce de la
   * même famille que celle affichée (ou qu'une autre en attente) prend sa
   * place au lieu de s'empiler derrière — sans quoi la file raconterait,
   * pendant des secondes, des annulations déjà dépassées.
   */
  famille?: string;
}

interface EtatAstuce {
  courante: DonneesAstuce | null;
  file: DonneesAstuce[];
  poser: (a: DonneesAstuce) => void;
  fermer: () => void;
  /** Retire les « Annuler » en attente : hors du plan, ils ne valent plus. */
  oublierLesAnnulations: () => void;
  /** Retire les questions sur le plan : ailleurs, elles ne désignent plus rien. */
  oublierLesQuestions: () => void;
  /**
   * OÙ SE POSER, EN HAUT — le bas de la rangée « Visiter · 2D » du plan,
   * mesuré dans la fenêtre. `null` : l'écran n'a rien déclaré, l'astuce
   * se pose sous l'en-tête commun.
   *
   * Relevé du patron : « les messages comme “le plan était déjà d'équerre”
   * gâchent la vue des boutons, mets-les centrés mais en haut, sous les
   * boutons Explorer ». En bas, sur le plan, ils couvraient la barre
   * d'outils — précisément là où l'on venait d'appuyer.
   */
  ancreHaute: number | null;
  /**
   * UN DOIGT TRACE SUR LE PLAN : rien ne passe devant sa loupe. Le message
   * suivant attend qu'il se lève (voir `CalqueTrace`).
   */
  retenue: boolean;
  retenir: (oui: boolean) => void;
  ancrer: (y: number | null) => void;
}

export const useAstuce = create<EtatAstuce>((set, get) => ({
  courante: null,
  file: [],
  ancreHaute: null,
  retenue: false,
  retenir: (retenue) => {
    if (get().retenue !== retenue) set({ retenue });
  },
  ancrer: (y) => {
    if (get().ancreHaute !== y) set({ ancreHaute: y });
  },
  poser: (a) => {
    const st = get();
    if (a.famille) {
      if (st.courante?.famille === a.famille) {
        set({ courante: a, file: st.file.filter((x) => x.famille !== a.famille) });
        return;
      }
      if (st.file.some((x) => x.famille === a.famille)) {
        set({ file: [...st.file.filter((x) => x.famille !== a.famille), a] });
        return;
      }
    }
    /*
      LA MÊME PHRASE NE S'EMPILE PAS SUR ELLE-MÊME. Deux gestes rapides qui
      lèvent la même astuce — deux liens noués coup sur coup — la feraient
      passer deux fois de suite, ce qui se lit comme un bégaiement.
    */
    const memes = (x: DonneesAstuce | null) => x?.texte === a.texte && x.cible === a.cible;
    if (memes(st.courante) || st.file.some(memes)) return;
    /*
      « ANNULER » PASSE DEVANT — revue « Paul » : « Mur retiré · Annuler »
      attendait derrière la durée du scan et la batterie, et ne paraissait
      qu'une fois revenu à l'accueil, où il ne servait plus à rien. Une
      astuce qui permet de revenir en arrière se montre tout de suite.
    */
    if (st.courante && a.action && /annuler|délier/i.test(a.action.label)) {
      set({ courante: a, file: [st.courante, ...st.file] });
      return;
    }
    if (st.courante) {
      set({ file: [...st.file, a] });
      return;
    }
    set({ courante: a });
  },
  oublierLesAnnulations: () => {
    const st = get();
    const garde = (x: DonneesAstuce | null) => !!x && !(x.action && /annuler|délier/i.test(x.action.label));
    const file = st.file.filter(garde);
    if (garde(st.courante)) {
      set({ file });
      return;
    }
    const [suivante, ...reste] = file;
    set({ courante: suivante ?? null, file: reste });
  },
  oublierLesQuestions: () => {
    const st = get();
    const file = st.file.filter((x) => !x.cible);
    if (!st.courante?.cible) {
      if (file.length !== st.file.length) set({ file });
      return;
    }
    const [suivante, ...reste] = file;
    set({ courante: suivante ?? null, file: reste });
  },
  fermer: () => {
    const st = get();
    const [suivante, ...reste] = st.file;
    set({ courante: suivante ?? null, file: reste });
  },
}));

/** Pose une astuce, de n'importe où. */
export function astuce(
  texte: string,
  options?: {
    icone?: keyof typeof SOLAIRES;
    fete?: boolean;
    action?: DonneesAstuce['action'];
    famille?: string;
    refus?: DonneesAstuce['refus'];
    cible?: string;
  },
) {
  useAstuce.getState().poser({ texte, ...options });
}
