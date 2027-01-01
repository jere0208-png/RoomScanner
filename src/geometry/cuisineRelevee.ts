/**
 * LA CUISINE TELLE QU'ELLE EST POSÉE — vrai scan du patron : la plaque « n'a
 * pas été considérée », « l'évier semble être mal fait ».
 *
 * RoomPlan rend des boîtes qui s'emboîtent : un meuble bas de 1,19 m qui
 * englobe le lave-linge glissé sous le même plan de travail, l'évier dans sa
 * découpe, et pas un mot de la plaque. Lus comme des meubles séparés, le
 * lave-linge était poussé de 45 cm dans le mur, puis dessiné au travers du
 * plan de travail ; l'évier devenait un lavabo posé dessus.
 *
 * Une cuisine est une rangée de MODULES sous un seul plan. On découpe donc la
 * boîte du meuble bas : le module de l'appareil, celui de l'évier, celui de la
 * plaque, et ce qui reste de rangement. Côte à côte, à la même hauteur, ils ne
 * se recouvrent plus, ni au plan, ni en volume.
 *
 * Rien ne s'invente : sans meuble bas, sans évier vu, sans plaque lue
 * (`plaqueDuPlateau`), rien ne change. À passer AVANT `separerLeMobilier`.
 */
import type { ObjectData } from 'react-native-room-scan';
import { solDesMurs, type WallSeg } from './floorplan';
import { SOUS_PLAN } from './modeles3d';
import { plaqueDuPlateau, type Plaque, type RaisonDeLaPlaque } from './plaqueDeCuisson';

/** Le dessus d'un plan de travail, du sol (m). Un buffet de salon y est aussi : voir `enCuisine`. */
const PLAN_BAS = 0.75;
const PLAN_HAUT = 1.05;
/** Un reste plus étroit n'est pas un meuble : on le referme (m). */
const RESTE_MIN = 0.15;
/** Entre le plan de travail et le meuble haut (m) : la pose d'usage. */
export const CREDENCE = 0.5;

const RANGEMENT = /storage|cabinet/i;
const SOUS_LE_PLAN = /washer|dryer|dishwasher|oven|stove/i;
const SEULEMENT_EN_CUISINE = /refrigerator|fridge|stove|cooktop|oven|dishwasher/i;
const SALLE_D_EAU = /toilet|bathtub|shower/i;

interface Repere {
  x: number;
  z: number;
  ux: number;
  uz: number;
  vx: number;
  vz: number;
}
const repereDe = (o: ObjectData): Repere => {
  const t = o.transform;
  const lx = Math.hypot(t[0], t[2]) || 1;
  const lz = Math.hypot(t[8], t[10]) || 1;
  return { x: t[12], z: t[14], ux: t[0] / lx, uz: t[2] / lx, vx: t[8] / lz, vz: t[10] / lz };
};
const dans = (r: Repere, o: ObjectData) => {
  const dx = o.transform[12] - r.x;
  const dz = o.transform[14] - r.z;
  return { u: dx * r.ux + dz * r.uz, v: dx * r.vx + dz * r.vz };
};
const paralleles = (a: Repere, b: Repere) => Math.abs(a.ux * b.ux + a.uz * b.uz) > 0.985;
const dessous = (o: ObjectData) => o.transform[13] - o.height / 2;
const sommet = (o: ObjectData) => o.transform[13] + o.height / 2;
const commun = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0);
const borne = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** Une copie, sans ces champs. */
function sans<O extends ObjectData>(o: O, ...champs: (keyof ObjectData)[]): O {
  const copie = { ...o };
  for (const c of champs) delete copie[c];
  return copie;
}
/** Le même objet, sans ce que le scan a lu pour nous seuls. */
function sansLectures<O extends ObjectData>(o: O): O {
  return !o.plateau && !o.hotte && o.facade === undefined ? o : sans(o, 'plateau', 'hotte', 'facade');
}

