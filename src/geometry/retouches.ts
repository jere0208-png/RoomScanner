/**
 * CE QU'ON A RÉGLÉ RESTE RÉGLÉ, PASSAGE APRÈS PASSAGE — tour 3, testeur scan.
 *
 * L'iPhone relivre TOUS ses passages à chaque « Scanner une autre pièce », et
 * le plan se refait sur ce qu'il rend. Le salon peint, sa table retirée, son
 * canapé déplacé, sa porte retournée : tout revenait à l'état du relevé, sans
 * un mot. On garde donc ce que le passage précédent avait RENDU (`PlanRendu`) :
 * ce qui en diffère aujourd'hui est une retouche, et le passage suivant la
 * respecte ; ce qui n'a pas bougé prend la version neuve, souvent meilleure.
 *
 * Les comparaisons se font dans le repère brut de l'iPhone : un étage recalé
 * entre-temps n'est pas un étage retouché.
 */
import type { ObjectData } from 'react-native-room-scan';
import { estRecouvert, normaleVersLaPiece, pivoterPoint, pointOnSeg, segLength, type Pt, type RoomPart, type WallSeg } from './floorplan';

/** De combien le repère de l'iPhone a tourné, puis glissé, en entrant dans le plan. */
export interface Cale {
  dx: number;
  dz: number;
  angle?: number;
}
/** Le plan tel que le dernier passage l'a rendu, avant toute retouche. */
export interface PlanRendu extends Cale {
  walls: WallSeg[];
  openings: WallSeg[];
  objects: ObjectData[];
}

/**
 * CE QUE L'IPHONE AVAIT RENDU SOUS CHAQUE RETOUCHE, par identifiant au plan.
 * Sans lui, le passage retenait la retouche comme si elle venait du relevé, et
 * le passage SUIVANT la défaisait : la porte retirée revenait au troisième.
 */
export interface Bruts {
  walls: Map<string, object>;
  openings: Map<string, WallSeg>;
  objects: Map<string, ObjectData>;
}
export const sansBruts = (): Bruts => ({ walls: new Map(), openings: new Map(), objects: new Map() });

/** Ce que le passage a rendu : le plan, avec sous chaque retouche ce que l'iPhone en disait. */
export function sousLesRetouches<T extends { id: string }>(plan: readonly T[], bruts: Map<string, T>): T[] {
  return [...plan.filter((x) => !bruts.has(x.id)), ...bruts.values()];
}

const ORIGINE: Pt = { x: 0, z: 0 };
export const versLePlan = (p: Pt, c: Cale): Pt => {
  const q = c.angle ? pivoterPoint(p, ORIGINE, c.angle) : p;
  return { x: q.x + c.dx, z: q.z + c.dz };
};
export const versLeBrut = (p: Pt, c: Cale): Pt => pivoterPoint({ x: p.x - c.dx, z: p.z - c.dz }, ORIGINE, -(c.angle ?? 0));

const ecart = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z);
const milieu = (o: { a: Pt; b: Pt }): Pt => ({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 });
const place = (o: ObjectData): Pt => ({ x: o.transform[12], z: o.transform[14] });
/** Les champs qui diffèrent, hors de ceux que l'app refait toute seule. */
const champsChanges = (avant: object, ici: object, sauf: string[]): string[] => {
  const p = avant as Record<string, unknown>;
  const q = ici as Record<string, unknown>;
  return [...new Set([...Object.keys(p), ...Object.keys(q)])].filter(
    (k) => !sauf.includes(k) && JSON.stringify(p[k]) !== JSON.stringify(q[k]),
  );
};

/** Un meuble relevé à moins de cinquante centimètres, de la même sorte : le même. */
const MEME_MEUBLE = 0.5;
/** Deux baies de la même sorte à moins de quarante centimètres : la même. */
const MEME_BAIE = 0.4;

/**
 * Les meubles : le retiré ne revient pas, le retouché garde sa place et sa
 * teinte. `oublier` : les endroits où l'on a rescanné exprès (une pièce
 * retirée puis refaite) — ce qui y manquait n'est plus « retiré ».
 */
