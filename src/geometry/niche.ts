/**
 * LE MEUBLE PREND SA PLACE DANS SA NICHE.
 *
 * Relevé du patron, capture à l'appui : « mon frigo ne veut pas se caler
 * dans le coin dans lequel il se trouve, entre trois murs, sur le plan 2D.
 * Pourtant il a été scanné tel quel. On doit adapter la taille des meubles à
 * leur espace pour une reconstitution parfaite. »
 *
 * RoomPlan rend une boîte un peu plus petite que le meuble : 46 × 42 cm pour
 * un frigo logé dans un renfoncement de 62 cm. On lit, côté par côté, l'écart
 * entre le meuble et le nu du mur qui lui fait face (un mur à peu près
 * parallèle, qui couvre au moins la moitié du côté) :
 *
 *   — ENTRE DEUX MURS QUI SE FONT FACE, à moins de vingt centimètres de
 *     chacun, le meuble remplit l'intervalle — ou y est ramené, s'il
 *     mordait dans le mur ;
 *   — s'il est ainsi logé, et qu'un mur est aussi dans son DOS, il s'y
 *     adosse.
 *
 * Un meuble contre un seul mur, ou dans un angle, ne bouge pas : rien ne dit
 * qu'un canapé touche le mur, et il est rare qu'il le touche. Ni un tapis,
 * ni ce qui est suspendu. Et un meuble qui viendrait chevaucher son voisin
 * garde ses cotes.
 */
import { pointInPolygon } from './appearance';
import { estUnCaisson } from './caisson';
import type { ObjectData } from 'react-native-room-scan';
import { demiFacesDe, segLength, solDesMurs, type DemiFaces, type Pt, type WallSeg } from './floorplan';

/** Jusqu'où un meuble est réputé « contre » un mur (m). */
const ECART_MAX = 0.2;
/** Ce qu'il peut mordre dans le mur, et qu'on lui retire (m). */
const MORSURE_MAX = 0.08;
/** Ce que RoomPlan se trompe sur un meuble qui ne s'encastre pas (m). */
const ERREUR_DE_MESURE = 0.05;
/** Murs à 10° près parallèles au côté. */
const PARALLELE = Math.cos((10 * Math.PI) / 180);

interface Repere {
  c: Pt;
  ex: Pt;
  ez: Pt;
  w: number;
  d: number;
}

function repereDe(o: ObjectData): Repere {
  const t = o.transform;
  const lx = Math.hypot(t[0], t[2]) || 1;
  const lz = Math.hypot(t[8], t[10]) || 1;
  return {
    c: { x: t[12], z: t[14] },
    ex: { x: t[0] / lx, z: t[2] / lx },
    ez: { x: t[8] / lz, z: t[10] / lz },
    w: o.width,
    d: o.depth,
  };
}

/**
 * L'écart entre un côté du meuble et le nu du mur qui lui fait face, ou
 * null. `n` : la normale sortante du côté ; `t` : sa direction ; `m` : son
 * milieu ; `demi` : sa demi-longueur.
 */
/*
  LES MURS LUS UNE FOIS — leur longueur, leur direction, leurs faces, gardées
  par tableau de murs (comme `facesDesMurs`) : chaque côté de chaque meuble
  les parcourt tous, à chaque passe.
*/
interface MurLu {
  w: WallSeg;
  L: number;
  u: Pt;
  f: DemiFaces;
}
const mursLus = new WeakMap<WallSeg[], MurLu[]>();
function lireLesMurs(walls: WallSeg[]): MurLu[] {
  let lus = mursLus.get(walls);
  if (!lus) {
    lus = [];
    for (const w of walls) {
      if (w.type !== 'wall') continue;
      const L = segLength(w);
      if (L < 0.05) continue;
      lus.push({ w, L, u: { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L }, f: demiFacesDe(walls, w) });
    }
    mursLus.set(walls, lus);
  }
  return lus;
}

function ecartAuMur(m: Pt, n: Pt, t: Pt, demi: number, walls: WallSeg[], centre: Pt = m): number | null {
  let mieux: number | null = null;
  for (const { w, L, u, f } of lireLesMurs(walls)) {
    if (Math.abs(u.x * t.x + u.z * t.z) < PARALLELE) continue;
    // La distance de la ligne du mur au côté, le long de la normale.
    const loin = (w.a.x - m.x) * n.x + (w.a.z - m.z) * n.z;
    /*
      JUSQU'À LA FACE TOURNÉE VERS LE MEUBLE — pas jusqu'à une
      demi-épaisseur. Le trait d'un mur scanné EST sa face (voir
      `facesDesMurs`) : le frigo calé à 7 cm du nu se cale contre lui.
    */
    /*
      LE CÔTÉ DU MUR SE LIT AU CENTRE DU MEUBLE, pas au milieu de son côté —
      rejeu des relevés du patron : un lave-linge relevé pile contre le mur
      (son côté SUR le trait) tombait du mauvais côté au centième près ; on
      prenait la face de l'autre côté (14 cm), le mur sortait du compte, et
      l'alignement de cuisine faisait glisser l'appareil… dans ce mur.
    */
    const cote = (centre.x - w.a.x) * -u.z + (centre.z - w.a.z) * u.x >= 0 ? f.plus : f.moins;
    const ecart = loin - cote;
    if (ecart < -MORSURE_MAX || ecart > ECART_MAX) continue;
    // Le mur couvre-t-il au moins la moitié du côté ?
    const p0 = { x: m.x - t.x * demi, z: m.z - t.z * demi };
    const p1 = { x: m.x + t.x * demi, z: m.z + t.z * demi };
    const s0 = (p0.x - w.a.x) * u.x + (p0.z - w.a.z) * u.z;
    const s1 = (p1.x - w.a.x) * u.x + (p1.z - w.a.z) * u.z;
    const commun = Math.min(Math.max(s0, s1), L) - Math.max(Math.min(s0, s1), 0);
    if (commun < demi) continue;
    if (mieux === null || Math.abs(ecart) < Math.abs(mieux)) mieux = ecart;
  }
  return mieux;
}