/** La couleur du meuble, pour ce qu'on y encastre. */
const teinteDe = (b: ObjectData) => ({ ...(b.color ? { color: b.color } : {}), ...(b.teinte ? { teinte: b.teinte } : {}), ...(b.couleurs ? { couleurs: b.couleurs } : {}) });

/** Un morceau de la rangée : de `u0` à `u1`, dans le repère du meuble bas. */
interface Module<O> {
  u0: number;
  u1: number;
  /** Ce qui l'occupe ; absent : du rangement. */
  quoi?: O;
  /** Sous le plan de travail : rien d'encastré au-dessus de lui ne le découpe. */
  appareil?: boolean;
}

/** Un module d'un meuble bas : sa boîte, son cap, son plan de travail. */
function enModule<O extends ObjectData>(b: O, m: Module<O>): O {
  const r = repereDe(b);
  const milieu = (m.u0 + m.u1) / 2;
  const t = [...b.transform];
  t[12] = r.x + r.ux * milieu;
  t[14] = r.z + r.uz * milieu;
  const boite = { width: m.u1 - m.u0, depth: b.depth, height: b.height, transform: t };
  if (!m.quoi) return { ...b, ...boite };
  // Une cuisinière lue jusqu'au sol : aujourd'hui, une plaque au nu du plan, sur son meuble.
  if (m.appareil && /stove/i.test(m.quoi.category)) return { ...sans(m.quoi, 'color', 'couleurs'), ...teinteDe(b), ...boite, modele: m.u1 - m.u0 > 0.72 ? 'plaque80' : 'plaque' };
  if (!m.appareil) return { ...m.quoi, ...boite };
  return { ...m.quoi, ...boite, attributes: [...(m.quoi.attributes ?? []).filter((x) => !x.startsWith(SOUS_PLAN)), `${SOUS_PLAN}:oui`] };
}

/**
 * Taille un module dans le rangement qui reste. Un bord trop mince se referme :
 * le module glisse jusqu'au bout, ou prend toute la place. Rend faux quand le
 * centre voulu n'est pas dans du rangement.
 */
function tailler<O>(modules: Module<O>[], centre: number, largeur: number, quoi: O, appareil = false): boolean {
  const k = modules.findIndex((m) => !m.quoi && centre > m.u0 - 0.05 && centre < m.u1 + 0.05);
  if (k < 0) return false;
  const libre = modules[k];
  const place = libre.u1 - libre.u0;
  // Un appareil a sa largeur ; un meuble d'évier ou de plaque prend le reste trop étroit.
  const tout = place - largeur < (appareil ? 1e-6 : RESTE_MIN);
  const l = tout ? place : Math.min(largeur, place);
  let u0 = borne(centre - l / 2, libre.u0, libre.u1 - l);
  if (u0 - libre.u0 < RESTE_MIN) u0 = libre.u0;
  else if (libre.u1 - (u0 + l) < RESTE_MIN) u0 = libre.u1 - l;
  const suite: Module<O>[] = [
    { u0: libre.u0, u1: u0 },
    { u0, u1: u0 + l, quoi, appareil },
    { u0: u0 + l, u1: libre.u1 },
  ];
  modules.splice(k, 1, ...suite.filter((m) => m.quoi !== undefined || m.u1 - m.u0 >= RESTE_MIN));
  return true;
}

/** Ce que la lecture des plans de travail a donné, pour le journal : des nombres, jamais de lieu. */
export interface BilanDesPlateaux {
  plateaux: number;
  plaques: number;
  /** Les hottes vues au-dessus d'un plan de travail (`geometry/facades`) : sous elles, une plaque. */
  hottes?: number;
  raisons: Partial<Record<RaisonDeLaPlaque, number>>;
}

const memeEndroit = (a: ObjectData, b: ObjectData) => (a.roomId ?? '') === (b.roomId ?? '');

/** La cuisine se reconnaît à ses appareils ; sans eux, à un évier loin de tout WC, sur un meuble de soixante. */
function enCuisine(b: ObjectData, objets: readonly ObjectData[]): boolean {
  const ici = objets.filter((o) => memeEndroit(o, b));
  if (ici.some((o) => SEULEMENT_EN_CUISINE.test(o.category))) return true;
  return b.depth >= 0.52 && ici.some((o) => /sink/i.test(o.category)) && !ici.some((o) => SALLE_D_EAU.test(o.category));
}

