/**
 * LA LUMIÈRE DES LUMINAIRES — d'où elle part, avec quelle force, dans quelle forme.
 *
 * Demande du patron (31/12/2026) : « refais entièrement le système d'éclairage,
 * allume-les par défaut lors de la visite ».
 *
 * CE QUI NE DOIT PAS REVENIR. L'ancien système allumait de vraies lampes, une à
 * une, sous le doigt : la carte graphique les recalculait à chaque image, il
 * fallait en éteindre au loin, et elles blanchissaient les meubles. Il ajoutait
 * aussi des boutons et un réglage à la visite, où l'on vient seulement marcher.
 *
 * ICI, TOUT EST CALCULÉ AVANT D'ENTRER. Chaque luminaire se résume à quelques
 * FOYERS (un point, un sens, un faisceau, une force) ; le natif les ajoute au
 * jour des fenêtres dans la même image (`RoomScanJour.m`), avec leurs ombres et
 * ce que les murs renvoient. Pendant la marche, il n'y a pas une lampe de plus :
 * quarante spots coûtent autant que zéro, et aucun ne s'allume sous les yeux.
 */
import type { ObjectData } from 'react-native-room-scan';
import { pointDe, luminaireDeLaPose, type PoseDAppareil } from './appareils3d';
import { roomUse } from './nfc15100';
import type { RoomKind } from './furniture';
import type { Pt } from './floorplan';
import {
  empriseDe,
  fluxDe,
  hauteurDuCorps,
  modeleDe,
  spotsDuRail,
  type Contexte,
  type LuminaireComplet,
} from './luminaires';
import { jalonsDuRuban, longueurDuRuban } from './ruban';

/** Un foyer de lumière, en mètres. */
export interface Foyer {
  x: number;
  y: number;
  z: number;
  /** Vers où il éclaire (unitaire). */
  dx: number;
  dy: number;
  dz: number;
  /** Intensité dans l'axe (candelas). */
  cd: number;
  /** Cosinus du bord du faisceau, et de la zone pleine. */
  dehors: number;
  dedans: number;
  /** Ce qui part dans toutes les autres directions (0 : rien ; 1 : un globe). */
  partout: number;
  /** Son rayon (m) : plus il est large, plus ses ombres sont douces. */
  rayon: number;
  /** Du blanc franc (0) au doré (1). */
  chaleur: number;
}

export const NOMBRES_PAR_FOYER = 12;
const CHALEUR = { 2700: 1, 3000: 0.72, 4000: 0.12 } as const;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Un foyer de `lm` lumens : la force se déduit du flux et de l'ouverture. */
function foyer(lm: number, p: [number, number, number], d: [number, number, number], ouverture: number, partout: number, rayon: number, chaleur: number): Foyer {
  // `ouverture` est l'angle à mi-force ; le bord réel déborde, d'un fondu.
  const demi = Math.min(ouverture, 170) / 2;
  const dedans = Math.cos(rad(demi * 0.55));
  const dehors = Math.cos(rad(Math.min(89, demi * 1.4)));
  const angle = 2 * Math.PI * (1 - (dedans + dehors) / 2);
  const n = Math.hypot(...d) || 1;
  return {
    x: p[0], y: p[1], z: p[2], dx: d[0] / n, dy: d[1] / n, dz: d[2] / n,
    cd: lm / (4 * Math.PI * partout + (1 - partout) * angle),
    dehors, dedans, partout, rayon, chaleur,
  };
}

/**
 * LES FOYERS D'UN LUMINAIRE, depuis son diffuseur et non son support : au
 * plafond, autour de son point (y vers le bas négatif) ; au mur, `z` vers la
 * pièce. Un point ne s'approche jamais à moins de huit centimètres d'une paroi :
 * le calcul range la pièce en cubes de cinq.
 */
