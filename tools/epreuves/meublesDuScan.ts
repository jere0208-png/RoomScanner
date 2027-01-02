/**
 * DES PIÈCES MEUBLÉES, ET LES BOÎTES QUE ROOMPLAN EN REND.
 *
 * Chaque meuble est tiré contre un mur, sans en toucher un autre ; RoomPlan le
 * rend à quelques centimètres et un degré près, parfois deux fois, parfois sous
 * deux natures. Le juge compare le plan fini à la vérité : meuble perdu, meuble
 * en trop, deux meubles l'un dans l'autre, meuble dans le mur.
 *
 * Les formes sont tirées sans regarder ce que le plan sait démêler (leçon 10).
 */
import type { ObjectData, ScanResult } from 'react-native-room-scan';
import { mursDe, type Coin } from './retoursDeRoomPlan';
import type { hasard } from './scenesDuScan';

type Hasard = ReturnType<typeof hasard>;

export interface Vrai {
  quoi: string;
  category: string;
  x: number;
  z: number;
  /** Son cap (radians) : sa largeur suit (cos, sin). */
  cap: number;
  width: number;
  depth: number;
  height: number;
  /** Son dessous, du sol (m). */
  base: number;
  attributes?: string[];
}
export interface PieceMeublee {
  releve: ScanResult;
  vrais: Vrai[];
  taille: Coin;
}

type Etage = [category: string, w: [number, number], d: [number, number], h: [number, number], base: number, attributes?: string[]];
/** Une place au sol, et ce qui s'y empile : le premier dessous. */
type Pile = Etage[];

const SIMPLES: Record<string, Pile> = {
  lit: [['bed', [0.9, 1.6], [1.9, 2.05], [0.45, 1], 0]],
  canape: [['sofa', [1.5, 2.4], [0.85, 1], [0.75, 0.95], 0, ['SofaType:rectangular']]],
  commode: [['storage', [0.8, 1.4], [0.4, 0.5], [0.75, 0.95], 0, ['StorageType:cabinet']]],
  armoire: [['storage', [1, 2], [0.55, 0.65], [1.9, 2.3], 0, ['StorageType:cabinet']]],
  bibliotheque: [['storage', [0.6, 1.2], [0.28, 0.4], [1.6, 2.1], 0, ['StorageType:shelf']]],
  bureau: [['table', [1, 1.5], [0.6, 0.75], [0.72, 0.76], 0]],
  lavelinge: [['washerDryer', [0.58, 0.62], [0.55, 0.64], [0.84, 0.88], 0]],
  frigo: [['refrigerator', [0.58, 0.75], [0.6, 0.7], [1.5, 2], 0]],
};
/** Vraiment l'un au-dessus de l'autre. */
export const EMPILES: Record<string, Pile> = {
  'lits superposés': [['bed', [0.95, 1], [1.95, 2.05], [0.45, 0.6], 0], ['bed', [0.95, 1], [1.95, 2.05], [0.3, 0.45], 1.35]],
  'lave-linge et sèche-linge': [['washerDryer', [0.6, 0.6], [0.58, 0.62], [0.84, 0.86], 0], ['washerDryer', [0.6, 0.6], [0.58, 0.62], [0.84, 0.86], 0.88]],
  'buffet et vitrine': [['storage', [1, 1.5], [0.42, 0.5], [0.8, 0.9], 0, ['StorageType:cabinet']], ['storage', [1, 1.5], [0.35, 0.42], [0.7, 1], 1.1, ['StorageType:cabinet']]],
  'commode et étagère': [['storage', [0.8, 1.2], [0.4, 0.45], [0.75, 0.9], 0, ['StorageType:cabinet']], ['storage', [0.8, 1.2], [0.25, 0.35], [0.3, 0.6], 1.5, ['StorageType:shelf']]],
  'deux étagères au mur': [['storage', [0.8, 1.2], [0.22, 0.3], [0.3, 0.35], 1, ['StorageType:shelf']], ['storage', [0.8, 1.2], [0.22, 0.3], [0.3, 0.35], 1.7, ['StorageType:shelf']]],
  'bureau et étagère': [['table', [1, 1.5], [0.6, 0.7], [0.74, 0.74], 0], ['storage', [0.8, 1.4], [0.25, 0.35], [0.3, 0.7], 1.3, ['StorageType:shelf']]],
  'meuble et télévision': [['storage', [1.2, 1.8], [0.4, 0.45], [0.45, 0.55], 0, ['StorageType:cabinet']], ['television', [1, 1.3], [0.06, 0.1], [0.6, 0.75], 0.65]],
};
/** Le même meuble, rendu sous deux boîtes. */
export const DEFAUTS = {
  rien: null,
  /** À peu près la même boîte, décalée par la dérive. */
  'vu deux fois': { category: null, echelle: [0.8, 1.15], glisse: [0.05, 0.25] },
  /** Il n'en a revu qu'un bout. */
  'un bout revu': { category: null, echelle: [0.4, 0.7], glisse: [0, 0.3] },
  /** Deux natures pour le même. */
  'deux natures': { category: { bed: 'sofa', sofa: 'bed', storage: 'refrigerator', refrigerator: 'storage', table: 'storage', washerDryer: 'storage' } as Record<string, string>, echelle: [0.8, 1.1], glisse: [0, 0.12] },
} as const;
export type Defaut = keyof typeof DEFAUTS;