/** Le meuble bas : du rangement posé au sol, à hauteur de plan de travail, assez profond pour en être un. */
const estUnMeubleBas = (o: ObjectData, sol: number) =>
  !o.modele && RANGEMENT.test(o.category) && dessous(o) - sol < 0.12 && sommet(o) - sol >= PLAN_BAS && sommet(o) - sol <= PLAN_HAUT && o.depth >= 0.45;

/** Un mur ferme-t-il ce bout du meuble ? Rien ne peut alors dépasser de ce côté. */
function murAuBout(b: ObjectData, r: Repere, signe: 1 | -1, walls: readonly WallSeg[]): boolean {
  return walls.some((w) => {
    if (w.type !== 'wall') return false;
    const ici = (p: { x: number; z: number }) => ({ u: ((p.x - r.x) * r.ux + (p.z - r.z) * r.uz) * signe, v: (p.x - r.x) * r.vx + (p.z - r.z) * r.vz });
    const [p, q] = [ici(w.a), ici(w.b)];
    if (Math.abs(p.u - q.u) > 0.1 || Math.abs((p.u + q.u) / 2 - b.width / 2) > 0.12) return false;
    return commun(Math.min(p.v, q.v), Math.max(p.v, q.v), -b.depth / 2, b.depth / 2) > b.depth / 2;
  });
}

/** Ce que l'angle prend à ce meuble, à chaque bout (m). */
interface Coupe {
  g: number;
  d: number;
}

/**
 * L'ANGLE COMPTÉ DEUX FOIS. Dans une cuisine en L ou en U, RoomPlan mène
 * parfois les deux meubles jusqu'au mur : ils se traversent, et l'un était
 * poussé de soixante centimètres dans la cloison. Un seul garde l'angle ; le
 * plus court des deux s'arrête au nu de l'autre, sauf si un appareil y est.
 */
function anglesPartages<O extends ObjectData>(objets: readonly O[], sol: number): Map<O, Coupe> {
  const out = new Map<O, Coupe>();
  const bas = objets.filter((o) => estUnMeubleBas(o, sol) && enCuisine(o, objets));
  /** De combien `a` mord sur un bout de `b`, et lequel. */
  const mord = (b: O, a: O): { bout: 1 | -1; l: number } | null => {
    const [r, q] = [repereDe(b), repereDe(a)];
    if (!memeEndroit(a, b) || Math.abs(r.ux * q.ux + r.uz * q.uz) > 0.17) return null;
    const { u, v } = dans(r, a);
    if (commun(v - a.width / 2, v + a.width / 2, -b.depth / 2, b.depth / 2) < b.depth / 2) return null;
    const bout = u > 0 ? 1 : -1;
    const l = b.width / 2 - (Math.abs(u) - a.depth / 2);
    return l > 0.05 && Math.abs(u) + a.depth / 2 > b.width / 2 - 0.12 && b.width - l >= 0.3 ? { bout, l } : null;
  };
  const occupe = (b: O, { bout, l }: { bout: 1 | -1; l: number }) =>
    objets.some((o) => {
      if (o === b || o.modele || !/washer|dryer|dishwasher|oven|stove|cooktop|sink/i.test(o.category) || !memeEndroit(o, b) || !paralleles(repereDe(o), repereDe(b))) return false;
      const { u, v } = dans(repereDe(b), o);
      return Math.abs(v) < b.depth / 2 && u * bout > b.width / 2 - l && u * bout < b.width / 2;
    });
  for (let i = 0; i < bas.length; i++) {
    for (let j = i + 1; j < bas.length; j++) {
      const paires = (bas[i].width <= bas[j].width ? [[bas[i], bas[j]], [bas[j], bas[i]]] : [[bas[j], bas[i]], [bas[i], bas[j]]]).flatMap(([b, a]) => {
        const m = mord(b, a);
        return m ? [{ b, m }] : [];
      });
      const choix = paires.find(({ b, m }) => !occupe(b, m)) ?? paires[0];
      if (!choix) continue;
      const c = out.get(choix.b) ?? { g: 0, d: 0 };
      out.set(choix.b, choix.m.bout > 0 ? { ...c, d: Math.max(c.d, choix.m.l) } : { ...c, g: Math.max(c.g, choix.m.l) });
    }
  }
  return out;
}

