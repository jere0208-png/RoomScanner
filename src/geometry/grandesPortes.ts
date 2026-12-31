/**
 * LES GRANDES PORTES — ce qu'est une « porte » de plus d'un mètre.
 *
 * Relevé du patron : « j'ai un grand dressing avec une double porte glissante,
 * l'application a bien détecté au scan, mais elle construit comme une très
 * grande porte avec une seule poignée ». RoomPlan dit « porte », une largeur et
 * une hauteur ; jamais comment elle s'ouvre. Ce fichier le déduit de ce qu'il
 * y a autour, et DIT QUAND IL HÉSITE (`ouverturesDouteuses`).
 *
 * L'ordre du relevé : `facadesDePlacard` (du sol au plafond), `portesDoubles`
 * (deux vantaux au-delà d'un mètre cinq), `coulissantesDoubles` (ici), puis
 * `baiesVitrees`. Ce qu'on a choisi à la main n'est jamais repris.
 */
import type { ObjectData } from 'react-native-room-scan';
import {
  detectRooms, ENTREE_MAX, insidePoly, LARGEUR_DE_BAIE, LARGEUR_PORTE_DE_GARAGE, murPorteurDe, ON_Y_VIT, pointOnSeg, segLength, signedArea, WALL_T,
  type Pt, type WallSeg,
} from './floorplan';
import { LARGEUR_QUI_COULISSE, PANNEAU_MAX } from './modelesOuvertures';

/** Au-delà, un vantail serait plus large qu'aucune porte battante (voir `portesDoubles`). */
const UN_SEUL_VANTAIL = 1.05;
const SURFACE_DE_DRESSING = 12;
/** Le plus grand vide qu'on tienne pour un dressing quand une autre pièce est derrière (m). */
const FOND_DE_DRESSING = 2.5;
const RANGE = /storage|cabinet|wardrobe|shelf/i;
const SE_FERME = /bed|toilet|bathtub|shower/i;

/** Ce qu'il y a d'un côté d'une ouverture. */
interface Cote {
  contour: Pt[];
  /** Largeur cumulée de ses fenêtres (m). */
  jour: number;
  /** Une pièce où l'on range : petite, sans fenêtre, sans autre porte, sans autre meuble. */
  dressing: boolean;
  /** Une véranda, une loggia : petite et presque toute en vitrage. */
  veranda: boolean;
  /** Une entrée, un couloir : petit, sans fenêtre, une autre porte y donne. */
  entree: boolean;
  /** Un meuble dit qu'on y vit. */
  vit: boolean;
}

const milieu = (o: WallSeg): Pt => ({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 });

