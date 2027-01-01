/**
 * LA FEUILLE DU PLAN : l'encre grandit avec le papier.
 *
 * Relevé du patron, vidéo à l'appui (30/12/2026) : « au relâché, les traits
 * changent de clarté ». Sous les doigts, on agrandit une image du plan : tout
 * grossit d'un bloc. Au lâcher, le plan se redessinait avec des traits et des
 * noms de taille fixe à l'écran : après un agrandissement ils maigrissaient,
 * après une réduction ils noircissaient, et les noms cherchaient une nouvelle
 * place.
 *
 * Le dessin se calcule donc sur une FEUILLE, à l'échelle où il s'ouvre, et
 * c'est la feuille qu'on agrandit, comme on approche un papier : au lâcher, il
 * ne reste rien à changer — ni épaisseur, ni nom, ni calcul.
 *
 * Entre deux bornes seulement. Au-delà, l'encre s'arrête et la feuille
 * reprend de la place : un nom de soixante points n'apprend rien, le détail
 * qui apparaît, si. Au cadrage d'ouverture, l'encre vaut 1 : le plan est, au
 * point près, celui d'avant.
 */
export interface CadrageEcran {
  scale: number;
  toPx: (p: { x: number; z: number }) => { x: number; y: number };
  deltaToMeters: (dx: number, dy: number) => { x: number; z: number };
  toMeters: (px: { x: number; y: number }) => { x: number; z: number };
  /** De combien ce cadrage a tourné depuis l'ouverture, en radians : voir `lectureDuTrait`. */
  tour?: number;
}

interface Pose {
  zoom: number;
  ox: number;
  oy: number;
  rot: number;
}

interface P {
  x: number;
  y: number;
}

/** En dessous, un trait ne se voit plus : l'encre cesse de maigrir. */
export const ENCRE_MIN = 0.45;

/**
 * Les traits et les symboles grandissent avec le papier, presque jusqu'au bout
 * du zoom : aucun ne change d'épaisseur au lâcher, sur un studio comme sur
 * trente pièces, et le plan n'a pas à se redessiner.
 */
export const ENCRE_MAX_DES_TRAITS = 5;
/**
 * CE QUI SE LIT S'ARRÊTE BIEN PLUS TÔT — « tout semble disproportionné, le
 * texte » (patron, 30/12/2026) : à ×2, une cote de 20 points écrasait le titre
 * de la page, qui en fait 17. Un nom de pièce reste sous 15 points, une cote
 * sous 13, à tout zoom. Le mot s'arrête sous les doigts, pas au lâcher : voir
 * `contreEncre`.
 */
export const ENCRE_MAX_DES_NOMS = 1.4;
export const ENCRE_MAX_DES_COTES = 1.47;
/** Le chiffre qu'on vient de demander (mur choisi, règle, dégagements) : plus gros dès l'ouverture, il s'arrête au même point. */
export const ENCRE_MAX_DU_CHOISI = 1.25;
/**
 * LE NOM D'UNE PIÈCE PASSE AVANT SES COTES : on cherche d'abord où l'on est.
 * Une cote ne s'écrit jamais plus gros que le nom d'une grande pièce, à aucun
 * zoom. L'image partagée garde les siennes, plus grosses : elle ne s'agrandit pas.
 */
export const CORPS_DES_COTES = { mur: 8.5, troncon: 8.5, totale: 8.8 };
export const CORPS_SUR_L_IMAGE: typeof CORPS_DES_COTES = { mur: 10, troncon: 9.5, totale: 10.5 };
/** Au-delà, une pièce est grande : son nom ne descend pas sous `SERRE_DES_GRANDES`. */
export const GRANDE_PIECE = 8;
export const SERRE_DES_GRANDES = 0.85;

