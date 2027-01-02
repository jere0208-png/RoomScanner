/**
 * QUAND UN MUR ET UN MEUBLE SE CONTREDISENT, QUI A RAISON ?
 *
 * Demande du patron (02/01/2027), sa chambre scannée : un contour ouvert
 * derrière l'armoire, et l'armoire qui sortait par le trou. RoomPlan s'arrête de
 * tracer un mur là où un meuble le cache ; et il prend parfois le flanc d'un
 * meuble pour un mur.
 *
 * LE MUR A RAISON, sauf s'il n'existe qu'à la hauteur du meuble. Un mur vu est un
 * plan mesuré sur des milliers de points ; un meuble est une boîte, à quelques
 * centimètres près. Trois règles, dans cet ordre :
 *
 *   1. LE FLANC N'EST PAS UN MUR (`sansLesFlancs`). Un mur monte au plafond ; un
 *      flanc s'arrête au dessus du meuble. C'est tout ce qui les sépare : le
 *      vrai refend d'une niche a la même place, la même longueur et pas plus de
 *      couleur que le flanc de l'armoire qui s'y appuie.
 *   2. LE TROU QU'UN MEUBLE CACHE SE FERME (`fermerDerriereLesMeubles`) : on ne
 *      passe pas à travers une armoire, ce n'est donc pas un passage. Les murs
 *      se prolongent derrière elle jusqu'à leur rencontre, d'équerre.
 *   3. LE MEUBLE TIENT DANS SES MURS (`meublesEnPlace`).
 *
 * Ce qui se ferme devient de vrais murs : rien ne les recalcule ensuite, un geste
 * les déplace ou les retire comme les autres.
 */
import type { HautDeMur, ObjectData } from 'react-native-room-scan';
import { facesFermees, pointOnSeg, segLength, souderLesMurs, soucheDuMur, type Pt, type WallSeg } from './floorplan';
import type { PointDuHaut } from './hautDesMurs';

// ------------------------------------------------ ce qu'on voit en haut d'un mur

/** La hauteur d'une tranche, et combien il y en a : l'iPhone garde 75 cm sous le haut du mur. */
export const TRANCHE = 0.1;
const TRANCHES = 7;
/** En deçà, on n'a pas assez regardé là pour dire qu'il n'y a rien. */
const REGARDE = 120;

/**
 * JUSQU'OÙ LA FACE DU MUR SE VOIT, tranche par tranche de dix centimètres depuis
 * le haut : la part de sa longueur où l'iPhone a vu une surface dans son plan.
 * Un mur en a partout ; le flanc d'un meuble n'en a aucune au-dessus du meuble.
 * Rien si l'on n'a pas regardé là.
 */
export function faceVue(points: readonly PointDuHaut[], longueur: number): number[] | undefined {
  const ici = points.filter((p) => p.u >= 0 && p.u <= longueur && Math.abs(p.w) < 0.7);
  if (ici.length < REGARDE) return undefined;
  const plans = ici.filter((p) => p.quoi <= 1 && Math.abs(p.w) < 0.1);
  const ws = plans.map((p) => p.w).sort((a, b) => a - b);
  const plan = ws.length ? ws[ws.length >> 1] : 0;
  const colonnes = Math.max(3, Math.round(longueur / 0.1));
  const vues = Array.from({ length: TRANCHES }, () => new Uint16Array(colonnes));
  for (const p of plans) {
    const k = Math.floor(-p.v / TRANCHE);
    if (k < 0 || k >= TRANCHES || Math.abs(p.w - plan) > 0.05) continue;
    vues[k][Math.min(colonnes - 1, Math.floor((p.u / longueur) * colonnes))]++;
  }
  return vues.map((c) => Math.round((100 * c.reduce((s, n) => s + (n >= 2 ? 1 : 0), 0)) / colonnes) / 100);
}

// --------------------------------------------------------------- les repères