export function foyersDuLuminaire(l: LuminaireComplet, trace?: { points: Pt[]; ferme: boolean }): Foyer[] {
  const m = modeleDe(l.modele);
  if (!m) return [];
  const chaud = CHALEUR[l.blanc];
  const T = l.taille;
  const corps = hauteurDuCorps(m, T);
  const bas = -(l.descente ?? 0);
  const [c, s] = [Math.cos(l.angle), Math.sin(l.angle)];
  const lm = fluxDe(l);
  const BAS: [number, number, number] = [0, -1, 0];
  const HAUT: [number, number, number] = [0, 1, 0];
  const un = (part: number, p: [number, number, number], d: [number, number, number], o: number, partout = 0, r = 0.03) =>
    foyer(lm * part, p, d, o, partout, r, chaud);

  if (m.pose === 'ruban') {
    const points = trace?.points ?? [];
    if (points.length < 2) return [];
    const corniche = l.modele === 'ruban-corniche';
    const j = jalonsDuRuban(points, trace!.ferme, corniche ? 0.1 : 0.2, 90);
    const total = fluxDe(l, longueurDuRuban(points, trace!.ferme));
    // Le foyer d'une corniche se prend juste sous sa moulure : il rase ainsi le plafond, loin devant elle.
    return j.map((q) => foyer(total / j.length, [q.x, corniche ? -0.12 : -0.08, q.z], corniche ? HAUT : BAS, corniche ? 150 : 120, corniche ? 0.02 : 0.04, corniche ? 0.25 : 0.18, chaud));
  }
  /** Le long du luminaire, à `x` mètres de son centre. */
  const le = (x: number, y: number): [number, number, number] => [x * c, y, x * s];
  switch (l.modele) {
    // --- suspendus
    case 'abat-jour':
      return [un(0.62, [0, bas + 0.02, 0], BAS, 110, 0.3, T * 0.3), un(0.38, [0, bas + corps, 0], HAUT, 100, 0.2, T * 0.25)];
    case 'dome':
    case 'cloche':
    case 'cone-ceramique':
      return [un(0.85, [0, bas + corps * 0.35, 0], BAS, m.faisceau - 8, 0, T * 0.15)];
    case 'cylindre':
      return [un(1, [0, bas - 0.01, 0], BAS, m.faisceau, 0, T * 0.4)];
    case 'disque-suspendu':
      return [un(1, [0, bas - 0.02, 0], BAS, 120, 0.03, T * 0.35)];
    case 'anneau':
      return [0, 1, 2, 3, 4, 5].map((k) => un(1 / 6, [Math.cos((k * Math.PI) / 3) * T * 0.46, bas - 0.02, Math.sin((k * Math.PI) / 3) * T * 0.46], BAS, 125, 0.18, 0.06));
    case 'tressee':
      return [un(0.75, [0, bas + corps * 0.5, 0], BAS, 120, 0.55, 0.08)];
    case 'lamelles':
      return [un(0.85, [0, bas + corps * 0.4, 0], BAS, 110, 0.45, T * 0.3)];
    case 'trois-globes':
      return [0, 1, 2].map((k) => {
        const t = (k / 3) * Math.PI * 2 + 0.4;
        const [x, z] = [Math.cos(t) * T * 0.3, Math.sin(t) * T * 0.3];
        return un(1 / 3, [x * c - z * s, bas + k * T * 0.45 + T * 0.2, x * s + z * c], BAS, 120, 1, T * 0.2);
      });
    case 'barre': {
      const n = Math.max(3, Math.round(T / 0.35));
      return Array.from({ length: n }, (_, k) => un(1 / n, le(((k + 0.5) / n - 0.5) * T, bas - 0.02), BAS, 120, 0.05, 0.08));
    }
    case 'trois-alignes':
      return [-1, 0, 1].map((k) => un(0.29, le(k * (T / 2 - 0.09), bas + 0.03), BAS, m.faisceau + 10, 0, 0.05));
    // --- au plafond
    case 'plafonnier-disque':
    case 'plafonnier-carre':
      return [un(1, [0, -0.09, 0], BAS, 125, 0.04, T * 0.35)];
    case 'plafonnier-tissu':
      // Le tissu éclaire aussi le plafond, tout autour de lui.
      return [un(0.72, [0, -0.17, 0], BAS, 120, 0.3, T * 0.35), un(0.28, [0, -0.2, 0], HAUT, 150, 0.1, T * 0.5)];
    case 'spot-double':
      return [-1, 1].map((k) => un(0.5, le(k * T * 0.24, -0.08), [Math.sin(k * 0.12) * c, -1, Math.sin(k * 0.12) * s], m.faisceau));
    case 'spot-orientable':
      return [un(1, [0, -0.08, 0], [Math.tan(0.35) * c, -1, Math.tan(0.35) * s], m.faisceau)];
    case 'rail': {
      const n = spotsDuRail(T);
      return Array.from({ length: n }, (_, k) => {
        const t = k % 2 ? -0.45 : 0.45;
        // Les têtes penchent en travers du rail, une fois sur deux de l'autre côté.
        const z = Math.sin(t);
        return un(1 / n, le(((k + 0.5) / n - 0.5) * T, -0.14), [-z * s, -Math.cos(t), z * c], m.faisceau);
      });
    }
    // --- au mur
    case 'applique-haut-bas':
      return [un(0.5, [0, 0.05, 0.13], [0, 1, 0], 88, 0, 0.1), un(0.5, [0, -0.05, 0.13], [0, -1, 0], 88, 0, 0.1)];
    case 'applique-abat-jour':
      return [un(0.45, [0, corps * 0.55, T / 2 + 0.04], HAUT, 95, 0.12, T * 0.25), un(0.55, [0, -corps * 0.45, T / 2 + 0.04], BAS, 110, 0.2, T * 0.25)];
    case 'liseuse':
      return [un(1, [0, -0.06, Math.max(0.1, T + 0.01)], [0, -Math.cos(0.42), Math.sin(0.42)], 55)];
    case 'applique-disque':
      // Il éclaire derrière lui : un anneau de huit foyers, contre le mur.
      return [0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
        const t = (k * Math.PI) / 4;
        return un(0.11, [Math.cos(t) * T * 0.5, Math.sin(t) * T * 0.5, 0.08], [Math.cos(t), Math.sin(t), -0.25], 150, 0.1, 0.05);
      });
    case 'barre-de-miroir': {
      const n = Math.max(2, Math.round(T / 0.3));
      return Array.from({ length: n }, (_, k) => un(1 / n, [((k + 0.5) / n - 0.5) * T, -0.03, 0.12], [0, -0.6, 0.8], 150, 0.12, 0.05));
    }
    default: {
      // Les sphères et les opalins : partout, depuis leur centre.
      const y = m.pose === 'suspendu' ? bas + (l.modele === 'verre-souffle' ? corps * 0.55 : corps / 2) : m.pose === 'mural' ? 0 : -Math.max(0.09, corps * 0.6);
      if (m.pose === 'mural') return [un(1, [0, 0, 0.05 + T / 2], [0, 0, 1], 120, 1, T / 2)];
      if (m.forme === 'cone') return [un(1, [0, Math.min(-0.08, -corps - 0.01), 0], BAS, m.faisceau, 0, 0.03)];
      return [un(1, [0, y, 0], BAS, 120, 1, T * 0.4)];
    }
  }
}

