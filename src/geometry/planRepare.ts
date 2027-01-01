/**
 * UN PLAN ABÎMÉ S'OUVRE RÉPARÉ, SANS RIEN PERDRE DE SAIN.
 *
 * Passe sur chaque plan à chaque ouverture (voir `contenuSain`). Un plan sain
 * ressort LE MÊME OBJET ; un plan réparé ne change plus à l'ouverture suivante.
 *
 * ON NE TOUCHE QU'À CE QUI EST CASSÉ : une mesure lisible n'est jamais
 * corrigée, même étrange. Ce qui manque se retrouve d'abord dans le plan
 * lui-même (la boucle de la pièce, le sol des voisins), puis dans les cotes
 * d'usage. Ce qui ne s'explique pas reste où il est ; l'original, lui, attend
 * à côté (voir `garderLOriginal`).
 *
 * Un nombre qui n'en est pas un devient `null` en s'écrivant : c'est lui qu'on
 * rencontre sur le disque.
 */
import type { ObjectData } from 'react-native-room-scan';
import { SUR_LE_MUR, bordsSansConfondus, fondreLesRecouvrements, seRecouvrent } from './apresLeGeste';
import { pointInPolygon } from './appearance';
import { CATALOG_ITEMS, catalogItem } from './catalogue';
import type { CeilingFixture } from './ceiling';
import { FIXTURES, reprojectAnchors, reprojectFixtures, type Fixture } from './electrical';
import { ECLAT, detectRooms, niveauDe, pointOnSeg, roomParts, segLength, type Pt, type WallSeg } from './floorplan';
import { CATALOGUE } from './modelesOuvertures';

type Piece = { id: string; name?: string; niveau?: number; wallIds?: string[]; hauteur?: number; accents?: Record<string, string> };
type Ancre = { id: string; wallId: string; along: number };
type Trait = { id: string; a: Pt; b: Pt };
interface Plan {
  walls?: WallSeg[];
  openings?: WallSeg[];
  objects?: ObjectData[];
  rooms?: Piece[];
  fixtures?: Fixture[];
  ceiling?: CeilingFixture[];
  photos?: Ancre[];
  notes?: { id: string; at: Pt }[];
  mesures?: Trait[];
}

const LISTES = ['walls', 'openings', 'objects', 'rooms', 'fixtures', 'ceiling', 'photos', 'notes', 'mesures'] as const;
const NUMERO = { walls: 'mur', openings: 'ouverture', objects: 'meuble', rooms: 'room', fixtures: 'appareil', ceiling: 'plafond', photos: 'photo', notes: 'note', mesures: 'mesure' } as const;
/** Les nombres facultatifs : illisibles, ils s'en vont, et l'app fait comme s'ils n'avaient jamais été dits. */
const FACULTATIFS: Partial<Record<(typeof LISTES)[number], readonly string[]>> = {
  walls: ['niveau', 'epaisseur'],
  openings: ['niveau', 'panneaux', 'glisse', 'coffre', 'coffreSaillie'],
  objects: ['baseWidth', 'baseDepth'],
  rooms: ['niveau', 'hauteur'],
  ceiling: ['retrait'],
  notes: ['niveau'],
  mesures: ['niveau'],
};

/** Ceux-là, à zéro, ne veulent rien dire non plus. */
const SANS_ZERO = new Set(['epaisseur', 'hauteur', 'baseWidth', 'baseDepth']);

/** Deux murs au même endroit à deux millimètres près : voir `mursConfondus`. */
const CONFONDUS = 2e-3;
/** Un mur porte l'ouverture jusque-là (m) : la borne de `murDeLOuverture`. */
const PORTE = 0.6;
/** Jusqu'où l'on ramène une ouverture perdue (m) : au-delà, rien ne dit que ce mur était le sien. */
const RAMENE = 1.5;
/** La plus petite ouverture qu'on sache encore toucher (m). */
const PLUS_PETITE = 0.3;
const SOL = 0;
const HAUTEUR = 2.5;

const fini = (x: unknown): x is number => Number.isFinite(x);
const positif = (x: unknown): x is number => fini(x) && x > 0;
const tousFinis = (t: readonly unknown[]) => {
  for (let i = 0; i < t.length; i++) if (!fini(t[i])) return false;
  return true;
};
const pointSain = (p: unknown): p is Pt => !!p && typeof p === 'object' && fini((p as Pt).x) && fini((p as Pt).z);
const pres = (p: Pt, q: Pt, d: number) => Math.hypot(p.x - q.x, p.z - q.z) <= d;
const milieu = (w: Trait): Pt => ({ x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 });
const pied = (w: WallSeg) => w.yCenter - w.height / 2;
const mediane = (xs: number[]): number | undefined => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
/** La même liste quand rien n'y change. */
function change<T>(liste: T[], faire: (x: T, i: number) => T): T[] {
  let autre = false;
  const out = liste.map((x, i) => {
    const y = faire(x, i);
    if (y !== x) autre = true;
    return y;
  });
  return autre ? out : liste;
}