/** Le meuble calé dans sa niche, ou null s'il n'y est pas (ou y est déjà). */
export function calerDansLaNiche<O extends ObjectData>(o: O, walls: WallSeg[]): O | null {
  if ((o.height ?? 0) < 0.1 || /tapis|rug/i.test(o.category ?? '')) return null;
  const dessous = o.transform[13] - o.height / 2 - solDesMurs(walls);
  if (dessous > 0.3) return null;
  const r = repereDe(o);
  const cote = (axe: Pt, autre: Pt, demiAxe: number, demiAutre: number, signe: 1 | -1) =>
    ecartAuMur(
      { x: r.c.x + axe.x * demiAxe * signe, z: r.c.z + axe.z * demiAxe * signe },
      { x: axe.x * signe, z: axe.z * signe },
      autre,
      demiAutre,
      walls,
      r.c,
    );
  // Les deux côtés de la largeur (±x local), puis le dos (+z local).
  const gauche = cote(r.ex, r.ez, r.w / 2, r.d / 2, -1);
  const droite = cote(r.ex, r.ez, r.w / 2, r.d / 2, 1);
  const enLargeur = gauche !== null && droite !== null;
  const dos = enLargeur ? cote(r.ez, r.ex, r.d / 2, r.w / 2, 1) : null;
  // Entre deux murs qui se font face sur la profondeur, aussi.
  const avant = cote(r.ez, r.ex, r.d / 2, r.w / 2, -1);
  const arriere = dos ?? cote(r.ez, r.ex, r.d / 2, r.w / 2, 1);
  const enProfondeur = avant !== null && arriere !== null;
  if (!enLargeur && !enProfondeur) return null;

  // Les côtés bougent de leur écart ; le centre suit.
  let dxG = 0;
  let dxD = 0;
  let dzAv = 0;
  let dzAr = 0;
  if (enLargeur) {
    dxG = gauche!;
    dxD = droite!;
  }
  if (enProfondeur) {
    dzAv = avant!;
    dzAr = arriere!;
  } else if (dos !== null) {
    dzAr = dos;
  }
  if (Math.abs(dxG) + Math.abs(dxD) + Math.abs(dzAv) + Math.abs(dzAr) < 0.005) return null;
  const w = r.w + dxG + dxD;
  const d = r.d + dzAv + dzAr;
  // Un meuble qui doublerait n'est pas un meuble mal mesuré.
  if (w < 0.1 || d < 0.1 || w > r.w * 1.6 + 0.05 || d > r.d * 1.6 + 0.05) return null;
  /*
    SEUL CE QUI S'ENCASTRE REMPLIT SA NICHE — revue « Sandrine » : un lit de
    1,40 relevé dans une alcôve de 1,75 sortait en 1,61 ; un lit change de
    taille normalisée, pas de quelques centimètres. Le frigo, le lave-linge,
    le four, le placard se logent dans leur niche (le relevé du patron) ;
    tout le reste ne bouge que de l'erreur de mesure de RoomPlan.
  */
  const encastrable = /refrigerator|fridge|washer|dryer|dishwasher|oven|stove|storage|cabinet|wardrobe|placard/i.test(
    o.category ?? '',
  );
  if (!encastrable && (Math.abs(w - r.w) > ERREUR_DE_MESURE || Math.abs(d - r.d) > ERREUR_DE_MESURE)) return null;
  const glisseX = (dxD - dxG) / 2;
  const glisseZ = (dzAr - dzAv) / 2;
  const t = [...o.transform];
  t[12] = r.c.x + r.ex.x * glisseX + r.ez.x * glisseZ;
  t[14] = r.c.z + r.ex.z * glisseX + r.ez.z * glisseZ;
  return { ...o, width: w, depth: d, transform: t };
}

/** L'emprise au sol d'un meuble, en polygone. */
function emprise(o: ObjectData): Pt[] {
  const r = repereDe(o);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([sx, sz]) => ({
    x: r.c.x + r.ex.x * (r.w / 2) * sx + r.ez.x * (r.d / 2) * sz,
    z: r.c.z + r.ex.z * (r.w / 2) * sx + r.ez.z * (r.d / 2) * sz,
  }));
}

/**
 * DEUX MEUBLES ASSEZ PROCHES POUR SE TOUCHER ? — leurs cercles circonscrits,
 * agrandis de `marge`, se recoupent. Faux : ils sont plus loin que `marge`
 * l'un de l'autre, et tout calcul d'emprise est inutile (rejeu d'un gros
 * relevé : deux cents meubles, toutes les paires, à chaque passe).
 */
const rayons = new WeakMap<ObjectData, number>();
const rayonDe = (o: ObjectData) => {
  let r = rayons.get(o);
  if (r === undefined) {
    r = Math.hypot(o.width, o.depth) / 2;
    rayons.set(o, r);
  }
  return r;
};
function assezProches(a: ObjectData, b: ObjectData, marge: number): boolean {
  const dx = a.transform[12] - b.transform[12];
  const dz = a.transform[14] - b.transform[14];
  const portee = rayonDe(a) + rayonDe(b) + marge;
  return dx * dx + dz * dz <= portee * portee;
}

/** Deux emprises convexes se chevauchent-elles de plus d'un centimètre ? */
function chevauchent(p: Pt[], q: Pt[]): boolean {
  for (const poly of [p, q]) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      if (l < 1e-9) continue;
      const ax = { x: -(b.z - a.z) / l, z: (b.x - a.x) / l };
      const proj = (pts: Pt[]) => pts.map((v) => v.x * ax.x + v.z * ax.z);
      const pp = proj(p);
      const qq = proj(q);
      if (Math.max(...pp) <= Math.min(...qq) + 0.01 || Math.max(...qq) <= Math.min(...pp) + 0.01) return false;
    }
  }
  return true;
}

/**
 * Tout le relevé : chaque meuble logé entre des murs prend sa place — sauf
 * s'il venait alors chevaucher un voisin qu'il ne chevauchait pas.
 */
export function calerLesMeubles<O extends ObjectData>(objets: O[], walls: WallSeg[]): O[] {
  let change = false;
  const out = objets.map((o) => {
    const cale = calerDansLaNiche(o, walls);
    if (!cale) return o;
    const avant = emprise(o);
    const apres = emprise(cale);
    // Le caisson sous plafond est au-dessus : il ne gêne aucun meuble posé au sol.
    const gene = objets.some(
      (v) =>
        v !== o &&
        !estUnCaisson(v) &&
        assezProches(cale, v, 0) &&
        chevauchent(apres, emprise(v)) &&
        !chevauchent(avant, emprise(v)),
    );
    if (gene) return o;
    change = true;
    return cale;
  });
  return change ? out : objets;
}

/** Un écart de moins de quinze centimètres se referme (m). */
const ECART_CUISINE = 0.15;
/** Ce qu'un meuble peut chevaucher son voisin et qu'on lui retire (m). */
const CHEVAUCHE_MAX = 0.05;
/** Au-dessus, le meuble est suspendu : un élément haut (m). */
const SUSPENDU = 1.0;

const ENCASTRABLE = /refrigerator|fridge|washer|dryer|dishwasher|oven|stove|storage|cabinet|wardrobe|placard|sink/i;

const alignables = new WeakMap<ObjectData, boolean>();
function sAligne(o: ObjectData): boolean {
  let oui = alignables.get(o);
  if (oui === undefined) {
    oui = (o.height ?? 0) >= 0.1 && ENCASTRABLE.test(o.category ?? '') && !estUnCaisson(o) && !/tapis|rug/i.test(o.category ?? '');
    alignables.set(o, oui);
  }
  return oui;
}

