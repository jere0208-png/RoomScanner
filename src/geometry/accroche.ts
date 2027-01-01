/**
 * ACCROCHER UNE PIÈCE À UNE AUTRE SANS TOUCHER À SES COTES.
 *
 * Le trait d'un mur relevé est sa FACE vue, pas son axe : son épaisseur est
 * derrière (`facesDesMurs`). L'aimant posait le trait de la pièce glissée sur
 * celui de sa voisine — face contre face, sans place pour la cloison — puis le
 * mur commun prenait ses 14 cm dans la pièce glissée : 5,20 m relevés, 5,06
 * une fois accrochée.
 *
 * Ici c'est la PIÈCE qui se place, à une épaisseur de cloison de sa voisine.
 * Le mur commun reste celui qui était là, à la même place. La pièce glissée
 * prolonge ses murs jusqu'à lui, SOUS l'épaisseur : son contour se ferme, et
 * son sol, compté au nu, ne bouge pas.
 *
 * ENTRE DEUX VOISINES, la place est comptée. Elle s'accroche à la plus proche,
 * et la seconde cloison prend l'écart qui reste, tant que c'est une épaisseur
 * de mur. Sinon les trois cotes ne peuvent pas tenir : elle garde les siennes,
 * accrochée d'un seul côté, et l'autre mur reste double — c'est au mètre de
 * dire laquelle est fausse, pas à l'app d'en rogner une.
 */
import {
  WALL_T,
  epaisseurDe,
  estAUneFace,
  facesDesMurs,
  insidePoly,
  niveauDe,
  roomParts,
  segLength,
  souderLesRecouvrements,
  type DemiFaces,
  type Pt,
  type WallSeg,
} from './floorplan';

/** Jusqu'où la pièce lâchée vient d'elle-même se coller (m) : au-delà, on voulait bien la poser là. */
const AIMANT = 0.25;
/** Entre deux faces, c'est un mur à partir d'une plaque et son ossature… */
const MUR_MIN = 0.05;
/** … et jusqu'à un refend : plus loin, c'est un vide. */
const MUR_MAX = 0.3;
/** Une vraie part commune : deux coins qui se touchent n'en sont pas une. */
const PART_COMMUNE = 0.05;
/** Deux murs parallèles, aux quelques degrés près d'un relevé. */
const PARALLELES = 0.08;
const ICI = 1e-3;
/** Ce qu'une cote au centimètre ne montre pas : entre deux murs d'épaisseur donnée, on n'en fait pas un double. */
const INVISIBLE = 3e-3;

type Piece = { id: string; wallIds?: string[] };

interface Face {
  /** La normale du mur gardé. */
  n: Pt;
  /** Où est le trait du mur glissé, le long de `n`, depuis celui du mur gardé. */
  ecart: number;
  /** Où il doit être pour que chaque pièce garde son nu. */
  cible: number;
  /** Dos à dos : leurs pièces sont de part et d'autre. Sinon, ils ne font que s'aligner. */
  dos: boolean;
  /** Le côté de `n` où est la pièce glissée. */
  sens: 1 | -1;
  /** La longueur qu'ils ont en commun (négative : bout à bout). */
  commun: number;
}

const unitaire = (w: WallSeg): Pt => {
  const l = segLength(w) || 1;
  return { x: (w.b.x - w.a.x) / l, z: (w.b.z - w.a.z) / l };
};
const versPlus = (u: Pt): Pt => ({ x: -u.z, z: u.x });
const scal = (p: Pt, q: Pt) => p.x * q.x + p.z * q.z;

/** L'épaisseur d'un mur du côté de `n` : ce qui le sépare de son trait. */
const duCote = (w: WallSeg, f: DemiFaces | undefined, n: Pt): number =>
  !f ? epaisseurDe(w) / 2 : scal(versPlus(unitaire(w)), n) > 0 ? f.plus : f.moins;

/** Son épaisseur est toute d'un côté de son trait : la changer ne change pas la pièce qui l'a vu. */
const dUneFace = (w: WallSeg, f: DemiFaces | undefined): boolean =>
  estAUneFace(w) && !!f && (f.plus < 1e-6 || f.moins < 1e-6);

const contoursDe = (walls: WallSeg[], rooms: Piece[]): Pt[][] =>
  roomParts(walls, rooms as never)
    .map((p) => p.surface?.pts ?? [])
    .filter((c) => c.length >= 3);

