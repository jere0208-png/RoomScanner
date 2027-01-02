/**
 * LE MEUBLE TIENT DANS SES MURS — la troisième règle de `murEtMeuble`.
 *
 * « L'armoire dépasse d'un plan de mur » (le patron, 02/01/2027). RoomPlan rend
 * une boîte à trois ou quatre centimètres près, parfois dix quand elle avale la
 * cloison où le meuble s'appuie. Les murs, eux, sont des plans mesurés : ils ne
 * bougent pas, c'est le meuble qui cède.
 *
 *   — IL EST D'APLOMB avec le mur qu'il touche, à quelques degrés près ;
 *   — IL GLISSE hors des murs où il mord, par le plus court ;
 *   — PRIS ENTRE DEUX MURS trop serrés, il perd ce qui dépasse ;
 *   — IL TOUCHE le mur dont moins de huit centimètres le séparent : c'est
 *     l'erreur de mesure, pas un passage ;
 *   — DEUX MEUBLES ne se mêlent pas : le plus petit s'écarte s'il a la place,
 *     sinon l'un des deux perd ce qu'ils partagent.
 *
 * Rien de tout cela ne déplace un meuble de plus que sa propre erreur : ce qui ne
 * se range pas ainsi reste où l'iPhone l'a vu.
 */
import type { ObjectData } from 'react-native-room-scan';
import { estUnCaisson } from './caisson';
import { facesDesMurs, facesFermees, segLength, solDesMurs, type Pt, type WallSeg } from './floorplan';

/** L'écart au mur qui n'est qu'une erreur de mesure (m). */
const CONTACT = 0.08;
/** Le travers qui n'est qu'une erreur de mesure. */
const TRAVERS = Math.sin((5 * Math.PI) / 180);
/** Ce qu'un meuble peut perdre entre deux murs (m) : les murs sont mesurés, sa boîte ne l’est qu’à peu près. */
const ROGNE = { rangement: 0.2, autre: 0.2 };
/** Au-delà, ce n'est plus une erreur de mesure : on n'y touche pas (m). */
const PAS_PLUS = 0.45;
/** Plus mêlés que ça, ce n'est plus leur mesure : un même meuble vu deux fois, peut-être. On ne chasse pas le vrai (m). */
const DEMELE = 0.25;
const RANGEMENT = /refrigerator|fridge|washer|dryer|dishwasher|oven|stove|storage|cabinet|wardrobe|placard|sink/i;

/** Une boîte tournée, au sol. `w`, `d` : ses demi-cotes. */
interface Boite { c: Pt; ex: Pt; ez: Pt; w: number; d: number }
interface Corps { w: WallSeg; pts: Pt[]; u: Pt; L: number; c: Pt; r: number }
/** Trop loin pour se toucher : on ne mesure pas (trente pièces, deux cents meubles). */
const loinDe = (b: Boite, c: Pt, r: number, marge = 0) => Math.hypot(b.c.x - c.x, b.c.z - c.z) > Math.hypot(b.w, b.d) + r + marge;

const scal = (p: Pt, q: Pt) => p.x * q.x + p.z * q.z;
const vers = (b: Boite, axe: Pt, s: number): Boite => ({ ...b, c: { x: b.c.x + axe.x * s, z: b.c.z + axe.z * s } });
const coinsDe = (b: Boite): Pt[] =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => ({ x: b.c.x + b.ex.x * b.w * s + b.ez.x * b.d * t, z: b.c.z + b.ex.z * b.w * s + b.ez.z * b.d * t }));
const boiteDe = (o: ObjectData): Boite => {
  const t = o.transform;
  const [lx, lz] = [Math.hypot(t[0], t[2]) || 1, Math.hypot(t[8], t[10]) || 1];
  return { c: { x: t[12], z: t[14] }, ex: { x: t[0] / lx, z: t[2] / lx }, ez: { x: t[8] / lz, z: t[10] / lz }, w: o.width / 2, d: o.depth / 2 };
};
/** Le meuble, dans cette boîte. */
const dans = <O extends ObjectData>(o: O, b: Boite): O => {
  const t = [...o.transform];
  [t[0], t[2], t[8], t[10], t[12], t[14]] = [b.ex.x, b.ex.z, b.ez.x, b.ez.z, b.c.x, b.c.z];
  return { ...o, width: b.w * 2, depth: b.d * 2, transform: t };
};

