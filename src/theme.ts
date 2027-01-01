/**
 * Système de design EchoPlan.
 * Blanc / gris / noir + un seul bleu saturé comme signature.
 * Deux palettes (claire et sombre), suivies automatiquement
 * selon le réglage d'apparence du téléphone.
 */
import { useColorScheme } from 'react-native';
import { useScanStore } from './store/scanStore';
import { paletteTeintee } from './ui/accents';

export interface Palette {
  bg: string;
  surface: string;
  /**
   * LA MÊME SURFACE, MAIS QU'ON TRAVERSE.
   *
   * Relevé du patron : « cette barre devrait avoir une opacité sur son fond
   * blanc », et pour le cartouche d'une pièce : « devrait avoir une opacité
   * du fond ». Ce qui se pose SUR le plan ne doit pas le trouer : un mur
   * qui passe dessous se devine, et l'on garde le dessin en tête pendant
   * qu'on le règle. Une opacité posée sur le bloc entier fanerait aussi son
   * texte ; c'est le FOND seul qui s'éclaircit.
   */
  surfaceVoile: string;
  surfaceSunken: string;
  /**
   * UNE CASE POSÉE SUR UNE FICHE. En sombre, la fiche EST la surface
   * creusée : les cases L, P, H en avaient la couleur exacte, et rien ne
   * disait plus qu'elles se touchent.
   */
  surfaceCase: string;
  ink: string;
  inkSoft: string;
  inkFaint: string;
  line: string;
  lineStrong: string;
  blue: string;
  blueDark: string;
  blueSoft: string;
  danger: string;
  green: string;
  amber: string;
  /*
    LES TEINTES DU MOT — quand l'alerte est ÉCRITE, pas peinte.

    Revue d'accessibilité : l'ambre #E8A13B ne fait que 2,2:1 sur blanc, le
    vert 2,6:1, le rouge 3,9:1 — sous les 4,5:1 du texte courant. « En
    attente », « retirer », un refus de saisie : les mots qui comptent le
    plus disparaissaient au soleil. `amber`, `green` et `danger` restent
    pour les pastilles, les points et les fonds, où la tache de couleur
    suffit ; ces trois-ci servent dès que la couleur est celle d'un MOT ou
    d'un pictogramme. Elles tiennent 4,5:1 sur le blanc, le fond de page et
    la surface creusée.
  */
  ambreTexte: string;
  vertTexte: string;
  dangerTexte: string;
  /*
    LE BLEU D'UN MOT. En plein soleil, « Chambre » choisie faisait 4,3:1 sur
    son sol pastel, et en sombre « 2D » 3,7:1 dans sa pastille. `blue` reste
    celui des boutons pleins et des traits : la signature ne bouge pas.
    UNE SILHOUETTE SUR SON ROND BLEU PÂLE (`blueSoft`) PREND CELUI-CI AUSSI :
    en sombre, `blue` n'y fait que 3,2:1, et deux fiches voisines avaient
    deux bleus. Rouge : `dangerTexte`, pour la même raison.
  */
  bleuTexte: string;
  sky: string;
  scanInk: string;
  scanPill: string;
  scanPillSoft: string;
}

export const light: Palette = {
  bg: '#F6F7F9',
  surface: '#FFFFFF',
  surfaceVoile: 'rgba(255,255,255,0.9)',
  surfaceSunken: '#EFF1F5',
  surfaceCase: '#EFF1F5',
  ink: '#0B0D12',
  inkSoft: '#5A6472',
  // Revue « Bernard » : #98A1AE faisait 2,6:1 sur blanc, illisible en
  // petits caractères. 4,5:1 désormais (le seuil WCAG du texte courant).
  // Revue de lisibilité : #6E7783 ne tenait 4,5:1 que sur le BLANC — 4,2 sur
  // le fond de page, 4,0 sur une surface creusée, 3,7 sur une tuile pastel.
  // #5F6873 tient 4,5:1 partout où il se pose (5,0 sur la surface creusée).
  inkFaint: '#5F6873',
  line: '#E7EAF0',
  lineStrong: '#D6DBE3',
  blue: '#1F5BFF',
  blueDark: '#0E3FD8',
  blueSoft: '#EBF0FF',
  danger: '#E5484D',
  green: '#1DB954',
  amber: '#E8A13B',
  ambreTexte: '#9A5B00',
  vertTexte: '#117A3B',
  dangerTexte: '#C62A30',
  bleuTexte: '#1C56F5',
  sky: '#3EB8E5',
  scanInk: '#F4F6FA',
  scanPill: 'rgba(12,14,20,0.72)',
  scanPillSoft: 'rgba(12,14,20,0.55)',
};