type Etape = (c: Plan) => Plan;
/** Le contenu réparé, ou le même objet quand il est sain. Une réparation ratée ne coûte pas le plan : il s'ouvre comme il est. */
function parEtapes<C extends object>(contenu: C, etapes: readonly Etape[]): C {
  let c = contenu as Plan;
  for (const etape of etapes) {
    try {
      c = etape(c);
    } catch {
      // Cette étape-là passe son tour ; les autres ont peut-être à faire.
    }
  }
  return c as C;
}

// ------------------------------------------------------------ numéros, nombres

/** Ce qui n'a pas de numéro en reçoit un, déduit de sa place : le même à chaque lecture. */
function numerosManquants(c: Plan): Plan {
  let s = c;
  for (const champ of LISTES) {
    const liste = c[champ] as { id?: unknown }[] | undefined;
    if (!Array.isArray(liste) || liste.every((x) => !x || typeof x !== 'object' || typeof x.id === 'string')) continue;
    const pris = new Set(liste.map((x) => x?.id));
    s = {
      ...s,
      [champ]: change(liste, (x) => {
        if (!x || typeof x !== 'object' || typeof x.id === 'string') return x;
        let k = 1;
        while (pris.has(`${NUMERO[champ]}-${k}`)) k++;
        const id = `${NUMERO[champ]}-${k}`;
        pris.add(id);
        return { ...x, id };
      }),
    };
  }
  return s;
}

function facultatifs(c: Plan): Plan {
  let s = c;
  for (const champ of LISTES) {
    const noms = FACULTATIFS[champ];
    const liste = c[champ] as Record<string, unknown>[] | undefined;
    if (!noms || !Array.isArray(liste)) continue;
    const casse = (x: Record<string, unknown>, k: string) => x[k] !== undefined && !(SANS_ZERO.has(k) ? positif(x[k]) : fini(x[k]));
    const suite = change(liste, (x) => {
      if (!x || typeof x !== 'object' || !noms.some((k) => casse(x, k))) return x;
      const y = { ...x };
      for (const k of noms) if (casse(y, k)) delete y[k];
      return y;
    });
    if (suite !== liste) s = { ...s, [champ]: suite };
  }
  return s;
}

/** Les pièces dont le nom, la liste des murs ou celle des baies reçues n'en est pas une. */
function piecesLisibles(c: Plan): Plan {
  if (!Array.isArray(c.rooms)) return c;
  const rooms = change(c.rooms, (r) => {
    if (!r || typeof r !== 'object') return r;
    const bancale = r.wallIds !== undefined && !(Array.isArray(r.wallIds) && r.wallIds.every((id) => typeof id === 'string'));
    const baies = (r as { baiesPosees?: unknown }).baiesPosees;
    const perdues = baies !== undefined && !(Array.isArray(baies) && baies.every((b: { id?: unknown } | null) => typeof b?.id === 'string'));
    if (typeof r.name === 'string' && !bancale && !perdues) return r;
    return { ...r, ...(perdues ? { baiesPosees: undefined } : {}), name: typeof r.name === 'string' ? r.name : '', ...(bancale ? { wallIds: Array.isArray(r.wallIds) ? r.wallIds.filter((id) => typeof id === 'string') : [] } : {}) };
  });
  return rooms === c.rooms ? c : { ...c, rooms };
}

/** Le sol et la hauteur de chaque étage, tels que ses murs lisibles les donnent ; sans mur, ses portes. */
function etages(c: Plan): (n: number) => { sol: number; hauteur: number } {
  const gardes = new Map<number, { sol: number; hauteur: number }>();
  return (n) => {
    let e = gardes.get(n);
    if (!e) {
      const sains = (l: WallSeg[] | undefined) => (l ?? []).filter((w) => w && niveauDe(w) === n && fini(w.yCenter) && positif(w.height));
      const murs = sains(c.walls).filter((w) => w.type === 'wall');
      const portes = sains(c.openings).filter((o) => o.type === 'door');
      e = { sol: mediane((murs.length > 0 ? murs : portes).map(pied)) ?? SOL, hauteur: mediane(murs.map((w) => w.height)) ?? HAUTEUR };
      gardes.set(n, e);
    }
    return e;
  };
}

/** La fiche de cette ouverture : son modèle, sinon la première de sa nature. */
const ficheDe = (o: WallSeg) =>
  CATALOGUE.find((f) => f.cle === (o.garage ? 'garage' : o.placard ? 'placard' : o.vantaux === 2 && o.type === 'door' ? 'double' : o.modele)) ?? CATALOGUE.find((f) => f.type === o.type) ?? CATALOGUE[0];

/**
 * LES BOUTS PERDUS D'UN MUR SE RETROUVENT DANS SA PIÈCE : tous ses autres murs
 * sont là, la boucle n'a qu'un trou, et il le comble. Sinon il reste illisible,
 * et `contenuSain` l'écarte.
 */
