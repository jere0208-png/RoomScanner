/**
 * DES MEUBLES L'UN SUR L'AUTRE — relevé du patron (1/01/2027) : « je ne sais
 * pas quel meuble sélectionner, il y avait un meuble haut et un meuble bas ».
 * Vus de dessus, ils se cachent. Ici : qui est empilé avec qui, comment
 * chacun s'appelle, à quoi la pile ressemble de face, et jusqu'où une mesure
 * peut aller sans en traverser un autre.
 */
import type { ObjectData } from 'react-native-room-scan';
import { voisinsEcartes, type Lieu } from './cederLaPlace';
import { accorder } from './catalogue';
import { contreLeMur, lireLeMur } from './faitsDePiece';
import { glisseDessous, solDesMurs, type WallSeg } from './floorplan';
import { modeleVu, nomDuMeuble, type RoomKind } from './furniture';
import { EQUIPEMENT_DE_CUISINE, estCuisine, roomUse } from './nfc15100';
import { seGenent } from './niche';

/** Son dessous au-dessus d'un mètre dix : on passe dessous, c'est un meuble haut. */
const EN_HAUT = 1.1;
/** Posés l'un sur l'autre à ce jeu près : un scan ne tombe jamais juste. */
const JEU = 0.06;

export const basDuMeuble = (o: ObjectData, sol: number): number => o.transform[13] - o.height / 2 - sol;

const estUnRangement = (o: ObjectData) => /storage/i.test(o.category);

/** Le même endroit du sol, sans regarder la hauteur. */
export function surLaMemePlace(o: ObjectData, x: ObjectData): boolean {
  const t = [...o.transform];
  t[13] = x.transform[13];
  return seGenent({ ...o, transform: t }, x);
}

/** Lui, et ce qui est au-dessus ou au-dessous de lui. */
export const pileDuMeuble = (o: ObjectData, objets: readonly ObjectData[]): ObjectData[] =>
  objets.filter((x) => x.id === o.id || surLaMemePlace(o, x));

/** Les pièces du plan, de quoi dire si l'on est dans une cuisine. */
export type PiecesNommees = readonly { id: string; name?: string; kind?: RoomKind | null }[];

/**
 * UN RANGEMENT BAS POSÉ AU SOL D'UNE CUISINE — tranché par les superviseurs :
 * il s'appelle « Meuble bas », empilé ou non. Glissé loin du meuble haut, il
 * redevenait « Rangement » sous le doigt. Dans une cuisine ouverte, il a la
 * hauteur et la profondeur d'un plan de travail : le meuble TV garde son nom.
 */
function estMeubleBas(o: ObjectData, objets: readonly ObjectData[], sol: number, rooms: PiecesNommees): boolean {
  if (o.nom || o.modele || reconnu(o) || !estUnRangement(o) || o.height > 1.05 || basDuMeuble(o, sol) >= 0.3) return false;
  const piece = rooms.find((r) => r.id === o.roomId);
  const [name, kind] = [piece?.name ?? '', piece?.kind];
  if (roomUse(name, kind) === 'cuisine') return true;
  const equipee = objets.some((x) => x.roomId === o.roomId && EQUIPEMENT_DE_CUISINE.test(x.category));
  return estCuisine(name, kind, equipee) && o.height >= 0.7 && o.depth >= 0.45;
}

/** L'app a su dire ce que c'est (voir `deciderLesMeubles`) : ni la pièce renommée, ni la hauteur changée n'y reviennent. */
const reconnu = (o: ObjectData) => !!o.devine && o.devine !== 'rangement';

/** La nature de la pièce pour nommer ses meubles : le nom qu'on lui a donné, puis ce que le scan a vu. */
function natureDePiece(piece: PiecesNommees[number] | undefined): RoomKind | null {
  switch (roomUse(piece?.name ?? '', piece?.kind)) {
    case 'cuisine':
      return 'kitchen';
    case 'sdb':
      return 'bathroom';
    case 'wc':
      return 'wc';
    case 'chambre':
      return 'bedroom';
    case 'sejour':
      return 'living';
    default:
      return null;
  }
}

/**
 * LE NOM D'UN MEUBLE, LE SEUL — le plan, le mur de face, le PDF, « Décorer »
 * et la fiche de la pièce passent tous par ici. Chacun avait sa façon : le
 * même meuble était « Rangement » sur le plan et « Meuble haut » dans le PDF.
 * Un nom donné ou du catalogue reste ; sinon sa hauteur, sa forme, et la pièce
 * telle qu'elle s'appelle aujourd'hui.
 */
export function nomDansLaPile(o: ObjectData, objets: readonly ObjectData[], sol: number, rooms: PiecesNommees): string {
  if (estMeubleBas(o, objets, sol, rooms)) return 'Meuble bas';
  const base = basDuMeuble(o, sol);
  if (!o.nom && !o.modele && !reconnu(o) && estUnRangement(o) && base >= EN_HAUT) return 'Meuble haut';
  const nature = natureDePiece(rooms.find((r) => r.id === o.roomId));
  // L'app a douté, une fois : étiré à deux mètres, le « Rangement » ne devient pas une « Armoire ». Une cuisine et une salle d'eau gardent leurs mots.
  if (!o.nom && !o.modele && o.devine !== undefined && !reconnu(o) && estUnRangement(o) && !/kitchen|bathroom/.test(nature ?? '')) return 'Rangement';
  return nomDuMeuble({ ...o, base, ...(reconnu(o) ? {} : { devine: undefined }) }, nature);
}