/** L'épaisseur de la cloison : celle du mur gardé, ou celle qu'on a donnée au mur glissé. */
const epaisseurCommune = (neuf: WallSeg, garde: WallSeg, fGarde: DemiFaces | undefined): number =>
  garde.epaisseur === undefined && dUneFace(garde, fGarde) ? (neuf.epaisseur ?? WALL_T) : epaisseurDe(garde);

function face(
  neuf: WallSeg,
  garde: WallSeg,
  facesNeuf: Map<string, DemiFaces>,
  facesGarde: Map<string, DemiFaces>,
  contoursNeuf: Pt[][],
  contoursGarde: Pt[][],
): Face | null {
  const L = segLength(garde);
  const LN = segLength(neuf);
  if (L < 1e-6 || LN < 1e-6) return null;
  const u = unitaire(garde);
  const uN = unitaire(neuf);
  if (Math.abs(uN.x * u.z - uN.z * u.x) > PARALLELES) return null;
  const t = (p: Pt) => (p.x - garde.a.x) * u.x + (p.z - garde.a.z) * u.z;
  const t0 = Math.min(t(neuf.a), t(neuf.b));
  const t1 = Math.max(t(neuf.a), t(neuf.b));
  const commun = Math.min(L, t1) - Math.max(0, t0);
  const n = versPlus(u);
  // Au milieu de ce qu'ils ont en face : une longue façade borde parfois deux pièces.
  const ici = (Math.max(0, Math.min(L, t0)) + Math.max(0, Math.min(L, t1))) / 2;
  const surGarde = { x: garde.a.x + u.x * ici, z: garde.a.z + u.z * ici };
  const k = Math.max(0, Math.min(LN, scal({ x: surGarde.x - neuf.a.x, z: surGarde.z - neuf.a.z }, uN)));
  const surNeuf = { x: neuf.a.x + uN.x * k, z: neuf.a.z + uN.z * k };
  // Un pas en retrait des bouts : à un coin, on ne sait pas de quelle pièce on parle.
  const rentre = (p: Pt, a: Pt, v: Pt, l: number): Pt => {
    const s = Math.min(Math.max(scal({ x: p.x - a.x, z: p.z - a.z }, v), Math.min(0.1, l / 2)), l - Math.min(0.1, l / 2));
    return { x: a.x + v.x * s, z: a.z + v.z * s };
  };
  const cote = (p: Pt, contours: Pt[][]): 1 | -1 | 0 => {
    const la = (s: number) => contours.some((c) => insidePoly({ x: p.x + n.x * s * 0.05, z: p.z + n.z * s * 0.05 }, c));
    const [plus, moins] = [la(1), la(-1)];
    return plus === moins ? 0 : plus ? 1 : -1;
  };
  const sensNeuf = cote(rentre(surNeuf, neuf.a, uN, LN), contoursNeuf);
  const sensGarde = cote(rentre(surGarde, garde.a, u, L), contoursGarde);
  const ecart = scal({ x: surNeuf.x - garde.a.x, z: surNeuf.z - garde.a.z }, n);
  const fN = facesNeuf.get(neuf.id);
  const fG = facesGarde.get(garde.id);
  // Un mur entre deux pièces : rien ne dit où est son dedans. Trait sur trait, comme avant.
  if (!sensNeuf) return { n, ecart, cible: 0, dos: false, sens: 1, commun };
  const vers = { x: n.x * sensNeuf, z: n.z * sensNeuf };
  const nuNeuf = duCote(neuf, fN, vers);
  /*
    Le même dedans, côte à côte : ils s'alignent, trait sur trait, et leurs
    coins se rejoignent. Mais le trait d'un mur relevé est sa face, celui d'un
    mur dessiné son axe : là, c'est le nu qui s'aligne, sinon la façade
    faisait une marche d'une demi-épaisseur (01/01/2027).
  */
  if (sensGarde === sensNeuf) {
    const surSaFace = dUneFace(garde, fG) && duCote(garde, fG, vers) < 1e-6;
    return { n, ecart, cible: surSaFace ? -sensNeuf * nuNeuf : 0, dos: false, sens: sensNeuf, commun };
  }
  const derriere = duCote(garde, fG, vers);
  const e = derriere > 1e-6 && dUneFace(garde, fG) ? epaisseurCommune(neuf, garde, fG) : derriere;
  return { n, ecart, cible: sensNeuf * (e - nuNeuf), dos: true, sens: sensNeuf, commun };
}

