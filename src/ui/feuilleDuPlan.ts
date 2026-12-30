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
/** Les traits et les symboles suivent le papier jusque-là. */
export const ENCRE_TRAITS = 2.4;
/** Les noms et les cotes, un peu moins : passé seize points, un mot ne se lit pas mieux. */
export const ENCRE_TEXTES = 1.6;

export function encreDuPlan(zoom: number, max: number): number {
  return Math.min(max, Math.max(ENCRE_MIN, zoom));
}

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

/** Où la feuille se pose à l'écran : agrandie de `encre` autour de `c`, puis déplacée. */
export interface PoseDeLaFeuille {
  encre: number;
  /** Pour le `transform` d'un groupe ; absent quand la feuille est à sa place. */
  transform: string | undefined;
  versEcran: (p: P) => P;
  versFeuille: (p: P) => P;
}

export function poserLaFeuille(encre: number, vue: { ox: number; oy: number }, c: P): PoseDeLaFeuille {
  const tx = c.x * (1 - encre) + vue.ox;
  const ty = c.y * (1 - encre) + vue.oy;
  const aSaPlace = encre === 1 && tx === 0 && ty === 0;
  return {
    encre,
    transform: aSaPlace ? undefined : `matrix(${encre} 0 0 ${encre} ${tx} ${ty})`,
    versEcran: (p) => ({ x: p.x * encre + tx, y: p.y * encre + ty }),
    versFeuille: (p) => ({ x: (p.x - tx) / encre, y: (p.y - ty) / encre }),
  };
}