/** La hauteur commune de deux meubles (m). */
function enHauteur(a: ObjectData, b: ObjectData): number {
  const bas = Math.max(a.transform[13] - a.height / 2, b.transform[13] - b.height / 2);
  const haut = Math.min(a.transform[13] + a.height / 2, b.transform[13] + b.height / 2);
  return haut - bas;
}

/**
 * L'écart entre un bout du meuble (signe ±1 le long de sa largeur) et le
 * voisin qui lui fait face : un meuble encastrable parallèle, à la même
 * hauteur, en vis-à-vis sur la moitié de la profondeur au moins. Null si
 * aucun.
 */
function ecartAuVoisin(o: ObjectData, r: Repere, signe: 1 | -1, objets: ObjectData[]): number | null {
  let mieux: number | null = null;
  for (const v of objets) {
    // Plus loin que l'écart qu'on referme : ce voisin ne compte pas.
    if (v === o || !assezProches(o, v, ECART_CUISINE + 0.05)) continue;
    if (v.id === o.id || !sAligne(v) || enHauteur(o, v) < 0.2) continue;
    const q = repereDe(v);
    const ax = Math.abs(q.ex.x * r.ex.x + q.ex.z * r.ex.z);
    const az = Math.abs(q.ez.x * r.ex.x + q.ez.z * r.ex.z);
    if (Math.max(ax, az) < PARALLELE) continue;
    const pts = emprise(v);
    const le = pts.map((p) => (p.x - r.c.x) * r.ex.x + (p.z - r.c.z) * r.ex.z);
    const travers = pts.map((p) => (p.x - r.c.x) * r.ez.x + (p.z - r.c.z) * r.ez.z);
    const commun = Math.min(Math.max(...travers), r.d / 2) - Math.max(Math.min(...travers), -r.d / 2);
    if (commun < Math.min(r.d, q.d) / 2) continue;
    const ecart = signe > 0 ? Math.min(...le) - r.w / 2 : -r.w / 2 - Math.max(...le);
    if (ecart < -CHEVAUCHE_MAX) continue;
    if (mieux === null || ecart < mieux) mieux = ecart;
  }
  return mieux;
}

/** Deux meubles se gênent : leurs emprises se chevauchent, à la même hauteur. */
export function seGenent(a: ObjectData, b: ObjectData): boolean {
  // On met la table autour du vase et de la corbeille : ils restent entre les assiettes.
  if ((a.modele === 'vaisselle') !== (b.modele === 'vaisselle') && /^(objet|vase|plante|lampe)$/.test(a.modele === 'vaisselle' ? b.category : a.category)) return false;
  return enHauteur(a, b) > 0.05 && assezProches(a, b, 0) && chevauchent(emprise(a), emprise(b));
}

/** Le meuble aligné sur ses murs et ses voisins, ou null s'il l'est déjà. */
function alignerLeMeuble<O extends ObjectData>(o: O, objets: ObjectData[], walls: WallSeg[]): O | null {
  if (!sAligne(o)) return null;
  const r = repereDe(o);
  const suspendu = o.transform[13] - o.height / 2 - solDesMurs(walls) > SUSPENDU;
  const proche = (e: number | null) => (e !== null && e >= -CHEVAUCHE_MAX && e <= ECART_CUISINE ? e : null);

  // Le dos : contre le seul mur qui le borde, sur la profondeur.
  const dosAuMur = (signe: 1 | -1) =>
    proche(
      ecartAuMur(
        { x: r.c.x + r.ez.x * (r.d / 2) * signe, z: r.c.z + r.ez.z * (r.d / 2) * signe },
        { x: r.ez.x * signe, z: r.ez.z * signe },
        r.ex,
        r.w / 2,
        walls,
        r.c,
      ),
    );
  const devant = dosAuMur(-1);
  const derriere = dosAuMur(1);
  let glisseZ = 0;
  if ((devant === null) !== (derriere === null)) glisseZ = derriere ?? -(devant as number);

  // Les bouts : le mur d'angle ou le voisin le plus proche.
  const bout = (signe: 1 | -1): number | null => {
    const mur = ecartAuMur(
      { x: r.c.x + r.ex.x * (r.w / 2) * signe, z: r.c.z + r.ex.z * (r.w / 2) * signe },
      { x: r.ex.x * signe, z: r.ex.z * signe },
      r.ez,
      r.d / 2,
      walls,
      r.c,
    );
    const voisin = ecartAuVoisin(o, r, signe, objets);
    const tous = [mur, voisin].filter((e): e is number => e !== null && e >= -CHEVAUCHE_MAX);
    return tous.length ? proche(Math.min(...tous)) : null;
  };
  const gauche = bout(-1);
  const droite = bout(1);
  let w = r.w;
  let glisseX = 0;
  // Un appareil a sa largeur normalisée : il glisse, il ne s'élargit pas.
  const appareil = /refrigerator|fridge|washer|dryer|dishwasher|oven|stove/i.test(o.category ?? '');
  if (suspendu || (!appareil && gauche !== null && droite !== null && gauche + droite <= ECART_CUISINE)) {
    // L'élément haut prend la largeur du mur ; le meuble bas pris entre deux comble l'intervalle.
    w = r.w + (gauche ?? 0) + (droite ?? 0);
    glisseX = ((droite ?? 0) - (gauche ?? 0)) / 2;
  } else if (gauche !== null || droite !== null) {
    // Sinon il glisse jusqu'à toucher le plus proche.
    glisseX = droite !== null && (gauche === null || Math.abs(droite) <= Math.abs(gauche)) ? droite : -(gauche as number);
  }
  if (Math.abs(w - r.w) > Math.min(0.25 * r.w, 0.3) || w < 0.1) {
    w = r.w;
    glisseX = 0;
  }
  if (Math.abs(w - r.w) + Math.abs(glisseX) + Math.abs(glisseZ) < 0.005) return null;
  const t = [...o.transform];
  t[12] = r.c.x + r.ex.x * glisseX + r.ez.x * glisseZ;
  t[14] = r.c.z + r.ex.z * glisseX + r.ez.z * glisseZ;
  return { ...o, width: w, transform: t };
}