function boutsPerdus(c: Plan): Plan {
  const perdu = (w: WallSeg) => !!w && typeof w === 'object' && !(pointSain(w.a) && pointSain(w.b));
  if (!Array.isArray(c.walls) || !Array.isArray(c.rooms) || !c.walls.some(perdu)) return c;
  const parId = new Map(c.walls.filter((w) => !!w).map((w) => [w.id, w]));
  const walls = change(c.walls, (w) => {
    if (!perdu(w)) return w;
    for (const r of c.rooms!) {
      if (!r?.wallIds?.includes(w.id)) continue;
      const autres = r.wallIds.filter((id) => id !== w.id).map((id) => parId.get(id));
      if (!autres.every((m): m is WallSeg => !!m && !perdu(m))) continue;
      const bouts = autres.flatMap((m) => [{ p: m.a, fin: false }, { p: m.b, fin: true }]);
      const seuls = bouts.filter((x) => bouts.filter((y) => pres(x.p, y.p, 0.02)).length === 1);
      if (seuls.length !== 2) continue;
      let [a, b] = seuls[0].fin || !seuls[1].fin ? seuls : [seuls[1], seuls[0]];
      if (pointSain(w.a) && pres(w.a, b.p, 0.05)) [a, b] = [b, a];
      if (pointSain(w.b) && pres(w.b, a.p, 0.05)) [a, b] = [b, a];
      if ((pointSain(w.a) && !pres(w.a, a.p, 0.05)) || (pointSain(w.b) && !pres(w.b, b.p, 0.05))) continue;
      return { ...w, a: pointSain(w.a) ? w.a : { ...a.p }, b: pointSain(w.b) ? w.b : { ...b.p } };
    }
    return w;
  });
  return walls === c.walls ? c : { ...c, walls };
}

/** Murs et ouvertures retrouvent une nature, une hauteur et un niveau. */
function hauteurs(c: Plan): Plan {
  const deLEtage = etages(c);
  const sain = (w: WallSeg) => !w || typeof w !== 'object' || (positif(w.height) && fini(w.yCenter));
  let s = c;
  if (Array.isArray(c.walls)) {
    const walls = change(c.walls, (w) => {
      if (sain(w) && (!w || w.type)) return w;
      const { sol, hauteur } = deLEtage(niveauDe(w));
      const height = positif(w.height) ? w.height : hauteur;
      return { ...w, type: w.type ?? 'wall', height, yCenter: fini(w.yCenter) && positif(w.height) ? w.yCenter : fini(w.yCenter) && w.yCenter > sol ? Math.max(w.yCenter, sol + height / 2) : sol + height / 2 };
    });
    if (walls !== c.walls) s = { ...s, walls };
  }
  if (Array.isArray(c.openings)) {
    const openings = change(c.openings, (o) => {
      if (sain(o) && (!o || o.type)) return o;
      const { sol } = deLEtage(niveauDe(o));
      const type = o.type ?? (sain(o) && pied(o) > sol + 0.3 ? 'window' : 'door');
      const f = ficheDe({ ...o, type });
      // Une porte part du sol : le milieu qu'on sait encore lire dit sa hauteur exacte.
      const entiere = f.allege === 0 && fini(o.yCenter) ? 2 * (o.yCenter - sol) : 0;
      const height = positif(o.height) ? o.height : entiere > f.hauteur * 0.6 && entiere < f.hauteur * 1.6 ? entiere : f.hauteur;
      return { ...o, type, height, yCenter: fini(o.yCenter) ? o.yCenter : sol + f.allege + height / 2 };
    });
    if (openings !== c.openings) s = { ...s, openings };
  }
  return s;
}

// ------------------------------------------------------------------- les murs

/** Le même mur dans l'autre sens : sa cote se compte de l'autre bout, et sa face change de nom. */
const retourne = (v: WallSeg, w: WallSeg) => !(pres(v.a, w.a, CONFONDUS) && pres(v.b, w.b, CONFONDUS));
const memeTrace = (v: WallSeg, w: WallSeg) =>
  // Le milieu d'abord : d'un lancement à l'autre, c'est toute la bibliothèque qui passe ici.
  Math.abs(v.a.x + v.b.x - w.a.x - w.b.x) <= 2 * CONFONDUS &&
  Math.abs(v.a.z + v.b.z - w.a.z - w.b.z) <= 2 * CONFONDUS &&
  ((pres(v.a, w.a, CONFONDUS) && pres(v.b, w.b, CONFONDUS)) || (pres(v.a, w.b, CONFONDUS) && pres(v.b, w.a, CONFONDUS)));
/** L'un au-dessus de l'autre, ce sont deux murs : une allège et son imposte. */
const memeHauteur = (v: WallSeg, w: WallSeg) =>
  Math.min(pied(v) + v.height, pied(w) + w.height) - Math.max(pied(v), pied(w)) > Math.min(v.height, w.height) / 2;