/**
 * LE RATTRAPAGE AU LÂCHER, sur les deux axes : le plus petit déplacement qui
 * met un mur à sa place contre un mur du plan, puis le plus petit dans l'autre sens.
 */
export function rattraper(
  murs: WallSeg[],
  pieces: Piece[],
  miens: Set<string>,
  groupe: Set<string>,
  niveau: number,
  d: Pt,
): Pt {
  const glisse = (p: Pt): Pt => ({ x: p.x + d.x, z: p.z + d.z });
  const faces = facesDesMurs(murs);
  const contoursNeuf = contoursDe(
    murs.filter((w) => miens.has(w.id)),
    pieces.filter((r) => groupe.has(r.id)),
  ).map((c) => c.map(glisse));
  const autres = murs.filter((w) => w.type === 'wall' && !miens.has(w.id) && niveauDe(w) === niveau);
  const contoursGarde = contoursDe(autres, pieces.filter((r) => !groupe.has(r.id)));
  const tous: { n: Pt; e: number; dos: boolean }[] = [];
  for (const w of murs) {
    if (!miens.has(w.id) || w.type !== 'wall') continue;
    const neuf = { ...w, a: glisse(w.a), b: glisse(w.b) };
    for (const garde of autres) {
      const f = face(neuf, garde, faces, faces, contoursNeuf, contoursGarde);
      // Bout à bout, d'un coin à l'autre de la cloison qui va les séparer : ils s'alignent encore.
      if (!f || f.commun < -(0.2 + WALL_T)) continue;
      const e = f.ecart - f.cible;
      if (Math.abs(e) < AIMANT && (Math.abs(e) > 1e-9 || f.cible !== 0)) tous.push({ n: f.n, e, dos: f.dos });
    }
  }
  // Tirée autant d'un côté que de l'autre par deux façades, elle est coin sur coin : en choisir une doublerait la marche en face.
  const contraire = (p: { n: Pt; e: number }, q: { n: Pt; e: number }) =>
    Math.abs(p.e) > 1e-3 && Math.hypot(p.n.x * p.e + q.n.x * q.e, p.n.z * p.e + q.n.z * q.e) < 1e-3;
  const ecarts = tous.filter((p) => p.dos || !tous.some((q) => !q.dos && contraire(p, q)));
  if (ecarts.length === 0) return { x: 0, z: 0 };
  ecarts.sort((p, q) => Math.abs(p.e) - Math.abs(q.e));
  const [premier] = ecarts;
  const second = ecarts.find((r) => Math.abs(r.n.x * premier.n.z - r.n.z * premier.n.x) > 0.5);
  return {
    x: -premier.n.x * premier.e - (second ? second.n.x * second.e : 0),
    z: -premier.n.z * premier.e - (second ? second.n.z * second.e : 0),
  };
}

/** Où le mur `w`, prolongé, rencontre la droite (o, u). */
function prolonger(w: WallSeg, o: Pt, u: Pt): Pt | null {
  const d = unitaire(w);
  const den = d.x * u.z - d.z * u.x;
  // Presque parallèle, il irait la chercher au bout du plan.
  if (Math.abs(den) < 0.3) return null;
  const k = ((o.x - w.a.x) * u.z - (o.z - w.a.z) * u.x) / den;
  return { x: w.a.x + d.x * k, z: w.a.z + d.z * k };
}

/**
 * LES MURS SE REJOIGNENT, ET N'EN FONT QU'UN.
 *
 * `walls` : la pièce est déjà à sa place. Rend le plan soudé, et l'étape
 * d'avant la soudure (`etires`, mêmes murs, mêmes identifiants) — ce qui tient
 * aux murs les suit en deux temps — avec le décalage de chaque mur étiré.
 */
