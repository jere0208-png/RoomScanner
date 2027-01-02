/**
 * LE POCHÉ — la maçonnerie d'un plan, d'un seul tenant.
 *
 * Relevé du patron, plans d'architecte à l'appui : « pas de triangle de
 * jonction, tout est clean, on veut pareil. On ne doit pas peindre mais revoir
 * le système de jonction lui-même pour qu'il s'adapte et fasse un mur en
 * continu avec celui qu'il rencontre. Les murs extérieurs (périphériques à la
 * construction) sont plus épais. »
 *
 * Un plan d'architecte ne dessine pas des murs : il dessine LA MAÇONNERIE, une
 * seule forme noire où les murs se fondent les uns dans les autres. Le plan de
 * l'app dessinait chaque mur pour lui-même, en onglet contre ses voisins : à
 * deux murs, les onglets se rejoignaient (avec une couture d'anticrénelage) ;
 * à trois, ils laissaient un triangle au cœur du nœud.
 *
 * Ici, la maçonnerie est l'UNION exacte des corps de murs (`wallQuads`) ET du
 * cœur de chaque nœud de trois murs ou plus (`jonctionsDeMurs` : le polygone
 * que bordent leurs coupes, et qui fait partie du mur) — le « nettoyage des
 * murs » d'un logiciel d'architecte :
 *   — chaque bord de chaque mur est découpé là où il croise un autre bord ;
 *   — un morceau de bord n'est gardé que s'il sépare vraiment la maçonnerie
 *     du vide (on regarde un dixième de millimètre de part et d'autre) ;
 *   — les morceaux gardés se chaînent en contours, et les points alignés
 *     s'effacent : le mur qui continue au-delà d'une jonction en T est UN
 *     trait droit, d'un angle à l'autre.
 * Une jonction n'a donc plus rien à boucher : elle n'existe plus en tant que
 * telle, le mur rencontré continue.
 *
 * LES FAÇADES S'ÉPAISSISSENT VERS LE DEHORS. Un bord du contour extérieur qui
 * donne sur le dehors (aucune pièce à trente centimètres) reçoit une bande
 * de `SUREPAISSEUR_FACADE`, angles saillants compris : la façade prend
 * l'épaisseur d'un vrai mur de façade, et l'intérieur — les pièces, leurs
 * surfaces, les faces où l'on pose les appareils — ne bouge pas d'un
 * millimètre.
 *
 * LES BAIES SONT DES VIDES, pas des aplats posés sur le noir : leur rectangle
 * est retranché de la maçonnerie, à travers toute son épaisseur.
 *
 * Les corps de murs, eux, restent : ils donnent les FACES (`wallFace`), donc
 * les cotes de l'établi. Ils ne sont simplement plus dessinés.
 */
import { balconsOuverts } from './gardecorps';
import { glisse, placeDuPanneau } from './modelesOuvertures';
import {
  demiFacesDe,
  epaisseurDe,
  estGardeCorps,
  jonctionsDeMurs,
  jonctionsDetaillees,
  pointOnSeg,
  roomParts,
  wallQuadsOf,
  type Pt,
  type RoomShape,
  type WallQuad,
  type WallSeg,
} from './floorplan';

/** Ce que la façade gagne vers le dehors : un mur de 14 devient un mur de 24. */
export const SUREPAISSEUR_FACADE = 0.1;
/** En dessous, un bord de maçonnerie est l'écart de deux murs, pas un mur (m). */
const MARCHE = 0.02;

type Poly = Pt[];

// ------------------------------------------------------------ outils plans

const cross = (ax: number, az: number, bx: number, bz: number) => ax * bz - az * bx;

/** Aire signée : positive quand le contour tourne en laissant l'intérieur à sa gauche. */
export function aireSignee(p: Poly): number {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i];
    const b = p[(i + 1) % p.length];
    s += a.x * b.z - b.x * a.z;
  }
  return s / 2;
}

const dansPoly = (pt: Pt, poly: Poly): boolean => dansPolyXZ(pt.x, pt.z, poly);
function dansPolyXZ(x: number, z: number, poly: Poly): boolean {
  let dedans = false;
  let b = poly[poly.length - 1];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) dedans = !dedans;
    b = a;
  }
  return dedans;
}

interface Boite {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}
const boiteDe = (pts: Pt[]): Boite => {
  const b = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  for (const p of pts) {
    if (p.x < b.x0) b.x0 = p.x;
    if (p.x > b.x1) b.x1 = p.x;
    if (p.z < b.z0) b.z0 = p.z;
    if (p.z > b.z1) b.z1 = p.z;
  }
  return b;
};

/** Un bord, son élan, son emprise, et les fractions où il se coupe. */
interface Arete extends Boite {
  /** Le rang de son polygone. */
  de: number;
  a: Pt;
  b: Pt;
  dx: number;
  dz: number;
  coupes: number[];
}

/**
 * LA RÉGION ∪A − ∪B, en contours — le moteur du poché.
 *
 * Tous les bords sont découpés à leurs croisements ; un morceau est gardé
 * s'il a la région d'un côté et pas de l'autre, et orienté pour la laisser à
 * sa gauche. Les contours qui en sortent se remplissent en pair-impair : les
 * pièces sont des trous dans la maçonnerie.
 */
export function region(A: Poly[], B: Poly[] = []): Poly[] {
  return regionSure(A, B).contours;
}

/**
 * La région, et comment elle s'est faite : d'un trait, ou `enPieces` quand le
 * filet a dû poser les corps un par un. `assembleur` ne se change que dans les
 * épreuves, pour éprouver le filet.
 */
export function regionSure(A: Poly[], B: Poly[] = [], assembleur = assembler): { contours: Poly[]; enPieces: boolean } {
  const direct = assembleur(A, B, 2e-5);
  if (!direct.manque) return { contours: direct.contours, enPieces: false };
  /*
    UN BORD MANQUE : deux bords se longent à quelques centièmes de millimètre
    (un relevé tourné de 0,03°, une pièce posée à 1 mm du trait, un mur
    poussé), et regarder à deux centièmes de part et d'autre de l'un, c'est
    regarder au-delà de l'autre. On accorde les bords — ce qui se touche
    presque se touche — et l'on recommence. Les plans sains n'arrivent pas ici.
  */
  for (const tol of [1e-4, 1e-3]) {
    const accord = accorder(A, B, tol);
    const r = assembleur(accord.A, accord.B, tol / 5);
    if (!r.manque) return { contours: r.contours, enPieces: false };
  }
  return { contours: enPieces(A, B), enPieces: true };
}