/**
 * LES MURS DE ZÉRO CENTIMÈTRE S'EN VONT, LES MURS EN DOUBLE N'EN FONT QU'UN.
 * Ce qu'ils portaient passe au mur qui reste, au même endroit.
 */
function mursEnTrop(c: Plan): Plan {
  const walls = c.walls;
  if (!Array.isArray(walls)) return c;
  const murs = walls.filter((w) => w?.type === 'wall' && pointSain(w.a) && pointSain(w.b));
  const partis = new Set(murs.filter((w) => segLength(w) < ECLAT).map((w) => w.id));
  const remplaces = new Map<string, string>();
  const debout = murs.filter((w) => !partis.has(w.id));
  for (let i = 1; i < debout.length; i++) {
    const w = debout[i];
    for (let k = 0; k < i; k++) {
      const v = debout[k];
      if (!memeTrace(v, w) || v.id === w.id || remplaces.has(v.id) || niveauDe(v) !== niveauDe(w) || !memeHauteur(v, w)) continue;
      remplaces.set(w.id, v.id);
      break;
    }
  }
  if (partis.size + remplaces.size === 0) return c;
  const parId = new Map(murs.map((w) => [w.id, w]));
  const enTrop = (id: string) => partis.has(id) || remplaces.has(id);
  const restants = walls.flatMap((w) => {
    if (!w || enTrop(w.id)) return [];
    const siens = debout.filter((v) => remplaces.get(v.id) === w.id);
    if (siens.length === 0) return [w];
    // Ce que l'autre savait de plus (une couleur, une matière) ne se perd pas.
    const reuni = Object.assign({}, ...siens, w) as WallSeg;
    if (w.nonSeparateur && siens.some((v) => !v.nonSeparateur)) delete reuni.nonSeparateur;
    return [reuni];
  });
  /** Ce qui tenait à un mur parti. Sur son double, la même place ; au bout d'un éclat, le mur qui y passe. */
  const passer = <T extends Ancre>(liste: T[] | undefined, glisser: (x: T, vieux: WallSeg, murs: WallSeg[]) => T): T[] | undefined =>
    Array.isArray(liste)
      ? change(liste, (x) => {
          const vieux = x && parId.get(x.wallId);
          if (!vieux || !enTrop(vieux.id)) return x;
          const neuf = parId.get(remplaces.get(vieux.id) ?? '');
          if (!neuf) return glisser(x, vieux, restants.filter((w) => w.type === 'wall' && niveauDe(w) === niveauDe(vieux)));
          const tourne = retourne(vieux, neuf);
          const side = (x as { side?: number }).side;
          return { ...x, wallId: neuf.id, along: tourne ? segLength(neuf) - x.along : x.along, ...(tourne && side ? { side: -side } : {}) };
        })
      : liste;
  const ferme = (r: Piece, wallIds: string[]) => !!roomParts(restants, [{ ...r, wallIds }])[0]?.surface?.exact;
  const s: Plan = { ...c, walls: restants };
  if (Array.isArray(c.rooms)) {
    s.rooms = change(c.rooms, (r) => {
      if (!r || !(r.wallIds?.some(enTrop) || Object.keys(r.accents ?? {}).some(enTrop))) return r;
      const suite = { ...r };
      if (r.wallIds) {
        const uns = [...new Set(r.wallIds.filter((id) => !partis.has(id)).map((id) => remplaces.get(id) ?? id))];
        const languette = bordsSansConfondus(r.wallIds, { partis, remplaces });
        suite.wallIds = uns.length !== languette.length && !ferme(r, uns) && ferme(r, languette) ? languette : uns;
      }
      if (r.accents) suite.accents = Object.fromEntries(Object.entries(r.accents).filter(([id]) => !partis.has(id)).map(([id, cle]) => [remplaces.get(id) ?? id, cle]));
      return suite;
    });
  }
  if (c.fixtures) s.fixtures = passer(c.fixtures, (f, vieux, murs2) => reprojectFixtures([vieux], murs2, [f])[0]);
  if (c.photos) s.photos = passer(c.photos, (p, vieux, murs2) => reprojectAnchors([vieux], murs2, [p])[0]);
  if (c.openings) s.openings = change(c.openings, (o) => (o?.parentId && remplaces.has(o.parentId) ? { ...o, parentId: remplaces.get(o.parentId) } : o));
  return s;
}

/** Deux murs dessinés, du même corps : fondus, rien de ce qu'ils disaient ne se perd. */
const memeCorps = (v: WallSeg, w: WallSeg) =>
  (['height', 'yCenter', 'epaisseur', 'nature', 'color', 'nonSeparateur', 'vu', 'faceTenue'] as const).every((k) => JSON.stringify(v[k]) === JSON.stringify(w[k]));

/**
 * DEUX MURS EN PARTIE L'UN SUR L'AUTRE N'EN FONT QU'UN : un trait poussé au-delà
 * d'un mur en posait un second dessus, et les plans d'avant le gardent. Dessinés
 * tous deux, et pareils ; un mur relevé garde son image, deux murs d'épaisseurs
 * différentes restent comme on les a trouvés. Une pièce qui y changerait de
 * surface aussi : ce qu'elle vaut se lit, on n'y touche pas.
 */