export function meublesRetouches(
  rendu: PlanRendu | undefined,
  ici: readonly ObjectData[],
  venus: readonly ObjectData[],
  cale: Cale,
  oublier: (p: Pt) => boolean = () => false,
  bruts?: Bruts,
): { venus: ObjectData[]; gardes: ObjectData[] } {
  if (!rendu) return { venus: [...venus], gardes: [] };
  const ecartes = new Set<ObjectData>();
  const gardes: ObjectData[] = [];
  const angleDe = (o: ObjectData, c: Cale) => Math.atan2(o.transform[2], o.transform[0]) - (c.angle ?? 0);
  for (const o of rendu.objects) {
    const p = versLeBrut(place(o), rendu);
    const c = ici.find((x) => x.id === o.id);
    if (!c && oublier(versLePlan(p, cale))) continue;
    if (c) {
      const tour = Math.abs(Math.sin((angleDe(c, cale) - angleDe(o, rendu)) / 2));
      const intact =
        ecart(p, versLeBrut(place(c), cale)) < 0.01 && tour < 0.01 && champsChanges(o, c, ['transform', 'roomId']).length === 0;
      if (intact) continue;
      gardes.push(c);
    }
    const lui =
      venus.find((v) => v.id === o.id && !ecartes.has(v)) ??
      venus
        .filter((v) => !ecartes.has(v) && v.category === o.category && ecart(versLeBrut(place(v), cale), p) < MEME_MEUBLE)
        .sort((x, y) => ecart(versLeBrut(place(x), cale), p) - ecart(versLeBrut(place(y), cale), p))[0];
    if (lui) ecartes.add(lui);
    const id = c?.id ?? lui?.id;
    // Pas revu cette fois : ce qu'on en savait vaut encore, si l'étage n'a pas bougé.
    const su = lui ?? (rendu.dx === cale.dx && rendu.dz === cale.dz && (rendu.angle ?? 0) === (cale.angle ?? 0) ? o : null);
    if (id && su) bruts?.objects.set(id, { ...su, id });
  }
  return { venus: venus.filter((v) => !ecartes.has(v)), gardes };
}

/**
 * Les baies : la porte retirée ne revient pas ; la porte retouchée reste, si
 * son mur est encore là ; sinon la neuve prend ses réglages. `retouchees`
 * rend, pour chaque baie gardée ou réglée, celle du plan d'avant : son battant
 * doit s'ouvrir du même côté (voir `memeBattant`).
 */
