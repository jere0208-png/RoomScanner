/**
 * OÙ SE POSENT LES ÉTIQUETTES DE SURFACE SUR LA MAQUETTE.
 *
 * Contrôle design du 30/12 : posées au centre de leur pièce sans se regarder,
 * « Entrée » recouvrait « Salle d'eau », qui barrait elle-même un mur noir.
 * Chacune cherche la place la plus proche de son centre qui tient dans sa
 * pièce sans toucher les autres ; faute de mieux, la moins mauvaise.
 */
export interface Etiquette3D {
  x: number;
  y: number;
  w: number;
  h: number;
  /** L'ouverture de la pièce, à l'écran : là où l'on voit dedans. */
  contour: { x: number; y: number }[];
}

const PAS = 6;
const RAYON = 8;
/** L'air entre deux étiquettes, et entre une étiquette et son mur. */
const AIR = 6;
/** Ce qu'un coin peut mordre sur un mur sans qu'on le remarque. */
const MUR = 8;

const DECALAGES = (() => {
  const d: [number, number][] = [];
  for (let i = -RAYON; i <= RAYON; i++) for (let j = -RAYON; j <= RAYON; j++) d.push([i * PAS, j * PAS]);
  return d.sort((p, q) => p[0] ** 2 + p[1] ** 2 - (q[0] ** 2 + q[1] ** 2));
})();

const dansLeContour = (x: number, y: number, c: { x: number; y: number }[]) => {
  let dedans = false;
  for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
    if (c[i].y > y !== c[j].y > y && x < ((c[j].x - c[i].x) * (y - c[i].y)) / (c[j].y - c[i].y) + c[i].x) dedans = !dedans;
  }
  return dedans;
};

export interface PlaceDEtiquette {
  x: number;
  y: number;
  /** Le nom seul : la surface ne tenait pas. */
  court: boolean;
}

type Boite = { x: number; y: number; w: number; h: number };

/**
 * `obstacles` : ce qu'aucune ne doit couvrir (les cotes). `hauteurDuNom` : la
 * hauteur d'une étiquette réduite à son nom, essayée quand l'entière en
 * couvrirait une autre ou sortirait de sa pièce ; `null` quand rien ne tient —
 * maison très inclinée, deux étiquettes l'une sur l'autre ne disent plus rien.
 * Son centre ne quitte jamais sa pièce.
 */
export function rangerLesEtiquettes(
  etiquettes: Etiquette3D[],
  obstacles: Boite[] = [],
  hauteurDuNom = 0,
): (PlaceDEtiquette | null)[] {
  const aire = (e: Etiquette3D) => {
    const xs = e.contour.map((p) => p.x);
    const ys = e.contour.map((p) => p.y);
    return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
  };
  // Les petites pièces d'abord : elles ont le moins de choix.
  const ordre = etiquettes.map((_, i) => i).sort((p, q) => aire(etiquettes[p]) - aire(etiquettes[q]));
  let posees: Boite[] = [];

  const surLaMaison = (x: number, y: number) => etiquettes.some((e) => dansLeContour(x, y, e.contour));

  const chercher = (e: Etiquette3D, h: number) => {
    // Seuls les obstacles à portée comptent.
    const pres = obstacles.filter(
      (p) => Math.abs(p.x - e.x) < PAS * RAYON + (e.w + p.w) / 2 + AIR && Math.abs(p.y - e.y) < PAS * RAYON + (h + p.h) / 2 + AIR,
    );
    let mieux = Infinity;
    let place = { x: e.x, y: e.y, couvre: false, sort: 0, dehors: 0 };
    for (const [dx, dy] of DECALAGES) {
      const x = e.x + dx;
      const y = e.y + dy;
      // Hors de sa pièce, elle nommerait la voisine, ou le vide.
      if ((dx || dy) && !dansLeContour(x, y, e.contour)) continue;
      let prix = 0;
      let couvre = false;
      let sort = 0;
      let dehors = 0;
      for (const p of posees) {
        const lx = (e.w + p.w) / 2 + AIR - Math.abs(x - p.x);
        const ly = (h + p.h) / 2 + AIR - Math.abs(y - p.y);
        if (lx > 0 && ly > 0) {
          prix += 1 + (lx * ly) / (e.w * h);
          if (lx > AIR - 2 && ly > AIR - 2) couvre = true;
        }
      }
      // Un chiffre caché se remarque plus qu'un coin qui dépasse de la pièce.
      if (pres.some((p) => Math.abs(x - p.x) < (e.w + p.w) / 2 + AIR / 2 && Math.abs(y - p.y) < (h + p.h) / 2 + AIR / 2)) {
        prix += 1.7;
        couvre = true;
      }
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        if (!dansLeContour(x + sx * (e.w / 2 + AIR / 2), y + sy * (h / 2 + AIR / 2), e.contour)) {
          prix += 0.4;
          sort++;
          // Dépasser chez la voisine se lit ; dépasser dans le vide, sur les cotes, fait négligé.
          if (!surLaMaison(x + sx * (e.w / 2 - MUR), y + sy * (h / 2 - MUR))) {
            prix += 0.7;
            dehors++;
          }
        }
      }
      const libre = prix === 0;
      // Trop grande pour sa pièce, elle ne s'en éloigne pas pour gagner un coin.
      prix += Math.hypot(dx, dy) * 0.017;
      if (prix < mieux - 1e-6) {
        mieux = prix;
        place = { x, y, couvre, sort, dehors };
      }
      if (libre) break;
    }
    return place;
  };

  const ranger = (nomsSeuls: boolean) => {
    posees = [];
    const out: (PlaceDEtiquette | null)[] = etiquettes.map(() => null);
    for (const i of ordre) {
      const e = etiquettes[i];
      // Une étiquette sans nom n’a rien à réduire.
      const reductible = hauteurDuNom > 0 && hauteurDuNom + 8 < e.h;
      let h = nomsSeuls && reductible ? hauteurDuNom : e.h;
      let p = chercher(e, h);
      if (h === e.h && reductible && (p.couvre || p.sort > 0)) {
        const q = chercher(e, hauteurDuNom);
        if ((p.couvre && !q.couvre) || (p.couvre === q.couvre && (q.dehors < p.dehors || (q.dehors === p.dehors && q.sort < p.sort)))) {
          p = q;
          h = hauteurDuNom;
        }
      }
      if (hauteurDuNom > 0 && p.couvre) continue;
      out[i] = { x: p.x, y: p.y, court: h !== e.h };
      posees.push({ x: p.x, y: p.y, w: e.w, h });
    }
    return out;
  };
  const muettes = (l: (PlaceDEtiquette | null)[]) => l.filter((p) => !p).length;
  const entieres = ranger(false);
  if (hauteurDuNom === 0 || muettes(entieres) === 0) return entieres;
  // Une pièce sans nom gêne plus que cinq pièces sans surface.
  const courtes = ranger(true);
  return muettes(courtes) < muettes(entieres) ? courtes : entieres;
}