export const dark: Palette = {
  bg: '#0D1015',
  surface: '#151A21',
  surfaceVoile: 'rgba(21,26,33,0.9)',
  surfaceSunken: '#1D2530',
  surfaceCase: '#2A3441',
  ink: '#F2F5F9',
  inkSoft: '#A6B0BD',
  // Même revue : #808A97 tombait à 4,1:1 sur un bouton rehaussé et 3,5 sur
  // une tuile de l'accueil. #949EAB tient 4,5:1 sur toutes les surfaces.
  inkFaint: '#949EAB',
  line: '#242C37',
  lineStrong: '#35404E',
  // Blanc dessus à 4,62 : l'ancien #3D77FF tenait 3,98 (patron, 31/12/2026).
  blue: '#2F6BF5',
  blueDark: '#2A5CE8',
  blueSoft: '#17264A',
  danger: '#F0575C',
  green: '#2BC963',
  amber: '#EFAF52',
  // En sombre, l'ambre et le vert tiennent déjà ; le rouge s'éclaircit d'un
  // cran pour rester à 4,5:1 sur un bouton rehaussé.
  ambreTexte: '#EFAF52',
  vertTexte: '#2BC963',
  dangerTexte: '#F46D71',
  bleuTexte: '#8AB0FF',
  sky: '#54C4EE',
  scanInk: '#F4F6FA',
  scanPill: 'rgba(12,14,20,0.72)',
  scanPillSoft: 'rgba(12,14,20,0.55)',
};

/**
 * Palette du moment.
 *
 * `system` — le réglage par défaut — rend la main au téléphone : l'app
 * bascule quand iOS bascule, sans que personne y pense. « clair » et
 * « sombre » sont des choix DÉLIBÉRÉS, et ils l'emportent : un électricien
 * qui a forcé le sombre pour un tableau mal éclairé ne veut pas voir son
 * écran repasser en blanc parce que le soleil s'est levé.
 */
export function useTheme(): Palette {
  const pref = useScanStore((s) => s.themePref);
  const accent = useScanStore((s) => s.accentPref);
  const systeme = useColorScheme();
  const sombre =
    pref === 'dark' || (pref !== 'light' && systeme === 'dark');
  /*
    LA TEINTE D'ACCENT SE POSE ICI, ET NULLE PART AILLEURS.

    Un seul endroit décide de la palette du moment : les écrans continuent
    d'appeler `useTheme()` sans rien savoir de l'accent. Et `paletteTeintee`
    rend TOUJOURS le même objet pour un même couple — c'est ce qui permet au
    cache de `themedStyles`, qui mémorise par identité, de tomber juste.
    Voir `ui/accents`.
  */
  return paletteTeintee(
    sombre ? dark : light,
    accent,
    sombre ? 'sombre' : 'clair',
  );
}

/**
 * Fabrique de styles thémés : `const getStyles = themedStyles((c) => StyleSheet.create({...}))`
 * puis `const styles = getStyles(useTheme())`. Mémoïsé par palette (il n'y en a que deux).
 */
export function themedStyles<T>(factory: (c: Palette) => T): (c: Palette) => T {
  const cache = new Map<Palette, T>();
  return (c) => {
    let s = cache.get(c);
    if (!s) {
      s = rehausser(factory(c), c);
      cache.set(c, s);
    }
    return s;
  };
}