export function baiesRetouchees(
  rendu: PlanRendu | undefined,
  ici: readonly WallSeg[],
  venues: readonly WallSeg[],
  murs: readonly WallSeg[],
  cale: Cale,
  oublier: (p: Pt) => boolean = () => false,
  bruts?: Bruts,
): { baies: WallSeg[]; retouchees: Map<string, WallSeg> } {
  const retouchees = new Map<string, WallSeg>();
  if (!rendu) return { baies: [...venues], retouchees };
  const remplacees = new Map<WallSeg, WallSeg | null>();
  for (const o of rendu.openings) {
    const p = versLeBrut(milieu(o), rendu);
    const c = ici.find((x) => x.id === o.id);
    if (!c && oublier(versLePlan(p, cale))) continue;
    const bouts = c ? [ecart(versLeBrut(o.a, rendu), versLeBrut(c.a, cale)), ecart(versLeBrut(o.b, rendu), versLeBrut(c.b, cale))] : [];
    const changes = c ? champsChanges(o, c, ['a', 'b', 'roomId', 'confidence', 'parentId']) : [];
    const bougee = bouts.some((d) => d > 0.01);
    if (c && !bougee && changes.length === 0) continue;
    const libres = venues.filter((v) => !remplacees.has(v));
    const elle =
      libres.find((v) => v.id === o.id) ??
      libres
        .filter((v) => v.type === o.type && ecart(versLeBrut(milieu(v), cale), p) < MEME_BAIE)
        .sort((x, y) => ecart(versLeBrut(milieu(x), cale), p) - ecart(versLeBrut(milieu(y), cale), p))[0];
    if (!elle) continue;
    bruts?.openings.set(elle.id, elle);
    if (!c) {
      remplacees.set(elle, null);
      continue;
    }
    const surUnMur = murs.some((w) => pointOnSeg(milieu(c), w.a, w.b).dist < 0.1);
    let neuve: WallSeg;
    if (bougee && surUnMur) {
      neuve = { ...c, id: elle.id, roomId: elle.roomId };
    } else {
      const reglages = Object.fromEntries(changes.map((k) => [k, (c as unknown as Record<string, unknown>)[k]]));
      neuve = { ...elle, ...reglages, id: elle.id };
      // Les deux bouts ont pu s'échanger d'un passage à l'autre : le gond suit le sien.
      if (changes.includes('pivot') && c.pivot && ecart(elle.a, c.a) > ecart(elle.a, c.b)) {
        neuve.pivot = c.pivot === 'a' ? 'b' : 'a';
      }
    }
    remplacees.set(elle, neuve);
    retouchees.set(neuve.id, c);
  }
  return {
    baies: venues.flatMap((v) => {
      const n = remplacees.get(v);
      return n === undefined ? [v] : n === null ? [] : [n];
    }),
    retouchees,
  };
}

/**
 * LE BATTANT S'OUVRE OÙ ON L'A MIS. « Vers la pièce de la porte » change de
 * sens quand les pièces se renumérotent : on garde le CÔTÉ, pas le mot.
 */
export function memeBattant(o: WallSeg, avant: WallSeg, piecesAvant: readonly RoomPart[], pieces: readonly RoomPart[]): WallSeg {
  if (o.type !== 'door') return o;
  const n0 = normaleVersLaPiece(avant, piecesAvant);
  const n1 = normaleVersLaPiece(o, pieces);
  if (!n0 || !n1) return o;
  const dehors = (n0.x * n1.x + n0.z * n1.z) * (avant.versExterieur ? -1 : 1) < 0;
  if (dehors === !!o.versExterieur) return o;
  const neuve = { ...o };
  delete neuve.versExterieur;
  return dehors ? { ...neuve, versExterieur: true } : neuve;
}

/** Ce qu'on règle sur un mur sans le bouger. */
const REGLAGES_DU_MUR = ['height', 'epaisseur', 'nature', 'natureDevinee', 'color'] as const;

/** Les murs : hauteur, épaisseur, nature et teinte choisies passent au mur neuf de la même place. */
export function mursRetouches<W extends WallSeg>(rendu: PlanRendu | undefined, ici: readonly WallSeg[], venus: readonly W[], cale: Cale, bruts?: Bruts): W[] {
  if (!rendu) return [...venus];
  const regles = ici.flatMap((c) => {
    const o = rendu.walls.find((w) => w.id === c.id);
    const champs = o ? champsChanges(o, c, []).filter((k) => (REGLAGES_DU_MUR as readonly string[]).includes(k)) : [];
    if (!o || champs.length === 0) return [];
    // Sa place au relevé aussi : un mur qu'on a reculé de vingt centimètres y revient, mesuré à neuf.
    const d = (p: Pt) => versLePlan(versLeBrut(p, rendu), cale);
    return [{ c, champs, places: [{ a: c.a, b: c.b }, { a: d(o.a), b: d(o.b) }] }];
  });
  if (regles.length === 0) return [...venus];
  return venus.map((w) => {
    const l = segLength(w) || 1;
    const u = { x: (w.b.x - w.a.x) / l, z: (w.b.z - w.a.z) / l };
    const r = regles.find(({ places }) =>
      places.some((c) => {
        const lc = ecart(c.a, c.b) || 1;
        if (Math.abs((u.x * (c.b.z - c.a.z) - u.z * (c.b.x - c.a.x)) / lc) > 0.05) return false;
        return pointOnSeg(milieu(w), c.a, c.b).dist < 0.15;
      }),
    );
    if (!r) return w;
    const neuf = { ...w } as Record<string, unknown>;
    bruts?.walls.set(w.id, Object.fromEntries(r.champs.map((k) => [k, neuf[k]])));
    for (const k of r.champs) {
      const v = (r.c as unknown as Record<string, unknown>)[k];
      if (v === undefined) delete neuf[k];
      else neuf[k] = v;
    }
    // Le pied du mur ne bouge pas : seul son plafond monte ou descend.
    if (r.champs.includes('height')) neuf.yCenter = w.yCenter - w.height / 2 + r.c.height / 2;
    return neuf as unknown as W;
  });
}