function mursSuperposes(c: Plan): Plan {
  if (!Array.isArray(c.walls)) return c;
  const dessine = (w: WallSeg) => w?.type === 'wall' && !!w.auNu && !w.texture && !w.orthos && pointSain(w.a) && pointSain(w.b);
  const murs = c.walls.filter(dessine);
  const touches = new Set<WallSeg>();
  for (let i = 1; i < murs.length; i++) {
    for (let k = 0; k < i; k++) {
      const [v, w] = [murs[k], murs[i]];
      if (niveauDe(v) !== niveauDe(w) || !(seRecouvrent(w, v) || seRecouvrent(v, w)) || !memeCorps(v, w)) continue;
      touches.add(v);
      touches.add(w);
    }
  }
  if (touches.size === 0) return c;
  const rooms = Array.isArray(c.rooms) ? c.rooms : [];
  const fondus = fondreLesRecouvrements(murs.filter((w) => !touches.has(w)), murs, rooms);
  if (!fondus) return c;
  const parId = new Map(fondus.walls.map((w) => [w.id, w]));
  const la = new Set(c.walls.map((w) => w?.id));
  const walls = [
    ...c.walls.flatMap((w) => (!w || !dessine(w) ? [w] : parId.has(w.id) ? [parId.get(w.id)!] : [])),
    ...fondus.walls.filter((w) => !la.has(w.id)),
  ];
  const sol = (ws: WallSeg[], rs: Piece[]) => new Map(roomParts(ws.filter((w) => !!w), rs).map((p) => [p.roomId, p.surface]));
  const [avant, apres] = [sol(c.walls, rooms), sol(walls, fondus.rooms)];
  for (const [id, s] of avant) {
    const neuf = apres.get(id);
    if (s?.exact && !(neuf?.exact && Math.abs(neuf.area - s.area) < 0.02)) return c;
  }
  const vieux = new Map(murs.map((w) => [w.id, w]));
  const suivre = <T extends Ancre>(liste: T[] | undefined, faire: (v: WallSeg[], n: WallSeg[], l: T[]) => T[]): T[] | undefined =>
    Array.isArray(liste)
      ? change(liste, (x) => {
          const v = x && vieux.get(x.wallId);
          return !v || parId.get(v.id) === v ? x : faire([v], walls.filter((w) => w?.type === 'wall' && niveauDe(w) === niveauDe(v)), [x])[0];
        })
      : liste;
  return {
    ...c,
    walls,
    ...(c.rooms ? { rooms: fondus.rooms } : {}),
    ...(c.fixtures ? { fixtures: suivre(c.fixtures, reprojectFixtures) } : {}),
    ...(c.photos ? { photos: suivre(c.photos, reprojectAnchors) } : {}),
  };
}

// -------------------------------------------------------------- les ouvertures

/** Les places libres d'un mur (m, depuis son bout `a`), entre les ouvertures qui y sont déjà. */
function libresSur(mur: WallSeg, ouvertures: readonly WallSeg[]): [number, number][] {
  const L = segLength(mur);
  const pris = ouvertures
    .filter((o) => niveauDe(o) === niveauDe(mur) && pointOnSeg(milieu(o), mur.a, mur.b).dist <= SUR_LE_MUR * 1.5)
    .map((o) => [o.a, o.b].map((p) => pointOnSeg(p, mur.a, mur.b).t * L).sort((x, y) => x - y))
    .sort((x, y) => x[0] - y[0]);
  const out: [number, number][] = [];
  let debut = 0;
  for (const [t0, t1] of pris) {
    if (t0 > debut) out.push([debut, Math.min(t0, L)]);
    debut = Math.max(debut, t1);
  }
  if (L > debut) out.push([debut, L]);
  return out;
}

/** L'ouverture dans ce mur, au plus près de `voulus`, sans en recouvrir une autre ; `null` si elle n'y tient pas. */
function poseeDans(o: WallSeg, mur: WallSeg, largeur: number, voulus: number[], autres: readonly WallSeg[]): WallSeg | null {
  const L = segLength(mur);
  let mieux: { c: number; l: number; cout: number } | null = null;
  for (const [t0, t1] of libresSur(mur, autres)) {
    const l = Math.min(largeur, t1 - t0);
    if (l < Math.min(largeur, PLUS_PETITE) - 1e-9) continue;
    for (const v of voulus) {
      const centre = Math.min(t1 - l / 2, Math.max(t0 + l / 2, v));
      // Sa largeur d'abord, sa place ensuite.
      const cout = Math.abs(centre - v) + (largeur - l) * 4;
      if (!mieux || cout < mieux.cout - 1e-9) mieux = { c: centre, l, cout };
    }
  }
  if (!mieux) return null;
  const { c, l } = mieux;
  const sens = (o.b?.x - o.a?.x) * (mur.b.x - mur.a.x) + (o.b?.z - o.a?.z) * (mur.b.z - mur.a.z) < 0 ? -1 : 1;
  const en = (t: number): Pt => ({ x: mur.a.x + ((mur.b.x - mur.a.x) * t) / L, z: mur.a.z + ((mur.b.z - mur.a.z) * t) / L });
  const posee = { ...o, a: en(c - (sens * l) / 2), b: en(c + (sens * l) / 2) };
  if (posee.parentId) posee.parentId = mur.id;
  return posee;
}