function rangerUnMeubleBas<O extends ObjectData>(b: O, objets: readonly O[], walls: readonly WallSeg[], pris: Set<O>, coupe?: Coupe): O[] | null {
  const r = repereDe(b);
  const demi = b.width / 2;
  const cuisine = enCuisine(b, objets);
  const modules: Module<O>[] = [{ u0: -demi + (coupe?.g ?? 0), u1: demi - (coupe?.d ?? 0) }];
  let change = !!coupe;
  const poses: O[] = [];

  // L'APPAREIL SOUS LE MÊME PLAN : sa boîte est dans celle du meuble bas, au même rang.
  for (const o of objets) {
    if (pris.has(o) || o.modele || !SOUS_LE_PLAN.test(o.category) || !memeEndroit(o, b)) continue;
    // Un four encastré ne touche ni le sol ni le plan : sa boîte est celle de sa façade.
    const four = /oven/i.test(o.category);
    if (o.height < (four ? 0.4 : 0.6)) continue;
    if (!paralleles(repereDe(o), r) || Math.abs(sommet(o) - sommet(b)) > (four ? 0.2 : 0.1) || dessous(o) - dessous(b) > (four ? 0.45 : 0.15)) continue;
    const { u, v } = dans(r, o);
    if (commun(v - o.depth / 2, v + o.depth / 2, -b.depth / 2, b.depth / 2) < Math.min(o.depth, b.depth) / 2) continue;
    const cache = commun(u - o.width / 2, u + o.width / 2, -demi, demi);
    if (cache < 0.05) continue;
    if (cache < o.width / 2 && !murAuBout(b, r, u > 0 ? 1 : -1, walls)) {
      // À côté, et la boîte du meuble mord dessus : c'est elle qui est trop longue.
      const m = modules.find((x) => !x.quoi && (u > 0 ? x.u1 === demi : x.u0 === -demi));
      if (!m || m.u1 - m.u0 - cache < RESTE_MIN) continue;
      if (u > 0) m.u1 -= cache;
      else m.u0 += cache;
      change = true;
      continue;
    }
    // Le plan de travail le couvre en entier, même là où RoomPlan arrête le meuble ; un mur, lui, l'arrête.
    const bout = u > 0 ? 1 : -1;
    const depasse = Math.abs(u) + o.width / 2 - demi;
    const m = modules.find((x) => !x.quoi && (bout > 0 ? x.u1 === demi : x.u0 === -demi));
    if (m && depasse > 0.01 && !murAuBout(b, r, bout, walls)) {
      if (bout > 0) m.u1 += depasse;
      else m.u0 -= depasse;
    }
    if (!tailler(modules, borne(u, modules[0].u0, modules[modules.length - 1].u1), Math.min(o.width, b.width), o, true)) continue;
    pris.add(o);
    change = true;
  }

  // L'ÉVIER DANS SA DÉCOUPE : une boîte basse, au ras du plan, dans l'emprise du meuble.
  const encastres = objets.filter((o) => {
    if (pris.has(o) || o.modele || !/sink|stove|cooktop/i.test(o.category) || !memeEndroit(o, b) || o.height > 0.45) return false;
    const { u, v } = dans(r, o);
    return Math.abs(sommet(o) - sommet(b)) < 0.12 && Math.abs(u) < demi + 0.05 && Math.abs(v) < b.depth / 2;
  });
  if (cuisine && b.depth >= 0.52) {
    for (const o of encastres) {
      const evier = /sink/i.test(o.category);
      const q = repereDe(o);
      const large = Math.abs(q.ux * r.ux + q.uz * r.uz) > 0.7 ? o.width : o.depth;
      const voulu = evier ? (large > 0.72 ? large + 0.16 : large > 0.48 ? 0.8 : 0.6) : large > 0.66 ? 0.8 : 0.6;
      const modele = evier ? (large > 0.72 ? 'evierDouble' : 'evier') : large > 0.66 ? 'plaque80' : 'plaque';
      // Le meuble garde sa couleur : c'est la sienne qu'on voit, pas celle de la cuve.
      const quoi = { ...sans(o, 'color', 'couleurs'), ...teinteDe(b), category: evier ? 'sink' : 'stove', modele } as O;
      if (!tailler(modules, dans(r, o).u, voulu, quoi)) {
        // Une plaque au-dessus d'un four : elle reste où elle est, au nu du plan.
        if (evier || Math.abs(sommet(o) - sommet(b)) < 0.01) continue;
        const t = [...o.transform];
        t[13] = sommet(b) + 0.006 - o.height / 2;
        poses.push({ ...o, transform: t });
      }
      pris.add(o);
      change = true;
    }
    // LA PLAQUE, que RoomPlan ne nomme pas toujours : lue sur le dessus, ou sous la hotte qu'on a vue. Jamais supposée.
    const dejaUne = objets.some((o) => memeEndroit(o, b) && /stove|cooktop/i.test(o.category));
    const lue = !dejaUne && b.plateau ? plaqueDuPlateau(b.plateau, b.width, b.depth, { hotte: !!b.hotte || surmonte(b, r, objets) }) : null;
    const plaque = lue?.plaque ?? (!dejaUne && b.hotte ? sousLaHotte(b.hotte, b.depth) : null);
    if (plaque) {
      const q = poserLaPlaque(b, modules, plaque);
      if (q) poses.push(q);
      change = true;
    }
  }
  if (!change) return null;
  // Le plus grand reste garde l'identité du meuble : ce qu'on lui a réglé le suit.
  const restes = modules.filter((m) => !m.quoi).sort((m, n) => n.u1 - n.u0 - (m.u1 - m.u0));
  return [
    ...modules.map((m) => {
      const o = enModule(b, m);
      const rang = restes.indexOf(m);
      return rang > 0 ? { ...o, id: `${b.id}-${rang + 1}` } : o;
    }),
    ...poses,
  ];
}