/**
 * ACCORDER LES BORDS : deux sommets à moins de `tol` n'en font qu'un, un bord
 * qui passe à moins de `tol` d'un sommet passe par lui, deux bords qui se
 * croisent ont un sommet commun. Rien ne bouge de plus de quelques `tol`.
 *
 * Il en sort des bords qui ne se touchent plus QUE par leurs sommets, et tout
 * sommet à plus de `tol` des autres bords : au milieu d'un bord, rien n'est à
 * moins d'un quart de `tol`. Regarder à `tol / 5` de part et d'autre dit donc
 * toujours vrai, et un contour se ferme toujours.
 */
function accorder(A: Poly[], B: Poly[], tol: number): { A: Poly[]; B: Poly[] } {
  const cases = new Map<string, Pt[]>();
  const sommet = (p: Pt): Pt => {
    const ix = Math.floor(p.x / tol);
    const iz = Math.floor(p.z / tol);
    let mieux: Pt | null = null;
    let ecart = tol;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (const q of cases.get(`${ix + dx}:${iz + dz}`) ?? []) {
          const d = Math.hypot(q.x - p.x, q.z - p.z);
          if (d <= ecart) {
            ecart = d;
            mieux = q;
          }
        }
      }
    }
    if (mieux) return mieux;
    const ici = cases.get(`${ix}:${iz}`);
    if (ici) ici.push(p);
    else cases.set(`${ix}:${iz}`, [p]);
    return p;
  };
  const sansDoublon = (p: Poly) => p.filter((q, i) => q !== p[(i + 1) % p.length]);
  let polys = [...A, ...B].map((p) => sansDoublon(p.map(sommet)));
  for (let passe = 0; passe < 12; passe++) {
    const bords = polys.flatMap((p, k) => p.map((a, i) => ({ k, i, a, b: p[(i + 1) % p.length], boite: boiteDe([a, p[(i + 1) % p.length]]), par: [] as Pt[] })));
    bords.sort((e, f) => e.boite.x0 - f.boite.x0);
    let change = false;
    const passer = (e: (typeof bords)[number], p: Pt) => {
      if (p === e.a || p === e.b || e.par.includes(p)) return;
      e.par.push(p);
      change = true;
    };
    /** Ce bord passe-t-il tout près de ce sommet ? Il y passe, désormais. */
    const accrocher = (e: (typeof bords)[number], p: Pt): boolean => {
      const { a, b, boite } = e;
      if (p === a || p === b) return true;
      if (p.x < boite.x0 - tol || p.x > boite.x1 + tol || p.z < boite.z0 - tol || p.z > boite.z1 + tol) return false;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
      if (Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z) > tol) return false;
      passer(e, p);
      return true;
    };
    for (let i = 0; i < bords.length; i++) {
      const e = bords[i];
      for (let j = i + 1; j < bords.length; j++) {
        const f = bords[j];
        if (f.boite.x0 > e.boite.x1 + tol) break;
        if (f.boite.z0 > e.boite.z1 + tol || e.boite.z0 > f.boite.z1 + tol) continue;
        const touches = [accrocher(e, f.a), accrocher(e, f.b), accrocher(f, e.a), accrocher(f, e.b)];
        if (touches.includes(true)) continue;
        const ex = e.b.x - e.a.x;
        const ez = e.b.z - e.a.z;
        const fx = f.b.x - f.a.x;
        const fz = f.b.z - f.a.z;
        const d = cross(ex, ez, fx, fz);
        if (d === 0) continue;
        const t = cross(f.a.x - e.a.x, f.a.z - e.a.z, fx, fz) / d;
        const u = cross(f.a.x - e.a.x, f.a.z - e.a.z, ex, ez) / d;
        if (t <= 0 || t >= 1 || u <= 0 || u >= 1) continue;
        const p = sommet({ x: e.a.x + ex * t, z: e.a.z + ez * t });
        passer(e, p);
        passer(f, p);
      }
    }
    if (!change) break;
    const neufs: Poly[][] = polys.map((p) => new Array(p.length));
    for (const e of bords) {
      const le = (p: Pt) => (p.x - e.a.x) * (e.b.x - e.a.x) + (p.z - e.a.z) * (e.b.z - e.a.z);
      neufs[e.k][e.i] = [e.a, ...[...e.par].sort((p, q) => le(p) - le(q))];
    }
    polys = neufs.map((p) => sansDoublon(p.flat()));
  }
  return { A: polys.slice(0, A.length), B: polys.slice(A.length) };
}

/** La part d'un polygone convexe du côté `s` de la droite ab (+1 : à gauche). */
function moitie(p: Poly, a: Pt, b: Pt, s: 1 | -1): Poly {
  const cote = (q: Pt) => s * cross(b.x - a.x, b.z - a.z, q.x - a.x, q.z - a.z);
  return p.flatMap((q, i) => {
    const r = p[(i + 1) % p.length];
    const dq = cote(q);
    const dr = cote(r);
    const la = dq >= 0 ? [q] : [];
    if (dq * dr >= 0) return la;
    const t = dq / (dq - dr);
    return [...la, { x: q.x + (r.x - q.x) * t, z: q.z + (r.z - q.z) * t }];
  });
}

