/**
 * DES MEUBLES L'UN SUR L'AUTRE — relevé du patron (1/01/2027) : « je ne sais
 * pas quel meuble sélectionner, il y avait un meuble haut et un meuble bas ».
 * Vus de dessus, ils se cachent. Ici : qui est empilé avec qui, comment
 * chacun s'appelle, à quoi la pile ressemble de face, et jusqu'où une mesure
 * peut aller sans en traverser un autre.
 */
import type { ObjectData } from 'react-native-room-scan';
import { facesDesMurs, glisseDessous, solDesMurs, type WallSeg } from './floorplan';
import { nomDuMeuble } from './furniture';
import { seGenent } from './niche';
import { poserLibre } from './poser';

/** Son dessous au-dessus d'un mètre dix : on passe dessous, c'est un meuble haut. */
const EN_HAUT = 1.1;
/** Posés l'un sur l'autre à ce jeu près : un scan ne tombe jamais juste. */
const JEU = 0.06;

export const basDuMeuble = (o: ObjectData, sol: number): number => o.transform[13] - o.height / 2 - sol;

const estUnRangement = (o: ObjectData) => /storage/i.test(o.category);

/** Le même endroit du sol, sans regarder la hauteur. */
function surLaMemePlace(o: ObjectData, x: ObjectData): boolean {
  const t = [...o.transform];
  t[13] = x.transform[13];
  return seGenent({ ...o, transform: t }, x);
}

/** Lui, et ce qui est au-dessus ou au-dessous de lui. */
export const pileDuMeuble = (o: ObjectData, objets: readonly ObjectData[]): ObjectData[] =>
  objets.filter((x) => x.id === o.id || surLaMemePlace(o, x));

/**
 * SON NOM DANS LA PILE. Le scan appelle « Rangement » le meuble haut comme le
 * meuble bas : sa hauteur les distingue. Un nom donné ou du catalogue reste,
 * et un rangement seul garde le sien.
 */
export function nomDansLaPile(o: ObjectData, objets: readonly ObjectData[], sol: number): string {
  if (o.nom || o.modele || !estUnRangement(o) || pileDuMeuble(o, objets).length < 2) return nomDuMeuble(o);
  const bas = basDuMeuble(o, sol);
  if (bas >= EN_HAUT) return 'Meuble haut';
  return bas < 0.3 && o.height <= 1.05 ? 'Meuble bas' : nomDuMeuble(o);
}

export interface BoiteDeFace {
  id: string;
  u0: number;
  u1: number;
  y0: number;
  y1: number;
  category: string;
}

/**
 * LA PILE VUE DE FACE, le plus haut d'abord. Sa gauche est celle du PLAN, pas
 * celle de qui se tient devant : on choisit en regardant le plan. `tour` : de
 * combien le plan est tourné à l'écran.
 */
export function faceDeLaPile(pile: readonly ObjectData[], sol: number, tour = 0): BoiteDeFace[] {
  if (pile.length === 0) return [];
  const grand = pile.reduce((a, b) => (b.width * b.depth > a.width * a.depth ? b : a));
  const cap = Math.atan2(grand.transform[2], grand.transform[0]);
  const sens = Math.cos(cap + tour) < -1e-6 ? -1 : 1;
  const [ax, az] = [sens * Math.cos(cap), sens * Math.sin(cap)];
  return pile
    .map((o) => {
      const c = Math.atan2(o.transform[2], o.transform[0]) - cap;
      const demi = (Math.abs(Math.cos(c)) * o.width + Math.abs(Math.sin(c)) * o.depth) / 2;
      const u = o.transform[12] * ax + o.transform[14] * az;
      const y0 = basDuMeuble(o, sol);
      return { id: o.id, u0: u - demi, u1: u + demi, y0, y1: y0 + o.height, category: o.category };
    })
    .sort((a, b) => b.y1 - a.y1 || a.u0 - b.u0);
}

/**
 * LES NOMS DE LA CARTE, tous différents. Deux pareils se disent par leur
 * place, du dessus et du dessous, à gauche et à droite ; au même endroit, ou à
 * plus de deux, par leur rang dans la liste.
 */
