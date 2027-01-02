/**
 * DEUX APPAREILS NE SE SUPERPOSENT JAMAIS EN SILENCE — glissée sur une autre, une
 * prise se posait exactement dessus : deux au métré, une seule au mur (02/01/2027).
 *
 * LE PLUS LOGIQUE, POUR UN ÉLECTRICIEN. À la même hauteur, deux du même genre
 * (des prises, RJ45 et TV compris ; ou des interrupteurs) passent sous une même
 * plaque : double, triple, quadruple, au bout de l'ensemble le plus proche du doigt.
 * Sinon (une prise et un interrupteur, un circuit spécialisé, un tableau, une
 * plaque déjà pleine, une autre hauteur), la place libre la plus proche, à la hauteur choisie.
 */
import { ENTRAXE, FIXTURES, overlaps, PLAQUE, type FixtureKind } from './electrical';

/** Ce qui occupe une face : où, à quelle hauteur, sous quelle plaque. */
export interface SurLaFace {
  id: string;
  kind: FixtureKind;
  x: number;
  y: number;
  group?: string;
}

/** Quatre postes : la plus longue plaque qui se vend partout. */
export const POSTES_MAX = 4;

const SOUS_UNE_PLAQUE = new Set<FixtureKind>(['prise', 'rj45', 'tv', 'inter', 'va', 'poussoir', 'variateur', 'volet', 'interGeneral']);
/** Un mécanisme simple, qui partage sa plaque. Le 20 A, le 32 A, le tableau, une plaque toute faite ont la leur. */
export const partageSaPlaque = (kind: FixtureKind): boolean => SOUS_UNE_PLAQUE.has(kind);

const COMMANDES = new Set<FixtureKind>(['inter', 'va', 'poussoir', 'variateur', 'volet', 'interGeneral']);
/** Une prise et un interrupteur ne partagent pas leur plaque : chacun la sienne, côte à côte (choix voté). */
const memeGenre = (l: SurLaFace[]): boolean => l.every((o) => COMMANDES.has(o.kind) === COMMANDES.has(l[0].kind));

export interface Rangement {
  /** De combien le bloc se décale. */
  dx: number;
  dy: number;
  /** L'appareil qu'il rejoint sous sa plaque ; `null` : il reste à lui, à côté. */
  avec: string | null;
}

export interface FaceARanger {
  /** Ce qu'on vient de poser : un appareil, ou sa plaque entière. */
  bloc: SurLaFace[];
  autres: SurLaFace[];
  longueur: number;
  /** Les morceaux de mur plein à la hauteur du bloc, monté de `dy` : sous une fenêtre, l'allège en est un. */
  pleins: (dy: number) => { x0: number; x1: number }[];
  /** « Séparer » : il part à côté, sans rejoindre personne. */
  seul?: boolean;
  /** Retourné ou séparé, il peut aussi tomber dans une baie ou au-delà du mur : à rentrer, même sans voisin. */
  rentrer?: boolean;
  /** Où le doigt a touché, quand ce n'est pas là qu'on l'a posé (dans une baie) : la place se cherche autour. */
  doigt?: number;
  /** La hauteur change avec la place (au-dessus d'un plan de travail) : de combien, décalé de `dx`. */
  dyA?: (dx: number) => number;
  /** La hauteur du mur : le rang plein, il cherche au-dessus puis au-dessous. Absente : il ne change pas de hauteur. */
  haut?: number;
  /** Jusqu'où il monte quand c'est une baie, et non un voisin, qui le chasse : pas une prise au-dessus d'une porte. */
  hautSansVoisin?: number;
}

/** Ce que le bloc recouvre. */
export const recouverts = (bloc: SurLaFace[], autres: SurLaFace[], dx = 0, dy = 0): SurLaFace[] =>
  autres.filter((o) => bloc.some((b) => overlaps({ ...b, x: b.x + dx, y: b.y + dy }, o)));