export function accrocher<W extends WallSeg, R extends Piece>(
  walls: W[],
  rooms: R[],
  miens: Set<string>,
  groupe: Set<string>,
  niveau: number,
): { walls: W[]; rooms: R[]; etires: W[]; decales: Map<string, Pt> } {
  let ws = walls;
  const decales = new Map<string, Pt>();
  const regles = new Map<string, false | { epaisseur?: number }>();
  const cle = (neuf: string, garde: string) => `${neuf}|${garde}`;
  const contoursNeuf = contoursDe(
    ws.filter((w) => miens.has(w.id)),
    rooms.filter((r) => groupe.has(r.id)),
  );
  const fixes = ws.filter((w) => w.type === 'wall' && !miens.has(w.id) && niveauDe(w) === niveau);
  const contoursGarde = contoursDe(fixes, rooms.filter((r) => !groupe.has(r.id)));
  /*
    Chacun lu chez soi : la pièce glissée est peut-être encore PAR-DESSUS sa
    voisine, et les faces du plan réuni ne diraient plus où est le dedans.
  */
  const facesGarde = facesDesMurs(fixes);
  const faits = new Set<string>();
  /** Le mur `neuf` passe sur la droite de `garde`, et ceux qui s'y arrêtent le suivent. */
  const poserSurLaDroite = (neuf: W, garde: W, corps: Partial<WallSeg>) => {
    // Le mur entier glisse d'un bloc : ses morceaux, bout à bout sur la même droite.
    const u = unitaire(garde);
    const uN = unitaire(neuf);
    const surLaDroite = (p: Pt) => Math.abs((p.x - neuf.a.x) * uN.z - (p.z - neuf.a.z) * uN.x) < ICI;
    const chaine = new Set([neuf.id]);
    const bouts: Pt[] = [neuf.a, neuf.b];
    const touche = (p: Pt) => bouts.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < ICI);
    for (let n = 0; n !== chaine.size; ) {
      n = chaine.size;
      for (const w of ws) {
        if (chaine.has(w.id) || !miens.has(w.id) || w.type !== 'wall' || !surLaDroite(w.a) || !surLaDroite(w.b)) continue;
        if (!touche(w.a) && !touche(w.b)) continue;
        chaine.add(w.id);
        bouts.push(w.a, w.b);
      }
    }
    const droit = (p: Pt): Pt => {
      const k = scal({ x: p.x - garde.a.x, z: p.z - garde.a.z }, u);
      return { x: garde.a.x + u.x * k, z: garde.a.z + u.z * k };
    };
    const miensIci = ws.filter((w) => miens.has(w.id) && w.type === 'wall' && !chaine.has(w.id));
    const arrive = (p: Pt): Pt => {
      // Le mur qui s'y arrête se prolonge dans SON sens : un pan coupé garde son angle.
      for (const w of miensIci) {
        if (Math.hypot(w.a.x - p.x, w.a.z - p.z) > ICI && Math.hypot(w.b.x - p.x, w.b.z - p.z) > ICI) continue;
        const q = prolonger(w, garde.a, u);
        if (q) return q;
      }
      return droit(p);
    };
    const nouveaux = bouts.map((p) => ({ de: p, a: arrive(p) }));
    const bouge = (p: Pt): Pt => nouveaux.find((x) => Math.hypot(x.de.x - p.x, x.de.z - p.z) < ICI)?.a ?? p;
    const m = { x: (neuf.a.x + neuf.b.x) / 2, z: (neuf.a.z + neuf.b.z) / 2 };
    const M = droit(m);
    ws = ws.map((w) => {
      if (w.type !== 'wall' || !miens.has(w.id)) return w;
      if (chaine.has(w.id)) {
        const avant = decales.get(w.id) ?? { x: 0, z: 0 };
        decales.set(w.id, { x: avant.x + M.x - m.x, z: avant.z + M.z - m.z });
        return propre({ ...w, ...corps, a: bouge(w.a), b: bouge(w.b) });
      }
      const [a, b] = [bouge(w.a), bouge(w.b)];
      return a === w.a && b === w.b ? w : { ...w, a, b };
    });
    for (const x of chaine) faits.add(x);
  };
  for (const id of miens) {
    for (const { id: idGarde } of fixes) {
      const neuf = ws.find((w) => w.id === id);
      const garde = ws.find((w) => w.id === idGarde);
      if (!neuf || !garde || neuf.type !== 'wall') continue;
      const facesNeuf = facesDesMurs(ws.filter((w) => miens.has(w.id)));
      const f = face(neuf, garde, facesNeuf, facesGarde, contoursNeuf, contoursGarde);
      const fG = facesGarde.get(garde.id);
      if (f && !f.dos && !faits.has(id) && f.cible !== 0 && Math.abs(f.ecart - f.cible) < INVISIBLE && Math.abs(f.commun) < 0.2) {
        // Il continue une façade relevée : même face, même épaisseur, un seul mur d'un bout à l'autre.
        const vu = { x: f.n.x * f.sens, z: f.n.z * f.sens };
        poserSurLaDroite(neuf, garde, { auNu: undefined, deuxFaces: undefined, vu, faceTenue: true, epaisseur: garde.epaisseur ?? neuf.epaisseur });
        continue;
      }
      if (!f || !f.dos || f.commun < PART_COMMUNE) continue;
      const mince = dUneFace(garde, fG) && duCote(garde, fG, { x: f.n.x * f.sens, z: f.n.z * f.sens }) > 1e-6;
      const manque = (f.ecart - f.cible) * f.sens;
      const prevue = epaisseurCommune(neuf, garde, fG);
      // Ce qui sépare vraiment les deux sols.
      const reelle = prevue + manque;
      const prend = mince && garde.epaisseur === undefined && neuf.epaisseur === undefined && reelle >= MUR_MIN && reelle <= MUR_MAX;
      const juste = Math.abs(manque) < (prend ? ICI : INVISIBLE);
      if (!juste && !prend) {
        // Il ne tient pas : les fondre rognerait l'une des deux pièces.
        regles.set(cle(id, idGarde), false);
        continue;
      }
      const epaisseur = juste ? prevue : reelle;
      regles.set(cle(id, idGarde), epaisseur === epaisseurDe(garde) ? {} : { epaisseur });
      // Le mur gardé tient sa face : deux pièces le bordent à présent, plus rien ne la dirait.
      const vu = { x: -f.n.x * f.sens, z: -f.n.z * f.sens };
      if (mince && !(garde.faceTenue && garde.vu)) ws = ws.map((w) => (w.id === idGarde ? { ...w, vu, faceTenue: true } : w));
      if (faits.has(id)) continue;

      /*
        LA CLOISON D'UN SEUL CORPS : ce qui dépasse du mur gardé garde son
        épaisseur du même côté, sinon le nu ferait une marche au coin du voisin.
      */
      const corps: Partial<WallSeg> = mince
        ? {
            auNu: undefined,
            deuxFaces: undefined,
            vu,
            faceTenue: true,
            epaisseur: epaisseur === WALL_T ? undefined : epaisseur,
          }
        : dUneFace(garde, fG)
          ? {}
          : { ...(neuf.auNu ? { auNu: true } : { deuxFaces: true }), vu: undefined, faceTenue: undefined, epaisseur: garde.epaisseur };
      poserSurLaDroite(neuf, garde, corps);
    }
  }
  const soude = souderLesRecouvrements(ws, rooms, miens, undefined, (neuf, garde) => regles.get(cle(neuf, garde)) ?? {});
  return { ...soude, etires: ws, decales };
}