/** De combien deux polygones convexes se pénètrent (négatif : ils sont séparés), et par où `p` en sort. */
function mord(p: readonly Pt[], q: readonly Pt[]): { de: number; n: Pt } {
  let mieux = { de: Infinity, n: { x: 0, z: 0 } };
  for (const poly of [p, q]) {
    for (let i = 0; i < poly.length; i++) {
      const [a, b] = [poly[i], poly[(i + 1) % poly.length]];
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      if (l < 1e-6) continue;
      const n = { x: -(b.z - a.z) / l, z: (b.x - a.x) / l };
      const [pp, qq] = [p.map((v) => scal(v, n)), q.map((v) => scal(v, n))];
      const [haut, bas] = [Math.max(...qq) - Math.min(...pp), Math.max(...pp) - Math.min(...qq)];
      if (haut < mieux.de) mieux = { de: haut, n };
      if (bas < mieux.de) mieux = { de: bas, n: { x: -n.x, z: -n.z } };
    }
  }
  return mieux;
}

/** Ce que ce mur occupe dans la bande du meuble, le long de `axe` ; `null` s'il n'y est pas. */
function dansLaBande(pts: readonly Pt[], b: Boite, axe: Pt, autre: Pt, demi: number): [number, number] | null {
  const q = pts.map((p) => ({ x: p.x - b.c.x, z: p.z - b.c.z })).map((p) => ({ s: scal(p, axe), t: scal(p, autre) }));
  const vus: number[] = [];
  for (let i = 0; i < q.length; i++) {
    const [a, c] = [q[i], q[(i + 1) % q.length]];
    if (Math.abs(a.t) <= demi) vus.push(a.s);
    for (const bord of [-demi, demi]) {
      if ((a.t - bord) * (c.t - bord) < 0) vus.push(a.s + ((c.s - a.s) * (bord - a.t)) / (c.t - a.t));
    }
  }
  return vus.length < 2 ? null : [Math.min(...vus), Math.max(...vus)];
}

function dedans(p: Pt, tour: readonly Pt[]): boolean {
  let oui = false;
  for (let i = 0, j = tour.length - 1; i < tour.length; j = i++) {
    const [a, b] = [tour[i], tour[j]];
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) oui = !oui;
  }
  return oui;
}

/** Les murs où il mord de plus de `seuil`. */
const morsures = (b: Boite, corps: readonly Corps[], seuil = 0.005) => {
  const c = coinsDe(b);
  return corps.filter((m) => !loinDe(b, m.c, m.r) && mord(c, m.pts).de > seuil);
};
const pire = (b: Boite, corps: readonly Corps[]) => {
  const c = coinsDe(b);
  return corps.reduce((v, m) => (loinDe(b, m.c, m.r) ? v : Math.max(v, mord(c, m.pts).de)), 0);
};

/** D'aplomb avec le mur qu'il longe, à quelques degrés près. */
function daplomb(b: Boite, corps: readonly Corps[]): Boite {
  const c = coinsDe({ ...b, w: b.w + 0.06, d: b.d + 0.06 });
  let mieux: { u: Pt; L: number } | null = null;
  for (const m of corps) {
    if (m.L < 0.3 || mord(c, m.pts).de <= 0) continue;
    const s = Math.abs(m.u.x * b.ex.z - m.u.z * b.ex.x);
    if (Math.min(s, Math.sqrt(Math.max(0, 1 - s * s))) > TRAVERS) continue;
    if (!mieux || m.L > mieux.L) mieux = m;
  }
  if (!mieux) return b;
  const { u } = mieux;
  const v = { x: -u.z, z: u.x };
  const ex = [u, v, { x: -u.x, z: -u.z }, { x: -v.x, z: -v.z }].sort((p, q) => scal(q, b.ex) - scal(p, b.ex))[0];
  // Le repère garde son sens : un plan vu dans un miroir garde le sien.
  const main = b.ex.x * b.ez.z - b.ex.z * b.ez.x >= 0 ? 1 : -1;
  return { ...b, ex, ez: { x: -ex.z * main, z: ex.x * main } };
}