/** Un corps quelconque en morceaux convexes, tournés à gauche : des bandes, d'un sommet au suivant. */
function convexes(p: Poly): Poly[] {
  const n = p.length;
  const tours = p.map((a, i) => cross(p[(i + 1) % n].x - a.x, p[(i + 1) % n].z - a.z, p[(i + 2) % n].x - p[(i + 1) % n].x, p[(i + 2) % n].z - p[(i + 1) % n].z));
  if (n <= 4 && tours.every((t) => t >= 0)) return [p];
  if (n <= 4 && tours.every((t) => t <= 0)) return [[...p].reverse()];
  const bords = p.map((a, i) => (a.x < p[(i + 1) % n].x ? [a, p[(i + 1) % n]] : [p[(i + 1) % n], a])).filter(([a, b]) => a.x < b.x);
  const xs = p.map((q) => q.x);
  // Un corps qui se recoupe lui-même : ses bandes s'arrêtent aussi au croisement.
  for (const [a, b] of bords) {
    for (const [c, e] of bords) {
      const d = cross(b.x - a.x, b.z - a.z, e.x - c.x, e.z - c.z);
      if (d === 0) continue;
      const t = cross(c.x - a.x, c.z - a.z, e.x - c.x, e.z - c.z) / d;
      const u = cross(c.x - a.x, c.z - a.z, b.x - a.x, b.z - a.z) / d;
      if (t > 0 && t < 1 && u > 0 && u < 1) xs.push(a.x + (b.x - a.x) * t);
    }
  }
  xs.sort((a, b) => a - b);
  const out: Poly[] = [];
  for (let k = 1; k < xs.length; k++) {
    const [x0, x1] = [xs[k - 1], xs[k]];
    if (x1 - x0 < 1e-9) continue;
    const z = ([a, b]: Pt[], x: number) => a.z + ((b.z - a.z) * (x - a.x)) / (b.x - a.x);
    const ici = bords.filter(([a, b]) => a.x <= x0 + 1e-12 && b.x >= x1 - 1e-12).sort((e, f) => z(e, (x0 + x1) / 2) - z(f, (x0 + x1) / 2));
    for (let i = 0; i + 1 < ici.length; i += 2) {
      const [bas, haut] = [ici[i], ici[i + 1]];
      out.push([{ x: x0, z: z(bas, x0) }, { x: x1, z: z(bas, x1) }, { x: x1, z: z(haut, x1) }, { x: x0, z: z(haut, x0) }]);
    }
  }
  return out;
}

/**
 * LE FILET — jamais un mur absent. Si, accordés, les bords ne se ferment
 * toujours pas, chaque corps se pose pour lui-même, moins ce que les
 * précédents ont déjà couvert (le remplissage est en pair-impair : deux noirs
 * l'un sur l'autre feraient un blanc) et moins les vides. Rien à chaîner ici,
 * donc rien à perdre : on ne fait que couper des polygones par des droites.
 */
function enPieces(A: Poly[], B: Poly[]): Poly[] {
  const pleins: { p: Poly; boite: Boite }[] = [];
  const vides = B.flatMap(convexes).map((p) => ({ p, boite: boiteDe(p) }));
  for (const corps of A.filter((p) => p.length >= 3).flatMap(convexes)) {
    let restes = [corps];
    for (const { p: q, boite: b } of [...vides, ...pleins]) {
      restes = restes.flatMap((r) => {
        const a = boiteDe(r);
        if (a.x0 >= b.x1 || a.x1 <= b.x0 || a.z0 >= b.z1 || a.z1 <= b.z0) return [r];
        const dehors: Poly[] = [];
        let dedans = r;
        for (let i = 0; i < q.length && dedans.length >= 3; i++) {
          const c = q[(i + 1) % q.length];
          if (Math.hypot(c.x - q[i].x, c.z - q[i].z) < 1e-9) continue;
          dehors.push(moitie(dedans, q[i], c, -1));
          dedans = moitie(dedans, q[i], c, 1);
        }
        return dehors.filter((p) => p.length >= 3 && Math.abs(aireSignee(p)) > 1e-8);
      });
    }
    pleins.push(...restes.map((p) => ({ p, boite: boiteDe(p) })));
  }
  return pleins.map(({ p }) => p);
}

/**
 * Un tour du moteur. `eps` : à quelle distance de chaque bord on regarde.
 * `manque` : un bout de contour est resté ouvert, il manquerait du noir.
 *
 * Il tourne deux fois par image quand on tire un mur : des nombres et des
 * rangs, ni chaîne ni fonction par point. `pochepareil` garde l'écriture
 * d'avant et compare les deux, au bit près.
 */