interface Boite {
  o: ObjectData;
  c: Pt;
  /** Ses deux axes : la largeur, la profondeur ; et ses demi-cotes. */
  ex: Pt;
  ez: Pt;
  w: number;
  d: number;
  haut: number;
  /** De combien un mur peut y entrer, si ce n'est pas `MORSURE`. */
  morsure?: number;
}
const boiteDe = (o: ObjectData): Boite => {
  const t = o.transform;
  const [lx, lz] = [Math.hypot(t[0], t[2]) || 1, Math.hypot(t[8], t[10]) || 1];
  return { o, c: { x: t[12], z: t[14] }, ex: { x: t[0] / lx, z: t[2] / lx }, ez: { x: t[8] / lz, z: t[10] / lz }, w: o.width / 2, d: o.depth / 2, haut: t[13] + o.height / 2 };
};
/** Un point dans le repère du meuble. */
const chez = (b: Boite, p: Pt) => {
  const [x, z] = [p.x - b.c.x, p.z - b.c.z];
  return { x: x * b.ex.x + z * b.ex.z, z: x * b.ez.x + z * b.ez.z };
};
/** Ce qui sépare un point du meuble ; négatif : de combien il est dedans. */
const aLaBoite = (b: Boite, p: Pt): number => {
  const q = chez(b, p);
  const [x, z] = [Math.abs(q.x) - b.w, Math.abs(q.z) - b.d];
  return x > 0 && z > 0 ? Math.hypot(x, z) : Math.max(x, z);
};
const coinsDe = (b: Boite, m = 0): Pt[] =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => {
    const [x, z] = [(b.w + m) * s, (b.d + m) * t];
    return { x: b.c.x + b.ex.x * x + b.ez.x * z, z: b.c.z + b.ex.z * x + b.ez.z * z };
  });
const dir = (w: { a: Pt; b: Pt }): Pt => {
  const L = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) || 1;
  return { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
};
const dist = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z);
const scal = (p: Pt, q: Pt) => p.x * q.x + p.z * q.z;
const plus = (p: Pt, u: Pt, s: number): Pt => ({ x: p.x + u.x * s, z: p.z + u.z * s });
const sommet = (w: WallSeg) => w.yCenter + w.height / 2;
const pied = (w: WallSeg) => w.yCenter - w.height / 2;
/** Un tapis, un tableau ne cachent ni ne gênent rien. */
const plat = (o: ObjectData) => o.height < 0.1 || /tapis|rug/i.test(o.category);

// --------------------------------------------------------------- 1. le flanc

/** Ce qui peut séparer un trait de la face du meuble dont il serait le flanc (m). */
const CONTRE = 0.18;
/** Il faut deux tranches entières au-dessus du meuble pour dire que le mur n'y est pas. */
const MARGE = 0.06;

/** Ce mur court-il le long d'un côté de ce meuble, et de lui seul ? */
function longeLeMeuble(w: WallSeg, b: Boite, contre = CONTRE): boolean {
  const L = segLength(w);
  const u = dir(w);
  for (const [axe, n, demi, large] of [[b.ex, b.ez, b.d, b.w], [b.ez, b.ex, b.w, b.d]] as const) {
    if (Math.abs(scal(u, axe)) < 0.978) continue;
    const t = (p: Pt) => (p.x - b.c.x) * axe.x + (p.z - b.c.z) * axe.z;
    const loin = [w.a, w.b].map((p) => (p.x - b.c.x) * n.x + (p.z - b.c.z) * n.z);
    if (![-1, 1].some((s) => loin.every((v) => Math.abs(v - s * demi) < contre))) continue;
    const [de, a] = [Math.min(t(w.a), t(w.b)), Math.max(t(w.a), t(w.b))];
    // Il ne dépasse pas du meuble : un mur, lui, continue.
    if (Math.min(a, large) - Math.max(de, -large) >= 0.7 * L && L < 2 * large + 0.15) return true;
  }
  return false;
}

/**
 * LE FLANC D'UN MEUBLE PRIS POUR UN MUR. `vrai` : la face se voit au-dessus du
 * meuble ; `faux` : on a regardé, et elle s'arrête avec lui ; `null` : rien ne le
 * dit, et le mur reste. RoomPlan n'a aucune raison de tracer un mur qu'il n'a pas
 * vu, et un vrai mur perdu coûte une pièce.
 */
function verdictDuFlanc(m: Boite, face: readonly number[] | undefined, brut: number, plafond: number): boolean | 'peutEtre' | null {
  const marche = brut - m.haut;
  if (face) {
    const entieres = Math.floor((marche - MARGE) / TRANCHE);
    if (entieres >= 2) {
      const moyenne = (l: readonly number[]) => l.reduce((s, x) => s + x, 0) / l.length;
      const dessus = moyenne(face.slice(0, Math.min(entieres, face.length)));
      if (dessus > 0.4) return true;
      if (dessus > 0.25) return null;
      if (face.slice(Math.floor(marche / TRANCHE)).some((x) => x >= 0.5)) return false;
      // Le meuble est trop bas pour qu'on ait relevé son flanc : rien au-dessus, mais rien non plus à comparer.
      if (Math.ceil((marche + MARGE) / TRANCHE) >= face.length) return 'peutEtre';
    }
  }
  // RoomPlan l'a arrêté lui-même au ras du meuble, sous des murs plus hauts.
  return m.o.height > 1.5 && Math.abs(brut - m.haut) < 0.12 && plafond - brut > 0.25 ? false : null;
}