/** Sous une hotte, une plaque : centrée, de soixante ou de quatre-vingts selon la hotte. */
function sousLaHotte(h: { u0: number; u1: number }, profondeur: number): Plaque {
  const c = (h.u0 + h.u1) / 2;
  const l = h.u1 - h.u0 > 0.74 ? 0.78 : 0.58;
  // Cinq centimètres devant elle : le chant du plan de travail.
  const v0 = -profondeur / 2 + 0.05;
  return { u0: c - l / 2, u1: c + l / 2, v0, v1: Math.min(v0 + 0.51, profondeur / 2 - 0.03) };
}

/** Un module de plaque dans le rangement ; au-dessus d'un appareil, la plaque seule, encastrée dans le plan. */
function poserLaPlaque<O extends ObjectData>(b: O, modules: Module<O>[], p: Plaque): O | null {
  const base = sans(sansLectures(b), 'confidence', 'attributes');
  const large = p.u1 - p.u0;
  const id = `${b.id}-plaque`;
  const centre = (p.u0 + p.u1) / 2;
  if (large > 0.4 && tailler(modules, centre, large > 0.66 ? 0.8 : 0.6, { ...base, id, category: 'stove', modele: large > 0.66 ? 'plaque80' : 'plaque' } as unknown as O)) return null;
  const r = repereDe(b);
  const v = (p.v0 + p.v1) / 2;
  const t = [...b.transform];
  t[12] = r.x + r.ux * centre + r.vx * v;
  t[14] = r.z + r.uz * centre + r.vz * v;
  const h = 0.05;
  t[13] = sommet(b) + 0.006 - h / 2;
  return { ...sans(base, 'color', 'couleurs'), id, category: 'stove', width: large, depth: p.v1 - p.v0, height: h, transform: t } as unknown as O;
}