function assembler(A: Poly[], B: Poly[], eps: number): { contours: Poly[]; manque: boolean } {
  const nA = A.length;
  const polys = [...A, ...B];
  const boites = polys.map(boiteDe);
  const aretes: Arete[] = [];
  for (let de = 0; de < polys.length; de++) {
    const p = polys[de];
    if (p.length < 3) continue;
    for (let i = 0; i < p.length; i++) {
      const a = p[i];
      const b = p[i + 1 < p.length ? i + 1 : 0];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      if (Math.hypot(dx, dz) < 1e-9) continue;
      aretes.push({ de, a, b, dx, dz, x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z), coupes: [0, 1] });
    }
  }

  // Les points se recollent au micron : deux calculs du même croisement
  // doivent tomber sur le même sommet, sinon les contours ne se ferment pas.
  // Un sommet recollé a un rang, qui suffit ensuite à le nommer.
  const grille = new Map<number, Map<number, number>>();
  const sommets: Pt[] = [];
  const Q = 1e-6;
  const canon = (x: number, z: number): number => {
    const ix = Math.round(x / Q);
    const iz = Math.round(z / Q);
    // Le plus souvent il est déjà là, au même micron : les huit voisins attendent.
    let colonne = grille.get(ix);
    const ici = colonne?.get(iz);
    if (ici !== undefined) return ici;
    for (let dx = -1; dx <= 1; dx++) {
      const voisine = dx === 0 ? colonne : grille.get(ix + dx);
      if (!voisine) continue;
      for (let dz = -1; dz <= 1; dz++) {
        const deja = voisine.get(iz + dz);
        if (deja !== undefined && Math.abs(sommets[deja].x - x) <= 1.5 * Q && Math.abs(sommets[deja].z - z) <= 1.5 * Q) return deja;
      }
    }
    if (!colonne) grille.set(ix, (colonne = new Map()));
    colonne.set(iz, sommets.length);
    return sommets.push({ x, z }) - 1;
  };

  /*
    LES CROISEMENTS, PAR BALAYAGE — les bords triés par leur abscisse
    gauche : un bord ne se compare qu'à ceux qui commencent avant sa fin, et
    chaque croisement se calcule UNE fois, pour les deux bords. Le poché se
    refait à chaque image d'un mur qu'on fait glisser.
  */
  const ordre = [...aretes].sort((e, f) => e.x0 - f.x0);
  for (let oi = 0; oi < ordre.length; oi++) {
    const e = ordre[oi];
    const ex = e.dx;
    const ez = e.dz;
    const finX = e.x1 + 1e-7;
    const finZ = e.z1 + 1e-7;
    const l2e = ex * ex + ez * ez;
    for (let oj = oi + 1; oj < ordre.length; oj++) {
      const f = ordre[oj];
      if (f.x0 > finX) break;
      if (f.z0 > finZ || e.z0 > f.z1 + 1e-7) continue;
      const fx = f.dx;
      const fz = f.dz;
      const l2f = fx * fx + fz * fz;
      const d = ex * fz - ez * fx;
      const wx = f.a.x - e.a.x;
      const wz = f.a.z - e.a.z;
      if (Math.abs(d) > 1e-12 * Math.sqrt(l2e * l2f)) {
        const t = (wx * fz - wz * fx) / d;
        if (!(t > -1e-9 && t < 1 + 1e-9)) continue;
        const u = (wx * ez - wz * ex) / d;
        if (u > -1e-9 && u < 1 + 1e-9) {
          // Aux bouts, rien à couper : ils y sont déjà.
          if (t >= 1e-9 && t < 1) e.coupes.push(t);
          if (u >= 1e-9 && u < 1) f.coupes.push(u);
        }
      } else if (Math.abs(wx * ez - wz * ex) / Math.sqrt(l2e) < 1e-7) {
        // Colinéaires : chacun se coupe aux bouts de l'autre.
        for (const q of [f.a, f.b]) {
          const t = ((q.x - e.a.x) * ex + (q.z - e.a.z) * ez) / l2e;
          if (t > 1e-9 && t < 1 - 1e-9) e.coupes.push(t);
        }
        for (const q of [e.a, e.b]) {
          const u = ((q.x - f.a.x) * fx + (q.z - f.a.z) * fz) / l2f;
          if (u > 1e-9 && u < 1 - 1e-9) f.coupes.push(u);
        }
      }
    }
  }

  /** Ceux des corps, puis des vides, que le bord en cours touche : lui seul compte ici. */
  const corpsPres: number[] = [];
  const videsPres: number[] = [];
  const dans = (x: number, z: number, lot: number[]): boolean => {
    for (let n = 0; n < lot.length; n++) {
      const c = boites[lot[n]];
      if (x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1 && dansPolyXZ(x, z, polys[lot[n]])) return true;
    }
    return false;
  };
  // Un même bord vu par deux murs n'en fait qu'un.
  const vus = new Set<number>();
  const des: number[] = [];
  const vers: number[] = [];
  for (const e of aretes) {
    corpsPres.length = videsPres.length = 0;
    // Le sien d'abord : d'un côté du bord, il répond tout de suite.
    (e.de < nA ? corpsPres : videsPres).push(e.de);
    const [x0, x1, z0, z1] = [e.x0 - 2 * eps, e.x1 + 2 * eps, e.z0 - 2 * eps, e.z1 + 2 * eps];
    for (let i = 0; i < polys.length; i++) {
      const c = boites[i];
      if (c.x0 > x1 || c.x1 < x0 || c.z0 > z1 || c.z1 < z0 || i === e.de) continue;
      (i < nA ? corpsPres : videsPres).push(i);
    }
    const ts = e.coupes;
    for (let i = 2; i < ts.length; i++) {
      const t = ts[i];
      let k = i - 1;
      for (; ts[k] > t; k--) ts[k + 1] = ts[k];
      ts[k + 1] = t;
    }
    let prec = 0;
    for (let k = 1; k < ts.length; k++) {
      const t = ts[k];
      if (t - prec < 1e-9) continue;
      const ax = e.a.x + e.dx * prec;
      const az = e.a.z + e.dz * prec;
      const bx = e.a.x + e.dx * t;
      const bz = e.a.z + e.dz * t;
      prec = t;
      // Le morceau sépare-t-il la région du reste ? On regarde de part et d'autre.
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 1e-8) continue;
      const mx = (ax + bx) / 2;
      const mz = (az + bz) / 2;
      const nx = (-(bz - az) / L) * eps;
      const nz = ((bx - ax) / L) * eps;
      const gauche = dans(mx + nx, mz + nz, corpsPres) && !dans(mx + nx, mz + nz, videsPres);
      const droite = dans(mx - nx, mz - nz, corpsPres) && !dans(mx - nx, mz - nz, videsPres);
      if (gauche === droite) continue;
      const de = gauche ? canon(ax, az) : canon(bx, bz);
      const a = gauche ? canon(bx, bz) : canon(ax, az);
      const nom = de * 67108864 + a;
      if (de === a || vus.has(nom)) continue;
      vus.add(nom);
      des.push(de);
      vers.push(a);
    }
  }

  // Les morceaux se chaînent en contours.
  const partants: number[][] = sommets.map(() => []);
  des.forEach((de, i) => partants[de].push(i));
  const pris: boolean[] = new Array(des.length).fill(false);
  const contours: Poly[] = [];
  /*
    UNE CHAÎNE QUI NE SE REFERME PAS N'EST PAS UN CONTOUR — revues
    « Gérard », « Nadia », « Hélène », « Thomas » et « Bérénice » : deux
    morceaux de façade à quelques dixièmes de degré laissaient un bord
    orphelin ; la chaîne s'arrêtait là, était gardée telle quelle, et le
    remplissage pair-impair la refermait d'un trait droit — un triangle noir
    de 2 à 4 m à travers la pièce, à l'écran, dans le PDF et dans le DXF.
    Les chaînes ouvertes se recousent bout à bout quand leurs extrémités se
    touchent au millimètre ; ce qui reste ouvert ne se dessine pas, et se DIT
    (`manque`) : un bord laissé de côté, c'est un mur entier qui disparaît.
  */
  const ouvertes: Pt[][] = [];
  for (let i = 0; i < des.length; i++) {
    if (pris[i]) continue;
    const pts: Pt[] = [sommets[des[i]]];
    let cour = i;
    let ferme = false;
    for (let garde = 0; garde < des.length + 2; garde++) {
      pris[cour] = true;
      const fin = vers[cour];
      if (fin === des[i]) {
        ferme = true;
        break;
      }
      pts.push(sommets[fin]);
      const suite = partants[fin].find((j) => !pris[j]);
      if (suite === undefined) break;
      cour = suite;
    }
    if (!ferme) {
      ouvertes.push(pts);
      continue;
    }
    const simple = simplifier(pts);
    if (simple.length >= 3 && Math.abs(aireSignee(simple)) > 1e-8) contours.push(simple);
  }
  const touche = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z) < 1e-3;
  for (let recousu = true; recousu && ouvertes.length > 0; ) {
    recousu = false;
    for (let i = 0; i < ouvertes.length && !recousu; i++) {
      const c = ouvertes[i];
      if (c.length >= 3 && touche(c[c.length - 1], c[0])) {
        ouvertes.splice(i, 1);
        const simple = simplifier(c);
        if (simple.length >= 3 && Math.abs(aireSignee(simple)) > 1e-8) contours.push(simple);
        recousu = true;
        break;
      }
      const j = ouvertes.findIndex((d, k) => k !== i && touche(c[c.length - 1], d[0]));
      if (j >= 0) {
        const suite = ouvertes[j];
        ouvertes[i] = [...c, ...suite.slice(1)];
        ouvertes.splice(j, 1);
        recousu = true;
      }
    }
  }
  // Une miette de moins d'un millimètre ne cache aucun mur.
  const manque = ouvertes.some((c) => c.some((p) => !touche(p, c[0])));
  return { contours, manque };
}