/** Les murs qui ne sont que le flanc ou la façade d'un meuble. `bruts` : le haut que RoomPlan donnait à chacun. */
export function flancsDeMeubles(murs: readonly WallSeg[], meubles: readonly ObjectData[], hauts: readonly HautDeMur[] | undefined, bruts: ReadonlyMap<string, number>): Set<string> {
  const out = new Set<string>();
  const grands = meubles.filter((o) => !plat(o) && o.height > 1.4).map(boiteDe);
  if (grands.length === 0) return out;
  const plafond = Math.max(...murs.map((w) => bruts.get(w.id) ?? sommet(w)));
  for (const m of grands) {
    const doutes: WallSeg[] = [];
    for (const w of murs) {
      const L = segLength(w);
      // Suspendu, il n'a pas de flanc jusqu'au sol.
      if (L < 0.2 || L > 4.5 || m.haut - m.o.height - pied(w) > 0.3 || !longeLeMeuble(w, m)) continue;
      const lu = hauts?.find((h) => h.mur === w.id) ?? hauts?.find((h) => h.place && dist({ x: h.place[0], z: h.place[1] }, { x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 }) < 0.12 && Math.abs(h.longueur - L) < 0.15);
      const dit = verdictDuFlanc(m, lu?.tranches, bruts.get(w.id) ?? sommet(w), plafond);
      if (dit === false) out.add(w.id);
      else if (dit === 'peutEtre') doutes.push(w);
    }
    // Dans le doute, on ne retire qu'un bout de mur qui ne tient à rien d'autre qu'au meuble : sans lui, aucune pièce ne s'ouvre.
    const surs = murs.filter((v) => !out.has(v.id) && !doutes.includes(v));
    for (const w of doutes) if ([w.a, w.b].some((p) => !surs.some((v) => pointOnSeg(p, v.a, v.b).dist < 0.25))) out.add(w.id);
  }
  return out;
}

// ------------------------------------------------- 2. le trou qu'un meuble cache

/** Un mur ne se prolonge pas plus loin derrière un meuble (m) : un dressing entier. */
const LOIN = 3.2;
/**
 * Ce qu'un meuble cache autour de lui (m) : on ne passe pas, et l'iPhone ne voit
 * guère, dans la fente entre une armoire et un mur. Plus étroit que ça, ce n'est
 * pas un passage.
 */
const ombreDe = (b: Boite) => (b.o.height > 1.4 ? 0.45 : 0.3);
/** Le bout de trou qu'aucun meuble ne cache (m). Plus grand, ce peut être un passage. */
const A_DECOUVERT = 0.3;
/** Le même, quand deux murs se rejoignent tout droit, sans en poser un neuf (m). */
const COIN_A_DECOUVERT = 0.5;
/**
 * Ce qu'on prolonge derrière un meuble BAS (m). On voit par-dessus un lit : il
 * empêche de passer, il ne cache pas le mur. Le bout que RoomPlan n'a pas fini,
 * oui ; une moitié de mur jamais vue, non.
 */
const PAR_DESSUS = 1;
/** Une boîte de meuble se trompe de ça (m) : un mur peut y entrer d'autant. */
const MORSURE = 0.13;
/** Le même, pour les boîtes les plus fausses, quand la pièce reste ouverte autrement (m). */
const MORSURE_AU_PIRE = 0.2;
const morsureDe = (b: Boite) => b.morsure ?? MORSURE;

interface Bout {
  w: WallSeg;
  end: 'a' | 'b';
  p: Pt;
  /** Où le mur continuerait. */
  u: Pt;
  L: number;
}
/** Un chemin qui ferme : où va le bout de mur, puis les murs à poser. */
interface Chemin {
  bout: Bout;
  /** Jusqu'où son mur se prolonge. */
  vers: Pt;
  /** Le mur neuf, de là à l'autre bord du trou. */
  puis?: Pt;
  /** L'autre bout de mur, s'il se prolonge aussi. */
  autre?: { bout: Bout; vers: Pt };
  cout: number;
}