/** De combien un nom se resserre à l'ouverture pour tenir dans sa pièce. */
export const RESSERRES_DES_NOMS = [1, 0.85, 0.72];
/** Jusqu'où grandit chaque mot : un nom resserré grandit avec son plan jusqu'à la même taille que les autres. */
export const BORNES_DES_MOTS = [ENCRE_MAX_DU_CHOISI, ENCRE_MAX_DES_COTES, ...RESSERRES_DES_NOMS.map((f) => ENCRE_MAX_DES_NOMS / f)];
export const encreDuNom = (zoom: number, serre: number): number => encreDuPlan(zoom, ENCRE_MAX_DES_NOMS / serre);

export function encreDuPlan(zoom: number, max: number): number {
  return Math.min(max, Math.max(ENCRE_MIN, zoom));
}

/**
 * LA LARGEUR D'UN MOT DU PLAN, pour un corps de 1 — compté signe par signe sur
 * la police du téléphone, en gras. À tant par signe quel qu'il soit,
 * « Chambre 13 » se croyait de 10 % plus étroit qu'il n'est : il passait sur le
 * mur, et la pièce d'à côté lui mangeait son chiffre.
 */
export function largeurDuMot(t: string): number {
  let l = 0;
  for (const s of t) l += /[ijlîïI ’'.,·:]/.test(s) ? 0.31 : /[frt1()²/-]/.test(s) ? 0.44 : /[mwMW%]/.test(s) ? 0.92 : /[A-ZÀ-Þ4×≈]/.test(s) ? 0.71 : 0.62;
  return l;
}

/** De combien un mot se réduit, sur un plan agrandi de `zoom`, pour garder la taille où il s'arrête. */
export const contreEncre = (zoom: number, max: number): number => encreDuPlan(zoom, max) / zoom;

/** Le cadrage d'ouverture (`base`), agrandi, tourné et déplacé autour de `c`. */
export function cadrerLePlan(
  base: Pick<CadrageEcran, 'scale' | 'toPx' | 'toMeters'>,
  vue: Pose,
  c: P,
): CadrageEcran {
  const cos = Math.cos(vue.rot);
  const sin = Math.sin(vue.rot);
  const scale = base.scale * vue.zoom;
  return {
    scale,
    toPx: (p) => {
      const b = base.toPx(p);
      const dx = (b.x - c.x) * vue.zoom;
      const dy = (b.y - c.y) * vue.zoom;
      return { x: c.x + dx * cos - dy * sin + vue.ox, y: c.y + dx * sin + dy * cos + vue.oy };
    },
    /** Déplacement écran → déplacement monde (m), rotation/zoom déduits. */
    deltaToMeters: (dx, dy) => ({ x: (dx * cos + dy * sin) / scale, z: (-dx * sin + dy * cos) / scale }),
    /** Point de l'écran → point du monde : sert au tracé d'un mur. */
    toMeters: (px) => {
      const dx = px.x - c.x - vue.ox;
      const dy = px.y - c.y - vue.oy;
      return base.toMeters({
        x: (dx * cos + dy * sin) / vue.zoom + c.x,
        y: (-dx * sin + dy * cos) / vue.zoom + c.y,
      });
    },
  };
}

/**
 * LA FEUILLE TOURNE AUSSI. Deux doigts qui pincent tordent toujours un peu :
 * redessiner le plan pour deux degrés coûtait un lâcher entier, et tout ce qui
 * est écrit droit sautait. En deçà de cet angle (radians), la feuille se tourne
 * d'un bloc ; au-delà, le plan se redessine et ses petits mots se redressent.
 */
export const TOUR_MAX = Math.PI / 12;

/** L'angle auquel la feuille est dessinée : celui d'avant tant que la vue n'en est pas trop loin. */
export function tourDeLaFeuille(vue: number, dessinee: number, max = TOUR_MAX): number {
  const d = Math.atan2(Math.sin(vue - dessinee), Math.cos(vue - dessinee));
  return Math.abs(d) > max ? vue : dessinee;
}

/** Un mur scanné n'est jamais tout à fait d'aplomb : à moins de ces degrés, il est debout. */
const PRESQUE_DEBOUT = 10;

/**
 * DANS QUEL SENS SE LIT UN CHIFFRE écrit le long d'un trait (degrés, l'axe y
 * descend). UNE SEULE RÈGLE, à l'écran comme au PDF : jamais à l'envers, et
 * tout ce qui est debout se lit de bas en haut, comme la cote totale.
 *
 * Le sens suivait celui du tracé : sur un plan scanné, « 4,20 m » et « 1,80 m »
 * se lisaient de haut en bas à côté d'un « 6,48 m » de bas en haut.
 *
 * `tour` : tant que le plan est resté à peu près droit, une cote garde le sens
 * qu'elle avait à l'ouverture. Deux degrés de torsion ne la retournent pas.
 */
export function angleDeLecture(angle: number, tour = 0): number {
  const t = Math.abs(tour) <= TOUR_MAX ? (tour * 180) / Math.PI : 0;
  let d = (((angle - t) % 180) + 180) % 180;
  if (d > 90 - PRESQUE_DEBOUT) d -= 180;
  return d + t;
}

/** De combien le plan a tourné depuis l'ouverture, pour qui le lit : rien, tant qu'il est resté à peu près droit. */
export function tourLuDuPlan(tour: number): number {
  const t = Math.atan2(Math.sin(tour), Math.cos(tour));
  return Math.abs(t) <= TOUR_MAX ? 0 : t;
}
/** Un chiffre écrit à cet angle à l'ouverture (degrés), sur un plan tourné : il se retourne s'il est à l'envers, sans bouger. */
export function remettreALEndroit(angle: number, tourLu: number): number {
  if (!tourLu) return angle;
  const vu = angle + (tourLu * 180) / Math.PI;
  return Math.cos(((angleDeLecture(vu, tourLu) - vu) * Math.PI) / 180) < 0 ? angle + 180 : angle;
}

/** Le sens de lecture le long de `a`→`b`, et le côté où la cote se pose d'abord : au-dessus de ses lettres. */
export function lectureDuTrait(a: P, b: P, tour = 0): { angle: number; n: P } {
  const angle = angleDeLecture((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI, tour);
  const r = (angle * Math.PI) / 180;
  return { angle, n: { x: Math.sin(r), y: -Math.cos(r) } };
}

/** Où la feuille se pose à l'écran : agrandie de `encre` et tournée de `tour` autour de `c`, puis déplacée. */
export interface PoseDeLaFeuille {
  encre: number;
  /**
   * Pour le `transform` d'un groupe, TOUJOURS écrit, même quand la feuille est à
   * sa place. Sur l'iPhone, `react-native-svg` ne remet pas à zéro un groupe dont
   * le `transform` disparaît : il garde le dernier. « Recadrer » laissait donc les
   * murs où ils étaient pendant que les noms revenaient (patron, 01/01/2027).
   */
  transform: string;
  versEcran: (p: P) => P;
  versFeuille: (p: P) => P;
}

export function poserLaFeuille(encre: number, vue: { ox: number; oy: number }, c: P, tour = 0): PoseDeLaFeuille {
  const co = encre * Math.cos(tour);
  const si = encre * Math.sin(tour);
  const tx = c.x - co * c.x + si * c.y + vue.ox;
  const ty = c.y - si * c.x - co * c.y + vue.oy;
  return {
    encre,
    transform: `matrix(${co} ${si} ${-si} ${co} ${tx} ${ty})`,
    versEcran: (p) => ({ x: co * p.x - si * p.y + tx, y: si * p.x + co * p.y + ty }),
    versFeuille: (p) => {
      const dx = p.x - tx;
      const dy = p.y - ty;
      const k = encre * encre;
      return { x: (co * dx + si * dy) / k, y: (-si * dx + co * dy) / k };
    },
  };
}