/** Un meuble haut, ou la hotte que RoomPlan y a fondue, au-dessus du meuble bas. */
const surmonte = (b: ObjectData, r: Repere, objets: readonly ObjectData[]) =>
  objets.some((o) => {
    if (o === b || !RANGEMENT.test(o.category) || dessous(o) < sommet(b) - 0.05) return false;
    const { u, v } = dans(r, o);
    return Math.abs(u) < b.width / 2 && Math.abs(v) < b.depth;
  });

/**
 * LE MEUBLE HAUT POSÉ SUR LE PLAN DE TRAVAIL. RoomPlan fond parfois la crédence
 * et la hotte avec lui : une boîte de 1,21 m, à sept centimètres du plan. On
 * la remonte là où sa façade commence vraiment (`facade`, lue dans la
 * profondeur) ; non lue, à la hauteur d'usage. Son haut ne bouge pas.
 * Une colonne, un réfrigérateur partent du sol : ils ne sont pas concernés.
 */
function remonter<O extends ObjectData>(o: O, objets: readonly O[], sol: number): O {
  if (o.modele || !RANGEMENT.test(o.category) || o.height < 0.85 || dessous(o) - sol < PLAN_BAS) return o;
  const bas = objets.find((b) => {
    if (b === o || !estUnMeubleBas(b, sol) || !memeEndroit(o, b)) return false;
    const ecart = dessous(o) - sommet(b);
    if (ecart < -0.1 || ecart > 0.3) return false;
    const r = repereDe(b);
    if (!paralleles(repereDe(o), r)) return false;
    const { u, v } = dans(r, o);
    return commun(u - o.width / 2, u + o.width / 2, -b.width / 2, b.width / 2) > o.width / 2 && Math.abs(v) < b.depth / 2;
  });
  if (!bas || !enCuisine(bas, objets)) return o;
  const base = o.facade === undefined ? sommet(bas) + CREDENCE : sommet(o) - o.facade;
  const h = sommet(o) - base;
  // La façade descend jusqu'au plan : c'est un vrai meuble posé dessus.
  if (h < 0.3 || base - dessous(o) < 0.1) return o;
  const t = [...o.transform];
  t[13] = base + h / 2;
  return { ...o, height: h, transform: t };
}

/**
 * LE FOUR DANS SA COLONNE. RoomPlan rend une boîte pour la colonne et une autre,
 * dedans, pour le four : on ne voyait qu'une armoire. Une seule colonne, son
 * four à la hauteur où il a été vu. Plus large, elle en garde le reste.
 */
function colonnesDeFour<O extends ObjectData>(objets: readonly O[], sol: number, pris: Set<O>, remplace: Map<O, O[]>) {
  for (const b of objets) {
    if (b.modele || !RANGEMENT.test(b.category) || dessous(b) - sol > 0.15 || b.height < 1.7 || b.depth < 0.45 || b.depth > 0.8) continue;
    const r = repereDe(b);
    const four = objets.find((o) => {
      if (pris.has(o) || o.modele || !/oven/i.test(o.category) || !memeEndroit(o, b) || o.height > 0.75 || o.height < 0.35 || dessous(o) - sol < 0.3 || sommet(o) > sommet(b)) return false;
      const { u, v } = dans(r, o);
      return Math.abs(u) < b.width / 2 && Math.abs(v) < b.depth / 2;
    });
    if (!four) continue;
    const modules: Module<O>[] = [{ u0: -b.width / 2, u1: b.width / 2 }];
    if (b.width <= 0.78) modules[0].quoi = four;
    else if (!tailler(modules, dans(r, four).u, 0.6, four)) continue;
    pris.add(four);
    const attributes = [`Four:${(dessous(four) - sol).toFixed(2)}`];
    remplace.set(b, modules.map((m) => (m.quoi ? { ...enModule(b, { ...m, quoi: undefined }), id: four.id, category: 'oven', modele: 'colonneFour', attributes } : enModule(b, m))));
  }
}