const croise = (p: Pt, q: Pt, r: Pt, s: Pt) => {
  const d = (q.x - p.x) * (s.z - r.z) - (q.z - p.z) * (s.x - r.x);
  if (Math.abs(d) < 1e-12) return false;
  const t = ((r.x - p.x) * (s.z - r.z) - (r.z - p.z) * (s.x - r.x)) / d;
  const v = ((r.x - p.x) * (q.z - p.z) - (r.z - p.z) * (q.x - p.x)) / d;
  const m = 0.03 / Math.max(dist(p, q), 0.03);
  return t > m && t < 1 - m && v > 0 && v < 1;
};
const dansLeTour = (p: Pt, tour: readonly Pt[]) => {
  let oui = false;
  for (let i = 0, j = tour.length - 1; i < tour.length; j = i++) {
    const [a, b] = [tour[i], tour[j]];
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) oui = !oui;
  }
  return oui;
};

/** Les bouts de mur que rien ne touche. */
function boutsEnAir(murs: readonly WallSeg[]): Bout[] {
  const out: Bout[] = [];
  for (const w of murs) {
    const L = segLength(w);
    if (L < 0.1) continue;
    for (const end of ['a', 'b'] as const) {
      const p = w[end];
      if (murs.some((v) => v !== w && pointOnSeg(p, v.a, v.b).dist < 0.01)) continue;
      const u = dir(w);
      out.push({ w, end, p, L, u: end === 'b' ? u : { x: -u.x, z: -u.z } });
    }
  }
  return out;
}

/** Ce que coûte un chemin ; `null` : il traverse un meuble ou un mur, ou rien ne le cache. */
function cout(pts: readonly Pt[], meubles: readonly Boite[], murs: readonly WallSeg[], trajet: readonly Pt[], sauf: readonly WallSeg[], decouvert: number): number | null {
  let [total, nu, mord, bord, bas] = [0, 0, 0, 0, 0];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [p, q] = [pts[i], pts[i + 1]];
    const L = dist(p, q);
    if (L < 0.005) continue;
    total += L;
    if (murs.some((w) => !sauf.includes(w) && croise(p, q, w.a, w.b))) return null;
    // On est passé par là : ce n'est pas un mur.
    for (let k = 0; k + 1 < trajet.length; k++) if (croise(p, q, trajet[k], trajet[k + 1])) return null;
    const n = Math.max(2, Math.ceil(L / 0.05));
    for (let k = 0; k < n; k++) {
      const m = plus(p, dir({ a: p, b: q }), (L * (k + 0.5)) / n);
      const loins = meubles.map((b) => aLaBoite(b, m));
      const pres = Math.min(...loins);
      if (loins.some((d, i) => d < -morsureDe(meubles[i]))) return null;
      if (pres < 0) mord += (-pres * L) / n;
      if (!loins.some((d, i) => d <= ombreDe(meubles[i]) && meubles[i].o.height > 1.1)) bas += L / n;
      if (loins.every((d, i) => d > ombreDe(meubles[i]))) nu += L / n;
      // Franchement derrière le meuble plutôt qu'à son bord, où on l'aurait vu.
      else if (pres > 0) bord += (pres * L) / n;
    }
  }
  if (nu > decouvert || bas > PAR_DESSUS) return null;
  return total + 2 * nu + 4 * mord + 3 * bord;
}