/** Un champ remis à rien s'en va : un plan qu'on relit ne doit pas différer de celui qu'on a écrit. */
function propre<W extends WallSeg>(w: W): W {
  return Object.fromEntries(Object.entries(w).filter(([, v]) => v !== undefined)) as unknown as W;
}

/**
 * LES PIÈCES QUI ATTENDENT LEUR PLACE, à côté du plan : aucun mur commun, de
 * proche en proche, avec une pièce placée de leur étage. Tant qu'il y en a, la
 * largeur et la profondeur du logement ne veulent rien dire.
 */
export function piecesAPlacer<R extends Piece & { niveau?: number; aPlacer?: true }>(rooms: readonly R[]): R[] {
  let attente = rooms.filter((r) => r.aPlacer);
  if (attente.length === 0) return attente;
  const etage = (r: R) => r.niveau ?? 0;
  const placees = rooms.filter((r) => !r.aPlacer);
  const bords = new Set(placees.flatMap((r) => r.wallIds ?? []));
  for (let avant = -1; avant !== attente.length; ) {
    avant = attente.length;
    attente = attente.filter((r) => {
      // Seules à leur étage, elles SONT le plan : il n'y a plus rien à rejoindre.
      const rejointe = !placees.some((p) => etage(p) === etage(r)) || (r.wallIds ?? []).some((id) => bords.has(id));
      if (rejointe) for (const id of r.wallIds ?? []) bords.add(id);
      return !rejointe;
    });
  }
  return attente;
}

/** Le plan, ces pièces-là tenues pour placées. */
export function tenirPourPlacees<R extends { id: string; aPlacer?: true }>(rooms: R[], ids: ReadonlySet<string>): R[] {
  return rooms.some((r) => r.aPlacer && ids.has(r.id))
    ? rooms.map((r) => (r.aPlacer && ids.has(r.id) ? (({ aPlacer: _vu, ...reste }) => reste as R)(r) : r))
    : rooms;
}