/*
  LA CUISINE SE RANGE COMME ON L'A POSÉE — diagnostic du patron, sa petite
  cuisine : « les meubles hauts ne prennent pas la largeur du mur alors que
  dans la réalité si ; le meuble à côté du lave-linge est en retrait, laissant
  une marge inutile au mur. Il manque une logique de placement, même si le
  scan pense voir autre chose. »

  Pour ce qui s'encastre (meubles bas et hauts, électroménager), une fois les
  niches calées :
    — LE DOS : à moins de quinze centimètres d'un seul mur, il s'y adosse ;
    — LES BOUTS : l'écart de moins de quinze centimètres avec le mur d'angle
      ou le meuble voisin, à la même hauteur, se referme. L'élément haut
      s'allonge (il prend la largeur du mur) ; le meuble bas glisse jusqu'à
      toucher, ou comble l'intervalle s'il est pris entre deux.
  Jamais plus d'un quart de sa largeur ni de trente centimètres, et jamais
  au point de chevaucher un voisin qu'il ne chevauchait pas.
*/
export function alignerLesMeubles<O extends ObjectData>(objets: O[], walls: WallSeg[]): O[] {
  let out = objets;
  for (let passe = 0; passe < 2; passe++) {
    let change = false;
    const suivant = [...out];
    for (let i = 0; i < suivant.length; i++) {
      const o = suivant[i];
      const aligne = alignerLeMeuble(o, suivant, walls);
      if (!aligne) continue;
      const gene = suivant.some((v, k) => k !== i && !estUnCaisson(v) && seGenent(aligne, v) && !seGenent(o, v));
      if (gene) continue;
      suivant[i] = aligne;
      change = true;
    }
    if (!change) break;
    out = suivant;
  }
  return out;
}

/**
 * CONTRE LE MUR LE PLUS PROCHE — agent testeur MEUBLES.
 *
 * Le meuble qui se fixe au mur (`seFixeAuMur`) vient au mur le plus proche
 * du point visé : dos au nu de ce mur, centré sur le point visé le long du
 * mur sans en dépasser les bouts. Le côté du mur est celui où se trouve le
 * point visé ; posé pile sur le trait, celui de `dedans` (le cœur de la
 * pièce). Null s'il n'y a pas de mur assez long.
 */
export function contreLeMurLePlusProche(
  p: Pt,
  box: { width: number; depth: number },
  walls: WallSeg[],
  dedans: Pt,
  /** Les seuls murs éligibles (les autres servent encore à lire les faces). */
  parmi?: (w: WallSeg) => boolean,
): { centre: Pt; yaw: number } | null {
  let mieux: { w: WallSeg; d: number; s: number; L: number; u: Pt } | null = null;
  for (const w of walls) {
    if (w.type !== 'wall') continue;
    if (parmi && !parmi(w)) continue;
    const L = segLength(w);
    if (L < Math.min(box.width, 0.3)) continue;
    const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
    const s = Math.max(0, Math.min(L, (p.x - w.a.x) * u.x + (p.z - w.a.z) * u.z));
    const d = Math.hypot(p.x - (w.a.x + u.x * s), p.z - (w.a.z + u.z * s));
    if (!mieux || d < mieux.d) mieux = { w, d, s, L, u };
  }
  if (!mieux) return null;
  const { w, L, u } = mieux;
  const plus = { x: -u.z, z: u.x };
  const cote = (q: Pt) => (q.x - w.a.x) * plus.x + (q.z - w.a.z) * plus.z;
  const versLaPiece = Math.abs(cote(p)) > 0.02 ? cote(p) >= 0 : cote(dedans) >= 0;
  const n = versLaPiece ? plus : { x: -plus.x, z: -plus.z };
  const f = demiFacesDe(walls, w);
  const face = versLaPiece ? f.plus : f.moins;
  // Le long du mur : là où l'on vise, sans dépasser ses bouts.
  const s = L >= box.width ? Math.max(box.width / 2, Math.min(L - box.width / 2, mieux.s)) : L / 2;
  const recul = face + box.depth / 2;
  return {
    centre: { x: w.a.x + u.x * s + n.x * recul, z: w.a.z + u.z * s + n.z * recul },
    // Le dos (+z local) regarde le mur : ez = −n.
    yaw: Math.atan2(n.x, -n.z),
  };
}

/** Ce qui occupe un mur : l'emprise d'un meuble déjà posé, et ses hauteurs. */
export interface VoisinDuMur {
  cx: number;
  cz: number;
  width: number;
  depth: number;
  yaw: number;
  y0: number;
  y1: number;
}

/**
 * LA PLACE LIBRE AU MUR LA PLUS PROCHE — testeur 3D, tour 5 : dans une pièce
 * déjà meublée, le sèche-serviettes, le meuble haut, la télévision trouvaient
 * leur mur, puis la collision les écartait de leurs voisins par le plus court
 * chemin, c'est-à-dire vers le milieu de la pièce, en l'air. Un meuble mural
 * ne s'écarte pas de son mur : il GLISSE le long, ou il en change.
 *
 * Sur chaque mur, ce qui dépasse dans la bande qu'il occuperait (meubles à sa
 * hauteur, autres murs, menuiseries) interdit un intervalle ; on garde, tous
 * murs confondus, la place permise la plus proche de `voulue`. Null si la
 * pièce est pleine.
 */