/** Retire les sommets alignés et les doublons : un mur droit est UN trait. */
function simplifier(p: Poly): Poly {
  let pts = p.slice();
  let change = true;
  while (change && pts.length >= 3) {
    change = false;
    const out: Pt[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[(i - 1 + pts.length) % pts.length];
      const b = pts[i];
      const c = pts[(i + 1) % pts.length];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const bcx = c.x - b.x;
      const bcz = c.z - b.z;
      const lab = Math.hypot(abx, abz);
      const lbc = Math.hypot(bcx, bcz);
      if (lab < 1e-7) {
        change = true;
        continue;
      }
      if (lbc > 1e-7 && Math.abs(cross(abx, abz, bcx, bcz)) / (lab * lbc) < 1e-7 && abx * bcx + abz * bcz > 0) {
        change = true;
        continue;
      }
      out.push(b);
    }
    pts = out;
  }
  return pts;
}

// ------------------------------------------------------------ le poché

export interface BaieDuPoche {
  id: string;
  type: string;
  a: Pt;
  b: Pt;
  /** Normale unitaire du mur porteur. */
  n: Pt;
  /** Jusqu'où va la maçonnerie, de part et d'autre du trait (m). */
  plus: number;
  moins: number;
  /**
   * LE CŒUR DU MUR, compté depuis le trait le long de `n` (m) : zéro pour
   * un mur sur son axe, une demi-épaisseur vers le dehors pour un mur
   * relevé d'un côté. Le vitrage s'y dessine.
   */
  coeur: number;
  /** Le mur libre de part et d'autre, pour ce qui coulisse (voir `placeDuPanneau`) ; sur l'autre face, `libreMoins`. */
  libre?: { a: number; b: number };
  libreMoins?: { a: number; b: number };
}

export interface Poche {
  /** Les contours de la maçonnerie, à remplir en pair-impair. */
  contours: Poly[];
  /** Chaque baie, avec l'épaisseur du mur où elle se loge. */
  baies: BaieDuPoche[];
}

/** Le mur qui porte une baie : celui dont l'axe la contient. */
export function porteurDe(o: WallSeg, walls: WallSeg[]): WallSeg | null {
  let mieux: WallSeg | null = null;
  let ecart = Infinity;
  for (const w of walls) {
    if (w.type !== 'wall' && w.type !== undefined) continue;
    const tol = Math.max(epaisseurDe(w), 0.1);
    // Trop loin pour y toucher : inutile de mesurer.
    if (Math.min(w.a.x, w.b.x) - tol > o.a.x || Math.max(w.a.x, w.b.x) + tol < o.a.x) continue;
    if (Math.min(w.a.z, w.b.z) - tol > o.a.z || Math.max(w.a.z, w.b.z) + tol < o.a.z) continue;
    const da = pointOnSeg(o.a, w.a, w.b);
    const db = pointOnSeg(o.b, w.a, w.b);
    if (da.dist > tol || db.dist > tol) continue;
    if (da.t < -0.02 || da.t > 1.02 || db.t < -0.02 || db.t > 1.02) continue;
    const e = da.dist + db.dist;
    if (e < ecart) {
      ecart = e;
      mieux = w;
    }
  }
  return mieux;
}

let memo: { walls: WallSeg[]; openings: WallSeg[]; rooms: RoomShape[] | undefined; facade: number; poche: Poche } | null = null;

/**
 * LES MURS SANS LES GARDE-CORPS : ce qui est plein. Leurs onglets restent ceux du
 * plan entier — les cotes ne bougent pas — sauf au bout qui ne touchait qu'un
 * garde-corps : il se coupe droit, au lieu de garder la pointe de l'onglet.
 */
export function maconnerieSeule(
  walls: WallSeg[],
  quads: Map<string, WallQuad> = wallQuadsOf(walls),
): { murs: WallSeg[]; quads: Map<string, WallQuad>; jonctions: Poly[] } {
  const gardes = walls.filter(estGardeCorps);
  if (gardes.length === 0) return { murs: walls, quads, jonctions: jonctionsDeMurs(walls, undefined, quads) };
  const pres = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z) < 0.01;
  const murs = walls.filter((w) => !estGardeCorps(w));
  const touche = (w: WallSeg, p: Pt) => pres(w.a, p) || pres(w.b, p);
  const bras = (p: Pt) => murs.filter((w) => touche(w, p)).length;
  const finit = (p: Pt) => bras(p) === 1 && gardes.some((w) => touche(w, p));
  const droits = new Map(quads);
  for (const w of murs) {
    const q = quads.get(w.id);
    const L = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
    if (!q || L < 1e-6) continue;
    const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
    const pied = (face: Pt, p: Pt) => {
      const t = (p.x - face.x) * u.x + (p.z - face.z) * u.z;
      return { x: face.x + u.x * t, z: face.z + u.z * t };
    };
    const neuf = { ...q };
    if (finit(w.a)) Object.assign(neuf, { a1: pied(q.a1, w.a), a2: pied(q.a2, w.a) });
    if (finit(w.b)) Object.assign(neuf, { b1: pied(q.b1, w.b), b2: pied(q.b2, w.b) });
    droits.set(w.id, neuf);
  }
  const jonctions = jonctionsDetaillees(walls, undefined, quads).filter((j) => bras(j.p) >= 2).map((j) => j.poly);
  return { murs, quads: droits, jonctions };
}

/** La maçonnerie à l'épaisseur des murs, avec le cœur de leurs nœuds. */
function corpsDesMurs(tous: WallSeg[], onglets = wallQuadsOf(tous), pleins = maconnerieSeule(tous, onglets)): Poly[] {
  const { murs: walls, quads, jonctions } = pleins;
  const corps: Poly[] = [];
  for (const w of walls) {
    if (Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) < 1e-6) continue;
    const q = quads.get(w.id);
    if (!q) continue;
    corps.push([q.a1, q.b1, q.b2, q.a2]);
  }
  // Le cœur des nœuds de trois murs : la maçonnerie commune, sans laquelle
  // les murs ne se toucheraient qu'en un point.
  corps.push(...jonctions);
  return corps;
}