/**
 * L'OUVERTURE PERDUE REVIENT DANS UN MUR : celle qu'aucun mur ne porte (le
 * plus proche est à plus de soixante centimètres, voir `murDeLOuverture`),
 * celle qui n'a plus de largeur, celle dont un seul bout se lit. Une baie que
 * le scan a posée un peu à côté de son mur n'est pas perdue : elle ne bouge pas.
 * Aucun mur à portée, aucune place : elle reste où elle est, on l'y voit.
 */
function ouverturesPerdues(c: Plan): Plan {
  if (!Array.isArray(c.openings) || !Array.isArray(c.walls)) return c;
  const entiere = (o: WallSeg) => pointSain(o.a) && pointSain(o.b) && segLength(o) >= ECLAT;
  // Le premier mur à portée suffit : mêmes bornes que `murDeLOuverture`.
  const tient = (o: WallSeg) => {
    if (!entiere(o)) return false;
    const m = milieu(o);
    for (const w of c.walls!) {
      if (w?.type !== 'wall' || !w.a || !w.b) continue;
      // Le rectangle du mur d'abord : il écarte presque tous les autres.
      if (m.x < Math.min(w.a.x, w.b.x) - PORTE || m.x > Math.max(w.a.x, w.b.x) + PORTE || m.z < Math.min(w.a.z, w.b.z) - PORTE || m.z > Math.max(w.a.z, w.b.z) + PORTE) continue;
      if (niveauDe(w) === niveauDe(o) && pointSain(w.a) && pointSain(w.b) && pointOnSeg(m, w.a, w.b).dist <= PORTE) return true;
    }
    return false;
  };
  const perdues = c.openings.filter((o) => o && typeof o === 'object' && (pointSain(o.a) || pointSain(o.b)) && !tient(o));
  if (perdues.length === 0) return c;
  const murs = c.walls.filter((w) => w?.type === 'wall' && pointSain(w.a) && pointSain(w.b) && segLength(w) >= PLUS_PETITE);
  const enPlace = c.openings.filter((o) => o && !perdues.includes(o) && entiere(o));
  const openings = change(c.openings, (o) => {
    if (!perdues.includes(o)) return o;
    const ici = entiere(o) ? milieu(o) : pointSain(o.a) ? o.a : o.b;
    const largeur = entiere(o) ? segLength(o) : ficheDe(o).largeur;
    const unBout = !(pointSain(o.a) && pointSain(o.b));
    const biais = (w: WallSeg) => (entiere(o) ? Math.abs((o.b.x - o.a.x) * (w.b.z - w.a.z) - (o.b.z - o.a.z) * (w.b.x - w.a.x)) / (largeur * segLength(w)) : 0);
    const candidats = murs
      .filter((w) => niveauDe(w) === niveauDe(o))
      .map((w) => ({ w, d: pointOnSeg(ici, w.a, w.b).dist, tourne: biais(w) > 0.17 }))
      .filter((x) => x.d <= RAMENE)
      .sort((x, y) => Number(x.tourne) - Number(y.tourne) || x.d - y.d);
    for (const { w } of candidats) {
      const t = pointOnSeg(ici, w.a, w.b).t * segLength(w);
      const posee = poseeDans(o, w, largeur, unBout ? [t - largeur / 2, t + largeur / 2] : [t], enPlace);
      if (!posee) continue;
      enPlace.push(posee);
      return posee;
    }
    return o;
  });
  return openings === c.openings ? c : { ...c, openings };
}

// ------------------------------------------------------------------ les pièces

/**
 * LA PIÈCE SANS CONTOUR RETROUVE SES MURS. Elle cite un mur qui n'existe plus,
 * ou aucun : si les murs du plan ferment une face que nulle autre pièce ne
 * tient, et que ses murs restants ou ses meubles y sont, c'est la sienne. Une
 * pièce ouverte parce qu'on a ôté un mur n'est pas abîmée : on n'y touche pas.
 */