/** Sorti des murs et posé contre eux, le long d'un de ses axes ; `marge` : ce qu'on ignore à ses coins. */
function surUnAxe(b: Boite, corps: readonly Corps[], enLargeur: boolean, marge: number, rogne: number): Boite {
  const [axe, autre, demi, large] = enLargeur ? [b.ex, b.ez, b.w, b.d] : [b.ez, b.ex, b.d, b.w];
  let [plus, moins] = [Infinity, Infinity];
  for (const m of corps) {
    const vu = dansLaBande(m.pts, b, axe, autre, large - Math.min(marge, large * 0.45));
    if (!vu || vu[1] - vu[0] > Math.max(demi, 0.3)) continue;
    if (vu[0] + vu[1] > 0) plus = Math.min(plus, vu[0] - demi);
    else moins = Math.min(moins, -vu[1] - demi);
  }
  const poser = (s: number) => vers(b, axe, s);
  if (plus >= 0 && moins >= 0) {
    // Sous le centimètre il le touche déjà : bouger pour si peu le décollerait de son voisin.
    if (Math.min(plus, moins) > CONTACT || Math.min(plus, moins) < 0.008) return b;
    return poser(plus <= moins ? plus : -moins);
  }
  if (plus + moins >= 0) return poser(plus < 0 ? plus : -moins);
  const perdu = -(plus + moins);
  if (perdu > rogne || (rogne < PAS_PLUS && perdu > demi * 0.6)) return b;
  const r = poser((plus - moins) / 2);
  return enLargeur ? { ...r, w: b.w - perdu / 2 } : { ...r, d: b.d - perdu / 2 };
}

/** Le meuble dans sa pièce, hors des murs, contre celui qu'il touche. */
function ranger(o: ObjectData, corps: readonly Corps[], tours: readonly (readonly Pt[])[], rogner: boolean | number = true): Boite {
  const avant = boiteDe(o);
  let b = avant;
  // Son centre derrière un mur : il revient d'abord dans la pièce la plus proche.
  if (tours.length > 0 && !tours.some((t) => dedans(b.c, t))) {
    let pres: { p: Pt; d: number } | null = null;
    for (const t of tours) {
      t.forEach((a, i) => {
        const q = t[(i + 1) % t.length];
        const L2 = (q.x - a.x) ** 2 + (q.z - a.z) ** 2 || 1;
        const s = Math.max(0, Math.min(1, ((b.c.x - a.x) * (q.x - a.x) + (b.c.z - a.z) * (q.z - a.z)) / L2));
        const p = { x: a.x + (q.x - a.x) * s, z: a.z + (q.z - a.z) * s };
        const d = Math.hypot(p.x - b.c.x, p.z - b.c.z);
        if (d < PAS_PLUS && (!pres || d < pres.d)) pres = { p, d };
      });
    }
    const la = pres as { p: Pt; d: number } | null;
    if (!la) return b;
    const k = la.d > 1e-6 ? (la.d + 0.03) / la.d : 1;
    b = { ...b, c: { x: b.c.x + (la.p.x - b.c.x) * k, z: b.c.z + (la.p.z - b.c.z) * k } };
  }
  const pres = (x: Boite) => corps.filter((m) => !loinDe(x, m.c, m.r, 0.5) && mord(coinsDe({ ...x, w: x.w + 0.25, d: x.d + 0.25 }), m.pts).de > 0);
  const murs = pres(b);
  if (murs.length === 0) return avant;
  b = daplomb(b, murs);
  const biais = murs.every((m) => { const s = Math.abs(m.u.x * b.ex.z - m.u.z * b.ex.x); return Math.min(s, Math.sqrt(Math.max(0, 1 - s * s))) > TRAVERS * 2; });
  if (!biais) {
    const rogne = typeof rogner === 'number' ? rogner : !rogner ? 0 : RANGEMENT.test(o.category) ? ROGNE.rangement : ROGNE.autre;
    for (const marge of [0.12, 0.12, 0.05, 0.05, 0.002]) {
      b = surUnAxe(b, murs, false, marge, rogne);
      b = surUnAxe(b, murs, true, marge, rogne);
    }
  }
  // De biais, ou un angle qui dépasse encore : il en sort par le plus court.
  for (let k = 0; k < 8; k++) {
    const c = coinsDe(b);
    const m = murs.map((x) => mord(c, x.pts)).sort((x, y) => y.de - x.de)[0];
    if (!m || m.de <= 0.002) break;
    b = vers(b, m.n, m.de);
  }
  const loin = Math.hypot(b.c.x - avant.c.x, b.c.z - avant.c.z);
  if (loin > PAS_PLUS || pire(b, corps) > pire(avant, corps) + 0.001) return avant;
  return b;
}

const enHauteur = (a: ObjectData, b: ObjectData) =>
  Math.min(a.transform[13] + a.height / 2, b.transform[13] + b.height / 2) - Math.max(a.transform[13] - a.height / 2, b.transform[13] - b.height / 2);