/** Un mur relevé a été allongé, raccourci ou déplacé à la main : le passage neuf l'a remesuré. */
export function mursDeplaces(rendu: PlanRendu | undefined, ici: readonly WallSeg[], cale: Cale): boolean {
  if (!rendu) return false;
  return rendu.walls.some((o) => {
    const c = ici.find((w) => w.id === o.id);
    return !!c && Math.abs(segLength(c) - segLength(o)) > 0.005 && ecart(versLeBrut(milieu(o), rendu), versLeBrut(milieu(c), cale)) > 0.002;
  });
}

/**
 * LE MURET RETIRÉ REVIENDRAIT. Un mur que l'iPhone avait rendu, et qu'on ne
 * retrouve plus au plan, a été retiré ou emmené à la main : le passage suivant
 * le relivre. `oublier` : là où une pièce entière a été retirée, on sait déjà faire.
 */
export function mursRetires(rendu: PlanRendu | undefined, ici: readonly WallSeg[], cale: Cale, releve: (id: string) => boolean, oublier: (p: Pt) => boolean): boolean {
  if (!rendu) return false;
  const d = (p: Pt) => versLePlan(versLeBrut(p, rendu), cale);
  return rendu.walls.some((o) => {
    if (o.type !== 'wall' || !releve(o.id) || segLength(o) < 0.3 || ici.some((w) => w.id === o.id)) return false;
    const w = { ...o, a: d(o.a), b: d(o.b) };
    return !oublier(milieu(w)) && !estRecouvert(w, [...ici]);
  });
}

/**
 * L'ANGLE QUI MET UN RELEVÉ D'ÉQUERRE AVEC LE PLAN. Les murs le donnent juste,
 * au quart de tour près ; la boussole ne sert qu'à choisir ce quart.
 */
export function angleDEquerre(trameDuPlan: number, trameDuReleve: number, cap: number): number {
  const quart = Math.PI / 2;
  const brut = trameDuPlan - trameDuReleve;
  const a = brut + Math.round((cap - brut) / quart) * quart;
  const angle = Math.atan2(Math.sin(a), Math.cos(a));
  // Trois dixièmes de degré : le bruit de la trame, pas un travers.
  return Math.abs(angle) < 0.005 ? 0 : angle;
}

/** Une pièce retirée d'un plan scanné, et où en était le chemin de la caméra au dernier passage. */
export interface PieceEcartee {
  cle: string;
  niveau: number;
  contour: Pt[];
  trajet?: number;
}
/** Un mètre vingt de chemin dans la pièce : on y est revenu exprès, pas passé la tête. */
const REVENU = 8;
/** A-t-on marché dans ce contour depuis qu'on l'a retiré ? */
export function pieceRescannee(p: PieceEcartee, trajet: readonly number[] | undefined, cale: Cale, dedans: (q: Pt, contour: Pt[]) => boolean): boolean {
  if (p.trajet === undefined || !trajet || trajet.length < p.trajet) return false;
  let n = 0;
  for (let i = p.trajet; i + 1 < trajet.length; i += 2) {
    if (dedans(versLePlan({ x: trajet[i], z: trajet[i + 1] }, cale), p.contour) && ++n >= REVENU) return true;
  }
  return false;
}
