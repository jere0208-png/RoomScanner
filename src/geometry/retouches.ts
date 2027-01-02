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
import { empriseDuCaisson, estUnCaisson } from './caisson';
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
  /** Les coffres que le scan a posés sous le plafond, dans le repère de l'iPhone : un retiré ne revient pas. */
  coffres?: { id: string; place: Pt[] }[];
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

/** Un coffre que le scan a posé : son numéro n'est pas de RoomPlan, et il ne se confond pas avec un caisson posé à la main. */
const coffreDuScan = (o: ObjectData) => estUnCaisson(o) && /^caisson-.+-h\d+$/.test(o.id);

/** Les coffres posés par le scan, là où il les a vus ; `avant` : ceux des passages d'avant, retirés depuis, qui ne s'oublient pas. */
export function coffresRendus(ici: readonly ObjectData[], cale: Cale, avant: PlanRendu['coffres'] = []): NonNullable<PlanRendu['coffres']> {
  const connus = new Set(avant.map((c) => c.id));
  return [...avant, ...ici.filter((o) => coffreDuScan(o) && !connus.has(o.id)).map((o) => ({ id: o.id, place: empriseDuCaisson(o).map((p) => versLeBrut(p, cale)) }))];
}

/** La place, au plan d'aujourd'hui, des coffres du scan qu'on a retirés ou déplacés : ils ne se reposent pas. */
export function coffresEcartes(rendu: PlanRendu | undefined, ici: readonly ObjectData[], cale: Cale, oublier: (p: Pt) => boolean = () => false): Pt[][] {
  const la = new Set(ici.map((o) => o.id));
  return (rendu?.coffres ?? []).map((c) => ({ id: c.id, place: c.place.map((p) => versLePlan(p, cale)) }))
    .filter((c) => la.has(c.id) || !oublier({ x: (c.place[0].x + c.place[2].x) / 2, z: (c.place[0].z + c.place[2].z) / 2 }))
    .map((c) => c.place);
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
const REGLAGES_DU_MUR = ['height', 'hauteurAPart', 'avantLePlafond', 'epaisseur', 'nature', 'natureDevinee', 'color'] as const;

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

/** Les murs relevés qu'on a allongés, raccourcis ou déplacés à la main. */
export const mursCorriges = (rendu: PlanRendu, ici: readonly WallSeg[], cale: Cale): WallSeg[] => rendu.walls.flatMap((o) => {
  const c = ici.find((w) => w.id === o.id);
  return c && Math.abs(segLength(c) - segLength(o)) > 0.005 && ecart(versLeBrut(milieu(o), rendu), versLeBrut(milieu(c), cale)) > 0.002 ? [c] : [];
});

/** Un mur relevé a été allongé, raccourci ou déplacé à la main : le passage neuf l'a remesuré. */
export const mursDeplaces = (rendu: PlanRendu | undefined, ici: readonly WallSeg[], cale: Cale): boolean =>
  !!rendu && mursCorriges(rendu, ici, cale).length > 0;

/**
 * CE QU'ON AVAIT CORRIGÉ A-T-IL BOUGÉ ? Pour le diagnostic : combien de murs et
 * de baies, et le plus grand écart entre leur place d'avant et ce qui s'y trouve
 * maintenant (mm). Leurs noms ont pu changer : on compare les places.
 */
export function correctionsTenues(
  rendu: PlanRendu | undefined, avant: { walls: WallSeg[]; openings: WallSeg[] }, apres: { walls: WallSeg[]; openings: WallSeg[] }, cale: Cale,
): { murs: number; baies: number; bouge: number } | null {
  if (!rendu) return null;
  const murs = mursCorriges(rendu, avant.walls, cale);
  const baies = rendu.openings.flatMap((o) => {
    const c = avant.openings.find((x) => x.id === o.id);
    return c && (Math.abs(segLength(c) - segLength(o)) > 0.005 || ecart(versLeBrut(milieu(o), rendu), versLeBrut(milieu(c), cale)) > 0.002) ? [c] : [];
  });
  if (murs.length + baies.length === 0) return null;
  const pans = apres.walls.filter((w) => w.type === 'wall');
  const bouges = [
    ...murs.flatMap((w) => [w.a, milieu(w), w.b].map((p) => Math.min(...pans.map((v) => pointOnSeg(p, v.a, v.b).dist)))),
    ...baies.map((o) => Math.min(...apres.openings.map((v) => ecart(milieu(o), milieu(v)) + Math.abs(segLength(o) - segLength(v))))),
  ];
  return { murs: murs.length, baies: baies.length, bouge: Math.round(Math.min(9.999, Math.max(...bouges)) * 1000) };
}

/** Ce mur d'un scan (repère de l'iPhone) est-il un mur qu'un scan d'avant avait déjà rendu ? Plus près que la plus mince des cloisons. */
export function dejaAuPlan(v: WallSeg, rendu: PlanRendu): boolean {
  const l = segLength(v) || 1;
  const u = { x: (v.b.x - v.a.x) / l, z: (v.b.z - v.a.z) / l };
  return rendu.walls.some((o) => {
    const [a, b] = [versLeBrut(o.a, rendu), versLeBrut(o.b, rendu)];
    const lo = ecart(a, b) || 1;
    if (Math.abs(((b.x - a.x) * u.z - (b.z - a.z) * u.x) / lo) > 0.05) return false;
    const t = [a, b].map((p) => (p.x - v.a.x) * u.x + (p.z - v.a.z) * u.z);
    const [de, jusqua] = [Math.max(0, Math.min(...t)), Math.min(l, Math.max(...t))];
    if (jusqua - de < 0.5 * l) return false;
    const k = (de + jusqua) / 2;
    return pointOnSeg({ x: v.a.x + u.x * k, z: v.a.z + u.z * k }, a, b).dist < 0.035;
  });
}

/**
 * DE COMBIEN LA PIÈCE SUIVANTE SUIT LE MUR CORRIGÉ (au plan). Le mètre a
 * reculé la cloison de trois centimètres : la pièce derrière recule d'autant,
 * et la cloison garde l'épaisseur que les deux scans lui ont vue. Le long du
 * mur, c'est la porte commune qui le dit. `null` : aucun mur en face, ou deux
 * qui ne reculent pas pareil.
 */
export function suiteDuMurCorrige(rendu: PlanRendu, ici: readonly WallSeg[], baies: readonly WallSeg[], venus: readonly WallSeg[], cale: Cale): Pt | null {
  const d = (p: Pt) => versLePlan(versLeBrut(p, rendu), cale);
  const sens = (w: WallSeg): Pt => ({ x: (w.b.x - w.a.x) / (segLength(w) || 1), z: (w.b.z - w.a.z) / (segLength(w) || 1) });
  const mesures: { n: Pt; d: number }[] = [];
  const noter = (n: Pt, p: Pt, q: Pt) => mesures.push({ n, d: (q.x - p.x) * n.x + (q.z - p.z) * n.z });
  let enFace = false;
  for (const o of rendu.walls) {
    const c = ici.find((w) => w.id === o.id);
    if (!c || o.type !== 'wall') continue;
    const [a, b] = [d(o.a), d(o.b)];
    const l = ecart(a, b) || 1;
    const u = { x: (b.x - a.x) / l, z: (b.z - a.z) / l };
    const n = { x: -u.z, z: u.x };
    const face = venus.some((v) => {
      const t = [v.a, v.b].map((p) => (p.x - a.x) * u.x + (p.z - a.z) * u.z);
      const loin = Math.abs((milieu(v).x - a.x) * n.x + (milieu(v).z - a.z) * n.z);
      const w = sens(v);
      return Math.abs(w.x * u.x + w.z * u.z) > 0.98 && loin < 0.45 && Math.min(l, Math.max(...t)) - Math.max(0, Math.min(...t)) > 0.5;
    });
    if (!face) continue;
    enFace = true;
    const m = milieu({ a, b });
    const w = sens(c);
    const k = (c.a.x - m.x) * -w.z + (c.a.z - m.z) * w.x;
    noter(n, m, { x: m.x - w.z * k, z: m.z + w.x * k });
  }
  if (!enFace) return null;
  for (const o of rendu.openings) {
    const c = baies.find((x) => x.id === o.id);
    const m = d(milieu(o));
    if (!c || !venus.some((v) => pointOnSeg(m, v.a, v.b).dist < 0.45)) continue;
    // Glissée au doigt le long de son mur, elle ne dit plus où est la pièce : ni l'un ni l'autre bout n'a gardé sa distance.
    const bouts = (w: WallSeg, l: readonly WallSeg[]) => {
      const sous = l.find((x) => x.type === 'wall' && pointOnSeg(milieu(w), x.a, x.b).dist < 0.1);
      return sous && [ecart(milieu(w), sous.a), ecart(milieu(w), sous.b)];
    };
    const [p, q] = [bouts(o, rendu.walls), bouts(c, ici)];
    if (!p || !q || !p.some((x, i) => Math.abs(x - q[i]) < 0.005)) continue;
    noter(sens(c), m, milieu(c));
  }
  // Deux directions au plus, et chacune d'une seule voix.
  const out = { x: 0, z: 0 };
  const faits: Pt[] = [];
  for (const m of mesures) {
    if (faits.some((n) => Math.abs(n.x * m.n.x + n.z * m.n.z) > 0.1)) continue;
    faits.push(m.n);
    out.x += m.n.x * m.d;
    out.z += m.n.z * m.d;
  }
  return mesures.every((m) => Math.abs(out.x * m.n.x + out.z * m.n.z - m.d) < 0.01) ? out : null;
}

/** Deux murs l'un sur l'autre, à `pres` mètres et sur plus de vingt centimètres : le même, dessiné deux fois. Le morceau de cloison qu'on a tiré de biais en est encore un. */
export function memeTrait(v: WallSeg, w: WallSeg, pres = 0.06): boolean {
  const l = segLength(w) || 1;
  const u = { x: (w.b.x - w.a.x) / l, z: (w.b.z - w.a.z) / l };
  if (Math.abs((v.b.x - v.a.x) * u.x + (v.b.z - v.a.z) * u.z) < 0.94 * segLength(v)) return false;
  const m = milieu(v);
  const t = [v.a, v.b].map((p) => (p.x - w.a.x) * u.x + (p.z - w.a.z) * u.z);
  return Math.abs((m.x - w.a.x) * u.z - (m.z - w.a.z) * u.x) < pres && Math.min(l, Math.max(...t)) - Math.max(0, Math.min(...t)) > 0.2;
}

/** La prise du mur commun n'a pas bougé : son mur s'est coupé là où le mur neuf arrive, et la coupe la poussait de quatre centimètres. */
export function prisesTenues<F extends { id: string; wallId: string; along: number }>(avant: { walls: WallSeg[]; fixtures: F[] }, apres: { walls: WallSeg[]; fixtures: F[] }): F[] {
  return apres.fixtures.map((f) => {
    const g = avant.fixtures.find((x) => x.id === f.id);
    const [w, v] = [avant.walls.find((x) => x.id === g?.wallId), apres.walls.find((x) => x.id === f.wallId)];
    if (!g || !w || !v) return f;
    const [lw, lv] = [segLength(w) || 1, segLength(v) || 1];
    const p = { x: w.a.x + ((w.b.x - w.a.x) * g.along) / lw, z: w.a.z + ((w.b.z - w.a.z) * g.along) / lw };
    const along = ((p.x - v.a.x) * (v.b.x - v.a.x) + (p.z - v.a.z) * (v.b.z - v.a.z)) / lv;
    return along >= 0 && along <= lv && Math.abs(along - f.along) < 0.1 ? { ...f, along } : f;
  });
}

/** Le tour d'une pièce sans les points posés au milieu d'un mur. */
export const sansPointsDroits = (c: readonly Pt[]): Pt[] =>
  c.filter((p, i) => {
    const [a, b] = [c[(i + c.length - 1) % c.length], c[(i + 1) % c.length]];
    return ecart(a, p) > 1e-4 && (ecart(a, b) < 1e-4 || pointOnSeg(p, a, b).dist > 5e-4);
  });

/**
 * La porte vue de l'autre côté de la cloison : en face. `large` : et aussi
 * large, à quinze centimètres près ; pour une baie que l'iPhone a mesurée. Le
 * placard sans porte d'à côté, d'un mètre trente, n'est pas la porte de la
 * chambre ; une baie élargie ou refaite à la main, elle, n'a plus sa largeur.
 */
export const memeBaie = (v: WallSeg, o: WallSeg, large = false): boolean => {
  const l = segLength(o) || 1;
  const [x, z] = [milieu(v).x - milieu(o).x, milieu(v).z - milieu(o).z];
  const u = { x: (o.b.x - o.a.x) / l, z: (o.b.z - o.a.z) / l };
  const droit = Math.abs(((v.b.x - v.a.x) * u.x + (v.b.z - v.a.z) * u.z) / (segLength(v) || 1));
  return droit > 0.98 && Math.abs(x * u.x + z * u.z) < 0.35 && Math.abs(x * u.z - z * u.x) < 0.45 && (!large || Math.abs(segLength(v) - l) < 0.15);
};

/** Deux façades à moins de cela l'une de l'autre n'en font qu'une : le bruit de deux scans. */
const MEME_COIN = 0.035;
/**
 * LES COINS DE LA PIÈCE NEUVE, SUR CEUX DU PLAN. Ses murs qui passent à deux
 * centimètres d'un coin du plan y passent tout à fait, et leurs voisins
 * s'allongent d'autant ; sinon la cloison se coupait d'un éclat d'un centimètre.
 */
export function coinsDuPlan(neufs: readonly WallSeg[], baies: readonly WallSeg[], plan: readonly WallSeg[]): { murs: WallSeg[]; baies: WallSeg[] } {
  let murs = neufs.map((w) => ({ ...w }));
  let portes = baies.map((o) => ({ ...o }));
  const coins = plan.filter((w) => w.type === 'wall').flatMap((w) => [w.a, w.b]);
  for (const { id } of neufs) {
    const v = murs.find((w) => w.id === id)!;
    const l = segLength(v);
    if (v.type !== 'wall' || l < 0.3) continue;
    const n = { x: -(v.b.z - v.a.z) / l, z: (v.b.x - v.a.x) / l };
    const coin = coins
      .map((c) => ({ d: (c.x - v.a.x) * n.x + (c.z - v.a.z) * n.z, loin: Math.min(ecart(c, v.a), ecart(c, v.b)) }))
      .filter((c) => c.loin < 0.45 && Math.abs(c.d) < MEME_COIN)
      .sort((p, q) => p.loin - q.loin)[0];
    if (!coin || Math.abs(coin.d) < 1e-6) continue;
    const [a, b] = [v.a, v.b];
    const glisse = (p: Pt): Pt => ({ x: p.x + n.x * coin.d, z: p.z + n.z * coin.d });
    const siens = (p: Pt) => (ecart(p, a) < 1e-3 || ecart(p, b) < 1e-3 ? glisse(p) : p);
    portes = portes.map((o) => (pointOnSeg(milieu(o), a, b).dist < 0.1 ? { ...o, a: glisse(o.a), b: glisse(o.b) } : o));
    murs = murs.map((w) => ({ ...w, a: siens(w.a), b: siens(w.b) }));
  }
  return { murs, baies: portes };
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