/** L'évier dans son meuble, la chaise sous la table : ils partagent leur place, et c'est juste. */
function partagent(a: ObjectData, b: ObjectData): boolean {
  const l = [a, b];
  if (l.some((x) => x.category === 'chair') && l.some((x) => x.category === 'table')) return true;
  const appareil = l.find((x) => /sink|stove|cooktop|oven|dishwasher|washer|dryer|refrigerator/i.test(x.category));
  const meuble = l.find((x) => /storage|cabinet/i.test(x.category));
  if (!appareil || !meuble) return false;
  const m = boiteDe(meuble);
  return coinsDe(boiteDe(appareil)).every((p) => {
    const q = { x: p.x - m.c.x, z: p.z - m.c.z };
    return Math.abs(scal(q, m.ex)) <= m.w + 0.05 && Math.abs(scal(q, m.ez)) <= m.d + 0.05;
  });
}

/** Deux meubles ne se mêlent pas ; les murs, eux, ne cèdent jamais. */
function demeler<O extends ObjectData>(objets: readonly O[], corps: readonly Corps[], tours: readonly (readonly Pt[])[]): O[] {
  const out = [...objets];
  const boites = out.map(boiteDe);
  const ignores = out.map(ignore);
  const genes = (b: Boite, o: ObjectData, sauf: readonly number[]) =>
    out.reduce((s, v, k) => (ignores[k] || sauf.includes(k) || loinDe(b, boites[k].c, Math.hypot(boites[k].w, boites[k].d)) || enHauteur(o, v) < 0.05 || partagent(o, v) ? s : s + Math.max(0, mord(coinsDe(b), coinsDe(boites[k])).de - 0.01)), 0);
  for (let passe = 0; passe < 3; passe++) {
    let change = false;
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        if (ignores[i] || ignores[j]) continue;
        const [p, q] = [boites[i], boites[j]];
        if (loinDe(p, q.c, Math.hypot(q.w, q.d)) || enHauteur(out[i], out[j]) < 0.05 || partagent(out[i], out[j])) continue;
        if (mord(coinsDe(p), coinsDe(q)).de <= 0.01) continue;
        let mieux: { k: number; b: Boite; cout: number } | null = null;
        for (const [k, a, v] of [[i, p, q], [j, q, p]] as const) {
          const o = out[k];
          const petit = a.w * a.d <= v.w * v.d;
          const touche = (b: Boite) => { const c = coinsDe(b); return corps.filter((m) => !loinDe(b, m.c, m.r, 0.01) && mord(c, m.pts).de > -0.005).length; };
          const [contacts, mordus, gene] = [touche(a), morsures(a, corps).length, genes(a, o, [k, k === i ? j : i])];
          const chezLui = tours.find((t) => dedans(a.c, t));
          const essayer = (b: Boite, glisse: number) => {
            // Il reste contre ses murs si c'est possible.
            const cout = glisse + 0.1 * Math.max(0, contacts - touche(b));
            if ((mieux && cout >= mieux.cout) || morsures(b, corps).length > mordus) return;
            if (genes(b, o, [k]) > gene + 0.002) return;
            if (chezLui && !dedans(b.c, chezLui) && !tours.some((t) => dedans(b.c, t))) return;
            mieux = { k, b, cout };
          };
          for (const n of [v.ex, v.ez, a.ex, a.ez]) {
            const [dA, dV] = [[a, 1], [v, 1]].map(([x]) => { const y = x as Boite; return Math.abs(scal(y.ex, n)) * y.w + Math.abs(scal(y.ez, n)) * y.d; });
            const s = scal({ x: a.c.x - v.c.x, z: a.c.z - v.c.z }, n);
            for (const sens of [1, -1]) {
              const de = sens * (dA + dV) - s;
              if (Math.abs(de) < DEMELE) essayer(vers(a, n, de), Math.abs(de) * (petit ? 1 : 1.5));
            }
          }
          // Faute de place, il perd ce qu'ils partagent.
          const rogne = RANGEMENT.test(o.category) ? ROGNE.rangement : ROGNE.autre;
          for (const enLargeur of [true, false]) {
            const [axe, autre, demi, large] = enLargeur ? [a.ex, a.ez, a.w, a.d] : [a.ez, a.ex, a.d, a.w];
            const vu = dansLaBande(coinsDe(v), a, axe, autre, large * 0.98);
            if (!vu) continue;
            const sens = vu[0] + vu[1] > 0 ? 1 : -1;
            const perdu = demi - (sens > 0 ? vu[0] : -vu[1]);
            if (perdu <= 0 || perdu > rogne || perdu > demi * 0.6) continue;
            const b = vers(a, axe, (-sens * perdu) / 2);
            essayer(enLargeur ? { ...b, w: a.w - perdu / 2 } : { ...b, d: a.d - perdu / 2 }, 2 * perdu + 0.02);
          }
        }
        const choix = mieux as { k: number; b: Boite } | null;
        if (!choix) continue;
        out[choix.k] = dans(out[choix.k], choix.b);
        boites[choix.k] = boiteDe(out[choix.k]);
        change = true;
      }
    }
    if (!change) break;
  }
  return out;
}