/** Tous les foyers de la scène, à leur place. */
export function foyersDeLaScene(appareils: readonly PoseDAppareil[]): Foyer[] {
  const out: Foyer[] = [];
  for (const p of appareils) {
    if (p.genre === 'plafond' && p.plafond === 'ventilateur') {
      out.push({ ...foyer(1200, [p.x, p.y - 0.4, p.z], [0, -1, 0], 130, 0.05, 0.06, CHALEUR[3000]) });
      continue;
    }
    const point = pointDe(p);
    if (!point) continue;
    const locaux = foyersDuLuminaire(luminaireDeLaPose(p, point), p.trace ? { points: p.trace, ferme: !!p.ferme } : undefined);
    // Au mur, `x` local suit la face vers la droite (voir `groupesDesAppareils`).
    const [X, Z]: [[number, number], [number, number]] = p.genre === 'plafond' ? [[1, 0], [0, 1]] : [[p.nz, -p.nx], [p.nx, p.nz]];
    for (const f of locaux) {
      out.push({
        ...f,
        x: p.x + X[0] * f.x + Z[0] * f.z,
        y: p.y + f.y,
        z: p.z + X[1] * f.x + Z[1] * f.z,
        dx: X[0] * f.dx + Z[0] * f.dz,
        dz: X[1] * f.dx + Z[1] * f.dz,
      });
    }
  }
  return out;
}