export function placeLibreAuMur(
  voulue: Pt,
  box: { width: number; depth: number; y0: number; y1: number },
  walls: WallSeg[],
  /** Tous les murs du niveau : un retour appartient souvent à la pièce d'à côté. */
  tous: WallSeg[],
  contour: Pt[],
  voisins: VoisinDuMur[],
  baies: WallSeg[] = [],
  /** Ce qui doit rester libre au sol : la course des portes (`zonesDesBattants`). */
  zones: Pt[][] = [],
): { centre: Pt; yaw: number } | null {
  const JEU = 0.002;
  const aSaHauteur = (y0: number, y1: number) => Math.min(box.y1, y1) - Math.max(box.y0, y0) > 0.05;
  const obstacles: { coins: Pt[]; mur?: WallSeg }[] = voisins
    .filter((v) => aSaHauteur(v.y0, v.y1))
    .map((v) => {
      const c = Math.cos(v.yaw);
      const s = Math.sin(v.yaw);
      return {
        coins: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
          const x = (i * v.width) / 2;
          const z = (j * v.depth) / 2;
          return { x: v.cx + x * c - z * s, z: v.cz + x * s + z * c };
        }),
      };
    });
  /** Le corps d'un mur ou d'une menuiserie : son trait, épaissi de chaque côté. */
  const corps = (w: WallSeg, plus: number, moins: number): Pt[] => {
    const L = segLength(w) || 1;
    const n = { x: -(w.b.z - w.a.z) / L, z: (w.b.x - w.a.x) / L };
    return [w.a, w.b].flatMap((p) => [
      { x: p.x + n.x * plus, z: p.z + n.z * plus },
      { x: p.x - n.x * moins, z: p.z - n.z * moins },
    ]);
  };
  for (const w of tous) {
    if (w.type !== 'wall' || segLength(w) < 1e-6) continue;
    const f = demiFacesDe(tous, w);
    obstacles.push({ coins: corps(w, f.plus, f.moins), mur: w });
  }
  // Une porte, une fenêtre à sa hauteur : devant, à vingt-cinq centimètres du trait.
  for (const o of baies) {
    if (aSaHauteur(o.yCenter - o.height / 2, o.yCenter + o.height / 2)) obstacles.push({ coins: corps(o, 0.25, 0.25) });
  }
  for (const coins of zones) obstacles.push({ coins });

  let mieux: { centre: Pt; yaw: number; d: number } | null = null;
  for (const w of walls) {
    const L = segLength(w);
    if (w.type !== 'wall' || L < box.width) continue;
    const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
    const f = demiFacesDe(tous, w);
    for (const sens of [1, -1]) {
      const n = { x: -u.z * sens, z: u.x * sens };
      const face = sens > 0 ? f.plus : f.moins;
      const interdits: [number, number][] = [];
      for (const o of obstacles) {
        if (o.mur === w) continue;
        const loin = o.coins.map((p) => (p.x - w.a.x) * n.x + (p.z - w.a.z) * n.z);
        if (Math.min(Math.max(...loin), face + box.depth) - Math.max(Math.min(...loin), face) <= JEU) continue;
        const long = o.coins.map((p) => (p.x - w.a.x) * u.x + (p.z - w.a.z) * u.z);
        interdits.push([Math.min(...long) - box.width / 2, Math.max(...long) + box.width / 2]);
      }
      const vise = (voulue.x - w.a.x) * u.x + (voulue.z - w.a.z) * u.z;
      const bouts: [number, number] = [box.width / 2, L - box.width / 2];
      // Là où l'on vise, sinon juste au bord de ce qui gêne.
      for (const s0 of [vise, ...bouts, ...interdits.flat()]) {
        const s = Math.max(bouts[0], Math.min(bouts[1], s0));
        if (interdits.some(([a, b]) => s > a + JEU && s < b - JEU)) continue;
        const recul = face + box.depth / 2;
        const centre = { x: w.a.x + u.x * s + n.x * recul, z: w.a.z + u.z * s + n.z * recul };
        const d = Math.hypot(centre.x - voulue.x, centre.z - voulue.z);
        if ((mieux && d >= mieux.d) || !pointInPolygon(centre, contour)) continue;
        mieux = { centre, yaw: Math.atan2(n.x, -n.z), d };
      }
    }
  }
  return mieux && { centre: mieux.centre, yaw: mieux.yaw };
}

/** La distance d'un point au segment d'un mur (m). */
function distanceAuMur(p: Pt, w: WallSeg): number {
  const L = segLength(w);
  if (L < 1e-6) return Math.hypot(p.x - w.a.x, p.z - w.a.z);
  const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
  const s = Math.max(0, Math.min(L, (p.x - w.a.x) * u.x + (p.z - w.a.z) * u.z));
  return Math.hypot(p.x - (w.a.x + u.x * s), p.z - (w.a.z + u.z * s));
}

/**
 * La place du meuble le long de son mur, une fois adossé : [s0, s1] en mètres
 * depuis `a`, comme `contreLeMurLePlusProche` la choisit.
 */
function placeLeLong(p: Pt, w: WallSeg, largeur: number): [number, number] {
  const L = segLength(w);
  const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
  const s = (p.x - w.a.x) * u.x + (p.z - w.a.z) * u.z;
  const c = L >= largeur ? Math.max(largeur / 2, Math.min(L - largeur / 2, s)) : L / 2;
  return [c - largeur / 2, c + largeur / 2];
}

/** La menuiserie `o` mord-elle la place [s0, s1] du mur `w` ? */
function mordLaPlace(o: WallSeg, w: WallSeg, place: [number, number]): boolean {
  const L = segLength(w);
  if (L < 1e-6) return false;
  const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
  const n = { x: -u.z, z: u.x };
  // Sur ce mur : dans sa ligne, à son épaisseur près.
  const loin = (q: Pt) => Math.abs((q.x - w.a.x) * n.x + (q.z - w.a.z) * n.z);
  if (loin(o.a) > 0.25 || loin(o.b) > 0.25) return false;
  const t0 = (o.a.x - w.a.x) * u.x + (o.a.z - w.a.z) * u.z;
  const t1 = (o.b.x - w.a.x) * u.x + (o.b.z - w.a.z) * u.z;
  return Math.min(Math.max(t0, t1), place[1]) - Math.max(Math.min(t0, t1), place[0]) > 0.05;
}

/*
  CE QUI S'ADOSSE, POSÉ PRÈS D'UN MUR, S'Y ADOSSE — peaufinage MEUBLES. Un lit,
  une armoire, un canapé, un meuble bas, un lave-linge lâchés à un pas d'un
  mur arrivaient de travers ou à quelques centimètres de lui, et il fallait
  les tourner, puis les traîner. Ils viennent contre ce mur, dos au nu (la
  tête du lit, le dossier du canapé), sans se mettre devant une porte ; et
  un lit évite le mur de la fenêtre, s'il en a un autre à portée. Lâché au
  milieu de la pièce, rien ne change : la table reste au milieu.
*/
const ADOSSABLES = new Set([
  'lit90', 'lit140', 'lit160', 'lit180', 'litBebe', 'litSuperpose', 'chevet', 'commode', 'armoire2p',
  'armoire', 'dressing', 'coiffeuse', 'meubleBas', 'meubleBas120', 'evier', 'frigo', 'lv', 'frigoUs',
  'caveVin', 'colonneFour', 'fourBas', 'plaque', 'plaque80', 'canape2', 'canape3', 'console', 'meubleTv', 'buffet', 'biblio', 'casiers2',
  'casiers4', 'piano', 'baignoire', 'douche', 'doucheItalienne', 'lavabo', 'meubleVasque', 'doubleVasque', 'colonneSdb', 'wc', 'wcSuspendu', 'll', 'sl',
  'bureau', 'bureau160', 'meubleChaussures', 'bancEntree', 'portemanteau',
  'lit120', 'litCoffre', 'litEscamotable', 'commodeLarge', 'armoireCoulissante', 'miroirSurPied', 'litEnfant', 'litGigogne',
  'litMezzanine', 'bureauEnfant', 'tableLanger', 'coffreJouets', 'meubleBas40', 'meubleBas80', 'meubleAngle', 'colonneCuisine',
  'evierDouble', 'frigoBas', 'frigoEncastre', 'congelateur', 'lv45', 'banquetteAngle', 'poubelle', 'canape4', 'canapeConvertible',
  'canapeAngle', 'meridienne',
  'convertibleOuvert', 'vitrine', 'poeleBois', 'poeleGranules', 'cheminee', 'baignoireDouche', 'baignoireAngle', 'doucheAngle', 'laveMains',
  'etagereSdb', 'meubleWc', 'colonneLinge', 'panierLinge', 'bureauAngle', 'armoireBureau', 'vestiaire', 'porteParapluies',
  'canapeCourbe', 'canapeScandinave', 'canapeModulable', 'canapePanoramique', 'canapeCannele', 'banquetteLit', 'litBois', 'litPlateforme', 'litCapitonne',
  'litMetal', 'litBaldaquin', 'tvPied', 'barreDeSon', 'bureauTreteaux', 'bureauMetal', 'bureauTiroirs', 'secretaire', 'bureauJeu',
  'etagereAngle', 'climMobile', 'bacLaver', 'etagereMetal', 'etabli', 'ballonThermo', 'pompeAChaleur', 'velo', 'abri', 'arbreChat', 'litMedical',
]);
/** Ceux qui vont dans un ANGLE : leur dos à un mur, leur côté droit à l'autre. */
const DANS_UN_ANGLE = new Set(['meubleAngle', 'etagereAngle', 'banquetteAngle', 'baignoireAngle', 'doucheAngle', 'bureauAngle']);
/** Ceux qui ne se posent pas sous une fenêtre quand un autre mur est à portée. */
const PAS_SOUS_LA_FENETRE = new Set([
  'lit90', 'lit140', 'lit160', 'lit180', 'litBebe', 'litSuperpose', 'armoire2p', 'armoire', 'dressing',
  'biblio', 'frigo', 'frigoUs', 'colonneFour', 'colonneSdb',
  'lit120', 'litCoffre', 'litEscamotable', 'armoireCoulissante', 'litMezzanine', 'colonneCuisine', 'frigoEncastre', 'congelateur',
  'vitrine', 'poeleGranules', 'poeleBois', 'cheminee', 'doucheAngle', 'etagereSdb', 'colonneLinge', 'armoireBureau', 'vestiaire', 'etagereMetal',
  'ballonThermo', 'litMedical', 'litBois', 'litPlateforme', 'litCapitonne', 'litMetal', 'litBaldaquin',
]);