export function nomsDeLaPile(pile: readonly ObjectData[], objets: readonly ObjectData[], sol: number, tour = 0): Map<string, string> {
  const noms = new Map(pile.map((o) => [o.id, nomDansLaPile(o, objets, sol)]));
  const face = faceDeLaPile(pile, sol, tour);
  for (const nom of new Set(noms.values())) {
    const pareils = face.filter((b) => noms.get(b.id) === nom);
    if (pareils.length < 2) continue;
    const [a, b] = pareils;
    const ecart = a.u0 + a.u1 - b.u0 - b.u1;
    const dits =
      pareils.length > 2
        ? null
        : a.y0 >= b.y1 - JEU
          ? ['du dessus', 'du dessous']
          : Math.abs(ecart) > 0.1
            ? ecart < 0 ? ['à gauche', 'à droite'] : ['à droite', 'à gauche']
            : null;
    pareils.forEach((x, i) => noms.set(x.id, `${nom} ${dits ? dits[i] : i + 1}`));
  }
  return noms;
}

/**
 * CEUX QUI L'ARRÊTENT. Ce qui se traversait déjà n'arrête rien : un scan pose
 * l'évier dans son meuble, ou un lave-linge qui mord sur son voisin, et c'est
 * par ses mesures qu'on le répare. Les chaises sous une table non plus.
 */
export const voisinsQuiArretent = (o: ObjectData, objets: readonly ObjectData[]): ObjectData[] =>
  objets.filter(
    (x) =>
      x.id !== o.id &&
      !seGenent(o, x) &&
      !(x.category === 'chair' && glisseDessous(x, o)) &&
      !(o.category === 'chair' && glisseDessous(o, x)),
  );

/** Celui dans lequel ces mesures le feraient entrer : l'écran le nomme, au lieu de changer le chiffre sans un mot. */
export function quiArrete(
  o: ObjectData,
  voulu: { width?: number; depth?: number; height?: number; base?: number },
  objets: readonly ObjectData[],
  sol: number,
): ObjectData | null {
  const height = voulu.height ?? o.height;
  const t = [...o.transform];
  t[13] = sol + (voulu.base ?? basDuMeuble(o, sol)) + height / 2;
  const m = { ...o, width: voulu.width ?? o.width, depth: voulu.depth ?? o.depth, height, transform: t };
  return voisinsQuiArretent(o, objets).find((x) => seGenent(m, x)) ?? null;
}

/**
 * SA HAUTEUR ET SA POSE, entre celui du dessous et celui du dessus. Au doigt,
 * le lâcher l'écarte déjà (`rangerMeuble`) ; taper 1,20 m de haut sous un
 * meuble haut posé à 1,10 le faisait entrer dedans. Celle qu'on règle se
 * borne, l'autre meuble ne bouge pas. `null` : il n'y a pas la place.
 */
export function hauteurEntreVoisins(
  o: ObjectData,
  height: number,
  base: number,
  poseReglee: boolean,
  objets: readonly ObjectData[],
  sol: number,
): { height: number; base: number } | null {
  const bas = basDuMeuble(o, sol);
  let plancher = -Infinity;
  let plafond = Infinity;
  for (const x of voisinsQuiArretent(o, objets)) {
    if (!surLaMemePlace(o, x)) continue;
    const b = basDuMeuble(x, sol);
    if (b >= bas + o.height - JEU) plafond = Math.min(plafond, b);
    else if (b + x.height <= bas + JEU) plancher = Math.max(plancher, b + x.height);
  }
  const pose = poseReglee ? Math.max(plancher, Math.min(base, plafond - height)) : base;
  const h = Math.min(height, plafond - pose);
  return h > 0.05 ? { height: h, base: pose } : null;
}

/**
 * SA LARGEUR ET SA PROFONDEUR, entre ses voisins et ses murs. Il garde la
 * mesure tapée et grandit du côté libre ; serré des deux côtés, il prend toute
 * la place et pas plus.
 */
