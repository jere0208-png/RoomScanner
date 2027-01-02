/**
 * CE QU'UN MUR PEUT PORTER, À CET ENDROIT — et pas un centimètre de promis en trop.
 *
 * Relevé du patron (01/01/2027) : une porte à galandage posée sur un WC neuf
 * « beaucoup trop fine », et « impossible de modifier sa largeur ». Elle était
 * née à 39 cm sur un morceau de mur de 43 ; à 83 demandés elle en prenait 41, à
 * 93 elle RÉTRÉCISSAIT à 36. Sans un mot.
 *
 * Une seule réponse pour la pose, la feuille des mesures, son aperçu, et le
 * magasin : le vide entre deux vrais murs et deux menuiseries voisines.
 */
import {
  butees,
  bordDepuisCoin,
  coteDuPanneau,
  estGardeCorps,
  murDeLOuverture,
  murDroitDe,
  murPorteurDe,
  niveauDe,
  normaleVersLaPiece,
  epaisseurDe,
  ouvertureCotee,
  piecesSansNom,
  pointOnSeg,
  positionOuverture,
  roomOf,
  segLength,
  type PieceSansNom,
  type Pt,
  type ReglageDOuverture,
  type RoomShape,
  type SaisieOuverture,
  type WallSeg,
} from './floorplan';
import { aDeuxVantaux, champsDuModele, estRond, ficheDe, glisse, libreAutour, logementQuiManque, logisDuMur, PART_RANGEE, type CleModele } from './modelesOuvertures';
import { pointInPolygon } from './appearance';

/** Sous cette largeur, on n'y passe pas : aucune porte ne naît plus étroite (m). */
export const PASSAGE_MIN = 0.63;
/** Entre deux menuiseries voisines (m). */
const ENTRE_VOISINES = 0.02;
/** Du mur qu'on aime garder à l'angle, quand il y en a (m). */
const TABLEAU = 0.1;
const EPS = 1e-6;

/** Au centimètre du dessous : la feuille, la phrase et le plan disent le même nombre. */
const auCentimetre = (m: number): number => Math.floor(m * 100 + 1e-4) / 100;

/** Le plus étroit qu'un modèle puisse naître : une fenêtre garde au moins la moitié de sa largeur, entre 40 et 80 cm. */
export const largeurMin = (f: { type: WallSeg['type']; largeur?: number }): number =>
  f.type === 'window' ? Math.min(0.8, Math.max(0.4, (f.largeur ?? 0) / 2)) : PASSAGE_MIN;