/** Un tapis se glisse sous tout ; le caisson sous plafond a sa propre logique. */
const ignore = (o: ObjectData) => o.height < 0.1 || /tapis|rug/i.test(o.category) || estUnCaisson(o);

/** Ce que les murs occupent, et les pièces qu'ils ferment. */
function lireLesMurs(walls: WallSeg[]) {
  const murs = walls.filter((w) => w.type === 'wall' && segLength(w) > 0.05);
  const faces = facesDesMurs(walls);
  const sol = solDesMurs(walls);
  const corps = murs.map((w): Corps & { bas: number; haut: number } => {
    const L = segLength(w);
    const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
    const f = faces.get(w.id) ?? { plus: 0.07, moins: 0.07 };
    const en = (p: Pt, k: number) => ({ x: p.x - u.z * k, z: p.z + u.x * k });
    // Un trait sans épaisseur n'arrêterait rien.
    const [plus, moins] = [Math.max(f.plus, 0), Math.max(f.moins, f.plus > 0.005 ? 0 : 0.01)];
    return { w, L, u, c: { x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 }, r: L / 2 + Math.max(plus, moins), pts: [en(w.a, -moins), en(w.b, -moins), en(w.b, plus), en(w.a, plus)], bas: w.yCenter - w.height / 2, haut: w.yCenter + w.height / 2 };
  });
  return {
    corps,
    tours: () => facesFermees(murs).filter((f) => f.area >= 1).map((f) => f.outline),
    /** Les murs à sa hauteur : un muret s'arrête sous ce qui est posé dessus. */
    pour: (o: ObjectData) => {
      const [y0, y1] = [o.transform[13] - o.height / 2, o.transform[13] + o.height / 2];
      return corps.filter((m) => Math.min(m.haut, y1) - Math.max(Math.min(m.bas, sol), y0) > 0.05);
    },
  };
}

/** Le meuble rangé, ou lui-même s'il l'était. */
function range<O extends ObjectData>(o: O, corps: readonly Corps[], tours: readonly (readonly Pt[])[], rogner: boolean | number = true): O {
  const [a, b] = [boiteDe(o), ranger(o, corps, tours, rogner)];
  const bouge = Math.hypot(a.c.x - b.c.x, a.c.z - b.c.z) + Math.abs(a.w - b.w) + Math.abs(a.d - b.d) + Math.abs(a.ex.x * b.ex.z - a.ex.z * b.ex.x);
  return bouge < 0.002 ? o : dans(o, b);
}

/** LES MEUBLES D'UN RELEVÉ, CHACUN DANS SES MURS. Un meuble déjà bien posé garde sa référence. */
export function meublesEnPlace<O extends ObjectData>(objets: O[], walls: WallSeg[]): O[] {
  if (objets.length === 0) return objets;
  const { corps, tours, pour } = lireLesMurs(walls);
  if (corps.length === 0) return objets;
  const pieces = tours();
  const ranges = objets.map((o) => (ignore(o) ? o : range(o, pour(o), pieces)));
  const fini = demeler(ranges, corps, pieces);
  // Écarté de son voisin, il reprend contact avec son mur s'il en a la place.
  fini.forEach((o, i) => {
    if (o === ranges[i] || ignore(o)) return;
    const r = range(o, pour(o), pieces, false);
    const de = (b: ObjectData, v: ObjectData) => mord(coinsDe(boiteDe(b)), coinsDe(boiteDe(v))).de;
    if (r !== o && !fini.some((v, k) => k !== i && !ignore(v) && enHauteur(o, v) > 0.05 && !partagent(o, v) && de(r, v) > Math.max(0.01, de(o, v) + 0.001))) fini[i] = r;
  });
  return fini.every((o, i) => o === objets[i]) ? objets : fini;
}