/** La palette est-elle sombre ? (luminance du fond) */
export function estSombre(c: Palette): boolean {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(c.bg);
  if (!m) return false;
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => parseInt(x, 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.35;
}

/**
 * Cette couleur se perd-elle sur ce fond ? Un blanc sur la fiche claire, un
 * noir sur la sombre — un beige ou un anthracite se voient encore.
 */
export function seConfond(hex: string, fond: string): boolean {
  const clarte = (h: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const v = parseInt(h.slice(i, i + 2), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
  };
  const [a, b] = [clarte(hex), clarte(fond)];
  return Math.max(a, b) / Math.min(a, b) < 1.25;
}

/**
 * LE PLAFOND DES GROS CARACTÈRES SUR L'HABILLAGE DU PLAN.
 *
 * Revue d'accessibilité : React Native multiplie la taille ET l'interligne
 * du texte par le réglage « Taille du texte » d'iOS. Les écrans de lecture
 * (feuilles, listes, profil, devis, accueil) le suivent sans limite — c'est
 * la règle. Mais l'habillage posé sur le plan vit dans des cellules de
 * hauteur fixe (la pastille et son mot, le bandeau des mesures) : dès
 * « Plus grand », « Décorer » chevauchait la pastille du dessus et la rangée
 * du bas se faisait rogner. Ces mots-là grossissent de 20 % au plus ; au-delà,
 * un appui long montre la loupe d'iOS (`accessibilityShowsLargeContentViewer`),
 * comme dans les barres d'onglets d'Apple.
 */
export const PLAFOND_BARRE = 1.2;

/** Le fond d'un bouton posé sur une surface, en sombre : un cran plus clair. */
export const SURFACE_BOUTON_SOMBRE = '#232B37';

/*
  EN SOMBRE, UN BOUTON NE SE DÉTACHE PAS PAR SON OMBRE — vu sur les vraies
  captures du simulateur : les pastilles « 2D », « Meubler »,
  « Édition » avaient le fond exact de la carte du plan, et l'ombre portée,
  noire sur du noir, ne se voit pas. Ce qui porte une ombre de bouton
  (rayon de 12 au plus : pas les cartes) prend, en sombre, une surface un
  cran plus claire — comme les surfaces « élevées » d'iOS.
*/
function rehausser<T>(styles: T, c: Palette): T {
  if (!estSombre(c) || !styles || typeof styles !== 'object') return styles;
  // Sans muter : un style peut être gelé.
  let copie: Record<string, unknown> | null = null;
  for (const [k, v] of Object.entries(styles as Record<string, unknown>)) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
    const st = v as { backgroundColor?: unknown; shadowRadius?: unknown };
    if (st.backgroundColor === c.surface && typeof st.shadowRadius === 'number' && st.shadowRadius <= 12) {
      copie ??= { ...(styles as Record<string, unknown>) };
      copie[k] = { ...st, backgroundColor: SURFACE_BOUTON_SOMBRE };
    }
  }
  return (copie ?? styles) as T;
}

/**
 * Rayons. Ils ont tous grandi d'un cran : un rayon serré sur une grande
 * surface est la signature d'une interface d'il y a dix ans, et l'écart
 * entre un champ (12) et une carte (22) est ce qui donne la hiérarchie.
 */
export const radius = {
  sm: 12,
  md: 16,
  lg: 22,
  pill: 999,
};

export const spacing = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 24,
  xl: 36,
};

/**
 * Deux ombres, pas une.
 *
 * `shadowCard` pose une surface sur le fond : large, très diffuse, presque
 * invisible — c'est elle qui remplace les liserés, qu'on empile trop vite
 * jusqu'à quadriller l'écran. `shadowLift` soulève ce qui appelle le doigt
 * (bouton principal, bouton flottant) : plus courte, plus dense, et teintée
 * de la couleur du bouton pour que la lumière ait l'air de venir de lui.
 */
export const shadowCard = {
  shadowColor: '#0B0D12',
  shadowOpacity: 0.07,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 6 },
  elevation: 3,
};

export const shadowLift = {
  shadowColor: '#0B0D12',
  shadowOpacity: 0.14,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 5 },
  elevation: 6,
};

/**
 * L'OMBRE D'UN ÉLÉMENT D'ACTION — neutre, courte, posée.
 *
 * Elle était de la couleur du bouton : un halo bleu sous chaque bouton bleu
 * (`glow`). Relevé du patron : « rien ne doit faire vieillot ». Le halo
 * coloré est l'effet qui date le plus une interface ; les grandes
 * applications posent leurs boutons avec une ombre grise, courte, qui dit
 * « au-dessus » sans rien éclairer.
 */
/**
 * L'OMBRE D'UN BOUTON ROND OU D'UNE PASTILLE — à peine posée.
 *
 * Relevé du patron, après un passage en verre : « le design des boutons
 * grisés et le contour de faible qualité qui présente des pixels ne me
 * plaisent pas ». Le verre d'iOS, posé sur une page claire et unie, n'a
 * rien à flouter : il rend un disque gris, qui se lit comme un bouton
 * éteint ; et son filet d'un demi-point, dessiné par React Native en image
 * redimensionnée, sortait crénelé. Les boutons des barres et les pastilles
 * du plan reviennent donc au BLANC PLEIN — net, vectoriel — avec cette
 * ombre-ci : grise, courte, très légère. Le verre ne reste que là où il a
 * une image à flouter : la visite à la première personne.
 */
export const ombreBouton = {
  shadowColor: '#0B0D12',
  shadowOpacity: 0.08,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
  elevation: 2,
};

export const ombreAction = {
  shadowColor: '#0B0D12',
  shadowOpacity: 0.12,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 4 },
  elevation: 4,
};