/** Lit les deux côtés d'une ouverture ; `null` : rien de relevé de ce côté. */
function lecteurDesCotes(openings: readonly WallSeg[], walls: WallSeg[], objets: readonly ObjectData[], contours?: Pt[][]) {
  let connus: Pt[][] | null = null;
  const tous = () => (connus ??= (contours ?? detectRooms(walls, undefined, [...openings]).map((r) => r.outline)).filter((c) => c.length >= 3));
  const lus = new Map<Pt[], (o: WallSeg) => Cote>();
  const lire = (contour: Pt[]) => {
    const auBord = (o: WallSeg) => {
      const m = milieu(o);
      return contour.some((q, k) => pointOnSeg(m, q, contour[(k + 1) % contour.length]).dist < WALL_T / 2 + 0.15);
    };
    const siennes = openings.filter(auBord);
    const dedans = objets.filter((x) => insidePoly({ x: x.transform[12], z: x.transform[14] }, contour)).map((x) => x.category);
    const aire = Math.abs(signedArea(contour));
    const jour = siennes.filter((o) => o.type === 'window').reduce((t, o) => t + segLength(o), 0);
    const tour = contour.reduce((t, q, k) => t + Math.hypot(contour[(k + 1) % contour.length].x - q.x, contour[(k + 1) % contour.length].z - q.z), 0);
    return (o: WallSeg): Cote => ({
      contour,
      jour,
      dressing: jour === 0 && aire <= SURFACE_DE_DRESSING && siennes.every((x) => x.id === o.id || x.placard) && dedans.every((c) => RANGE.test(c)),
      entree: jour === 0 && aire <= ENTREE_MAX && !dedans.some((c) => ON_Y_VIT.test(c)) && siennes.some((x) => x.id !== o.id && x.type !== 'window' && !x.placard),
      vit: dedans.some((c) => ON_Y_VIT.test(c)),
      veranda: aire <= 25 && jour >= 0.3 * tour && !dedans.some((c) => SE_FERME.test(c)),
    });
  };
  /** Une autre pièce relevée, tout près derrière ce vide, sur toute la largeur : il est dans le logement, pas dehors. */
  const enferme = (o: WallSeg, sienne: Pt[]): boolean => {
    const l = segLength(o) || 1;
    const n = { x: -(o.b.z - o.a.z) / l, z: (o.b.x - o.a.x) / l };
    const m = milieu(o);
    const pres = WALL_T / 2 + 0.25;
    const s = insidePoly({ x: m.x + n.x * pres, z: m.z + n.z * pres }, sienne) ? -1 : 1;
    const autres = tous().filter((c) => c !== sienne);
    return [0.2, 0.5, 0.8].every((k) => {
      const q = { x: o.a.x + (o.b.x - o.a.x) * k, z: o.a.z + (o.b.z - o.a.z) * k };
      for (let d = pres; d <= FOND_DE_DRESSING + 2 * WALL_T; d += 0.1) {
        const r = { x: q.x + n.x * d * s, z: q.z + n.z * d * s };
        if (autres.some((c) => insidePoly(r, c))) return true;
      }
      return false;
    });
  };
  const lireLes = (o: WallSeg): [Cote | null, Cote | null] => {
    const l = segLength(o) || 1;
    const n = { x: -(o.b.z - o.a.z) / l, z: (o.b.x - o.a.x) / l };
    const m = milieu(o);
    const d = WALL_T / 2 + 0.25;
    const cote = (s: number): Cote | null => {
      const c = tous().find((x) => insidePoly({ x: m.x + n.x * d * s, z: m.z + n.z * d * s }, x));
      if (!c) return null;
      if (!lus.has(c)) lus.set(c, lire(c));
      return lus.get(c)!(o);
    };
    return [cote(1), cote(-1)];
  };
  return { lire: lireLes, enferme };
}

/**
 * SUR UNE CLOISON, PAS EN FAÇADE. Rien n'est relevé derrière elle, et les murs
 * seuls ne disent pas si c'est dehors. Ce qui le dit : la pièce a déjà son jour
 * ailleurs (une entrée s'en passe), et aucune fenêtre du logement n'est sur sa
 * ligne. Aussi large qu'une porte de garage, il faut en plus qu'on y vive.
 */
function surUneCloison(o: WallSeg, sienne: Cote, openings: readonly WallSeg[]): boolean {
  if (!(sienne.jour > 0 || (sienne.entree && openings.some((x) => x.type === 'window')))) return false;
  const l = segLength(o);
  if (l >= LARGEUR_PORTE_DE_GARAGE && !sienne.vit) return false;
  const u = { x: (o.b.x - o.a.x) / l, z: (o.b.z - o.a.z) / l };
  return !openings.some((x) => {
    if (x === o || !(x.type === 'window' || (x.type === 'door' && !x.pleine && !x.placard && segLength(x) >= LARGEUR_DE_BAIE))) return false;
    const m = milieu(x);
    const lx = segLength(x) || 1;
    return Math.abs(((x.b.x - x.a.x) * u.x + (x.b.z - x.a.z) * u.z) / lx) > 0.95 && Math.abs((m.x - o.a.x) * u.z - (m.z - o.a.z) * u.x) < 0.4;
  });
}

const deLaPorteDuReleve = (o: WallSeg) => !o.choisie && !o.modele && !o.garage && !o.placard;

/**
 * LA DOUBLE PORTE QUI COULISSE — entre deux pièces relevées :
 *   — elle ferme un dressing (petit, sans fenêtre, sans autre porte, avec rien
 *     d'autre que du rangement) ;
 *   — ou elle fait 1,80 m et plus : deux battants de 90 balaieraient la pièce.
 * Trop large pour deux panneaux de 1,30, un dressing a une façade de placard ;
 * entre deux pièces de vie, c'est une baie. Une véranda garde sa baie vitrée (revues « Gérard » et « Bérénice »).
 */