/** Les façons de fermer depuis ce bout, la moins chère d'abord. */
function cheminsDe(b: Bout, bouts: readonly Bout[], murs: readonly WallSeg[], meubles: readonly Boite[], trajet: readonly Pt[]): Chemin[] {
  const out: Chemin[] = [];
  const proposer = (pts: Pt[], c: Omit<Chemin, 'cout' | 'bout'>, sauf: WallSeg[] = []) => {
    const k = cout(pts, meubles, murs, trajet, [b.w, ...sauf], c.puis ? A_DECOUVERT : COIN_A_DECOUVERT);
    if (k !== null && !out.some((x) => dist(x.vers, c.vers) < 0.03 && (!x.puis === !c.puis) && (!c.puis || dist(x.puis!, c.puis) < 0.03))) out.push({ bout: b, ...c, cout: k });
  };
  const travers: Pt = { x: -b.u.z, z: b.u.x };
  // Tout droit, jusqu'au premier mur.
  const droit = toutDroit(b, murs);
  if (droit) proposer([b.p, plus(b.p, b.u, droit.s)], { vers: plus(b.p, b.u, droit.s) }, [droit.v]);
  // Jusqu'à la rencontre d'un autre bout de mur, chacun prolongé.
  for (const o of bouts) {
    if (o.w === b.w) continue;
    const den = b.u.x * o.u.z - b.u.z * o.u.x;
    if (Math.abs(den) < 0.5) continue;
    const s = ((o.p.x - b.p.x) * o.u.z - (o.p.z - b.p.z) * o.u.x) / den;
    const t = ((o.p.x - b.p.x) * b.u.z - (o.p.z - b.p.z) * b.u.x) / den;
    if (s < -0.15 || t < -0.15 || s > LOIN || t > LOIN) continue;
    const X = plus(b.p, b.u, s);
    proposer([b.p, X, o.p], { vers: X, autre: { bout: o, vers: X } }, [o.w]);
  }
  // Jusqu'à la hauteur d'un autre coin, puis d'équerre : le retour caché.
  for (const v of murs) {
    if (v === b.w) continue;
    for (const end of ['a', 'b'] as const) {
      const q = v[end];
      const s = scal({ x: q.x - b.p.x, z: q.z - b.p.z }, b.u);
      const large = Math.abs(scal({ x: q.x - b.p.x, z: q.z - b.p.z }, travers));
      if (s < -0.1 || s > LOIN || large > LOIN) continue;
      const X = plus(b.p, b.u, s);
      const voisins = murs.filter((x) => x !== b.w && (dist(x.a, q) < 0.02 || dist(x.b, q) < 0.02));
      // Le même mur, qui reprend plus loin sur la même ligne.
      if (large < 0.08) {
        if (s > 0.05 && Math.abs(scal(dir(v), b.u)) > 0.98) proposer([b.p, q], { vers: q }, voisins);
        continue;
      }
      proposer([b.p, X, q], { vers: X, puis: q }, voisins);
    }
  }
  return out.sort((x, y) => x.cout - y.cout).slice(0, 5);
}

/** Ce mur sans ce qu'on a vu sur lui : ce qui le prolonge derrière un meuble, personne ne l'a vu. */
const nu = (w: WallSeg): WallSeg => {
  const n = { ...w };
  delete n.texture;
  delete n.orthos;
  return n;
};

/** Les murs du relevé, ces chemins posés. Un mur vu garde sa ligne : seul son bout avance. */
function poser(segments: readonly WallSeg[], chemins: readonly Chemin[]): WallSeg[] {
  let out = [...segments];
  // Une passe de plus ne reprend pas un nom déjà donné.
  let k = segments.filter((w) => /-d\d+$/.test(w.id)).length;
  const avancer = (b: Bout, vers: Pt) => {
    const source = out.find((w) => w.id === b.w.id) ?? out.find((w) => w.id === soucheDuMur(b.w.id));
    if (!source) return;
    const u = dir(source);
    const [fixe, sens] = dist(source.a, b.p) < dist(source.b, b.p) ? (['a', -1] as const) : (['b', 1] as const);
    const s = scal({ x: vers.x - source[fixe].x, z: vers.z - source[fixe].z }, u);
    // Un bout qui dépasse un peu revient d'autant : sinon le retour partirait de biais.
    if (s * sens < -0.12) return;
    out = out.map((w) => (w === source ? { ...w, [fixe]: plus(source[fixe], u, s) } : w));
  };
  for (const c of chemins) {
    avancer(c.bout, c.vers);
    if (c.autre) avancer(c.autre.bout, c.autre.vers);
    if (c.puis && dist(c.vers, c.puis) > 0.03) {
      const peau = nu(c.bout.w);
      out.push({ ...peau, id: `${soucheDuMur(c.bout.w.id)}-d${k++}`, a: { ...c.vers }, b: { ...c.puis } });
    }
  }
  return out;
}

/** Ce bout de mur, tout droit jusqu'au premier mur : le mur, et le chemin pour y aller. */
function toutDroit(b: Bout, murs: readonly WallSeg[]): { s: number; v: WallSeg } | null {
  let mieux: { s: number; v: WallSeg } | null = null;
  for (const v of murs) {
    if (v === b.w) continue;
    const d = dir(v);
    const den = b.u.x * d.z - b.u.z * d.x;
    if (Math.abs(den) < 0.5) continue;
    const s = ((v.a.x - b.p.x) * d.z - (v.a.z - b.p.z) * d.x) / den;
    const t = ((v.a.x - b.p.x) * b.u.z - (v.a.z - b.p.z) * b.u.x) / den;
    if (s > 0 && s < LOIN && t > -0.12 && t < segLength(v) + 0.12 && (!mieux || s < mieux.s)) mieux = { s, v };
  }
  return mieux;
}