let memoBati: { walls: WallSeg[]; contours: Poly[] } | null = null;

/**
 * DANS LE BÂTI : à l'intérieur du contour extérieur de la maçonnerie — une
 * pièce, mais aussi la masse d'une cheminée ou un placard muré, qui ne sont
 * pas des pièces et ne sont pas pour autant le dehors.
 *
 * Revue « Claire » : les retours d'un coffre de cheminée et les murs d'un
 * placard passaient pour des façades, parce qu'à 30 cm derrière eux il n'y
 * a pas de pièce. Leurs cotes se posaient en chaîne « dehors » — sur le
 * poché, où « 0,42 m » se lisait « 42 m ». Le dehors est ce qui n'est pas
 * dans le bâti.
 */
export function dansLeBati(walls: WallSeg[], p: Pt): boolean {
  if (!memoBati || memoBati.walls !== walls) {
    // Un garde-corps compte ici : le balcon reste du bâti, ses cotes ne changent pas de côté.
    // Les contours extérieurs seuls : les trous sont les pièces et les vides
    // murés, que le contour extérieur entoure déjà.
    memoBati = { walls, contours: region(corpsDesMurs(walls, undefined, { murs: walls, quads: wallQuadsOf(walls), jonctions: jonctionsDeMurs(walls) })).filter((c) => aireSignee(c) > 0) };
  }
  return memoBati.contours.some((c) => dansPoly(p, c));
}

/**
 * LE POCHÉ D'UN PLAN : la maçonnerie d'un seul tenant, façades épaissies,
 * baies découpées. Mémoïsé sur l'identité des listes, comme `wallQuadsOf`.
 */
export function pocheDesMurs(
  walls: WallSeg[],
  openings: WallSeg[] = [],
  rooms?: RoomShape[],
  facade = SUREPAISSEUR_FACADE,
): Poche {
  if (memo && memo.walls === walls && memo.openings === openings && memo.rooms === rooms && memo.facade === facade) {
    return memo.poche;
  }
  // Les pièces : ce qui est dedans. Une façade donne sur ce qui n'en est pas.
  const poche = batirLePoche(corpsDesMurs(walls), walls, openings, contoursDesPieces(partsDedans(walls, rooms, roomParts(walls, rooms))), facade);
  memo = { walls, openings, rooms, facade, poche };
  return poche;
}

/**
 * LES PIÈCES DU LOGEMENT, sans les balcons ouverts : derrière un garde-corps,
 * on est dehors, et la façade y garde son épaisseur. Comptés dedans, ils la
 * creusaient de dix centimètres sur leur longueur, une encoche à chaque bout.
 */
export function partsDedans<P extends { roomId: string }>(walls: readonly WallSeg[], rooms: readonly RoomShape[] | undefined, parts: P[]): P[] {
  const balcons = new Set(balconsOuverts(walls, rooms).map((b) => b.id));
  return balcons.size === 0 ? parts : parts.filter((p) => !balcons.has(p.roomId));
}

const contoursDesPieces = (parts: { surface: { pts: Pt[] } | null }[]) =>
  parts.map((p) => p.surface?.pts).filter((p): p is Pt[] => !!p && p.length >= 3);

/**
 * LE POCHÉ D'UNE PARTIE DES MURS, dans le plan entier — pour le geste.
 *
 * Tirer le coin d'une cloison emmène la façade où elle s'appuie. Le poché de
 * ce qui reste se refaisait comme si ces murs n'existaient pas : les pièces
 * s'ouvraient, les façades voisines perdaient leur épaisseur et leur angle, et
 * tout se redressait au lâcher. Ici, `partie` se dessine avec ce que le plan
 * entier (`tous`, ses onglets, ses pièces) sait d'elle.
 */
export function pocheDUnePartie(
  partie: WallSeg[],
  plan: { tous: WallSeg[]; quads: ReturnType<typeof wallQuadsOf>; baies: WallSeg[]; parts: { surface: { pts: Pt[] } | null }[] },
): Poly[] {
  if (partie.length === 0) return [];
  const ids = new Set(partie.map((w) => w.id));
  // Seul ce qui est tout près compte : le reste de l'étage n'a rien à dire ici.
  const autour = boiteDe(partie.flatMap((w) => [w.a, w.b]));
  const pres = (b: Boite) => b.x0 < autour.x1 + 1 && b.x1 > autour.x0 - 1 && b.z0 < autour.z1 + 1 && b.z1 > autour.z0 - 1;
  const voisins = plan.tous.filter((w) => pres(boiteDe([w.a, w.b])));
  const baies = plan.baies.filter((o) => pres(boiteDe([o.a, o.b])) && ids.has(porteurDe(o, voisins)?.id ?? ''));
  const pieces = contoursDesPieces(plan.parts).filter((p) => pres(boiteDe(p)));
  // Là où la partie se coupe du reste, son bout n'est pas une façade : le mur voisin le continue.
  const coupes = voisins.filter((w) => !ids.has(w.id)).flatMap((w) => [w.a, w.b]);
  const coupe = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.z - a.z) < 0.4 && coupes.some((p) => pointOnSeg(p, a, b).dist < 0.12);
  return batirLePoche(corpsDesMurs(partie, plan.quads), plan.tous, baies, pieces, SUREPAISSEUR_FACADE, { voisins, coupe }).contours;
}

/** Le contour, avec un sommet de plus en face de chaque point qui le touche presque. */
function recouper(c: Poly, points: Pt[]): Poly {
  return c.flatMap((a, i) => {
    const b = c[(i + 1) % c.length];
    const ts = points
      .map((p) => pointOnSeg(p, a, b))
      .filter(({ dist, t }) => dist < 0.35 && t > 1e-3 && t < 1 - 1e-3)
      .map(({ t }) => t)
      .sort((x, y) => x - y);
    return [a, ...ts.filter((t, k) => k === 0 || t - ts[k - 1] > 1e-6).map((t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }))];
  });
}