export function cotesEntreVoisins(
  o: ObjectData,
  width: number,
  depth: number,
  objets: readonly ObjectData[],
  walls: WallSeg[],
): ObjectData {
  const cap = Math.atan2(o.transform[2], o.transform[0]);
  const [cos, sin] = [Math.cos(cap), Math.sin(cap)];
  const faces = facesDesMurs(walls);
  const voisins = voisinsQuiArretent(o, objets);
  const horsDesMurs = (m: ObjectData) =>
    poserLibre({ x: m.transform[12], z: m.transform[14] }, { width: m.width, depth: m.depth, yaw: cap }, walls, faces).valide;
  const tenait = horsDesMurs(o);
  const libre = (m: ObjectData) => !voisins.some((x) => seGenent(m, x)) && (!tenait || horsDesMurs(m));
  const parts = [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1, -1];
  // Le long de sa largeur et de sa profondeur, du plus petit écart au plus grand.
  const ecarts = parts
    .flatMap((a) => parts.map((b) => [a, b]))
    .sort((p, q) => Math.abs(p[0]) + Math.abs(p[1]) - Math.abs(q[0]) - Math.abs(q[1]));
  const essayer = (k: number): ObjectData | null => {
    const w = o.width + (width - o.width) * k;
    const d = o.depth + (depth - o.depth) * k;
    for (const [a, b] of ecarts) {
      const u = (a * (w - o.width)) / 2;
      const v = (b * (d - o.depth)) / 2;
      const t = [...o.transform];
      t[12] += u * cos - v * sin;
      t[14] += u * sin + v * cos;
      const m = { ...o, width: w, depth: d, baseWidth: w, baseDepth: d, transform: t };
      if (libre(m)) return m;
    }
    return null;
  };
  let mieux = essayer(1);
  if (mieux) return mieux;
  mieux = o;
  for (let bon = 0, pas = 0.5; pas > 0.001; pas /= 2) {
    const m = essayer(bon + pas);
    if (!m) continue;
    bon += pas;
    mieux = m;
  }
  return mieux;
}

/**
 * LA MÊME LARGEUR QUE CELUI DU DESSOUS, ou du dessus : ses deux bords sur les
 * siens, son dos où il est. Entre meubles de cuisine seulement : un four n'a
 * pas à prendre la largeur d'un placard. `null` : c'est déjà le cas, personne
 * en face, ou un voisin empêche.
 */
export function commeCeluiDuDessous(
  o: ObjectData,
  objets: readonly ObjectData[],
  walls: WallSeg[],
): { autre: ObjectData; enBas: boolean; objet: ObjectData } | null {
  if (!estUnRangement(o)) return null;
  const sol = solDesMurs(walls);
  const enBas = basDuMeuble(o, sol) >= EN_HAUT;
  const cap = Math.atan2(o.transform[2], o.transform[0]);
  const [cos, sin] = [Math.cos(cap), Math.sin(cap)];
  const loin = (x: ObjectData) => (x.transform[12] - o.transform[12]) * cos + (x.transform[14] - o.transform[14]) * sin;
  const autre = pileDuMeuble(o, objets)
    .filter(
      (x) =>
        x.id !== o.id &&
        /storage|sink|stove/i.test(x.category) &&
        !seGenent(o, x) &&
        basDuMeuble(x, sol) >= EN_HAUT !== enBas &&
        Math.abs(Math.sin(Math.atan2(x.transform[2], x.transform[0]) - cap)) < 0.1,
    )
    .sort((a, b) => Math.abs(loin(a)) - Math.abs(loin(b)))[0];
  if (!autre) return null;
  const u = loin(autre);
  if (Math.abs(u) < 0.01 && Math.abs(autre.width - o.width) < 0.01) return null;
  const t = [...o.transform];
  t[12] += u * cos;
  t[14] += u * sin;
  const objet = { ...o, width: autre.width, baseWidth: autre.width, transform: t };
  return voisinsQuiArretent(o, objets).some((x) => seGenent(objet, x)) ? null : { autre, enBas, objet };
}