/** LA HOTTE QU'ON A VUE se dessine : une lame et sa cheminée, à soixante-cinq centimètres de la plaque. Sous un meuble haut, elle est dedans. */
function hotteVue<O extends ObjectData>(b: O, objets: readonly O[]): O[] {
  const h = b.hotte;
  if (!h || !enCuisine(b, objets)) return [];
  const r = repereDe(b);
  const hauts = objets.filter((o) => memeEndroit(o, b) && !o.modele && RANGEMENT.test(o.category) && dessous(o) > sommet(b) + 0.2);
  const cache = hauts.some((o) => {
    const { u, v } = dans(r, o);
    return paralleles(repereDe(o), r) && Math.abs(v) < b.depth && commun(u - o.width / 2, u + o.width / 2, h.u0, h.u1) > (h.u1 - h.u0) * 0.4;
  });
  if (cache) return [];
  const base = sommet(b) + 0.65;
  const haut = Math.max(base + 0.4, ...hauts.map(sommet));
  const [l, p, u] = [h.u1 - h.u0 > 0.74 ? 0.8 : 0.6, 0.5, (h.u0 + h.u1) / 2];
  const v = (b.depth - p) / 2;
  const t = [...b.transform];
  t[12] = r.x + r.ux * u + r.vx * v;
  t[13] = (base + haut) / 2;
  t[14] = r.z + r.uz * u + r.vz * v;
  return [{ ...sans(sansLectures(b), 'color', 'couleurs', 'teinte', 'confidence', 'attributes'), id: `${b.id}-hotte`, category: 'storage', modele: 'hotte', width: l, depth: p, height: haut - base, transform: t } as O];
}

/** Tout le relevé, pièce par pièce : les meubles bas découpés en modules, les meubles hauts à leur hauteur. */
export function rangerLaCuisine<O extends ObjectData>(objets: O[], walls: WallSeg[]): O[] {
  const sol = walls.length > 0 ? solDesMurs(walls) : Math.min(...objets.map(dessous));
  const hauts = objets.map((o) => remonter(o, objets, sol));
  const pris = new Set<O>();
  const remplace = new Map<O, O[]>();
  colonnesDeFour(hauts, sol, pris, remplace);
  const angles = anglesPartages(hauts, sol);
  for (const b of hauts) {
    if (!estUnMeubleBas(b, sol)) continue;
    const suite = rangerUnMeubleBas(b, hauts, walls, pris, angles.get(b));
    const hotte = hotteVue(b, hauts);
    if (suite || hotte.length > 0) remplace.set(b, [...(suite ?? [b]), ...hotte]);
  }
  const out = hauts.filter((o) => !pris.has(o)).flatMap((o) => remplace.get(o) ?? [o]).map(sansLectures);
  return out.length === objets.length && out.every((o, k) => o === objets[k]) ? objets : out;
}

/** Ce que les plans de travail ont montré, pour le journal du scan. */
export function bilanDesPlateaux(objets: readonly ObjectData[]): BilanDesPlateaux | undefined {
  const lus = objets.filter((o) => (o.plateau || o.hotte) && RANGEMENT.test(o.category));
  if (lus.length === 0) return undefined;
  const out: BilanDesPlateaux = { plateaux: lus.filter((b) => b.plateau).length, plaques: 0, raisons: {} };
  const hottes = lus.filter((b) => b.hotte).length;
  if (hottes > 0) out.hottes = hottes;
  for (const b of lus) {
    if (!b.plateau) continue;
    const { plaque, raison } = plaqueDuPlateau(b.plateau, b.width, b.depth, { hotte: !!b.hotte || surmonte(b, repereDe(b), objets) });
    if (plaque) out.plaques++;
    else if (raison) out.raisons[raison] = (out.raisons[raison] ?? 0) + 1;
  }
  return out;
}