/** Le meuble du catalogue s'adosse-t-il au mur quand on le lâche près de lui ? */
export function sAdosse(key: string | undefined): boolean {
  return !!key && ADOSSABLES.has(key);
}

/**
 * Adossé au mur proche, s'il y en a un à portée (le dos du meuble à
 * soixante centimètres du mur, au plus) ; null sinon. Les murs dont la place serait
 * devant une porte sont écartés ; pour un lit ou une armoire, ceux dont la
 * place est sous une fenêtre aussi, tant qu'il en reste un autre à portée.
 */
export function adosserAuMurProche(
  key: string,
  p: Pt,
  box: { width: number; depth: number },
  walls: WallSeg[],
  dedans: Pt,
  baies: WallSeg[] = [],
): { centre: Pt; yaw: number } | null {
  if (!sAdosse(key)) return null;
  // À portée : le dos du meuble à soixante centimètres du mur, au plus.
  const portee = box.depth / 2 + 0.6;
  // Et lâché plus près du mur que du milieu de la pièce : au centre d'une
  // chambre étroite, le lit reste où on l'a mis.
  const auMilieu = Math.hypot(p.x - dedans.x, p.z - dedans.z);
  const proches = walls.filter(
    (w) =>
      w.type === 'wall' &&
      segLength(w) >= Math.min(box.width, 0.3) &&
      distanceAuMur(p, w) <= portee &&
      distanceAuMur(p, w) < auMilieu,
  );
  if (proches.length === 0) return null;
  const devantUnePorte = (w: WallSeg) =>
    baies.some((o) => o.type !== 'window' && mordLaPlace(o, w, placeLeLong(p, w, box.width)));
  const sousUneFenetre = (w: WallSeg) =>
    baies.some((o) => o.type === 'window' && mordLaPlace(o, w, placeLeLong(p, w, box.width)));
  const libres = proches.filter((w) => !devantUnePorte(w));
  if (libres.length === 0) return null;
  const sansFenetre = PAS_SOUS_LA_FENETRE.has(key) ? libres.filter((w) => !sousUneFenetre(w)) : libres;
  const eligibles = new Set(sansFenetre.length > 0 ? sansFenetre : libres);
  const pose = contreLeMurLePlusProche(p, box, walls, dedans, (w) => eligibles.has(w));
  return pose && DANS_UN_ANGLE.has(key) ? dansLAngle(pose, box, walls) : pose;
}

/**
 * JUSQU'AU COIN — un meuble d'angle adossé à soixante centimètres d'un mur de
 * côté y va. Son côté fermé est à droite : si c'est à gauche que le mur est
 * proche, il fait un quart de tour, et ses deux dos trouvent leurs deux murs.
 */
function dansLAngle(
  pose: { centre: Pt; yaw: number },
  box: { width: number; depth: number },
  walls: WallSeg[],
): { centre: Pt; yaw: number } {
  const ex = { x: Math.cos(pose.yaw), z: Math.sin(pose.yaw) };
  const ez = { x: -ex.z, z: ex.x };
  /** Le jour entre le flanc et le mur de ce côté (m). */
  const jour = (sens: 1 | -1) => {
    let mieux = Infinity;
    for (const w of walls) {
      const L = segLength(w);
      if (w.type !== 'wall' || L < 0.3) continue;
      const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
      const n = { x: -u.z, z: u.x };
      const pente = (ex.x * n.x + ex.z * n.z) * sens;
      if (Math.abs(pente) < 0.98) continue;
      const cote = (pose.centre.x - w.a.x) * n.x + (pose.centre.z - w.a.z) * n.z;
      const s = (pose.centre.x - w.a.x) * u.x + (pose.centre.z - w.a.z) * u.z;
      // Le mur est bien de ce côté, et il longe le meuble.
      if (cote * pente > 0 || s < -box.depth / 2 || s > L + box.depth / 2) continue;
      const f = demiFacesDe(walls, w);
      mieux = Math.min(mieux, Math.abs(cote) - (cote > 0 ? f.plus : f.moins) - box.width / 2);
    }
    return mieux;
  };
  const [droite, gauche] = [jour(1), jour(-1)];
  if (Math.min(droite, gauche) > 0.6) return pose;
  const { centre: c, yaw } = pose;
  if (droite <= gauche) return { centre: { x: c.x + ex.x * droite, z: c.z + ex.z * droite }, yaw };
  // Le coin, puis le meuble tourné : son dos au mur de gauche, sa droite au mur du fond.
  const versX = -gauche - box.width / 2 + box.depth / 2;
  const versZ = box.depth / 2 - box.width / 2;
  return { centre: { x: c.x + ex.x * versX + ez.x * versZ, z: c.z + ex.z * versX + ez.z * versZ }, yaw: yaw + Math.PI / 2 };
}