const dans = (h: Hasard, [a, b]: readonly [number, number]) => a + h.nu() * (b - a);
const boite = (v: Vrai, h: Hasard, id: string, bruit: number): ObjectData => {
  const cap = v.cap + h.bruit((Math.PI / 180) * (bruit > 0 ? 1 : 0));
  const [c, s] = [Math.cos(cap), Math.sin(cap)];
  const n = () => h.bruit(bruit);
  const height = v.height + n() / 2;
  return {
    id, category: v.category, confidence: 'medium', width: v.width + n(), depth: v.depth + n(), height,
    ...(v.attributes ? { attributes: v.attributes } : {}),
    transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, v.x + n(), -1.25 + v.base + height / 2 + n() / 2, v.z + n(), 1],
  } as unknown as ObjectData;
};

/** Une pièce : trois à cinq places le long des murs, dont `pile`, et un de ses meubles rendu avec `defaut`. */
export function pieceMeublee(h: Hasard, pile: Pile | null, defaut: Defaut = 'rien', bruit = 0.02): PieceMeublee {
  const taille: Coin = [dans(h, [3.4, 5.2]), dans(h, [3, 4.4])];
  const [L, l] = taille;
  const vrais: Vrai[] = [];
  const places: { mur: number; de: number; a: number; fond: number }[] = [];
  const noms = Object.keys(SIMPLES).sort(() => h.nu() - 0.5).slice(0, 3 + Math.floor(h.nu() * 2));
  for (const [nom, p] of [...(pile ? [['pile', pile] as const] : []), ...noms.map((n) => [n, SIMPLES[n]] as const)]) {
    for (let essai = 0; essai < 60; essai++) {
      const mur = Math.floor(h.nu() * 4);
      const long = mur % 2 === 0 ? L : l;
      const w0 = dans(h, p[0][1]);
      const etages = p.map(([category, w, d, he, base, attributes], k) => ({ category, width: k === 0 ? w0 : Math.min(w0 + 0.05, dans(h, w)), depth: dans(h, d), height: dans(h, he), base, attributes }));
      const fond = Math.max(...etages.map((e) => e.depth));
      const large = Math.max(...etages.map((e) => e.width));
      if (large > long - 0.1) continue;
      const u = large / 2 + 0.05 + h.nu() * (long - large - 0.1);
      const [de, a] = [u - large / 2, u + large / 2];
      // À 15 cm des voisins du même mur, et hors de l'angle où avance un meuble du mur d'à côté.
      const gene = places.some((q) => {
        if (q.mur === mur) return a + 0.15 > q.de && de - 0.15 < q.a;
        if ((q.mur + 2) % 4 === mur) return q.fond + fond + 0.3 > (mur % 2 === 0 ? l : L);
        const suivant = (mur + 1) % 4 === q.mur;
        const longQ = q.mur % 2 === 0 ? L : l;
        return suivant ? a > long - q.fond - 0.1 && q.de < fond + 0.1 : de < q.fond + 0.1 && q.a > longQ - fond - 0.1;
      });
      if (gene) continue;
      places.push({ mur, de, a, fond });
      const cap = (mur * Math.PI) / 2;
      const [ux, uz] = [Math.cos(cap), Math.sin(cap)];
      const o = [[0, 0], [L, 0], [L, l], [0, l]][mur];
      for (const e of etages) {
        const v = e.depth / 2 + 0.01;
        vrais.push({ ...e, quoi: nom, cap, x: o[0] + ux * u - uz * v, z: o[1] + uz * u + ux * v });
      }
      break;
    }
  }
  const objects = vrais.map((v, k) => boite(v, h, `M${k}`, bruit));
  const d = DEFAUTS[defaut];
  if (d) {
    // Jamais un étage d'une pile : on ne saurait plus lequel a été vu deux fois.
    const candidats = vrais.filter((v) => v.quoi !== 'pile' && (!d.category || d.category[v.category]));
    const v = candidats[Math.floor(h.nu() * candidats.length)];
    if (v) {
      const [kw, kd, kh] = [dans(h, d.echelle), Math.min(1, dans(h, d.echelle) + 0.15), dans(h, d.echelle)];
      const g = dans(h, d.glisse) * (h.nu() < 0.5 ? -1 : 1);
      const [ux, uz] = [Math.cos(v.cap), Math.sin(v.cap)];
      const fond = (v.depth * (1 - kd)) / 2;
      objects.push(boite({
        ...v, category: d.category ? d.category[v.category] : v.category, width: v.width * kw, depth: v.depth * kd, height: v.height * kh,
        x: v.x + ux * g + uz * fond, z: v.z + uz * g - ux * fond, attributes: d.category ? undefined : v.attributes,
      }, h, 'DOUBLE', bruit));
    }
  }
  const melange = objects.map((o) => [h.nu(), o] as const).sort((p, q) => p[0] - q[0]).map(([, o]) => o);
  return { releve: { modelPath: '', passages: 1, surfaces: mursDe([[0, 0], [L, 0], [L, l], [0, l]], h, 0.007), objects: melange } as unknown as ScanResult, vrais, taille };
}