/**
 * LE COIN QU'UN MEUBLE CACHE, ET DONT UN DES DEUX MURS EST ARRIVÉ. L'autre vise
 * son bout, tout droit, entièrement derrière le meuble : il le rejoint. Avant la
 * soudure, qui confondrait sinon un petit décroché avec un défaut d'alignement.
 */
function coinsSurs(segments: readonly WallSeg[], poses: readonly Boite[], trajet: readonly Pt[]): WallSeg[] {
  const out = segments.map((w) => (w.type === 'wall' ? { ...w, a: { ...w.a }, b: { ...w.b } } : w));
  const murs = out.filter((w) => w.type === 'wall' && segLength(w) >= 0.05);
  let change = false;
  for (let fois = 0; fois < 8; fois++) {
    const bouts = murs.flatMap((w) => (['a', 'b'] as const).map((end): Bout => {
      const u = dir(w);
      return { w, end, p: w[end], L: segLength(w), u: end === 'b' ? u : { x: -u.x, z: -u.z } };
    })).filter((b) => !murs.some((v) => v !== b.w && pointOnSeg(b.p, v.a, v.b).dist < 0.1));
    let mieux: { b: Bout; o: Bout; X: Pt; s: number } | null = null;
    /*
      LE PETIT DÉCROCHÉ : deux murs parallèles, décalés de six à trente-huit centimètres,
      dont les bouts se regardent derrière le meuble. La soudure n'en ferait qu'un
      coin, et l'un des deux partirait de biais. Leur retour se pose d'équerre.
    */
    let pas: { b: Bout; X: Pt; q: Pt; cout: number } | null = null;
    for (const b of bouts) {
      if (b.L < 0.3) continue;
      for (const v of murs) {
        if (v === b.w || Math.abs(scal(dir(v), b.u)) < 0.98 || segLength(v) < 0.3) continue;
        for (const [q, autre] of [[v.a, v.b], [v.b, v.a]]) {
          const d = { x: q.x - b.p.x, z: q.z - b.p.z };
          const [large, loin] = [Math.abs(d.x * b.u.z - d.z * b.u.x), scal(d, b.u)];
          if (large < 0.06 || large > 0.38 || loin < -0.1 || loin > (large < 0.17 ? 0.1 : 0.2) || scal({ x: autre.x - q.x, z: autre.z - q.z }, b.u) <= 0) continue;
          const X = plus(b.p, b.u, loin);
          const k = cout([X, q], poses, murs, trajet, [b.w, ...murs.filter((m) => dist(m.a, q) < 0.06 || dist(m.b, q) < 0.06)], 0.02);
          // Des deux murs, celui dont le retour longe le meuble au lieu d'y entrer.
          if (k !== null && (!pas || k < pas.cout)) pas = { b, X, q: { ...q }, cout: k };
        }
      }
    }
    if (pas) {
      const { b, X, q } = pas as { b: Bout; X: Pt; q: Pt };
      b.w[b.end] = { ...X };
      const peau = nu(b.w);
      const retour: WallSeg = { ...peau, id: `${soucheDuMur(b.w.id)}-e${out.length}`, a: { ...X }, b: q };
      out.push(retour);
      murs.push(retour);
      change = true;
      continue;
    }
    for (const b of bouts) {
      for (const o of bouts) {
        const den = b.u.x * o.u.z - b.u.z * o.u.x;
        if (o.w === b.w || Math.abs(den) < 0.95) continue;
        const s = ((o.p.x - b.p.x) * o.u.z - (o.p.z - b.p.z) * o.u.x) / den;
        const t = ((o.p.x - b.p.x) * b.u.z - (o.p.z - b.p.z) * b.u.x) / den;
        if (s < 0.1 || s > LOIN || Math.abs(t) > 0.08 || (mieux && s >= mieux.s)) continue;
        const X = plus(b.p, b.u, s);
        if (cout([b.p, X], poses, murs, trajet, [b.w, o.w], 0.05) === null) continue;
        mieux = { b, o, X, s };
      }
    }
    if (!mieux) break;
    const { b, o, X } = mieux as { b: Bout; o: Bout; X: Pt };
    b.w[b.end] = { ...X };
    o.w[o.end] = { ...X };
    change = true;
  }
  return change ? out : [...segments];
}