function contoursPerdus(c: Plan): Plan {
  const { rooms, walls } = c;
  if (!Array.isArray(rooms) || !Array.isArray(walls) || walls.length === 0 || !rooms.some((r) => r?.wallIds)) return c;
  const la = new Set(walls.map((w) => w?.id));
  const suspecte = (r: Piece) => !!r && (!r.wallIds || r.wallIds.length === 0 || r.wallIds.some((id) => !la.has(id)));
  if (!rooms.some(suspecte)) return c;
  const sains = walls.filter((w) => w && pointSain(w.a) && pointSain(w.b));
  const parts = new Map(roomParts(sains, rooms.filter((r) => !!r)).map((p) => [p.roomId, p]));
  const perdues = rooms.filter((r) => suspecte(r) && !parts.get(r.id)?.surface?.exact);
  if (perdues.length === 0) return c;
  const trouves = new Map<Piece, string[]>();
  for (const n of new Set(perdues.map((r) => niveauDe(r)))) {
    const auNiveau = <T extends { niveau?: number }>(l: T[] | undefined) => (l ?? []).filter((x) => x && niveauDe(x) === n);
    const tenues = auNiveau(rooms).filter((r) => !perdues.includes(r)).map((r) => new Set(r.wallIds));
    const libres = detectRooms(auNiveau(sains), 0.5, auNiveau(c.openings)).filter((f) => !tenues.some((t) => f.wallIds.filter((id) => t.has(id)).length > f.wallIds.length / 2 && f.wallIds.every((id) => t.has(id))));
    const ici = auNiveau(perdues);
    for (const r of ici) {
      const restes = (r.wallIds ?? []).filter((id) => la.has(id));
      const dedans = [
        ...(c.objects ?? []).filter((o) => o?.roomId === r.id && fini(o.transform?.[12]) && fini(o.transform?.[14])).map((o) => ({ x: o.transform[12], z: o.transform[14] })),
        ...(c.ceiling ?? []).filter((x) => x?.roomId === r.id && pointSain(x.at)).map((x) => x.at),
      ];
      const pris = [...trouves.values()];
      // La cloison entre deux pièces a disparu : la face est à elles deux, on ne la donne à personne.
      const aDeux = (f: { wallIds: string[] }) => ici.some((x) => x !== r && !!x.wallIds?.some((id) => la.has(id)) && x.wallIds.every((id) => !la.has(id) || f.wallIds.includes(id)));
      const reste = libres.filter((f) => !pris.includes(f.wallIds) && !aDeux(f));
      const siennes = reste.filter((f) => (restes.length > 0 ? restes.every((id) => f.wallIds.includes(id)) : dedans.some((p) => pointInPolygon(p, f.outline))));
      const sure = siennes.length > 1 ? siennes.filter((f) => dedans.some((p) => pointInPolygon(p, f.outline))) : siennes;
      const face = sure.length === 1 ? sure[0] : siennes.length === 0 && restes.length === 0 && ici.length === 1 && reste.length === 1 ? reste[0] : null;
      if (face) trouves.set(r, face.wallIds);
    }
  }
  if (trouves.size === 0) return c;
  return { ...c, rooms: change(rooms, (r) => (trouves.has(r) ? { ...r, wallIds: trouves.get(r)! } : r)) };
}

// ------------------------------------------------- ce qu'il y a dans les pièces

/** Le milieu d'une pièce, sinon celui de son étage : là où l'on remet ce qui a perdu sa place. */
function centres(c: Plan): (roomId: string | undefined, niveau?: number) => Pt {
  let sains: WallSeg[] = [];
  let gardes: Map<string, Pt> | null = null;
  return (roomId, niveau) => {
    if (!gardes) sains = (c.walls ?? []).filter((w) => w && pointSain(w.a) && pointSain(w.b));
    gardes ??= new Map(roomParts(sains, (c.rooms ?? []).filter((r) => !!r)).flatMap((p): [string, Pt][] => (p.surface ? [[p.roomId, { ...p.labelAt }]] : [])));
    const sien = roomId === undefined ? undefined : gardes.get(roomId);
    if (sien) return sien;
    const n = niveau ?? niveauDe((c.rooms ?? []).find((r) => r?.id === roomId));
    const pts = sains.filter((w) => niveauDe(w) === n).map(milieu);
    return pts.length > 0 ? { x: pts.reduce((t, p) => t + p.x, 0) / pts.length, z: pts.reduce((t, p) => t + p.z, 0) / pts.length } : { x: 0, z: 0 };
  };
}

/** Les cotes d'usage d'un meuble : sa fiche, sinon la première de sa sorte, sinon un cube. */
const ficheDuMeuble = (o: ObjectData) =>
  (o.modele ? catalogItem(o.modele) : undefined) ?? CATALOG_ITEMS.find((i) => i.category === o.category) ?? { w: 0.6, d: 0.6, h: 0.75, base: undefined };