function batirLePoche(corps: Poly[], walls: WallSeg[], openings: WallSeg[], pieces: Pt[][], facade: number, partie?: { voisins: WallSeg[]; coupe: (a: Pt, b: Pt) => boolean }): Poche {
  // Pour une partie du plan, un bord ou une baie ne se cherche que chez ses voisins.
  const pres = partie?.voisins ?? walls;
  const dansUnePiece = (p: Pt) => pieces.some((poly) => dansPoly(p, poly));
  /*
    L'ÉPAISSEUR CHOISIE EST L'ÉPAISSEUR DESSINÉE — revue « Sophie » : une
    façade passée à 20 cm (« Épaisseur › Porteur ») se dessinait à 30. La
    surépaisseur est la convention d'un mur dont on ignore l'épaisseur ;
    celui dont on l'a dite se dessine tel quel. Le bord appartient au mur
    dont la face passe par son milieu.
  */
  const epaisseurDite = (a: Pt, b: Pt) => {
    const m = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    return pres.some((w) => {
      if (w.epaisseur === undefined) return false;
      const { dist, t } = pointOnSeg(m, w.a, w.b);
      if (t < -1e-6 || t > 1 + 1e-6) return false;
      const f = demiFacesDe(walls, w);
      return Math.abs(dist - f.plus) < 0.005 || Math.abs(dist - f.moins) < 0.005;
    });
  };

  // 1. La maçonnerie à l'épaisseur des murs.
  const brute = region(corps);
  const boites = corps.map(boiteDe);
  const dansUnCorps = (p: Pt) => corps.some((c, i) => p.x > boites[i].x0 && p.x < boites[i].x1 && p.z > boites[i].z0 && p.z < boites[i].z1 && dansPoly(p, c));

  // 2. La bande de façade, le long des bords extérieurs qui donnent dehors.
  const bandes: Poly[] = [];
  if (facade > 0) {
    // Sans le mur du balcon, la façade est d'un seul trait : elle se recoupe au
    // pied du garde-corps, dehors d'un côté, sur le balcon de l'autre.
    const pieds = walls.filter(estGardeCorps).flatMap((w) => [w.a, w.b]);
    for (const entier of brute) {
      if (aireSignee(entier) <= 0) continue; // un trou : une pièce, pas le dehors
      const c = pieds.length > 0 ? recouper(entier, pieds) : entier;
      const n = c.length;
      const dehors: boolean[] = [];
      const normales: Pt[] = [];
      const longueurs = c.map((a, i) => Math.hypot(c[(i + 1) % n].x - a.x, c[(i + 1) % n].z - a.z));
      for (let i = 0; i < n; i++) {
        const a = c[i];
        const b = c[(i + 1) % n];
        const L = longueurs[i] || 1;
        // La région est à gauche : le dehors, à droite.
        const nr = { x: (b.z - a.z) / L, z: -(b.x - a.x) / L };
        normales.push(nr);
        const m = { x: (a.x + b.x) / 2 + nr.x * 0.3, z: (a.z + b.z) / 2 + nr.z * 0.3 };
        // Deux murs qui se manquent de quelques millimètres : ce bord donne sur la fente, pas dehors.
        const fente = () => dansUnCorps({ x: (a.x + b.x) / 2 + nr.x * 0.02, z: (a.z + b.z) / 2 + nr.z * 0.02 });
        dehors.push(!dansUnePiece(m) && !epaisseurDite(a, b) && !partie?.coupe(a, b) && !fente());
      }
      for (let i = 0; i < n; i++) {
        /*
          UNE MARCHE DE QUELQUES MILLIMÈTRES ne dit rien du dehors : elle suit
          les deux vrais bords qui l'encadrent. Crue sur parole, elle posait un
          carré noir de dix centimètres dans le coin d'une pièce.
        */
        if (dehors[i] && longueurs[i] < MARCHE && longueurs.some((l) => l >= MARCHE)) {
          const vrai = (sens: number) => {
            let k = i;
            while (longueurs[k] < MARCHE) k = (k + sens + n) % n;
            return dehors[k];
          };
          dehors[i] = vrai(1) && vrai(-1);
        }
        const a = c[i];
        const b = c[(i + 1) % n];
        const nr = normales[i];
        if (dehors[i]) {
          bandes.push([a, b, { x: b.x + nr.x * facade, z: b.z + nr.z * facade }, { x: a.x + nr.x * facade, z: a.z + nr.z * facade }]);
        }
      }
      // Les angles saillants entre deux bords de façade : le coin plein.
      for (let i = 0; i < n; i++) {
        const prec = (i - 1 + n) % n;
        if (!dehors[i] || !dehors[prec]) continue;
        const p = c[i];
        const a = c[prec];
        const b = c[(i + 1) % n];
        const tourne = cross(p.x - a.x, p.z - a.z, b.x - p.x, b.z - p.z);
        if (tourne <= 1e-12) continue; // un angle rentrant : les bandes s'y recouvrent déjà
        const n1 = normales[prec];
        const n2 = normales[i];
        const dot = n1.x * n2.x + n1.z * n2.z;
        const k = 1 + dot < 0.15 ? 0 : facade / (1 + dot);
        const m = k > 0 ? { x: p.x + (n1.x + n2.x) * k, z: p.z + (n1.z + n2.z) * k } : { x: p.x + n2.x * facade, z: p.z + n2.z * facade };
        bandes.push([p, { x: p.x + n1.x * facade, z: p.z + n1.z * facade }, m, { x: p.x + n2.x * facade, z: p.z + n2.z * facade }]);
      }
    }
  }

  // 3. Les baies : un vide à travers toute l'épaisseur.
  const vides: Poly[] = [];
  const baies: BaieDuPoche[] = [];
  for (const o of openings) {
    const w = porteurDe(o, pres);
    const dx = o.b.x - o.a.x;
    const dz = o.b.z - o.a.z;
    const L = Math.hypot(dx, dz);
    if (L < 1e-4) continue;
    const ux = (w ? w.b.x - w.a.x : dx) / (w ? Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) : L);
    const uz = (w ? w.b.z - w.a.z : dz) / (w ? Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) : L);
    const n = { x: -uz, z: ux };
    // Les deux faces du porteur : de part et d'autre de l'axe, ou toute
    // l'épaisseur dehors pour un mur relevé d'un côté (`facesDesMurs`).
    const f = w ? demiFacesDe(walls, w) : { plus: 0.07, moins: 0.07 };
    const h = Math.max(f.plus, f.moins);
    // Les deux bouts, ramenés sur l'axe du mur porteur.
    const sur = (p: Pt) => {
      if (!w) return p;
      const t = (p.x - w.a.x) * ux + (p.z - w.a.z) * uz;
      return { x: w.a.x + ux * t, z: w.a.z + uz * t };
    };
    const a = sur(o.a);
    const b = sur(o.b);
    const milieu = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    const coteDehors = (s: number) => !dansUnePiece({ x: milieu.x + n.x * s * (h + 0.3), z: milieu.z + n.z * s * (h + 0.3) });
    const plusDehors = coteDehors(1);
    const moinsDehors = coteDehors(-1);
    // Une façade n'a de dehors que d'un côté ; deux dehors, c'est un mur isolé.
    const plus = f.plus + (plusDehors && !moinsDehors ? facade : 0);
    const moins = f.moins + (moinsDehors && !plusDehors ? facade : 0);
    baies.push({ id: o.id, type: o.type, a, b, n, plus, moins, coeur: (f.plus - f.moins) / 2, ...(glisse(o) ? { libre: placeDuPanneau(o, walls, openings, n), libreMoins: placeDuPanneau(o, walls, openings, { x: -n.x, z: -n.z }) } : {}) });
    const e = 0.02;
    vides.push([
      { x: a.x + n.x * (plus + e), z: a.z + n.z * (plus + e) },
      { x: b.x + n.x * (plus + e), z: b.z + n.z * (plus + e) },
      { x: b.x - n.x * (moins + e), z: b.z - n.z * (moins + e) },
      { x: a.x - n.x * (moins + e), z: a.z - n.z * (moins + e) },
    ]);
  }

  // Ni façade ni baie : la même union que plus haut, inutile de la refaire.
  const contours = bandes.length || vides.length ? region([...corps, ...bandes], vides) : brute;
  return { contours, baies };
}