/**
 * LA CLOISON QU'UN MEUBLE ACCOMPAGNE JUSQU'AU MUR D'EN FACE. Deux pièces, une
 * armoire dans l'angle : la cloison s'arrêtait derrière elle, et les deux pièces
 * n'en faisaient qu'une. Personne ne passe là : elle va jusqu'au bout.
 */
function cloisonsJusquAuBout(segments: readonly WallSeg[], meubles: readonly Boite[], trajet: readonly Pt[], juger: (l: readonly WallSeg[]) => { soudes: WallSeg[]; faces: { area: number }[]; dedans: number }): WallSeg[] {
  const poses = meubles.filter((b) => b.o.height > 1.4);
  if (poses.length === 0) return [...segments];
  let out = [...segments];
  let avant = juger(out);
  for (const b of boutsEnAir(avant.soudes)) {
    const la = toutDroit(b, avant.soudes);
    // Plus long, c'est le fond d'une armoire au milieu de la pièce, pas son côté.
    if (!la || la.s > 1) continue;
    const X = plus(b.p, b.u, la.s);
    if (cout([b.p, X], poses, avant.soudes, trajet, [b.w, la.v], 0.05) === null) continue;
    const essai = poser(out, [{ bout: b, vers: X, cout: 0 }]);
    const apres = juger(essai);
    if (apres.faces.length !== avant.faces.length + 1 || apres.dedans < avant.dedans || apres.faces.some((f) => f.area < 2)) continue;
    [out, avant] = [essai, apres];
  }
  return out;
}

/** Au-delà de tant de bouts en l'air, ou d'essais, on ne cherche plus : ce n'est pas un coin caché. */
const BOUTS_MAX = 7;
const ESSAIS_MAX = 120;

/**
 * LE TROU QU'UN MEUBLE CACHE SE FERME SEUL. On essaie les façons de prolonger les
 * murs derrière les meubles, de la plus courte à la plus longue, et l'on garde la
 * première où chaque meuble est dans une pièce fermée. Si aucune n'en met un de
 * plus à l'abri, rien ne change.
 *
 * `trajet` : par où l'iPhone est passé ; on n'y pose aucun mur.
 */
export function fermerDerriereLesMeubles(segments: readonly WallSeg[], meubles: readonly ObjectData[], trajet: readonly Pt[] = []): WallSeg[] {
  const un = fermer(segments, meubles, trajet, false);
  return un.ouvert ? fermer(un.segments, meubles, trajet, true).segments : un.segments;
}
function fermer(segments: readonly WallSeg[], meubles: readonly ObjectData[], trajet: readonly Pt[], auPire: boolean): { segments: WallSeg[]; ouvert: boolean } {
  const murs = segments.filter((w) => w.type === 'wall');
  const boites = meubles.filter((o) => !plat(o)).map(boiteDe);
  // Ce qui est posé au sol cache et gêne ; un meuble haut, un tableau, non.
  const sol = murs.length ? Math.min(...murs.map(pied)) : 0;
  const poses = boites.filter((b) => b.haut - b.o.height - sol < 0.3 && b.o.height > 0.35).map((b) => (auPire ? { ...b, morsure: Math.max(MORSURE, Math.min(MORSURE_AU_PIRE, 0.7 * Math.min(b.w, b.d))) } : b));
  if (murs.length < 2 || poses.length === 0) return { segments: [...segments], ouvert: false };
  const juger = (l: readonly WallSeg[]) => {
    const soudes = souderLesMurs(l.filter((w) => w.type === 'wall'));
    const faces = facesFermees(soudes).filter((f) => f.area >= 1);
    return { soudes, faces, dedans: poses.filter((b) => faces.some((f) => dansLeTour(b.c, f.outline) && coinsDe(b, -morsureDe(b)).every((p) => dansLeTour(p, f.outline)))).length };
  };
  segments = coinsSurs(segments, poses, trajet);
  const fini = (l: readonly WallSeg[], dedans: number) => ({ segments: cloisonsJusquAuBout(l, poses, trajet, juger), ouvert: dedans < poses.length });
  const avant = juger(segments);
  if (avant.dedans === poses.length) return fini(segments, avant.dedans);
  const bouts = boutsEnAir(avant.soudes);
  const choix = bouts
    .map((b) => cheminsDe(b, bouts, avant.soudes, poses, trajet))
    .filter((l) => l.length > 0)
    .sort((a, b) => a[0].cout - b[0].cout)
    .slice(0, BOUTS_MAX);
  if (choix.length === 0) return fini(segments, avant.dedans);
  // Chaque bout reste en l'air (un refend), ou prend un de ses chemins.
  let lots: { l: Chemin[]; cout: number }[] = [{ l: [], cout: 0 }];
  for (const options of choix) {
    lots = lots
      .flatMap((x) => [x, ...options.filter((c) => !x.l.some((y) => y.autre?.bout === c.bout || y.bout === c.autre?.bout)).map((c) => ({ l: [...x.l, c], cout: x.cout + c.cout }))])
      .sort((a, b) => a.cout - b.cout)
      .slice(0, 400);
  }
  let mieux: { segments: WallSeg[]; dedans: number } | null = null;
  for (const { l } of lots.filter((x) => x.l.length > 0).slice(0, ESSAIS_MAX)) {
    const essai = poser(segments, l);
    const apres = juger(essai);
    // Le mur qu'on pose derrière un meuble ne le met pas dehors.
    const dehors = l.some((c) => c.puis && poses.some((b) => aLaBoite(b, { x: (c.vers.x + c.puis!.x) / 2, z: (c.vers.z + c.puis!.z) / 2 }) < 0.15 && !apres.faces.some((f) => dansLeTour(b.c, f.outline))));
    if (dehors || apres.dedans <= (mieux?.dedans ?? avant.dedans) || apres.faces.length < avant.faces.length) continue;
    mieux = { segments: essai, dedans: apres.dedans };
    if (apres.dedans === poses.length) break;
  }
  return fini(mieux?.segments ?? segments, mieux?.dedans ?? avant.dedans);
}