const unite = (w: WallSeg): Pt => {
  const L = segLength(w) || 1;
  return { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
};
const abscisse = (mur: WallSeg) => {
  const u = unite(mur);
  return (p: Pt) => (p.x - mur.a.x) * u.x + (p.z - mur.a.z) * u.z;
};
const milieuDe = (o: WallSeg): Pt => ({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 });

/** Les vides d'un mur droit, entre ses vrais murs en travers et ses menuiseries. */
export function videsDuMur(mur: WallSeg, walls: WallSeg[], openings: WallSeg[], sauf?: string): [number, number][] {
  const L = segLength(mur);
  const t = abscisse(mur);
  const u = unite(mur);
  const ecart = (p: Pt) => Math.abs((p.x - mur.a.x) * u.z - (p.z - mur.a.z) * u.x);
  const pris = butees(mur, walls).map((x): [number, number] => [x.de, x.a]);
  for (const o of openings) {
    if (o.id === sauf || niveauDe(o) !== niveauDe(mur) || ecart(o.a) > 0.2 || ecart(o.b) > 0.2) continue;
    pris.push([Math.min(t(o.a), t(o.b)) - ENTRE_VOISINES, Math.max(t(o.a), t(o.b)) + ENTRE_VOISINES]);
  }
  pris.sort((x, y) => x[0] - y[0]);
  const vides: [number, number][] = [];
  let debut = 0;
  for (const [de, a] of [...pris, [L, L] as [number, number]]) {
    if (Math.min(de, L) - debut > 0.05) vides.push([debut, Math.min(de, L)]);
    debut = Math.max(debut, a);
  }
  return vides;
}

export interface PlaceDeLOuverture {
  /** Le mur droit qui la porte, tous ses morceaux bout à bout (voir `murDroitDe`). */
  mur: WallSeg;
  /** Le vide où elle se tient, en mètres depuis `mur.a`. */
  de: number;
  a: number;
  /** Sa largeur la plus grande ici (m). */
  largeurMax: number;
}

/** Jusqu'où une ouverture posée peut s'élargir. `null` : aucun mur ne la porte. */
export function placeDeLOuverture(o: WallSeg, walls: WallSeg[], openings: WallSeg[]): PlaceDeLOuverture | null {
  const murs = walls.filter((w) => w.type === 'wall' && niveauDe(w) === niveauDe(o));
  const porteur = murDeLOuverture(o, murs);
  if (!porteur) return null;
  const mur = murDroitDe(porteur, murs);
  const t = abscisse(mur);
  const [t0, t1] = [Math.min(t(o.a), t(o.b)), Math.max(t(o.a), t(o.b))];
  const c = (t0 + t1) / 2;
  const vide = videsDuMur(mur, murs, openings, o.id).find(([de, a]) => c > de && c < a) ?? [t0, t1];
  // Le scan l'a vue là : l'épaisseur qu'on suppose à un mur d'angle ne la rétrécit pas.
  const [de, a] = [Math.min(vide[0], t0), Math.max(vide[1], t1)];
  return { mur, de, a, largeurMax: Math.max(auCentimetre(a - de), t1 - t0) };
}

/** Jusqu'où son haut peut monter, le bas en place (m). */
export function hauteurMaxDe(o: WallSeg, walls: WallSeg[]): number {
  const { sol, hauteur } = murPorteurDe(o, walls.filter((w) => niveauDe(w) === niveauDe(o)));
  return Math.max(0.2, hauteur - (o.yCenter - o.height / 2 - sol));
}

/**
 * LES LARGEURS QU'ON PROPOSE SONT CELLES QU'ON PEUT DONNER. Celles du commerce
 * qui tiennent ici, et la plus grande quand le mur en écarte.
 */
export function largeursPossibles(choix: number[], max: number): number[] {
  const tiennent = choix.filter((v) => v <= max + EPS);
  if (tiennent.length === choix.length || max < 0.2 || tiennent.some((v) => Math.abs(v - max) < 0.015)) return tiennent;
  return [...tiennent.slice(-3), auCentimetre(max)];
}

const cm = (m: number): string => `${Math.floor(m * 100 + 0.05)} cm`;

/** « 79 cm au plus sur ce mur. » — quand on a demandé davantage. */
export function motDuMaximum(demande: number, max: number, quoi: 'largeur' | 'hauteur' = 'largeur'): string | null {
  if (demande <= max + 0.0051) return null;
  return quoi === 'largeur' ? `${cm(max)} au plus sur ce mur.` : `${cm(max)} de haut au plus, sous ce plafond.`;
}

export interface LargeurProposee {
  v: number;
  /** La plus grande qui tient ici : en tête, quand une autre ne tient pas. */
  max?: true;
  /** Elle ne tient pas : pourquoi, à dire quand on la touche. */
  trop?: string;
}

/**
 * LA PLUS GRANDE QUI TIENT, EN TÊTE, et celles du commerce derrière — vote 62 :
 * le mot disait combien il manquait, puis « Largeur » proposait 73, 83, 93 sans
 * dire lesquelles ne tenaient pas. Ce qui glisse compte aussi le mur où se ranger.
 */
export function largeursProposees(o: WallSeg, walls: WallSeg[], openings: WallSeg[], courantes: number[], rooms: Pieces = []): LargeurProposee[] {
  const mur = largeurMaxDe(o, walls, openings);
  const range = glisse(o) ? largeurQuiSeRange(o, walls, openings, rooms, mur) : mur;
  const max = auCentimetre(range);
  if (max < 0.2 || courantes.every((v) => v <= range + EPS)) return courantes.map((v) => ({ v }));
  return [
    { v: max, max: true },
    ...courantes
      .filter((v) => Math.abs(v - max) > 0.005)
      .map((v) => (v <= range + EPS ? { v } : { v, trop: v <= mur + EPS ? `À ${cm(v)}, elle n’a plus de mur où se ranger : ${cm(max)} au plus.` : `${cm(v)} ne tient pas : ${motDuMaximum(Infinity, max)}` })),
  ];
}

/** La plus large qui ait encore de quoi se ranger, quitte à changer de côté ou de place ; celle du mur quand il n'y en a aucune. */
function largeurQuiSeRange(o: WallSeg, walls: WallSeg[], openings: WallSeg[], rooms: Pieces, mur: number): number {
  const place = placeDeLOuverture(o, walls, openings);
  if (!place) return mur;
  const largeurs = [mur];
  for (let l = auCentimetre(mur); l >= PASSAGE_MIN - EPS; l -= 0.01) largeurs.push(l);
  const plus = rangerLaPorte({ ...o, ...elargie(o, place, mur) }, walls, openings, rooms, { largeurs })?.largeur;
  if (plus === undefined) return mur;
  // Demandée, elle part de son axe à elle : la cote promise doit s'y retrouver.
  const tient = (l: number) => !!rangerLaPorte({ ...o, ...elargie(o, place, l) }, walls, openings, rooms, { largeurs: [l] });
  for (const l of [plus, ...largeurs.filter((x) => x < plus - EPS).slice(0, 5)]) if (tient(l)) return l;
  return plus;
}

// ------------------------------------------------- ce qui glisse se range

type Pieces = readonly (RoomShape & { wallIds?: string[] })[];
/** La face où court un panneau en applique ; `null` dans le mur, ou quand on ne sait pas. */
const faceDuPanneau = (o: WallSeg, parts: readonly PieceSansNom[]): Pt | null => (o.modele === 'coulissante' && parts.length > 0 ? coteDuPanneau(o, parts) : null);
const partsDe = (murs: WallSeg[], rooms: Pieces): readonly PieceSansNom[] => (rooms.length > 0 ? piecesSansNom(murs, [...rooms]) : []);

/** Les passages du commerce, du plus large au plus étroit (m) : un caisson ne se coupe pas. */
const PASSAGES = [0.93, 0.83, 0.73, 0.63];
const PASSAGES_DOUBLES = [1.86, 1.66, 1.46];

/** Se range-t-elle, centrée `dc` plus loin sur son trait et large de `l` ? 2 : chez elle ; 1 : derrière une cloison qui bute ; 0 : non. */
function rangeur(x: WallSeg, murs: WallSeg[], openings: WallSeg[], face: Pt | null): (dc: number, l: number) => { a: 0 | 1 | 2; b: 0 | 1 | 2 } {
  const avec = logisDuMur(x, murs, openings, { face });
  const sans = x.modele === 'galandage' ? logisDuMur(x, murs, openings, { face, franchir: false }) : avec;
  const L = segLength(x);
  return (dc, l) => {
    const [t0, t1] = [L / 2 + dc - l / 2, L / 2 + dc + l / 2];
    const deux = aDeuxVantaux({ ...x, b: { x: x.a.x + l, z: x.a.z } });
    const faut = (deux ? l / 2 : l) * PART_RANGEE - 1e-6;
    const [pres, loin] = [libreAutour(sans, t0, t1), libreAutour(avec, t0, t1)];
    const rang = (k: 'a' | 'b'): 0 | 1 | 2 => (pres[k] >= faut ? 2 : loin[k] >= faut ? 1 : 0);
    const [a, b] = [rang('a'), rang('b')];
    const tous = Math.min(a, b) as 0 | 1 | 2;
    return deux ? { a: tous, b: tous } : { a, b };
  };
}

export interface Rangement {
  a: Pt;
  b: Pt;
  largeur: number;
  pivot?: 'a' | 'b';
  versExterieur?: boolean;
  /** Ce qu'il a fallu changer pour qu'elle se range ; vide, elle y était déjà bien. */
  change: ReglageDOuverture[];
}

/**
 * OÙ UNE PORTE QUI GLISSE SE RANGE VRAIMENT — relevé du patron (02/01/2027) :
 * l'app disait « il n'y en a pas » quand, de l'autre côté, elle tenait.
 *
 * Dans l'ordre : l'autre côté (ou l'autre face du mur, en applique), puis plus
 * loin sur le même mur, puis derrière la cloison qui bute, puis la largeur du
 * commerce juste en dessous. Ce que la personne a réglé (`regles`) ne cède
 * qu'en dernier, et `change` le dit. `null` : rien n'est possible ici.
 */
export function rangerLaPorte(
  o: WallSeg,
  walls: WallSeg[],
  openings: WallSeg[],
  rooms: Pieces = [],
  /** `largeurs` : celles à essayer, de la plus grande à la plus petite ; la première qui se range est la bonne. */
  { bornes, largeurFixe = false, largeurs: essayees }: { bornes?: [Pt, Pt]; largeurFixe?: boolean; largeurs?: number[] } = {},
): Rangement | null {
  const l0 = segLength(o);
  if (!glisse(o)) return { a: o.a, b: o.b, largeur: l0, change: [] };
  const murs = walls.filter((w) => w.type === 'wall' && niveauDe(w) === niveauDe(o) && !estGardeCorps(w));
  const place = placeDeLOuverture(o, murs, openings);
  if (!place || l0 < 1e-6) return null;
  const parts = partsDe(murs, rooms);
  const t = abscisse(place.mur);
  const sens = t(o.b) >= t(o.a) ? 1 : -1;
  const c0 = t(milieuDe(o));
  let [de, a] = [place.de, place.a];
  if (bornes) [de, a] = [Math.max(de, Math.min(t(bornes[0]), t(bornes[1]))), Math.min(a, Math.max(t(bornes[0]), t(bornes[1])))];
  const tenu = new Set(o.regles);
  const largeurs = essayees ?? [l0, ...(largeurFixe ? [] : [...(aDeuxVantaux(o) ? PASSAGES_DOUBLES : []), ...PASSAGES].filter((l) => l < l0 - 0.005))];
  const faces = o.modele === 'coulissante' ? [false, true] : [false];
  let mieux: { cout: number; c: number; l: number; pivot: 'a' | 'b'; retournee: boolean; change: ReglageDOuverture[] } | null = null;
  for (const retournee of faces) {
    const tourne = retournee ? { ...o, versExterieur: !o.versExterieur } : o;
    const range = rangeur(tourne, murs, openings, faceDuPanneau(tourne, parts));
    for (const l of largeurs) {
      // Plus étroite encore ne ferait pas mieux.
      if (mieux && (essayees ? l < mieux.l : mieux.cout < 20 + 10 * (l0 - l))) break;
      const [c0min, c0max] = [de + l / 2, a - l / 2];
      if (c0max < c0min - 1e-4) continue;
      const depart = Math.min(Math.max(c0, c0min), c0max);
      const deux = aDeuxVantaux({ ...o, b: { x: o.a.x + l, z: o.a.z } });
      for (let k = 0; k <= Math.max(depart - c0min, c0max - depart) + 0.01; k += 0.01) {
        for (const c of k === 0 ? [depart] : [Math.min(depart + k, c0max), Math.max(depart - k, c0min)]) {
          const rangs = range(sens * (c - c0), l);
          for (const pivot of ['a', 'b'] as const) {
            if (rangs[pivot] === 0 || (deux && pivot === 'b')) continue;
            const change: ReglageDOuverture[] = [];
            if (!deux && pivot !== (o.pivot ?? 'a')) change.push('cote');
            if (retournee) change.push('sens');
            if (Math.abs(c - depart) > 0.005) change.push('place');
            if (l < l0 - 0.005) change.push('largeur');
            const cout =
              (change.includes('cote') ? 1 : 0) +
              (retournee ? 1.5 : 0) +
              (change.includes('place') ? 2 + 2 * Math.abs(c - depart) : 0) +
              (rangs[pivot] === 1 ? 6 : 0) +
              (change.includes('largeur') ? 20 + 10 * (l0 - l) : 0) +
              change.filter((x) => tenu.has(x)).length * 100;
            if (!mieux || cout < mieux.cout - 1e-9) mieux = { cout, c, l, pivot, retournee, change };
          }
        }
      }
    }
  }
  if (!mieux) return null;
  const deux = aDeuxVantaux({ ...o, b: { x: o.a.x + mieux.l, z: o.a.z } });
  return {
    ...surSonTrait(o, place.mur, mieux.c, mieux.l),
    largeur: mieux.l,
    ...(deux ? {} : { pivot: mieux.pivot }),
    ...(mieux.retournee ? { versExterieur: !o.versExterieur } : {}),
    change: mieux.change,
  };
}

/** La même, centrée à `c` du mur et large de `l`, le long de SON trait : un relevé n'est pas toujours parallèle au mur. */
function surSonTrait(o: WallSeg, mur: WallSeg, c: number, l: number): { a: Pt; b: Pt } {
  const u = unite(mur);
  const m = milieuDe(o);
  const ecart = c - abscisse(mur)(m);
  const L = segLength(o) || 1;
  const v = { x: (o.b.x - o.a.x) / L, z: (o.b.z - o.a.z) / L };
  const p = { x: m.x + u.x * ecart, z: m.z + u.z * ecart };
  return { a: { x: p.x - (v.x * l) / 2, z: p.z - (v.z * l) / 2 }, b: { x: p.x + (v.x * l) / 2, z: p.z + (v.z * l) / 2 } };
}

/** L'ouverture, rangée. */
export const unePorteRangee = (o: WallSeg, r: Rangement): WallSeg => {
  const neuve: WallSeg = { ...o, a: r.a, b: r.b };
  if (r.pivot) neuve.pivot = r.pivot;
  if (r.versExterieur !== undefined) neuve.versExterieur = r.versExterieur;
  return neuve;
};

const enMots = (l: string[]): string => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} et ${l[l.length - 1]}`);

/** CE QU'ELLE A DÛ CHANGER, dit quand on l'avait choisi, ou quand c'est sa largeur. `null` : rien qu'on ait réglé. */
export function motDuRangement(o: WallSeg, r: Rangement): string | null {
  const dit = r.change.filter((x) => x === 'largeur' || o.regles?.includes(x));
  if (dit.length === 0) return null;
  const quoi: Partial<Record<ReglageDOuverture, string>> = {
    largeur: `passe à ${cm(r.largeur)}`,
    cote: 'se range de l’autre côté',
    sens: 'passe sur l’autre face du mur',
    place: 'se décale un peu',
  };
  return `Pas assez de mur ici : elle ${enMots(dit.map((x) => quoi[x]!))}.`;
}

/** Un caisson du commerce se pose dans une cloison finie de dix centimètres au moins (m). */
export const CAISSON_MIN = 0.1;

export interface ConseilDePorte {
  mot: string;
  /** Elle n'a pas de quoi se ranger. */
  manque?: true;
  /** Ce qui marche, en un appui. */
  modele?: CleModele;
  /** Le mur à porter à l'épaisseur d'un caisson : tous ses morceaux, le long de la porte rangée. */
  epaissir?: string[];
}

/**
 * CE QU'IL FAUT SAVOIR D'UNE PORTE QUI GLISSE, posée là : elle ne se range pas
 * (et ce qui marche ici) ; son mur est trop mince pour un caisson ; son mur
 * porte la maison. Rien n'est empêché. `null` : tout va bien.
 */
export function conseilDeLaPorte(o: WallSeg, walls: WallSeg[], openings: WallSeg[], rooms: Pieces = []): ConseilDePorte | null {
  if (!glisse(o)) return null;
  const murs = walls.filter((w) => w.type === 'wall' && niveauDe(w) === niveauDe(o));
  const parts = partsDe(murs, rooms);
  const battante: CleModele = aDeuxVantaux(o) ? 'double' : 'porte';
  const manque = logementQuiManque(o, murs, openings, faceDuPanneau(o, parts));
  const enApplique = (): CleModele => {
    const r = o.modele === 'galandage' ? rangerLaPorte({ ...o, modele: 'coulissante' }, walls, openings, rooms, { largeurFixe: true }) : null;
    return r ? 'coulissante' : battante;
  };
  if (manque) {
    const reste = manque.ilYA < 0.01 ? 'il n’y en a pas' : `il y en a ${cm(manque.ilYA)}`;
    return { mot: `Pas de quoi la ranger sur ce mur : il faut ${cm(manque.faut)} à côté, ${reste}.`, manque: true, modele: enApplique() };
  }
  if (o.modele !== 'galandage') return null;
  // Les morceaux de mur que traversent la baie et le caisson.
  const l = segLength(o);
  const u = { x: (o.b.x - o.a.x) / l, z: (o.b.z - o.a.z) / l };
  const t = (p: Pt) => (p.x - o.a.x) * u.x + (p.z - o.a.z) * u.z;
  const [t0, t1] = aDeuxVantaux(o) ? [-l / 2, 1.5 * l] : o.pivot === 'b' ? [0, 2 * l] : [-l, l];
  const siens = murs.filter((w) => {
    const [w0, w1] = [Math.min(t(w.a), t(w.b)), Math.max(t(w.a), t(w.b))];
    const hors = (p: Pt) => Math.abs((p.x - o.a.x) * u.z - (p.z - o.a.z) * u.x);
    return hors(w.a) < 0.1 && hors(w.b) < 0.1 && Math.min(w1, t1) - Math.max(w0, t0) > 0.05;
  });
  const mince = Math.min(...siens.map(epaisseurDe));
  if (mince < CAISSON_MIN - 1e-6)
    return { mot: `Mur de ${cm(mince)} : un caisson en demande ${cm(CAISSON_MIN)}.`, epaissir: siens.filter((w) => epaisseurDe(w) < CAISSON_MIN - 1e-6).map((w) => w.id) };
  const [pa, pb] = aCotes(milieuDe(o), { x: -u.z, z: u.x }, parts);
  const facade = parts.length > 0 && (pa === null) !== (pb === null);
  if (facade || siens.some((w) => w.nature === 'porteur'))
    return { mot: facade ? 'Façade : un caisson y coupe l’isolant. À voir avec un maçon.' : 'Mur porteur : à faire vérifier avant d’y loger le caisson.', modele: enApplique() };
  return null;
}

/** La pièce de chaque côté du mur, à cet endroit ; `null`, le dehors. */
function aCotes(p: Pt, n: Pt, parts: readonly PieceSansNom[]): [string | null, string | null] {
  // Au-delà du demi-mur le plus épais qu'on relève (voir `normaleVersLaPiece`).
  const chez = (k: number) =>
    parts.find((x) => x.surface && x.surface.pts.length > 2 && pointInPolygon({ x: p.x + n.x * k, z: p.z + n.z * k }, x.surface.pts))?.roomId ?? null;
  return [chez(0.3), chez(-0.3)];
}

/** Le dehors, parmi les pièces où l'on entre. */
export const DEHORS = '';
/** Les pièces où l'on entre depuis une autre, par une porte, un passage ou une baie au sol ; et le dehors, s'il y a une porte d'entrée. */
export function piecesOuvertes(walls: WallSeg[], openings: WallSeg[], rooms: Pieces): Set<string> {
  const parts = partsDe(walls, rooms);
  const out = new Set<string>();
  for (const o of openings) {
    if (o.placard || o.garage || (o.type === 'window' && o.yCenter - o.height / 2 - murPorteurDe(o, walls).sol > 0.15)) continue;
    const [x, y] = aCotes(milieuDe(o), normaleDuMur(o), parts);
    if (x !== null && y !== null && x !== y) out.add(x).add(y);
    else if (o.type === 'door' && (x === null) !== (y === null)) out.add(DEHORS);
  }
  return out;
}

/** L'ouverture à la largeur demandée, ou à la plus grande qui tienne : autour de son axe tant qu'elle peut. */
export function elargie(o: WallSeg, place: PlaceDeLOuverture, largeur: number): { a: Pt; b: Pt } {
  const c = abscisse(place.mur)(milieuDe(o));
  const l = Math.min(largeur, place.largeurMax);
  return surSonTrait(o, place.mur, Math.min(Math.max(c, place.de + l / 2), place.a - l / 2), l);
}

/**
 * LES COTES TAPÉES DANS LA FEUILLE, ramenées dans le vide qu'elles visent : ni
 * dans le mur d'angle, ni par-dessus la menuiserie d'à côté.
 */
export function ouvertureMesuree(
  o: WallSeg,
  walls: WallSeg[],
  openings: WallSeg[],
  s: SaisieOuverture,
): { a: Pt; b: Pt; height: number; yCenter: number; largeurMax: number; decalee: boolean } | null {
  const murs = walls.filter((w) => niveauDe(w) === niveauDe(o));
  const pos = positionOuverture(o, murs);
  if (!pos) return null;
  const t = abscisse(pos.mur);
  const [t0, t1] = [Math.min(t(o.a), t(o.b)), Math.max(t(o.a), t(o.b))];
  const vides = videsDuMur(pos.mur, murs, openings, o.id);
  const bord = bordDepuisCoin(pos, s.largeur, Math.max(0, s.depuis), s.depuisB);
  // Le vide visé est celui du bord qu'on a coté : une largeur trop grande ne l'envoie pas chez la voisine.
  // Qui ne change que sa place garde sa largeur : elle va où elle tient entière.
  const bouge = Math.abs(s.largeur - (t1 - t0)) < 0.006;
  const debut = (bouge ? s.largeur : Math.min(s.largeur, largeurMin(o))) / 2;
  const c = s.depuisB ? bord + s.largeur - debut : bord + debut;
  const loin = ([de, a]: [number, number]) => Math.max(0, de - c, c - a);
  // Un vide où elle ne passerait pas n'en est pas un, tant qu'un autre fait l'affaire.
  const assez = vides.filter(([de, a]) => a - de >= (bouge ? t1 - t0 - 0.006 : Math.min(s.largeur, largeurMin(o))) - EPS);
  const chezElle = vides.filter(([de, a]) => (t0 + t1) / 2 > de && (t0 + t1) / 2 < a);
  const vise = (assez.length > 0 ? [...assez, ...chezElle] : vides).sort((x, y) => loin(x) - loin(y))[0];
  if (!vise) return fini(ouvertureCotee(o, murs, s), t1 - t0, false);
  const dejaLa = (t0 + t1) / 2 > vise[0] && (t0 + t1) / 2 < vise[1];
  const [de, a] = dejaLa ? [Math.min(vise[0], t0), Math.max(vise[1], t1)] : vise;
  const largeurMax = Math.max(auCentimetre(a - de), dejaLa ? t1 - t0 : 0);
  const largeur = Math.min(s.largeur, largeurMax);
  const voulu = bordDepuisCoin(pos, largeur, Math.max(0, s.depuis), s.depuisB);
  const b = Math.min(Math.max(voulu, de), a - largeur);
  const cote = ouvertureCotee(o, murs, { ...s, largeur, depuis: Math.max(0, b - pos.retraitA), depuisB: false });
  return fini(cote, largeurMax, Math.abs(b - voulu) > 0.011);
}
/** `decalee` : la position tapée tombait dans un mur ou sur une voisine. */
const fini = <T extends object>(c: T | null, largeurMax: number, decalee: boolean) => (c ? { ...c, largeurMax, decalee } : null);

export type Pose =
  | {
      ok: true;
      a: Pt;
      b: Pt;
      largeur: number;
      /** Le côté où se range ce qui coulisse. */
      pivot?: 'a' | 'b';
      /** En applique : sur l'autre face du mur. */
      versExterieur?: boolean;
      /** La place touchée était trop courte : elle est posée à côté, sur le même mur. */
      aCote?: { ici: number };
    }
  /** Rien ne tient : ce qu'il y a de libre là où l'on a touché, et ce qu'il faut. */
  | { ok: false; libre: number; faut: number; raison: 'court' | 'plein' | 'gardecorps' };

/**
 * OÙ POSER UN MODÈLE SUR CE MUR.
 *
 * Au milieu de la place touchée ; si une porte n'y passerait pas, à côté, sur
 * le même mur droit et dans la même pièce (`aCote`) ; sinon, nulle part, et
 * l'on sait dire pourquoi.
 */
export function placeDeLaPose(
  mur: WallSeg,
  walls: WallSeg[],
  openings: WallSeg[],
  modele: Pick<ReturnType<typeof ficheDe>, 'type' | 'largeur'> & { cle?: CleModele },
  {
    ici,
    aCote = false,
    rooms = [],
  }: { ici?: [number, number]; aCote?: boolean; rooms?: readonly { wallIds?: string[] }[] } = {},
): Pose {
  const faut = largeurMin(modele);
  if (estGardeCorps(mur) || mur.type !== 'wall') return { ok: false, libre: 0, faut, raison: 'gardecorps' };
  const murs = walls.filter((w) => w.type === 'wall' && niveauDe(w) === niveauDe(mur));
  const droit = murDroitDe(mur, murs, aCote);
  const t = abscisse(droit);
  const u = unite(droit);
  const [m0, m1] = [t(mur.a), t(mur.b)];
  const touche: [number, number] = ici ? [m0 + ici[0] * (m1 - m0), m0 + ici[1] * (m1 - m0)] : [m0, m1];
  const milieu = (touche[0] + touche[1]) / 2;
  const tous = videsDuMur(droit, murs, openings);
  /*
    LE BOUT TOUCHÉ BORNE SA PLACE (30/12), sauf là où le mur continue sans que
    rien ne le coupe : ce bout-là n'existe que sur le trait de l'app.
  */
  const [bas, haut] = touche[0] <= touche[1] ? touche : [touche[1], touche[0]];
  const auBout = (x: number) => Math.min(Math.abs(x - m0), Math.abs(x - m1)) < 1e-3;
  const vides = !ici
    ? tous
    : tous.map(([de, a]): [number, number] =>
        milieu > de - EPS && milieu < a + EPS ? [auBout(bas) ? de : Math.max(de, bas), auBout(haut) ? a : Math.min(a, haut)] : [de, a],
      );
  /*
    LES VIDES DE LA PIÈCE TOUCHÉE. Un morceau qui n'en borde aucune en commun
    est le mur d'un autre : la porte ne part pas chez le voisin.
  */
  const sesPieces = (id: string) => rooms.filter((r) => r.wallIds?.includes(id));
  const siennes = sesPieces(mur.id);
  const vaAussi = ([de, a]: [number, number]) =>
    siennes.length === 0 ||
    murs.some((w) => {
      const [w0, w1] = [Math.min(t(w.a), t(w.b)), Math.max(t(w.a), t(w.b))];
      if (Math.min(w1, a) - Math.max(w0, de) < 0.1) return false;
      const p = { x: droit.a.x + u.x * ((w0 + w1) / 2), z: droit.a.z + u.z * ((w0 + w1) / 2) };
      const mi = milieuDe(w);
      return Math.hypot(p.x - mi.x, p.z - mi.z) < 0.1 && sesPieces(w.id).some((r) => siennes.includes(r));
    });
  const long = ([de, a]: [number, number]) => a - de;
  const touches = vides.filter(([de, a]) => Math.min(a, touche[1]) - Math.max(de, touche[0]) > 0.05);
  const auMilieu = touches.find(([de, a]) => milieu >= de - EPS && milieu <= a + EPS);
  const grand = [...touches].sort((x, y) => long(y) - long(x))[0];
  const premier = auMilieu && long(auMilieu) >= Math.min(modele.largeur, long(grand)) - EPS ? auMilieu : ici ? auMilieu ?? grand : grand;
  const libre = premier ? Math.max(0, long(premier)) : 0;
  let place = premier && libre >= faut - EPS ? premier : undefined;
  let ailleurs = false;
  if (!place && aCote) {
    const loin = ([de, a]: [number, number]) => Math.max(0, de - milieu, milieu - a);
    place = vides.filter((x) => long(x) >= faut - EPS && vaAussi(x)).sort((x, y) => loin(x) - loin(y))[0];
    ailleurs = !!place;
  }
  if (!place) return { ok: false, libre: auCentimetre(libre), faut, raison: openings.length > 0 && segLength(mur) >= faut + 0.14 ? 'plein' : 'court' };

  // Dix centimètres de mur à l'angle quand il y en a ; une porte les cède pour garder sa largeur.
  const bord = (x: number, sens: 1 | -1) => (openings.some((o) => Math.abs((sens > 0 ? Math.max(t(o.a), t(o.b)) + ENTRE_VOISINES : Math.min(t(o.a), t(o.b)) - ENTRE_VOISINES) - x) < EPS) ? 0 : TABLEAU);
  const [de, a] = place;
  const marges = bord(de, 1) + bord(a, -1);
  const plafond = modele.type === 'window' ? Math.max(faut, a - de - marges) : a - de;
  const largeur = modele.largeur <= plafond + EPS ? modele.largeur : auCentimetre(plafond);
  // Le jeu se partage : jamais collée à l'angle quand il reste de quoi l'en écarter.
  const jeu = a - de - largeur;
  const ecartA = Math.min(bord(de, 1), jeu / 2);
  const ecartB = Math.min(bord(a, -1), jeu / 2);
  const [c0, c1] = [de + ecartA + largeur / 2, a - ecartB - largeur / 2];
  const centre = Math.min(Math.max(milieu, c0), Math.max(c0, c1));
  const sens = m1 >= m0 ? 1 : -1;
  const en = (c: number): { a: Pt; b: Pt } => {
    const p = (k: number): Pt => ({ x: droit.a.x + u.x * k, z: droit.a.z + u.z * k });
    return sens > 0 ? { a: p(c - largeur / 2), b: p(c + largeur / 2) } : { a: p(c + largeur / 2), b: p(c - largeur / 2) };
  };
  const champs = modele.cle ? champsDuModele(modele.cle) : {};
  const essai = (c: number): WallSeg => ({ ...droit, ...champs, id: '', type: modele.type, ...en(c) });
  if (glisse(essai(centre))) {
    // CE QUI GLISSE SE RANGE (voir `rangerLaPorte`). Aucune place n'en donne assez : au milieu, et on le dira.
    const p = (k: number): Pt => ({ x: droit.a.x + u.x * k, z: droit.a.z + u.z * k });
    const neuve = { ...essai(centre), roomId: pieceDuMur(mur, rooms.filter((x): x is { id: string; wallIds?: string[] } => 'id' in x)) };
    const r = rangerLaPorte(neuve, murs, openings, rooms as Pieces, { bornes: [p(de + ecartA), p(a - ecartB)] }) ?? rangerLaPorte(neuve, murs, openings, rooms as Pieces, { bornes: [p(de), p(a)] });
    if (r) return { ok: true, a: r.a, b: r.b, largeur: r.largeur, pivot: r.pivot, ...(r.versExterieur ? { versExterieur: true } : {}), ...(ailleurs ? { aCote: { ici: auCentimetre(libre) } } : {}) };
  }
  return { ok: true, ...en(centre), largeur, ...(ailleurs ? { aCote: { ici: auCentimetre(libre) } } : {}) };
}

export type Deplacement =
  | {
      ok: true;
      a: Pt;
      b: Pt;
      yCenter: number;
      /** Le morceau de mur qui la porte, et si ce n'est plus le même mur droit. */
      mur: WallSeg;
      ailleurs: boolean;
      roomId?: string;
      pivot?: 'a' | 'b';
      versExterieur?: boolean;
      /** Le doigt allait plus loin, là où elle donnerait dehors. */
      dehors?: boolean;
      /** Elle a dû descendre pour tenir sous ce plafond : son allège, à présent (m). */
      descendue?: number;
    }
  | { ok: false; libre: number; faut: number; raison: 'court' | 'plein' | 'ici' | 'bas' | 'dehors' };

/** Le doigt quitte un mur pour un autre quand il en est plus près de tout cela (m). */
const PRISE_DU_MUR = 0.12;
/** À cette distance d'un mur, on ne le vise plus (m). */
const LOIN_DU_MUR = 0.6;
/** Une porte qui relie deux pièces ne quitte leur mur que si le doigt est vraiment ailleurs (m). */
const FRANCHEMENT = 0.25;
/** … et sur l'autre mur, à cela près (m). */
const SUR_LE_MUR = 0.35;
/** Sur un mur qu'on vient de viser, elle ne saute pas plus loin du doigt que ça, en plus de sa demi-largeur (m). */
const SAUT = 0.6;

/**
 * OÙ VA UNE OUVERTURE QU'ON DÉPLACE vers `cible`, le point que doit viser son milieu.
 *
 * La garantie de la pose, et une de plus : elle a déjà ses mesures, elle les
 * GARDE. Sur son mur, elle va au plus près du doigt, dans la première place où
 * elle tient entière ; sur un autre mur, pareil ; là où elle ne tient pas, elle
 * ne part pas, et l'on dit ce qu'il manque (`motDuDeplacement`).
 */
export function placeDuDeplacement(
  o: WallSeg,
  walls: WallSeg[],
  openings: WallSeg[],
  cible: Pt,
  rooms: readonly (RoomShape & { wallIds?: string[] })[] = [],
  /** `seule` : sur son mur, sans regarder les autres. `franc` : là où le doigt est, même dehors. */
  { seule = false, franc = false }: { seule?: boolean; franc?: boolean } = {},
): { pose: Deplacement & { ok: true }; refus: (Deplacement & { ok: false }) | null } | null {
  const murs = walls.filter((w) => w.type === 'wall' && niveauDe(w) === niveauDe(o) && !estGardeCorps(w));
  const hote = murDeLOuverture(o, murs);
  if (!hote) return null;
  const sien = murDroitDe(hote, murs, true);
  const parts = partsDe(murs, rooms);
  const sur = (w: WallSeg): (Deplacement & { ok: true }) | (Deplacement & { ok: false }) => deplacerSur(o, w, hote, sien, murs, openings, cible, rooms, parts, franc);
  const ici = sur(hote);
  // Là où elle ne tient pas, elle ne va pas : elle reste exactement où elle était.
  const surPlace: Deplacement & { ok: true } = { ok: true, a: o.a, b: o.b, yCenter: o.yCenter, mur: hote, ailleurs: false };
  if (!ici.ok) return { pose: surPlace, refus: ici };
  if (seule) return { pose: ici, refus: null };
  const loin = pointOnSeg(cible, sien.a, sien.b).dist;
  const relie = relieDeuxPieces(o, parts);
  const [assezLoin, assezPres] = relie ? [FRANCHEMENT, SUR_LE_MUR] : [PRISE_DU_MUR, LOIN_DU_MUR];
  // Plus loin, le même mur est une façade : elle s'arrête au bout du mur commun, et on le dit.
  const arret = ici.dehors ? ({ ok: false, libre: 0, faut: 0, raison: 'dehors' } as const) : null;
  const autre = murs
    .filter((w) => !memeDroite(w, sien))
    .map((w) => ({ w, d: pointOnSeg(cible, w.a, w.b).dist }))
    .filter((x) => x.d < assezPres && x.d < loin - assezLoin)
    .sort((x, y) => x.d - y.d)[0];
  if (!autre) return { pose: ici, refus: arret };
  const la = sur(autre.w);
  // Une façade n'est pas un autre passage : là non plus, pas sans qu'on le demande.
  if (la.ok && relie && !franc && !relieDeuxPieces({ ...o, a: la.a, b: la.b }, parts)) return { pose: ici, refus: { ok: false, libre: 0, faut: 0, raison: 'dehors' } };
  return la.ok ? { pose: la, refus: null } : { pose: surPlace, refus: la };
}

/**
 * La pièce où se range ce qu'on perce dans ce mur : la sienne, si elle le borde
 * vraiment. Un relevé de plusieurs pièces range tous ses murs dans la première.
 */
export function pieceDuMur(w: WallSeg, rooms: readonly { id: string; wallIds?: string[] }[]): string {
  const bordees = rooms.filter((r) => r.wallIds?.includes(w.id));
  return bordees.length === 0 || bordees.some((r) => r.id === roomOf(w)) ? roomOf(w) : bordees[0].id;
}

const estUnPassage = (o: WallSeg): boolean => o.type !== 'window' && !o.placard && !o.garage;
const normaleDuMur = (w: WallSeg): Pt => {
  const u = unite(w);
  return { x: -u.z, z: u.x };
};
/** Une porte entre deux pièces : c'est leur mur commun qui la tient. */
const relieDeuxPieces = (o: WallSeg, parts: readonly PieceSansNom[]): boolean => {
  const [x, y] = aCotes(milieuDe(o), normaleDuMur(o), parts);
  return estUnPassage(o) && x !== null && y !== null && x !== y;
};

/** Ce morceau fait-il partie de ce mur droit ? */
const memeDroite = (w: WallSeg, droit: WallSeg): boolean =>
  w.id === droit.id || (pointOnSeg(w.a, droit.a, droit.b).dist < 0.06 && pointOnSeg(w.b, droit.a, droit.b).dist < 0.06);

function deplacerSur(
  o: WallSeg,
  w: WallSeg,
  hote: WallSeg,
  sien: WallSeg,
  murs: WallSeg[],
  openings: WallSeg[],
  cible: Pt,
  rooms: readonly (RoomShape & { wallIds?: string[] })[],
  parts: readonly PieceSansNom[] = partsDe(murs, rooms),
  franc = false,
): Deplacement {
  const ailleurs = !memeDroite(w, sien);
  const droit = ailleurs ? murDroitDe(w, murs, true) : sien;
  const t = abscisse(droit);
  const u = unite(droit);
  const l = segLength(o);
  const [t0, t1] = [Math.min(t(o.a), t(o.b)), Math.max(t(o.a), t(o.b))];
  const c0 = (t0 + t1) / 2;
  // Le scan l'a vue là : le vide où elle est la contient toute (voir `placeDeLOuverture`).
  const tous = videsDuMur(droit, murs, openings, o.id);
  // Une copie n'a pas encore de place à elle : celle de l'original est prise.
  const copie = o.id === '';
  const vides = ailleurs || copie
    ? tous
    : tous.some(([de, a]) => c0 > de && c0 < a)
      ? tous.map(([de, a]): [number, number] => (c0 > de && c0 < a ? [Math.min(de, t0), Math.max(a, t1)] : [de, a]))
      : [...tous, [t0, t1] as [number, number]];
  const c = t(cible);
  /*
    CE QUI GLISSE S'ARRÊTE OÙ IL SE RANGE ENCORE, comme contre un angle : mené
    là où il n'a plus de mur, il reste au plus près ; nulle part, il va où l'on
    veut, et on le dira.
  */
  const surCeMur = ailleurs ? { ...o, a: { x: droit.a.x, z: droit.a.z }, b: { x: droit.a.x + u.x * l, z: droit.a.z + u.z * l }, pivot: undefined } : o;
  const depuis = ailleurs ? l / 2 : c0;
  const sensT = ailleurs || t(o.b) >= t(o.a) ? 1 : -1;
  const faces = glisse(o) ? (o.modele === 'coulissante' ? [false, true] : [false]) : [];
  const rangeurs = faces.map((retournee) => {
    const x = { ...surCeMur, ...(retournee ? { versExterieur: !o.versExterieur } : {}) };
    return { retournee, range: rangeur(x, murs, openings, ailleurs ? null : faceDuPanneau(x, parts)) };
  });
  const tient = (x: number): boolean => rangeurs.some((q) => Object.values(q.range(sensT * (x - depuis), l)).some((k) => k > 0));
  const auPlusPres = ([de, a]: [number, number]): number[] => {
    const [x0, x1] = [de + l / 2, Math.max(de + l / 2, a - l / 2)];
    const x = Math.min(Math.max(c, x0), x1);
    if (rangeurs.length === 0) return [x];
    for (let k = 0; k <= x1 - x0 + 0.01; k += 0.01) for (const y of [Math.min(x + k, x1), Math.max(x - k, x0)]) if (tient(y)) return [y];
    return [];
  };
  const assez = vides.filter(([de, a]) => a - de >= l - 1e-4);
  const serree = ([de, a]: [number, number]) => Math.min(Math.max(c, de + l / 2), Math.max(de + l / 2, a - l / 2));
  const rangees = assez.flatMap((v) => {
    const ici = auPlusPres(v);
    // Sur son propre bout de mur, ou là où le doigt la mène, elle a le droit de ne pas se ranger : sa largeur s'y fera.
    return ici.length > 0 || (!copie && (ailleurs ? c < v[0] || c > v[1] : c0 < v[0] || c0 > v[1])) ? ici : [serree(v)];
  });
  const places = rangees.length > 0 ? rangees : assez.map(serree);
  if (places.length === 0) {
    const libre = Math.max(0, ...vides.map(([de, a]) => a - de));
    return { ok: false, libre: auCentimetre(libre), faut: l, raison: segLength(droit) >= l + 0.14 ? 'plein' : 'court' };
  }
  const proche = (l: number[]): number => l.reduce((m, x) => (Math.abs(x - c) < Math.abs(m - c) ? x : m));
  let centre = proche(places);
  let dehors = false;
  /*
    UNE PORTE QUI RELIE DEUX PIÈCES RESTE SUR LEUR MUR COMMUN — relevé du patron
    (02/01/2027) : glissée d'un doigt, celle du WC sautait sur la façade du
    Bureau, et le WC n'avait plus de porte. Elle s'arrête au bout ; elle passe
    chez d'autres si le doigt y va franchement, jamais dehors sans qu'on le dise.
  */
  if (!ailleurs && !franc && parts.length > 0 && estUnPassage(o)) {
    const n = normaleDuMur(droit);
    const entre = (x: number) => aCotes({ x: droit.a.x + u.x * x, z: droit.a.z + u.z * x }, n, parts);
    const ici = entre(c0);
    const memes = (x: number) => entre(x).join('|') === ici.join('|');
    const ouvre = (x: number) => entre(x).some((k) => k === null);
    const chezElles = places.filter(memes);
    const sonVide = vides.find(([de, a]) => c0 >= de && c0 <= a);
    if (chezElles.length === 0 && sonVide) {
      // Rien ne bute là où la voisine finit (le garde-corps d'un balcon) : elle s'arrête quand même où finit le mur commun.
      const [x0, x1] = [sonVide[0] + l / 2, sonVide[1] - l / 2];
      const d = l / 2 - 0.02;
      const pas = c > c0 ? -0.01 : 0.01;
      for (let x = Math.min(Math.max(c, x0), x1); (x - c0) * pas < 0; x += pas)
        if (memes(x - d) && memes(x + d) && (rangeurs.length === 0 || tient(x))) {
          chezElles.push(x);
          break;
        }
      if (chezElles.length === 0) chezElles.push(c0);
    }
    if (chezElles.length > 0) {
      const reste = proche(chezElles);
      const va = Math.abs(reste - c) > Math.abs(centre - c) + FRANCHEMENT;
      const relie = ici[0] !== null && ici[1] !== null && ici[0] !== ici[1];
      if (!va) centre = reste;
      else if (relie && ouvre(centre)) {
        // Un autre mur entre deux pièces est peut-être aussi tout près du doigt.
        const dedans = places.filter((x) => !ouvre(x) && Math.abs(x - c) < l / 2 + FRANCHEMENT);
        dehors = dedans.length === 0;
        centre = dehors ? reste : proche(dedans);
      }
    }
  }
  // La place est à l'autre bout de ce mur, dans la pièce d'à côté peut-être : ce n'est pas là qu'on la mène.
  if (ailleurs && Math.abs(centre - c) > l / 2 + SAUT) {
    const pres = vides.filter(([de, a]) => a - de < l && de - c < l / 2 + SAUT && c - a < l / 2 + SAUT);
    return { ok: false, libre: auCentimetre(Math.max(0, ...pres.map(([de, a]) => a - de))), faut: l, raison: 'ici' };
  }
  const m = milieuDe(o);
  // Sur son mur elle glisse, à l'écart que le scan lui a vu ; ailleurs, elle se pose sur le trait.
  const p = ailleurs
    ? { x: droit.a.x + u.x * centre, z: droit.a.z + u.z * centre }
    : { x: m.x + u.x * (centre - c0), z: m.z + u.z * (centre - c0) };
  const mur = [...murs].filter((x) => memeDroite(x, droit)).sort((x, y) => pointOnSeg(p, x.a, x.b).dist - pointOnSeg(p, y.a, y.b).dist)[0] ?? w;

  // La même hauteur du sol, sous ce plafond-ci ; une fenêtre descend s'il le faut, rien ne se raccourcit.
  const [sol0, sol1] = [hote.yCenter - hote.height / 2, mur.yCenter - mur.height / 2];
  const allege0 = o.yCenter - o.height / 2 - sol0;
  const reste = mur.height - o.height;
  let allege = allege0;
  if (mur.id !== hote.id && allege0 > reste + 0.005) {
    if (reste < -0.005 || o.type === 'door') return { ok: false, libre: auCentimetre(mur.height), faut: o.height, raison: 'bas' };
    allege = Math.max(0, reste);
  }
  const yCenter = sol1 + allege + o.height / 2;

  const memePiece = mur.id === hote.id || rooms.some((r) => r.id === roomOf(o) && r.wallIds?.includes(mur.id));
  const roomId = memePiece || rooms.length === 0 ? o.roomId : pieceDuMur(mur, rooms);
  const essai = (sens: 1 | -1): WallSeg => {
    const v = ailleurs ? { x: u.x * sens, z: u.z * sens } : { x: (o.b.x - o.a.x) / l, z: (o.b.z - o.a.z) / l };
    return { ...o, roomId, a: { x: p.x - (v.x * l) / 2, z: p.z - (v.z * l) / 2 }, b: { x: p.x + (v.x * l) / 2, z: p.z + (v.z * l) / 2 } };
  };
  let posee = essai(1);
  if (ailleurs && rooms.length > 0) {
    // Vue de sa pièce, sa poignée reste du même côté.
    const parts = piecesSansNom(murs, [...rooms]);
    const main = (x: WallSeg): number => {
      const n = normaleVersLaPiece(x, parts);
      return n ? Math.sign((x.b.x - x.a.x) * n.z - (x.b.z - x.a.z) * n.x) : 0;
    };
    if (main(o) * main(posee) < 0) posee = essai(-1);
  }
  // De l'autre côté, ou sur l'autre face, elle a peut-être de quoi se ranger : sans la bouger.
  const r = glisse(o) && logementQuiManque(posee, murs, openings, faceDuPanneau(posee, parts)) ? rangerLaPorte({ ...posee, regles: undefined }, murs, openings, rooms, { bornes: [posee.a, posee.b], largeurFixe: true }) : null;
  const pivot = r?.pivot ?? o.pivot;
  return {
    ok: true,
    a: posee.a,
    b: posee.b,
    yCenter,
    mur,
    ailleurs,
    ...(roomId !== o.roomId ? { roomId } : {}),
    ...(pivot !== o.pivot ? { pivot } : {}),
    ...(r?.versExterieur !== undefined ? { versExterieur: r.versExterieur } : {}),
    ...(dehors ? { dehors } : {}),
    ...(allege < allege0 - 0.005 ? { descendue: allege } : {}),
  };
}

/** Elle s'arrête au bout du mur commun ; l'écran y joint le bouton qui la met quand même là. */
export const MOT_DEHORS = 'Plus loin, elle donnerait dehors.';

/** Ce qu'un déplacement n'a pas pu faire, ou a dû changer. `null` : elle est où on la voulait. */
export function motDuDeplacement(d: Deplacement): string | null {
  if (d.ok) return d.descendue === undefined ? null : `Descendue à ${cm(d.descendue)} du sol, pour tenir sous ce plafond.`;
  if (d.raison === 'dehors') return MOT_DEHORS;
  if (d.raison === 'bas') return `Mur trop bas : ${cm(d.libre)}, il en faut ${cm(d.faut)}.`;
  if (d.raison === 'ici') return `Pas assez de place ici : ${cm(d.libre)}, il en faut ${cm(d.faut)}.`;
  return d.raison === 'plein' ? `Plus de place sur ce mur : ${cm(d.libre)} libres, il en faut ${cm(d.faut)}.` : `Mur trop court : ${cm(d.libre)}, il en faut ${cm(d.faut)}.`;
}

/**
 * LA COPIE D'UNE OUVERTURE : la même, à côté, sur le même mur et dans la même
 * pièce, à soixante centimètres si la place le permet. Jamais plus étroite :
 * sans la place, rien ne se pose, et l'on dit combien il en manque.
 */
export function copieDOuverture(
  o: WallSeg,
  walls: WallSeg[],
  openings: WallSeg[],
  rooms: readonly (RoomShape & { wallIds?: string[] })[] = [],
): Deplacement {
  const murs = walls.filter((w) => w.type === 'wall' && niveauDe(w) === niveauDe(o) && !estGardeCorps(w));
  const l = segLength(o);
  const hote = murDeLOuverture(o, murs);
  const non = (libre: number): Deplacement => ({ ok: false, libre: auCentimetre(libre), faut: l, raison: 'plein' });
  if (!hote) return non(0);
  const droit = murDroitDe(hote, murs, true);
  const t = abscisse(droit);
  const u = unite(droit);
  const c0 = t(milieuDe(o));
  const siennes = rooms.filter((r) => r.wallIds?.includes(hote.id));
  const chezElle = ([de, a]: [number, number]) =>
    siennes.length === 0 ||
    murs.some((w) => memeDroite(w, droit) && Math.min(a, Math.max(t(w.a), t(w.b))) - Math.max(de, Math.min(t(w.a), t(w.b))) > 0.1 && siennes.some((r) => r.wallIds?.includes(w.id)));
  const vides = videsDuMur(droit, murs, openings).filter(chezElle);
  let mieux: number | null = null;
  for (const [de, a] of vides) {
    if (a - de < l - 1e-4) continue;
    const marge = Math.min(TABLEAU, (a - de - l) / 2);
    for (const voulu of [c0 + l + 0.6, c0 - l - 0.6]) {
      const c = Math.min(Math.max(voulu, de + marge + l / 2), a - marge - l / 2);
      if (mieux === null || Math.abs(c - c0) < Math.abs(mieux - c0) - EPS) mieux = c;
    }
  }
  if (mieux === null) return non(Math.max(0, ...vides.map(([de, a]) => a - de)));
  // Sa place est libre : le déplacement la lui donne, avec le même soin.
  return deplacerSur({ ...o, id: '' }, hote, hote, droit, murs, openings, { x: droit.a.x + u.x * mieux, z: droit.a.z + u.z * mieux }, rooms, partsDe(murs, rooms), true);
}

/** Pourquoi pas ici, ou pourquoi à côté : la phrase de la pose. `null` : rien à dire. */
export function motDeLaPlace(p: Pose, modele: Pick<ReturnType<typeof ficheDe>, 'type' | 'largeur'>): string | null {
  const porte = modele.type !== 'window';
  if (!p.ok) {
    if (p.raison === 'gardecorps') return 'Un garde-corps ne se perce pas.';
    return p.raison === 'plein'
      ? `Plus de place sur ce mur : ${cm(p.libre)} libres, il en faut ${cm(p.faut)}.`
      : `Mur trop court ici : ${cm(p.libre)}, il en faut ${cm(p.faut)} ${porte ? 'pour passer' : 'pour une fenêtre'}.`;
  }
  if (p.aCote) return `Posée juste à côté : ici, il n’y a que ${cm(p.aCote.ici)}.`;
  return motDuMaximum(modele.largeur, p.largeur);
}

/** Un hublot est rond : sa largeur bute aussi sur le plafond. */
export const largeurMaxDe = (o: WallSeg, walls: WallSeg[], openings: WallSeg[]): number => {
  const l = placeDeLOuverture(o, walls, openings)?.largeurMax ?? 8;
  return estRond(o) ? Math.min(l, hauteurMaxDe(o, walls)) : l;
};