/** `null` : rien à ranger. `plein` : aucune place sur ce mur à cette hauteur. */
export function rangerSansSuperposer(v: FaceARanger): Rangement | 'plein' | null {
  const dessous = recouverts(v.bloc, v.autres);
  const bord = (b: SurLaFace, s: 1 | -1) => b.x + (s * FIXTURES[b.kind].w) / 2;
  const g = Math.min(...v.bloc.map((b) => bord(b, -1)));
  const d = Math.max(...v.bloc.map((b) => bord(b, 1)));
  const milieu = (g + d) / 2;
  const parHauteur = new Map<number, { x0: number; x1: number }[]>();
  const surLeMur = (dx: number, dy: number) => {
    if (!parHauteur.has(dy)) parHauteur.set(dy, v.pleins(dy));
    return g + dx >= -1e-6 && d + dx <= v.longueur + 1e-6 && parHauteur.get(dy)!.some((p) => g + dx >= p.x0 - 1e-6 && d + dx <= p.x1 + 1e-6);
  };

  const personne = dessous.length === 0;
  if (v.bloc.length === 0 || (personne && (!v.rentrer || surLeMur(0, 0)))) return null;

  if (!v.seul && !personne) {
    const [voisin] = [...dessous].sort((a, b) => Math.hypot(a.x - milieu, a.y - v.bloc[0].y) - Math.hypot(b.x - milieu, b.y - v.bloc[0].y));
    const plaque = voisin.group ? v.autres.filter((o) => o.group === voisin.group) : [voisin];
    const aPlat = (l: SurLaFace[]) => l.every((o) => Math.abs(o.y - l[0].y) < 0.005);
    const ensemble =
      [...plaque, ...v.bloc].every((o) => partageSaPlaque(o.kind)) &&
      memeGenre([...plaque, ...v.bloc]) &&
      plaque.length + v.bloc.length <= POSTES_MAX &&
      aPlat(plaque) &&
      aPlat(v.bloc) &&
      Math.abs(voisin.y - v.bloc[0].y) <= PLAQUE / 2;
    if (ensemble) {
      const dy = voisin.y - v.bloc[0].y;
      const [x0, x1] = [Math.min(...plaque.map((o) => o.x)), Math.max(...plaque.map((o) => o.x))];
      const [b0, b1] = [Math.min(...v.bloc.map((o) => o.x)), Math.max(...v.bloc.map((o) => o.x))];
      const tiers = v.autres.filter((o) => !plaque.includes(o));
      // À droite d'abord quand on est tombé pile dessus : le sens de lecture.
      const bouts = [x1 + ENTRAXE - b0, x0 - ENTRAXE - b1];
      if ((b0 + b1) / 2 < (x0 + x1) / 2 - 1e-6) bouts.reverse();
      const dx = bouts.find((k) => surLeMur(k, dy) && recouverts(v.bloc, tiers, k, dy).length === 0);
      // Celui d'à côté, au bout de la plaque : c'est par rapport à lui qu'on change de côté.
      if (dx !== undefined) return { dx, dy, avec: plaque.find((o) => o.x === (dx === x1 + ENTRAXE - b0 ? x1 : x0))!.id };
    }
  }

  const autour = (v.doigt ?? milieu) - milieu;
  const sens = v.doigt !== undefined || personne || milieu >= dessous[0].x - 1e-6 ? [1, -1] : [-1, 1];
  const libre = (dx: number, dy: number) => surLeMur(dx, dy) && recouverts(v.bloc, v.autres, dx, dy).length === 0;
  for (let k = v.doigt === undefined ? 1 : 0; k * 0.01 <= v.longueur; k++) {
    for (const s of sens) {
      const dx = autour + s * k * 0.01;
      const dy = v.dyA?.(dx) ?? 0;
      if (libre(dx, dy)) return { dx, dy, avec: null };
    }
  }
  const haut = personne ? v.hautSansVoisin ?? v.haut : v.haut;
  if (haut !== undefined) {
    const demi = Math.max(...v.bloc.map((b) => FIXTURES[b.kind].h / 2));
    for (let k = 1; k * 0.05 <= haut; k++) {
      for (const dy of [k * 0.05, -k * 0.05]) {
        if (v.bloc.some((b) => b.y + dy < demi || b.y + dy > haut - demi)) continue;
        for (let i = 0; i * 0.05 <= v.longueur; i++) {
          const dx = [autour + i * 0.05, autour - i * 0.05].find((x) => libre(x, dy));
          if (dx !== undefined) return { dx, dy, avec: null };
        }
      }
    }
  }
  return personne ? null : 'plein';
}