/** Les mêmes meubles, chacun son nom : pour le mur de face, le PDF et la fiche de la pièce, qui ne voient pas le reste du plan. */
export const avecSonNom = (objets: readonly ObjectData[], sol: number, rooms: PiecesNommees): ObjectData[] =>
  objets.map((o) => ({ ...o, nom: nomDansLaPile(o, objets, sol, rooms) }));

/**
 * AU MUR OU AU SOL : la ligne sous le nom, dans « Quel meuble ? » — tranché par
 * les superviseurs. « 1,10 × 0,36 m » n'aidait personne à choisir. Absent là où
 * ces mots ne départagent pas deux lignes, ou seraient faux (posé sur un autre
 * meuble, suspendu au plafond) : la mesure reste.
 */
export function posesDeLaPile(pile: readonly ObjectData[], objets: readonly ObjectData[], walls: WallSeg[], rooms: PiecesNommees): Map<string, string> {
  const sol = solDesMurs(walls);
  const mots = pile.flatMap((o): [ObjectData, 'Posé' | 'Accroché'][] => {
    const bas = basDuMeuble(o, sol);
    if (bas < 0.3) return [[o, 'Posé']];
    const porte = objets.some((x) => x.id !== o.id && Math.abs(bas - basDuMeuble(x, sol) - x.height) < JEU && surLaMemePlace(o, x));
    const auMur = walls.some((w) => contreLeMur(o, lireLeMur(w, { x: o.transform[12], z: o.transform[14] })));
    return auMur && !porte ? [[o, 'Accroché']] : [];
  });
  return new Map(
    mots
      .filter(([, mot]) => mots.filter(([, m]) => m === mot).length === 1)
      .map(([o, mot]) => [o.id, `${accorder(mot, nomDansLaPile(o, objets, sol, rooms))} au ${mot === 'Posé' ? 'sol' : 'mur'}`]),
  );
}

export interface BoiteDeFace {
  id: string;
  u0: number;
  u1: number;
  y0: number;
  y1: number;
  category: string;
  /** Le modèle dessiné, au catalogue ou reconnu : de face aussi, le meuble TV a sa niche. */
  modele?: string;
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
      return { id: o.id, u0: u - demi, u1: u + demi, y0, y1: y0 + o.height, category: o.category, modele: modeleVu(o) };
    })
    .sort((a, b) => b.y1 - a.y1 || a.u0 - b.u0);
}

/**
 * LES NOMS DE LA CARTE, tous différents. Deux pareils se disent par leur
 * place, du dessus et du dessous, à gauche et à droite ; au même endroit, ou à
 * plus de deux, par leur rang dans la liste.
 */
export function nomsDeLaPile(
  pile: readonly ObjectData[],
  objets: readonly ObjectData[],
  sol: number,
  rooms: PiecesNommees,
  tour = 0,
): Map<string, string> {
  const noms = new Map(pile.map((o) => [o.id, nomDansLaPile(o, objets, sol, rooms)]));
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

/** Ceux dans lesquels ces mesures le feraient entrer : l'écran les nomme, au lieu de changer le chiffre sans un mot. */
export function quiArretent(
  o: ObjectData,
  voulu: { width?: number; depth?: number; height?: number; base?: number },
  objets: readonly ObjectData[],
  sol: number,
): ObjectData[] {
  const height = voulu.height ?? o.height;
  const t = [...o.transform];
  t[13] = sol + (voulu.base ?? basDuMeuble(o, sol)) + height / 2;
  const m = { ...o, width: voulu.width ?? o.width, depth: voulu.depth ?? o.depth, height, transform: t };
  return voisinsQuiArretent(o, objets).filter((x) => seGenent(m, x));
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
 * LA MÊME LARGEUR QUE CELUI DU DESSOUS, ou du dessus : ses deux bords sur les
 * siens, son dos où il est. Entre meubles de cuisine seulement : un four n'a
 * pas à prendre la largeur d'un placard. Les voisins lui font place, comme
 * pour une mesure tapée. `null` : c'est déjà le cas, personne en face, ou un
 * voisin ne peut pas céder.
 */
export function commeCeluiDuDessous(
  o: ObjectData,
  objets: readonly ObjectData[],
  lieu: Lieu,
): { autre: ObjectData; enBas: boolean; objet: ObjectData; voisins: ObjectData[] } | null {
  if (!estUnRangement(o)) return null;
  const sol = solDesMurs(lieu.walls);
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
  const voisins = voisinsEcartes(o, objet, objets, lieu);
  return voisins && { autre, enBas, objet, voisins };
}