/** La cloison où un meuble s'appuie : son bord n'a que l'épaisseur d'une cloison (m). */
const CLOISON = 0.07;

/**
 * LA CLOISON QUI TIENT LE MEUBLE — la joue d'une niche, un refend court. L'iPhone
 * n'en voit que la face libre : le trait est cette face, l'épaisseur est du côté du
 * meuble. Ce qu'on a prolongé derrière lui est la même cloison.
 */
function cloisonsDAppui(segments: readonly WallSeg[], meubles: readonly ObjectData[]): WallSeg[] {
  const murs = segments.filter((w) => w.type === 'wall');
  const grands = meubles.filter((o) => !plat(o) && o.height > 1.4).map(boiteDe);
  const faces = new Map<string, Pt>();
  for (const w of murs) {
    if (segLength(w) > 1.2 || w.vu || w.epaisseur || ![w.a, w.b].some((p) => !murs.some((v) => v !== w && pointOnSeg(p, v.a, v.b).dist < 0.15))) continue;
    const u = dir(w);
    const n = { x: -u.z, z: u.x };
    const cotes = grands.filter((m) => longeLeMeuble(w, m, 0.14)).map((m) => Math.sign(scal({ x: m.c.x - w.a.x, z: m.c.z - w.a.z }, n)));
    if (cotes.length === 0 || cotes.some((c) => c !== cotes[0])) continue;
    const vu = { x: -n.x * cotes[0], z: -n.z * cotes[0] };
    faces.set(w.id, vu);
    for (const v of murs) {
      if (/-[de]\d+$/.test(v.id) && Math.abs(scal(dir(v), u)) > 0.99 && [v.a, v.b].some((p) => Math.min(dist(p, w.a), dist(p, w.b)) < 0.05)) faces.set(v.id, vu);
    }
  }
  return faces.size === 0 ? [...segments] : segments.map((w) => (faces.has(w.id) ? { ...w, vu: faces.get(w.id), faceTenue: true, epaisseur: CLOISON } : w));
}

/** Les murs d'un relevé, une fois ses meubles entendus : ni flanc pris pour un mur, ni trou derrière une armoire. */
export function mursAvecLesMeubles(
  segments: WallSeg[],
  meubles: readonly ObjectData[],
  r: { hautsDesMurs?: readonly HautDeMur[]; trajet?: readonly number[] },
  bruts: ReadonlyMap<string, number>,
): WallSeg[] {
  const murs = segments.filter((w) => w.type === 'wall');
  const faux = flancsDeMeubles(murs, meubles, r.hautsDesMurs, bruts);
  const trajet: Pt[] = [];
  for (let i = 0; i + 1 < (r.trajet?.length ?? 0); i += 2) trajet.push({ x: r.trajet![i], z: r.trajet![i + 1] });
  const sans = faux.size ? segments.filter((w) => !faux.has(w.id)) : segments;
  const fini = cloisonsDAppui(fermerDerriereLesMeubles(sans, meubles, trajet), meubles);
  return fini.length === segments.length && fini.every((w, i) => w === segments[i]) ? segments : fini;
}