/*
  CE QUI FAIT LA LIGNE D'UNE CUISINE — bas, électroménager, colonnes. Ceux-là
  se suivent sur le même mur : le deuxième meuble bas se range contre le
  premier, au lieu d'aller chercher le mur d'en face.
*/
const LIGNE_DE_CUISINE = new Set([
  'meubleBas40', 'meubleBas', 'meubleBas80', 'meubleBas120', 'meubleAngle', 'colonneCuisine', 'evier', 'evierDouble',
  'plaque', 'plaque80', 'fourBas', 'four', 'fourEtPlaque', 'colonneFour', 'frigo', 'frigoBas', 'frigoEncastre', 'frigoUs',
  'caveVin', 'lv45', 'lv',
]);

/**
 * Ce meuble, posé ou relevé, fait-il la ligne de la cuisine ? Le scan ne dit
 * que « rangement » et « évier » : ils n'en sont que dans une cuisine.
 */
export function estDeLaCuisine(o: { modele?: string; category?: string }, enCuisine: boolean): boolean {
  if (o.modele) return LIGNE_DE_CUISINE.has(o.modele);
  return /stove|oven|dishwasher|refrigerator/i.test(o.category ?? '') || (enCuisine && /storage|sink/i.test(o.category ?? ''));
}

/**
 * DOS AU MUR DÈS LA POSE — tour 7, essai au doigt : choisi d'un appui, le
 * meuble bas arrivait au milieu du séjour, contre la table, et il fallait le
 * traîner puis le tourner. Ce qui s'adosse dans la vraie vie (`sAdosse`) prend
 * la place LIBRE la plus proche du milieu de la pièce, comme les meubles
 * muraux (`placeLibreAuMur`) : ni dans la course d'une porte, ni en travers
 * d'une fenêtre s'il monte jusqu'à elle, ni sur un autre meuble.
 *
 * Un élément de cuisine se range d'abord au flanc du dernier posé. Un meuble
 * d'angle cherche un angle. Un lit, une armoire laissent la fenêtre libre tant
 * qu'il reste un autre mur. Null quand rien n'est libre : l'appelant fait
 * alors comme avant.
 */
export function placeDosAuMur(
  key: string,
  milieu: Pt,
  box: { width: number; depth: number; y0: number; y1: number },
  piece: { walls: WallSeg[]; contour: Pt[] },
  tous: WallSeg[],
  /** Dans l'ordre de la pose ; `cuisine` : voir `estDeLaCuisine`. */
  voisins: (VoisinDuMur & { cuisine?: boolean })[],
  baies: WallSeg[],
  zones: Pt[][],
): { centre: Pt; yaw: number } | null {
  if (!sAdosse(key)) return null;
  const libre = (vers: Pt, murs = piece.walls, b = baies) =>
    placeLibreAuMur(vers, box, murs, tous, piece.contour, voisins, b, zones);
  const ligne = LIGNE_DE_CUISINE.has(key) ? voisins.filter((v) => v.cuisine && v.y0 < box.y0 + 0.3).reverse() : [];
  const repere = ligne[0] ? { x: ligne[0].cx, z: ligne[0].cz } : milieu;

  if (DANS_UN_ANGLE.has(key)) {
    let mieux: { centre: Pt; yaw: number; d: number } | null = null;
    for (const coin of piece.contour) {
      const bord = libre(coin);
      const p = bord && dansLAngle(bord, box, piece.walls);
      // Bien dans CET angle, et la place tient encore une fois le meuble tourné.
      if (!p || Math.hypot(p.centre.x - coin.x, p.centre.z - coin.z) > Math.hypot(box.width, box.depth) / 2 + 0.25) continue;
      const tenu = libre(p.centre);
      if (!tenu || Math.hypot(tenu.centre.x - p.centre.x, tenu.centre.z - p.centre.z) > 0.02) continue;
      const d = Math.hypot(p.centre.x - repere.x, p.centre.z - repere.z);
      if (!mieux || d < mieux.d) mieux = { ...p, d };
    }
    if (mieux) return { centre: mieux.centre, yaw: mieux.yaw };
    /*
      SANS ANGLE LIBRE, L'ÉTAGÈRE D'ANGLE FINIT UNE RANGÉE : le flanc d'une armoire, d'un réfrigérateur, d'une
      bibliothèque lui fait son deuxième mur. Au milieu d'un pan nu, son côté fermé restait en l'air.
    */
    if (key === 'etagereAngle') {
      for (const v of voisins) {
        if (v.y1 - v.y0 < 1.2 || v.y0 > box.y0 + 0.3) continue;
        const ex = { x: Math.cos(v.yaw), z: Math.sin(v.yaw) };
        const ez = { x: -ex.z, z: ex.x };
        for (const cote of [-1, 1] as const) {
          // Son dos au même mur que son voisin ; à sa droite, elle fait un quart de tour, et s'adosse à son flanc.
          const [l, p] = cote < 0 ? [box.width, box.depth] : [box.depth, box.width];
          const lat = cote * (v.width + l) / 2;
          const recul = (v.depth - p) / 2;
          const vise = { x: v.cx + ex.x * lat + ez.x * recul, z: v.cz + ex.z * lat + ez.z * recul };
          const tenu = libre(vise);
          if (!tenu || Math.cos(tenu.yaw - v.yaw) < 0.99 || Math.hypot(tenu.centre.x - vise.x, tenu.centre.z - vise.z) > 0.08) continue;
          const d = Math.hypot(tenu.centre.x - repere.x, tenu.centre.z - repere.z);
          if (!mieux || d < mieux.d) mieux = { centre: tenu.centre, yaw: tenu.yaw + (cote < 0 ? 0 : Math.PI / 2), d };
        }
      }
      if (mieux) return { centre: mieux.centre, yaw: mieux.yaw };
    }
  }

  for (const v of ligne) {
    const ex = { x: Math.cos(v.yaw), z: Math.sin(v.yaw) };
    const dos = { x: -ex.z, z: ex.x };
    // Le mur auquel il est adossé, et lui seul : l'alignement se fait sur ce mur.
    const sien = piece.walls.filter((w) => {
      const L = segLength(w);
      if (w.type !== 'wall' || L < 1e-6) return false;
      const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
      const loin = (w.a.x - v.cx) * dos.x + (w.a.z - v.cz) * dos.z - v.depth / 2;
      return Math.abs(u.x * ex.x + u.z * ex.z) > 0.996 && loin > -0.1 && loin < 0.3;
    });
    const p = sien.length > 0 ? libre({ x: v.cx, z: v.cz }, sien) : null;
    // Au flanc, à trois centimètres près : plus loin, un autre de la ligne fait mieux.
    const ecart = p && Math.abs((p.centre.x - v.cx) * ex.x + (p.centre.z - v.cz) * ex.z) - (v.width + box.width) / 2;
    if (ecart !== null && ecart < 0.03) return p;
  }

  // Toute la hauteur d'une fenêtre compte pour qui ne se met pas dessous.
  const degagees = PAS_SOUS_LA_FENETRE.has(key)
    ? baies.map((o) => (o.type === 'window' ? { ...o, yCenter: (box.y0 + box.y1) / 2, height: box.y1 - box.y0 } : o))
    : null;
  return (degagees && libre(repere, piece.walls, degagees)) ?? libre(repere);
}