export function coulissantesDoubles<O extends WallSeg>(openings: O[], walls: WallSeg[], objets: readonly ObjectData[] = [], contours?: Pt[][]): O[] {
  const candidate = (o: WallSeg) =>
    o.type === 'door' && deLaPorteDuReleve(o) && (!!o.glisse || segLength(o) > UN_SEUL_VANTAIL);
  if (!openings.some(candidate)) return openings;
  const { lire: cotes, enferme } = lecteurDesCotes(openings, walls, objets, contours);
  let change = false;
  const out = openings.map((o) => {
    if (!candidate(o)) return o;
    const [x, y] = cotes(o);
    if (o.glisse) {
      // Vue coulisser : entre deux pièces, une double porte ; sinon, derrière elle, un placard.
      change = true;
      const passe = !!x && !!y && x.contour !== y.contour && o.glisse === 2 && segLength(o) <= 2 * PANNEAU_MAX + 0.02;
      return passe
        ? { ...o, modele: 'coulissante' as const, vantaux: 2 as const, pivot: undefined }
        : { ...o, placard: true, panneaux: o.glisse, open: undefined, pivot: undefined, vantaux: undefined };
    }
    if (!x || !y) {
      // Une pièce vue par elle, et la sienne a son jour ailleurs : elle ne donne pas dehors.
      const seul = x ?? y;
      /*
        LE DRESSING FERMÉ DU PATRON : jamais ouvert, rien de relevé derrière. Le
        laser s'arrête dessus, au nu du mur, et le mur n'est pas une façade de la
        maison (une autre pièce est derrière ce vide, ou la sienne a son jour
        ailleurs) : un placard. Une porte ouverte sur autre chose se traverse, et
        `versNonReleve` le dit.
      */
      if (seul && o.pleine && !o.versNonReleve && segLength(o) >= LARGEUR_DE_BAIE && (enferme(o, seul.contour) || surUneCloison(o, seul, openings))) {
        change = true;
        return { ...o, placard: true, pleine: undefined, open: undefined, pivot: undefined, vantaux: undefined };
      }
      if (!seul || !o.versNonReleve || seul.jour === 0 || segLength(o) < LARGEUR_QUI_COULISSE || segLength(o) > 2 * PANNEAU_MAX + 0.02) return o;
      change = true;
      return { ...o, modele: 'coulissante' as const, vantaux: 2 as const, pivot: undefined };
    }
    if (x.contour === y.contour) return o;
    const dressing = x.dressing !== y.dressing;
    if (segLength(o) > 2 * PANNEAU_MAX + 0.02) {
      if (!dressing) return o;
      change = true;
      return { ...o, placard: true, open: undefined, pivot: undefined, vantaux: undefined };
    }
    if (!dressing && (segLength(o) < LARGEUR_QUI_COULISSE || x.veranda || y.veranda)) return o;
    change = true;
    return { ...o, modele: 'coulissante' as const, vantaux: 2 as const, pivot: undefined };
  });
  return change ? out : openings;
}

// ------------------------------------------- quand deux preuves se contredisent

/** Un plan ne montre pas plus de signes (voir `docs/qualite/questions-scan.md`). */
export const DOUTES_AU_PLUS = 2;

/**
 * UNE FENÊTRE AU MILIEU DU LOGEMENT — le seul doute des ouvertures. Le scan
 * voit une fenêtre ; une autre pièce relevée est juste derrière : c'est peut-être
 * un miroir, un cadre, une télé. Les plus larges d'abord.
 *
 * MANQUER DE PREUVES N'EST PAS DOUTER. Demande du patron (31/12/2026) : « je
 * préfère mettre le maximum d'effort pour que le scan soit presque infaillible
 * que poser un tas de questions après ». Portes, placards et passages se
 * décident seuls, et se changent en les touchant.
 *
 * Une véranda, une loggia ont bien une fenêtre vers la maison ; ce qui descend
 * au sol se traverse, et n'est pas un cadre.
 */
export function fenetresDouteuses(
  openings: readonly WallSeg[],
  walls: WallSeg[],
  objets: readonly ObjectData[] = [],
  contours?: Pt[][],
): string[] {
  const fenetres = openings.filter((o) => {
    if (o.type !== 'window' || o.choisie || o.modele || o.volet || o.coffre || /^op-/.test(o.id)) return false;
    return o.yCenter - o.height / 2 - murPorteurDe(o, walls).sol >= 0.15;
  });
  if (fenetres.length === 0) return [];
  const { lire: cotes } = lecteurDesCotes(openings, walls, objets, contours);
  return fenetres
    .filter((o) => {
      const [x, y] = cotes(o);
      return !!x && !!y && x.contour !== y.contour && !x.veranda && !y.veranda;
    })
    .sort((p, q) => segLength(q) - segLength(p))
    .slice(0, DOUTES_AU_PLUS)
    .map((o) => o.id);
}