/** De combien deux boîtes se pénètrent, au plus court de leurs cinq axes (m) ; rien : elles ne se touchent pas. */
export function penetration(a: ObjectData, b: ObjectData): number {
  const haut = Math.min(a.transform[13] + a.height / 2, b.transform[13] + b.height / 2) - Math.max(a.transform[13] - a.height / 2, b.transform[13] - b.height / 2);
  let mini = haut;
  for (const o of [a, b]) {
    for (const k of [0, 8]) {
      const n = Math.hypot(o.transform[k], o.transform[k + 2]) || 1;
      const [x, z] = [o.transform[k] / n, o.transform[k + 2] / n];
      const demi = (e: ObjectData) => (Math.abs(e.transform[0] * x + e.transform[2] * z) * e.width + Math.abs(e.transform[8] * x + e.transform[10] * z) * e.depth) / 2;
      mini = Math.min(mini, demi(a) + demi(b) - Math.abs((a.transform[12] - b.transform[12]) * x + (a.transform[14] - b.transform[14]) * z));
    }
  }
  return Math.max(0, mini);
}

export interface Jugement {
  /** Meubles vrais que le plan n'a plus, à 30 cm près et à leur hauteur. */
  perdus: string[];
  enTrop: string[];
  /** L'un dans l'autre, de plus de 6 cm en tout sens. */
  emmeles: string[];
  /** Plus de 12 cm dehors. */
  dansLeMur: string[];
}
export function jugerLesMeubles({ vrais, taille: [L, l] }: PieceMeublee, plan: readonly ObjectData[], sol: number): Jugement {
  const pris = new Set<ObjectData>();
  const perdus: string[] = [];
  for (const v of vrais) {
    const le = plan
      .filter((o) => !pris.has(o) && Math.hypot(o.transform[12] - v.x, o.transform[14] - v.z) < 0.3 && Math.abs(o.transform[13] - o.height / 2 - sol - v.base) < 0.3 && Math.abs(o.width - v.width) < 0.25 + 0.15 * v.width)
      .sort((p, q) => Number(q.category === v.category) - Number(p.category === v.category))[0];
    if (le) pris.add(le);
    else perdus.push(`${v.quoi}:${v.category}`);
  }
  const emmeles: string[] = [];
  plan.forEach((a, i) => plan.forEach((b, j) => { if (i < j && penetration(a, b) > 0.06) emmeles.push(`${a.id}/${b.id}`); }));
  const dehors = (o: ObjectData) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].some(([p, q]) => {
    const x = o.transform[12] + (o.transform[0] * o.width * p + o.transform[8] * o.depth * q) / 2;
    const z = o.transform[14] + (o.transform[2] * o.width * p + o.transform[10] * o.depth * q) / 2;
    return x < -0.12 || z < -0.12 || x > L + 0.12 || z > l + 0.12;
  });
  return { perdus, enTrop: plan.filter((o) => !pris.has(o)).map((o) => `${o.id}:${o.category}`), emmeles, dansLeMur: plan.filter(dehors).map((o) => o.id) };
}