/**
 * LES FAÇADES DE LA MAQUETTE, À L'ÉPAISSEUR DU PLAN — « le noir du 2D suit le
 * noir du 3D » (demande du patron, 30/12/2026) : la même surépaisseur vers le
 * dehors, les mêmes angles. L'intérieur ne bouge pas. Un mur dont on a dit
 * l'épaisseur, ou qui n'a pas de pièce d'un côté exactement, reste tel quel.
 */
export function facadesEpaisses(
  walls: WallSeg[],
  quads: ReturnType<typeof wallQuadsOf>,
  pieces: Pt[][],
  facade = SUREPAISSEUR_FACADE,
): ReturnType<typeof wallQuadsOf> {
  const dansUnePiece = (p: Pt) => pieces.some((poly) => poly.length >= 3 && dansPoly(p, poly));
  interface Bord {
    id: string;
    cle: 'a1' | 'b1' | 'a2' | 'b2';
    p: Pt;
    n: Pt;
  }
  const bords: Bord[] = [];
  for (const w of walls) {
    const q = quads.get(w.id);
    const L = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
    if (!q || L < 1e-6 || w.epaisseur !== undefined) continue;
    const milieu = (a: Pt, b: Pt) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
    const m1 = milieu(q.a1, q.b1);
    const m2 = milieu(q.a2, q.b2);
    // La normale de la face 1, tournée vers le dehors du mur.
    let n = { x: -(w.b.z - w.a.z) / L, z: (w.b.x - w.a.x) / L };
    if ((m1.x - m2.x) * n.x + (m1.z - m2.z) * n.z < 0) n = { x: -n.x, z: -n.z };
    const vide1 = !dansUnePiece({ x: m1.x + n.x * 0.3, z: m1.z + n.z * 0.3 });
    const vide2 = !dansUnePiece({ x: m2.x - n.x * 0.3, z: m2.z - n.z * 0.3 });
    if (vide1 === vide2) continue;
    const dehors = vide1 ? n : { x: -n.x, z: -n.z };
    const cles = vide1 ? (['a1', 'b1'] as const) : (['a2', 'b2'] as const);
    for (const cle of cles) bords.push({ id: w.id, cle, p: q[cle], n: dehors });
  }
  if (bords.length === 0) return quads;
  const out = new Map([...quads].map(([id, q]) => [id, { ...q }]));
  /*
    L'ANGLE AVEC UN MUR D'ÉPAISSEUR DITE — la chambre du patron, 02/01/2027 : la façade
    s'écartait de dix centimètres, le retour mince qui la rejoint non, et l'on voyait
    l'armoire par leur angle ouvert. Il garde sa face et son épaisseur, et file dans son
    axe jusqu'au nouveau nu de la façade ; les deux y partagent encore leur coin.
  */
  const tenirLAngle = (e: Bord) => {
    for (const w of walls) {
      const q = quads.get(w.id);
      if (w.id === e.id || !q || w.epaisseur === undefined) continue;
      const L = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) || 1;
      const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
      const pente = u.x * e.n.x + u.z * e.n.z;
      if (Math.abs(pente) < 0.5) continue;
      for (const cle of ['a1', 'b1', 'a2', 'b2'] as const) {
        if (Math.hypot(q[cle].x - e.p.x, q[cle].z - e.p.z) >= 2e-3) continue;
        const coin = { x: e.p.x + (u.x * facade) / pente, z: e.p.z + (u.z * facade) / pente };
        out.get(w.id)![cle] = coin;
        out.get(e.id)![e.cle] = coin;
      }
    }
  };
  for (const e of bords) {
    const voisin = bords.find((v) => v.id !== e.id && Math.hypot(v.p.x - e.p.x, v.p.z - e.p.z) < 2e-3);
    const dot = voisin ? e.n.x * voisin.n.x + e.n.z * voisin.n.z : 1;
    const k = facade / (1 + dot);
    const onglet = !!voisin && 1 + dot >= 0.15;
    out.get(e.id)![e.cle] = onglet
      ? { x: e.p.x + (e.n.x + voisin!.n.x) * k, z: e.p.z + (e.n.z + voisin!.n.z) * k }
      : { x: e.p.x + e.n.x * facade, z: e.p.z + e.n.z * facade };
    if (!voisin) tenirLAngle(e);
  }
  return out;
}

/** Les contours en chemin SVG, à remplir en pair-impair. */
export function cheminDuPoche(contours: Poly[], toPx: (p: Pt) => { x: number; y: number }): string {
  return contours
    .map(
      (c) =>
        c
          .map((p, i) => {
            const q = toPx(p);
            return `${i === 0 ? 'M' : 'L'}${q.x.toFixed(2)} ${q.y.toFixed(2)}`;
          })
          .join(' ') + ' Z',
    )
    .join(' ');
}