/** Ce que la vue native reçoit : douze nombres par foyer. */
export const foyersEnNombres = (foyers: readonly Foyer[]): number[] =>
  foyers.flatMap((f) => [f.x, f.y, f.z, f.dx, f.dy, f.dz, f.cd, f.dehors, f.dedans, f.partout, f.rayon, f.chaleur]);

// ------------------------------------------------------- la pièce du point

/** Ce sous quoi l'on ne passe pas : une suspension peut y descendre. */
const SOUS_LA_SUSPENSION = /table|island|ilot|îlot|bed|lit|desk|bureau|counter|comptoir/i;

/**
 * CE QUE LA PIÈCE DIT D'UN POINT : son usage, sa hauteur, et s'il est au-dessus
 * d'un meuble. La maquette, la visite, la vue de face et l'écran des réglages
 * lisent ce contexte ici : le même point a partout le même luminaire.
 */
export function contexteDuPoint(
  roomId: string | null | undefined,
  hauteur: number,
  rooms?: readonly { id: string; name?: string; kind?: RoomKind | null }[],
  at?: Pt,
  meubles?: readonly Pick<ObjectData, 'category' | 'transform' | 'width' | 'depth'>[],
): Contexte {
  const r = rooms?.find((x) => x.id === roomId);
  return {
    usage: r ? roomUse(r.name ?? '', r.kind) : undefined,
    hauteur: hauteur > 0.5 ? hauteur : undefined,
    surMeuble: !!at && !!meubles?.some((o) => {
      if (!SOUS_LA_SUSPENSION.test(o.category)) return false;
      const t = o.transform;
      const n = Math.hypot(t[0], t[2]) || 1;
      const [ux, uz] = [t[0] / n, t[2] / n];
      const [dx, dz] = [at.x - t[12], at.z - t[14]];
      return Math.abs(dx * ux + dz * uz) <= o.width / 2 && Math.abs(-dx * uz + dz * ux) <= o.depth / 2;
    }),
  };
}

// ------------------------------------------------------- la maquette, le soir

export interface Eclat {
  /** Combien sous le plafond part la lumière (m). */
  descente: number;
  /** Le halo, en part du halo courant : un gros abat-jour rayonne plus loin qu'un spot. */
  part: number;
  /** La lueur et son cœur, dans le blanc de la lampe. */
  lueur: string;
  coeur: string;
  /** Un faisceau : son demi-angle (rad). Absent : la lumière part de tous côtés. */
  demi?: number;
  /** Ce qu'il en reste, baissé (0 à 1). */
  force: number;
}

const LUEURS = {
  2700: { lueur: '#FFC96B', coeur: '#FFF3CE' },
  3000: { lueur: '#FFD68C', coeur: '#FFF7DF' },
  4000: { lueur: '#FFEFC9', coeur: '#FFFEF8' },
} as const;

/** L'éclat d'un luminaire sur la maquette : il part du diffuseur, dans la forme du modèle. */
export function eclatDe(l: LuminaireComplet): Eclat {
  const m = modeleDe(l.modele);
  const f = foyersDuLuminaire(l);
  const y = f.length > 0 ? f.reduce((t, x) => t + x.y, 0) / f.length : -0.05;
  const force = 0.45 + 0.55 * l.intensite;
  return {
    descente: m?.pose === 'mural' ? 0 : Math.max(0.02, -y),
    part: m?.forme === 'cone' ? 0.6 : Math.min(1.15, 0.85 + empriseDe(l).long * 0.3),
    ...LUEURS[l.blanc],
    ...(m?.forme === 'cone' || m?.forme === 'bas' ? { demi: rad(Math.min(110, m.faisceau) / 2) } : null),
    force,
  };
}