/**
 * APRÈS UN GESTE SUR UN MUR : le meuble qu'il vient de rattraper en sort. Un
 * meuble RELEVÉ (`releve`), mesuré à quelques centimètres, perd ce qui dépasse
 * d'une niche devenue trop étroite, et garde sa cote d'origine pour la reprendre
 * au large ; un meuble choisi a celle du commerce, et ne change pas.
 */
export function sortisDesMurs<O extends ObjectData>(avant: { objects: readonly O[]; walls: WallSeg[] }, apres: { objects: O[]; walls: WallSeg[] }, releve: (o: O) => boolean, fixe: (o: O) => boolean): O[] {
  if (apres.objects.length === 0) return apres.objects;
  const [la, hier] = [lireLesMurs(apres.walls), lireLesMurs(avant.walls)];
  const anciens = new Map(avant.objects.map((o) => [o.id, o]));
  const de = (p: ObjectData, q: ObjectData) => mord(coinsDe(boiteDe(p)), coinsDe(boiteDe(q))).de;
  const seMelent = (o: O, r: O, v: O, w: O) => v.id !== o.id && !ignore(v) && enHauteur(o, v) > 0.05 && !partagent(o, v) && de(r, w) > Math.max(0.011, de(o, v) + 0.002);
  let out = apres.objects;
  let pieces: Pt[][] | null = null;
  for (const o of apres.objects) {
    const vieux = anciens.get(o.id);
    if (!vieux || ignore(o) || fixe(o) || pire(boiteDe(o), la.pour(o)) < 0.01 || pire(boiteDe(vieux), hier.pour(vieux)) > 0.01) continue;
    pieces ??= la.tours();
    const r = range(o, la.pour(o), pieces, releve(o) && RANGEMENT.test(o.category) ? 0.3 : releve(o));
    if (r === o) continue;
    const pose = { ...r, ...(r.width < o.width - 0.001 || r.depth < o.depth - 0.001 ? { baseWidth: o.baseWidth ?? o.width, baseDepth: o.baseDepth ?? o.depth } : {}) };
    let essai = out.map((v) => (v.id === o.id ? pose : v));
    // Poussé dans son voisin : celui-ci lui fait place, s'il n'est ni fixé ni choisi.
    if (out.some((v) => seMelent(o, pose, v, v))) {
      const libres = new Set(out.filter((v) => releve(v) && !fixe(v)).map((v) => v.id));
      const avant_ = essai;
      essai = demeler(essai, la.corps, pieces);
      if (essai.some((v, i) => (v !== avant_[i] && !libres.has(v.id)) || out.some((x, j) => j > i && seMelent(out[i], v, x, essai[j])))) continue;
    }
    out = essai;
  }
  return out;
}

/**
 * LA COTE TAPÉE QUI NE TIENT PAS ENTRE SES MURS : il prend toute la place qu'il y a,
 * et pas plus. `null` : elle tient, ou le meuble était déjà dans un mur.
 */
export function arreteParLesMurs<O extends ObjectData>(avant: O, voulu: O, walls: WallSeg[]): { objet: O; voisins: O[] } | null {
  const lus = lireLesMurs(walls);
  const murs = lus.pour(voulu);
  if (ignore(voulu) || pire(boiteDe(voulu), murs) < 0.01 || pire(boiteDe(avant), murs) > 0.02) return null;
  // On part de sa place d'avant : là, chacun de ses côtés connaît son mur.
  const t = [...voulu.transform];
  [t[12], t[14]] = [avant.transform[12], avant.transform[14]];
  const r = range({ ...voulu, transform: t }, murs, lus.tours(), 9);
  const objet = { ...r, baseWidth: r.width, baseDepth: r.depth };
  return pire(boiteDe(objet), murs) > 0.02 || objet.width < avant.width - 0.02 || objet.depth < avant.depth - 0.02 ? { objet: avant, voisins: [] } : { objet, voisins: [] };
}

/** Entre-t-il dans un mur de la pièce où il n'était pas ? L'aimant pose au nu, à un centimètre près. */
export function mordLesMurs(avant: ObjectData, siens: WallSeg[], walls: WallSeg[]): (o: ObjectData) => boolean {
  const ids = new Set(siens.map((w) => w.id));
  const murs = ignore(avant) ? [] : lireLesMurs(walls).pour(avant).filter((m) => ids.has(m.w.id));
  const deja = pire(boiteDe(avant), murs);
  return (o) => pire(boiteDe(o), murs) > Math.max(0.01, deja + 0.002);
}