/** Un meuble sans mesure reprend celles de sa fiche, et se pose au sol ; sans place, il revient au milieu de sa pièce. */
function meublesSansMesure(c: Plan): Plan {
  if (!Array.isArray(c.objects)) return c;
  const sain = (o: ObjectData) =>
    !o || typeof o !== 'object' || (positif(o.width) && positif(o.height) && positif(o.depth) && Array.isArray(o.transform) && o.transform.length >= 16 && tousFinis(o.transform) && typeof o.category === 'string');
  if (c.objects.every(sain)) return c;
  const deLEtage = etages(c);
  const centre = centres(c);
  const objects = change(c.objects, (brut) => {
    if (sain(brut)) return brut;
    const o = typeof brut.category === 'string' ? brut : { ...brut, category: 'storage' };
    const f = ficheDuMeuble(o);
    const { sol } = deLEtage(niveauDe((c.rooms ?? []).find((r) => r?.id === o.roomId)));
    const t = Array.isArray(o.transform) ? o.transform : [];
    const place = fini(t[12]) && fini(t[14]) ? { x: t[12], z: t[14] } : o.roomId === undefined ? null : centre(o.roomId);
    // Ni place, ni pièce : rien ne dit où il était.
    if (!place) return o;
    const y = t[13];
    const debout = f.base === undefined && fini(y) ? 2 * (y - sol) : 0;
    // Posé au sol, son milieu dit sa hauteur exacte.
    const height = positif(o.height) ? o.height : debout > f.h * 0.5 && debout < f.h * 2 ? debout : f.h;
    const width = positif(o.width) ? o.width : positif(o.baseWidth) ? o.baseWidth : f.w;
    const depth = positif(o.depth) ? o.depth : positif(o.baseDepth) ? o.baseDepth : f.d;
    const tourne = t.length >= 11 && [0, 1, 2, 4, 5, 6, 8, 9, 10].every((i) => fini(t[i]));
    const transform = tourne ? [t[0], t[1], t[2], 0, t[4], t[5], t[6], 0, t[8], t[9], t[10], 0] : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
    transform.push(place.x, fini(y) ? y : sol + (f.base ?? 0) + height / 2, place.z, 1);
    return { ...o, width, height, depth, transform };
  });
  return objects === c.objects ? c : { ...c, objects };
}

/** Prises, points lumineux, photos, notes : une cote illisible reprend celle d'usage ; une place illisible, le milieu. */
function appareilsSansMesure(c: Plan): Plan {
  let s = c;
  const mur = (id: string) => (c.walls ?? []).find((w) => w?.id === id && pointSain(w.a) && pointSain(w.b));
  const mi = (id: string) => {
    const w = mur(id);
    return w ? segLength(w) / 2 : 0;
  };
  if (Array.isArray(c.fixtures)) {
    const fixtures = change(c.fixtures, (f) => {
      if (!f || typeof f !== 'object' || (fini(f.along) && fini(f.height) && (f.side === 1 || f.side === -1))) return f;
      return { ...f, along: fini(f.along) ? f.along : mi(f.wallId), height: fini(f.height) ? f.height : (FIXTURES[f.kind]?.std ?? 1), side: f.side === -1 ? (-1 as const) : (1 as const) };
    });
    if (fixtures !== c.fixtures) s = { ...s, fixtures };
  }
  if (Array.isArray(c.photos)) {
    const photos = change(c.photos, (p) => (!p || typeof p !== 'object' || fini(p.along) ? p : { ...p, along: mi(p.wallId) }));
    if (photos !== c.photos) s = { ...s, photos };
  }
  const centre = centres(c);
  if (Array.isArray(c.ceiling)) {
    const ceiling = change(c.ceiling, (x) => {
      const trace = x && Array.isArray(x.trace) && !x.trace.every((p) => pointSain(p)) ? (x.trace as unknown[]).filter(pointSain) : x?.trace;
      if (!x || typeof x !== 'object' || (pointSain(x.at) && trace === x.trace)) return x;
      const y = { ...x, at: pointSain(x.at) ? x.at : centre(x.roomId) };
      if (trace && trace.length > 1) y.trace = trace;
      else delete y.trace;
      return y;
    });
    if (ceiling !== c.ceiling) s = { ...s, ceiling };
  }
  if (Array.isArray(c.notes)) {
    const notes = change(c.notes, (n) => (!n || typeof n !== 'object' || pointSain(n.at) ? n : { ...n, at: centre(undefined, (n as { niveau?: number }).niveau) }));
    if (notes !== c.notes) s = { ...s, notes };
  }
  // Une cote au mètre n'est que ses deux points : l'un perdu, il n'en reste rien à lire.
  if (Array.isArray(c.mesures) && c.mesures.some((m) => m && !(pointSain(m.a) && pointSain(m.b)))) {
    s = { ...s, mesures: c.mesures.filter((m) => !m || (pointSain(m.a) && pointSain(m.b))) };
  }
  return s;
}

/** D'abord, ce qui ne se lit pas : avant qu'on écarte ce qui reste illisible (voir `contenuSain`). */
export const redevenirLisible = <C extends object>(c: C): C =>
  parEtapes(c, [numerosManquants, facultatifs, piecesLisibles, boutsPerdus, hauteurs, ouverturesPerdues, meublesSansMesure, appareilsSansMesure]);
/** Puis les murs et les pièces, une fois chacun à son numéro (voir `sansDoublon`) : ici, tout se désigne par lui. */
export const remettreLesMurs = <C extends object>(c: C): C => parEtapes(c, [mursEnTrop, mursSuperposes, contoursPerdus]);