/** LÂCHÉ À MOINS DE ÇA D'UN MUR (m), il lui tourne le dos : on ne vise pas le centimètre, et une télé restait de dos. */
export const PRES_DU_MUR = 0.25;

/** Le mur qui tient le meuble glissé, et le cap qu'il lui donne. */
export interface AccrocheAuMur {
  wallId: string;
  sens: 1 | -1;
  yaw: number;
}

/**
 * GLISSÉ CONTRE UN MUR, IL LUI TOURNE LE DOS — tour 7 : amené au mur d'à côté,
 * le meuble bas y présentait son flanc ou sa façade.
 *
 * Seul le CAP est rendu : la place reste celle du doigt, et rien n'attire (voir
 * `poser.ts`, l'aimant retiré par le patron). Et UNE FOIS : tant que le meuble
 * touche encore le mur qui l'a tourné (`tenu`), ou longe celui auquel il était
 * déjà adossé, les autres murs ne lui disent rien — sinon il virevolterait dans
 * chaque angle. Éloigné, il retrouve le cap qu'il avait au départ du geste.
 *
 * `box.yaw` est ce cap de départ. `contours` : les pièces ; un doigt passé
 * dehors, de l'autre côté d'une façade, parle encore de la pièce.
 */
export function accrocherAuMur(
  vise: Pt,
  box: { width: number; depth: number; yaw: number },
  murs: WallSeg[],
  faces: Map<string, DemiFaces>,
  contours: Pt[][],
  tenu: AccrocheAuMur | null,
  /** Jusqu'où un mur compte (m) : au contact sous le doigt, `PRES_DU_MUR` au lâcher. */
  portee = 0.01,
): AccrocheAuMur | null {
  const ex = { x: Math.cos(box.yaw), z: Math.sin(box.yaw) };
  const habite = (p: Pt) => contours.some((c) => pointInPolygon(p, c));
  let longe: AccrocheAuMur | null = null;
  let mieux: { a: AccrocheAuMur; d: number } | null = null;
  for (const w of murs) {
    const L = segLength(w);
    if (w.type !== 'wall' || L < Math.min(box.width, 0.3)) continue;
    const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
    const s = (vise.x - w.a.x) * u.x + (vise.z - w.a.z) * u.z;
    if (s < 0 || s > L) continue;
    const plus = { x: -u.z, z: u.x };
    const cote = (vise.x - w.a.x) * plus.x + (vise.z - w.a.z) * plus.z;
    // Trop loin pour tout meuble de cette taille : on ne regarde pas plus avant.
    if (Math.abs(cote) > Math.max(box.width, box.depth) + 1) continue;
    const f = faces.get(w.id) ?? demiFacesDe(murs, w);
    const face = (k: 1 | -1) => (k > 0 ? f.plus : f.moins);
    const devant = (k: 1 | -1): Pt => ({
      x: w.a.x + u.x * s + plus.x * k * (face(k) + 0.1),
      z: w.a.z + u.z * s + plus.z * k * (face(k) + 0.1),
    });
    let sens: 1 | -1 = cote >= 0 ? 1 : -1;
    if (contours.length > 0 && !habite(devant(sens))) {
      sens = sens > 0 ? -1 : 1;
      if (!habite(devant(sens))) continue;
    }
    const n = { x: plus.x * sens, z: plus.z * sens };
    /** Du nu du mur au centre visé ; négatif quand le doigt l'a dépassé. */
    const d = cote * sens - face(sens);
    if (d < -1) continue;
    // Le dos (+z local) regarde le mur : ez = −n (voir `contreLeMurLePlusProche`).
    const yaw = Math.atan2(n.x, -n.z);
    const enTravers = Math.abs(ex.x * n.x + ex.z * n.z);
    const demi = (enTravers * box.width + Math.sqrt(Math.max(0, 1 - enTravers * enTravers)) * box.depth) / 2;
    const contact = Math.max(demi, box.depth / 2) + portee;
    const sien = tenu?.wallId === w.id && tenu.sens === sens;
    // Cinq centimètres de plus pour le lâcher que pour le prendre : il ne bat pas au bord.
    if (sien && d <= contact + 0.05) return tenu;
    if (Math.cos(box.yaw - yaw) > 0.99 && d <= box.depth / 2 + 0.3) longe = { wallId: w.id, sens, yaw: box.yaw };
    else if (d <= contact && (!mieux || d < mieux.d)) mieux = { a: { wallId: w.id, sens, yaw }, d };
  }
  return longe ?? mieux?.a ?? null;
}

/**
 * L'AXE DE LA PIÈCE — l'orientation de ses murs, ramenée au quart de tour
 * (radians, dans ]−π/4, π/4]) : celle qui réunit le plus de longueur de mur
 * à 3° près. Une pièce droite rend 0 ; une pièce relevée de biais, son biais.
 */
export function axeDeLaPiece(walls: WallSeg[]): number {
  const quart = Math.PI / 2;
  const ramene = (a: number) => {
    let r = ((a % quart) + quart) % quart;
    if (r > quart / 2) r -= quart;
    return r;
  };
  const angles = walls
    .filter((w) => w.type === 'wall' && segLength(w) > 0.3)
    .map((w) => ({ a: ramene(Math.atan2(w.b.z - w.a.z, w.b.x - w.a.x)), L: segLength(w) }));
  if (angles.length === 0) return 0;
  const proche = (x: number, y: number) => Math.abs(ramene(x - y)) < (3 * Math.PI) / 180;
  let mieux = { a: 0, poids: -1 };
  for (const { a } of angles) {
    const groupe = angles.filter((g) => proche(g.a, a));
    const poids = groupe.reduce((t, g) => t + g.L, 0);
    if (poids > mieux.poids) {
      // La moyenne du groupe, chaque mur pesant sa longueur.
      const moyenne = a + groupe.reduce((t, g) => t + ramene(g.a - a) * g.L, 0) / poids;
      mieux = { a: ramene(moyenne), poids };
    }
  }
  return Math.abs(mieux.a) < 1e-4 ? 0 : mieux.a;
}

/**
 * LE QUART DE TOUR SUR LES MURS — le cap d'un meuble tourné de `quarts`
 * quarts, recalé sur l'axe de sa pièce : un meuble relevé de travers (3°)
 * ou posé avant qu'on redresse la pièce retombe d'aplomb avec ses murs au
 * premier quart de tour, au lieu de garder son travers indéfiniment.
 */
export function capSurLesMurs(yaw: number, quarts: number, axe: number): number {
  const quart = Math.PI / 2;
  return axe + Math.round((yaw + quart * quarts - axe) / quart) * quart;
}
