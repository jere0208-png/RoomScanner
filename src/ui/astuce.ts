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
   * UNE FAMILLE SE REMPLACE, ELLE NE FAIT PAS LA QUEUE.
   *
   * « Annulé : longueur du mur », puis « Annulé : épaisseur du mur » trois
   * appuis plus tard : c'est la dernière qui dit vrai. Une astuce de la
   * même famille que celle affichée (ou qu'une autre en attente) prend sa
   * place au lieu de s'empiler derrière — sans quoi la file raconterait,
   * pendant des secondes, des annulations déjà dépassées.
   */
  famille?: string;
  /**
   * ELLE RESTE tant que ce qu'elle dit est vrai (la pièce posée à côté du plan) :
   * les autres passent devant, et elle revient. La croix la ferme.
   */
  reste?: boolean;
  /** CE QUE DIT SA CROIX, quand la fermer est une réponse : le nom lu par VoiceOver, et ce qu'on en fait. */
  croix?: { nom: string; faire: () => void };
  /**
   * UN MOT D'ACCUEIL, que personne n'a demandé : « Votre premier plan est
   * prêt. » a remplacé ce qu'il fallait faire de la pièce qu'on venait de poser.
   * Il passe après toute réponse à un geste, et lui laisse l'écran.
   */
  accueil?: boolean;
  /** ELLE VAUT SUR TOUS LES ÉCRANS : un enregistrement, un envoi. Les autres parlent du plan, et s'en vont avec lui. */
  partout?: boolean;
}

interface EtatAstuce {
  courante: DonneesAstuce | null;
  file: DonneesAstuce[];
  poser: (a: DonneesAstuce) => void;
  fermer: () => void;
  /** Ce que disait cette famille n'est plus vrai. */
  retirer: (famille: string) => void;
  /** Retire les « Annuler » en attente : hors du plan, ils ne valent plus. */
  oublierLesAnnulations: () => void;
  /** On quitte le plan : ce qui parlait de lui se tait. « Annulé : étage refait » restait jusqu'à l'accueil. */
  quitterLePlan: () => void;
  /** Un scan commence : ce qui attendait parlait du plan. Rend ce qu'on a jeté. */
  toutOublier: () => DonneesAstuce[];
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
    if (st.courante?.texte === a.texte) return;
    if (st.file.some((x) => x.texte === a.texte)) return;
    // L'accueil attend que tout soit dit ; s'il est à l'écran, la réponse prend sa place.
    if (a.accueil && st.courante) {
      set({ file: [...st.file, a] });
      return;
    }
    if (st.courante?.accueil) {
      set({ courante: a });
      return;
    }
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
    // Un geste neuf est fait : « Annulé : … » parlait de celui d'avant, et cachait ce que la pièce posée avait à dire.
    if (a.famille === 'piece' && [st.courante, ...st.file].some((x) => x?.famille === 'historique')) {
      const file = st.file.filter((x) => x.famille !== 'historique');
      set(st.courante?.famille === 'historique' ? { courante: a, file } : { file: [...file, a] });
      return;
    }
    // Une astuce qui reste laisse passer les autres, et attend derrière elles.
    if (st.courante?.reste) {
      set({ courante: a, file: [st.courante, ...st.file] });
      return;
    }
    if (st.courante) {
      const fin = st.file.findIndex((x) => x.accueil || (x.reste && !a.reste));
      set({ file: fin < 0 ? [...st.file, a] : [...st.file.slice(0, fin), a, ...st.file.slice(fin)] });
      return;
    }
    set({ courante: a });
  },
  retirer: (famille) => {
    const st = get();
    const file = st.file.filter((x) => x.famille !== famille);
    if (st.courante?.famille !== famille) set({ file });
    else set({ courante: file[0] ?? null, file: file.slice(1) });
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
  quitterLePlan: () => {
    const st = get();
    const [suivante, ...reste] = [st.courante, ...st.file].filter((x): x is DonneesAstuce => !!x?.partout);
    set({ courante: suivante ?? null, file: reste });
  },
  toutOublier: () => {
    const { courante, file } = get();
    if (!courante) return [];
    set({ courante: null, file: [] });
    return [courante, ...file];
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
    partout?: boolean;
    reste?: boolean;
    accueil?: boolean;
    croix?: DonneesAstuce['croix'];
  },
) {
  useAstuce.getState().poser({ texte, ...options });
}
