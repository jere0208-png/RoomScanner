/**
 * RETAILLER UNE PIÈCE SANS ROGNER SES VOISINES.
 *
 * Un appartement se bâtit pièce par pièce : on tape 5,00 × 4,00, on accole une
 * chambre de 3,20 × 2,90, puis le salon passe à 5,40. Le mur mitoyen avançait,
 * et la chambre tombait à 2,80 sans qu'on l'ait demandé. Ici ce sont les
 * PIÈCES qui se déplacent : la voisine du bord qui bouge est poussée, avec
 * celles qui sont derrière elle ; celles qui longent le mouvement restent, et
 * leur cloison commune se recoupe où il faut.
 *
 * QUAND TOUT NE PEUT PAS RESTER JOINTIF, IL RESTE UN VIDE, jamais un
 * chevauchement ni une cote rognée : un vide se voit, et se comble au doigt.
 *
 * UNE EXCEPTION : la pièce découpée dans une autre, qui l'enveloppe (une salle
 * d'eau tracée dans un studio). Là, c'est bien la cloison qu'on déplace.
 */
import { epaisseurDe, insidePoly, niveauDe, piecesSansNom, roomOf, souderLesRecouvrements, type Pt, type WallSeg } from './floorplan';

type Piece = { id: string; wallIds?: string[] };
export type Axe = 'x' | 'z';

/** D'aplomb, au millimètre près. */
const DROIT = 1e-3;
const ICI = 2e-3;
/** En deçà, deux sols se touchent : ils ne se recouvrent pas. */
const JEU = 4e-3;
/** Ce qui est accroché à un coin le suit. */
const SOUDE = 0.02;

export interface Rectangle {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/**
 * LA PIÈCE EST-ELLE UN RECTANGLE D'APLOMB ? En côtés, pas en murs : un côté que
 * bordent deux voisines est fait de plusieurs murs, bout à bout. Compter quatre
 * murs retirait « Cotes » à un salon dès qu'on lui accolait une chambre.
 */
export function rectangleDe(murs: readonly { a: Pt; b: Pt }[]): Rectangle | null {
  if (murs.length < 4) return null;
  const xs = murs.flatMap((w) => [w.a.x, w.b.x]);
  const zs = murs.flatMap((w) => [w.a.z, w.b.z]);
  const r = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  if (r.x1 - r.x0 < DROIT || r.z1 - r.z0 < DROIT) return null;
  const sur = (k: Axe, v: number) => murs.filter((w) => Math.abs(w.a[k] - v) < DROIT && Math.abs(w.b[k] - v) < DROIT);
  const cotes: [Axe, number, number, number][] = [
    ['x', r.x0, r.z0, r.z1],
    ['x', r.x1, r.z0, r.z1],
    ['z', r.z0, r.x0, r.x1],
    ['z', r.z1, r.x0, r.x1],
  ];
  let vus = 0;
  for (const [k, v, debut, fin] of cotes) {
    const o = k === 'x' ? 'z' : 'x';
    const bouts = sur(k, v)
      .map((w) => [Math.min(w.a[o], w.b[o]), Math.max(w.a[o], w.b[o])])
      .sort((p, q) => p[0] - q[0]);
    vus += bouts.length;
    let t = debut;
    for (const [s, e] of bouts) {
      if (Math.abs(s - t) > ICI) return null;
      t = e;
    }
    if (Math.abs(t - fin) > ICI) return null;
  }
  return vus === murs.length ? r : null;
}

export interface Pas<W, R> {
  walls: W[];
  rooms: R[];
  /** Les mêmes murs déplacés, avant qu'aucun ne s'allonge ni ne se coupe. */
  deplaces: W[];
  /** Puis allongés, puis coupés, avant de se fondre dans ceux d'à côté : ce qui tient aux murs les suit pas à pas. */
  etires: W[];
  coupes: W[];
  /** Les murs partagés que le nouveau coin a coupés. */
  enDeux: Set<string>;
  /** Les pièces poussées, et de combien. */
  poussees: Set<string>;
  de: Pt;
  /** Où le bord s'arrête, le long de son axe. */
  bord: number;
  /** Les murs partis d'un bloc : ce qui s'y ouvre part avec eux. */
  partis: Set<string>;
  /** Un mur que partagent une pièce qui part et une autre qui reste : la copie qu'emporte la première. */
  copies: Map<string, { id: string; pour: Set<string> }>;
}

const milieu = (c: Pt[], k: Axe) => (Math.min(...c.map((p) => p[k])) + Math.max(...c.map((p) => p[k]))) / 2;

/** Deux sols l'un sur l'autre, de plus de `jeu` : au moins un point franc des deux. */
export function seChevauchent(a: Pt[], b: Pt[], jeu: number): boolean {
  const borne = (k: Axe) => [
    Math.max(Math.min(...a.map((p) => p[k])), Math.min(...b.map((p) => p[k]))) + jeu,
    Math.min(Math.max(...a.map((p) => p[k])), Math.max(...b.map((p) => p[k]))) - jeu,
  ];
  const [x0, x1] = borne('x');
  const [z0, z1] = borne('z');
  if (x1 <= x0 || z1 <= z0) return false;
  for (let i = 0; i <= 8; i++) {
    for (let j = 0; j <= 8; j++) {
      const p = { x: x0 + ((x1 - x0) * i) / 8, z: z0 + ((z1 - z0) * j) / 8 };
      if (insidePoly(p, a) && insidePoly(p, b)) return true;
    }
  }
  return false;
}

/** Passe-t-elle DAVANTAGE sur l'autre qu'avant ? Ce qui se recouvrait déjà n'est pas de notre fait. */
const empiete = (avant: Pt[], apres: Pt[], autre: Pt[]): boolean =>
  [JEU, 0.05].some((jeu) => seChevauchent(apres, autre, jeu) && !seChevauchent(avant, autre, jeu));

/** Ses murs sont-ils ceux d'une autre pièce, ou relevés ? Ce côté-là ne se tire pas au doigt (choix 50). */
export function coteQuiSeTire(murs: readonly WallSeg[], rooms: readonly Piece[], roomId: string, k: Axe, bord: 1 | -1): boolean {
  const r = rectangleDe(murs);
  if (!r) return false;
  const c = k === 'x' ? (bord > 0 ? r.x1 : r.x0) : bord > 0 ? r.z1 : r.z0;
  const face = murs.filter((w) => Math.abs(w.a[k] - c) < DROIT && Math.abs(w.b[k] - c) < DROIT);
  return face.length > 0 && face.every((w) => w.auNu && !rooms.some((x) => x.id !== roomId && x.wallIds?.includes(w.id)));
}

/**
 * JUSQU'OÙ CE BORD PEUT ALLER sans rien rencontrer : la distance au premier mur
 * sur son chemin, `Infinity` s'il n'y en a pas. `murs` : ceux de la pièce.
 * Mur dessiné, axe sur axe ; mur relevé, son trait est sa face : on s'arrête
 * une demi-épaisseur avant, comme une pièce qui s'y accole.
 */
export function courseDuBord(walls: readonly WallSeg[], murs: readonly WallSeg[], k: Axe, bord: 1 | -1): number {
  const r = rectangleDe(murs);
  if (!r) return 0;
  const miens = new Set(murs.map((w) => w.id));
  const o: Axe = k === 'x' ? 'z' : 'x';
  const c = k === 'x' ? (bord > 0 ? r.x1 : r.x0) : bord > 0 ? r.z1 : r.z0;
  const [o0, o1] = o === 'x' ? [r.x0 + 0.03, r.x1 - 0.03] : [r.z0 + 0.03, r.z1 - 0.03];
  let course = Infinity;
  for (const w of walls) {
    if (w.type !== 'wall' || miens.has(w.id) || niveauDe(w) !== niveauDe(murs[0])) continue;
    const [p, q] = w.a[o] <= w.b[o] ? [w.a, w.b] : [w.b, w.a];
    if (q[o] < o0 || p[o] > o1) continue;
    const au = (v: number) => (q[o] - p[o] < 1e-6 ? p[k] : p[k] + ((q[k] - p[k]) * (Math.min(Math.max(v, p[o]), q[o]) - p[o])) / (q[o] - p[o]));
    const ds = (q[o] - p[o] < 1e-6 ? [p[k], q[k]] : [au(o0), au(o1)]).map((v) => (v - c) * bord);
    if (Math.max(...ds) < -0.02) continue;
    course = Math.min(course, Math.max(0, Math.min(...ds) - (w.auNu ? 0 : epaisseurDe(w) / 2)));
  }
  return course;
}

/**
 * UN BORD DE LA PIÈCE SE DÉPLACE DE `delta` LE LONG DE `k`. `bord` : 1 pour
 * celui d'après, -1 pour celui d'avant. `null` : ses voisines ne le permettent pas.
 */
export function retaillerUnBord<W extends WallSeg, R extends Piece>(
  walls: W[],
  rooms: R[],
  roomId: string,
  k: Axe,
  bord: 1 | -1,
  delta: number,
  /** Les pièces qui partent, quand on l'a déjà décidé (une longueur tapée, qui bouge tout un refend) ; vide : le bord se détache. */
  ensemble?: ReadonlySet<string>,
): Pas<W, R> | null {
  const o: Axe = k === 'x' ? 'z' : 'x';
  const moi = rooms.find((r) => r.id === roomId);
  if (!moi) return null;
  const idsDe = (r: Piece) => r.wallIds ?? walls.filter((w) => roomOf(w) === r.id).map((w) => w.id);
  const mesIds = new Set(idsDe(moi));
  const miens = walls.filter((w) => mesIds.has(w.id));
  const rect = rectangleDe(miens);
  if (!rect) return null;
  const niveau = niveauDe(miens[0]);
  const c = k === 'x' ? (bord > 0 ? rect.x1 : rect.x0) : bord > 0 ? rect.z1 : rect.z0;
  const c2 = c + delta;
  const grandit = delta * bord > 0;
  const parId = new Map(walls.map((w) => [w.id, w]));
  const ici = rooms.filter((r) => idsDe(r).some((id) => parId.has(id) && niveauDe(parId.get(id)!) === niveau));
  const autres = ici.filter((r) => r.id !== roomId);
  const enFace = miens.filter((w) => Math.abs(w.a[k] - c) < DROIT && Math.abs(w.b[k] - c) < DROIT);
  const face = new Set(enFace.map((w) => w.id));
  const voisines = autres.filter((r) => idsDe(r).some((id) => face.has(id)));
  const contours = new Map(
    piecesSansNom(walls.filter((w) => niveauDe(w) === niveau), ici as never).map((p) => [p.roomId, p.surface?.pts ?? []]),
  );
  const contour = (id: string) => contours.get(id) ?? [];

  const pris = new Set(walls.map((w) => w.id));
  const nomLibre = (base: string) => {
    let n = 1;
    while (pris.has(`${base}#${n}`)) n++;
    pris.add(`${base}#${n}`);
    return `${base}#${n}`;
  };
  const pas: Pt = k === 'x' ? { x: delta, z: 0 } : { x: 0, z: delta };
  const glisse = (p: Pt): Pt => ({ x: p.x + pas.x, z: p.z + pas.z });
  const glisser = (w: W): W => ({ ...w, a: glisse(w.a), b: glisse(w.b) });

  // Elle touche aussi un autre côté : elle l'enveloppe.
  const enveloppe = voisines.filter((r) => idsDe(r).some((id) => mesIds.has(id) && !face.has(id)));
  if (enveloppe.length > 0) return ensemble ? null : laCloison();

  /*
    QUI PART AVEC LE BORD : la voisine, et celles qui sont DERRIÈRE elle. Celle
    qui la longe glisse contre elle ; celle qui est devant, et reste, s'en
    détache. Ce que la pièce agrandie (ou une pièce poussée) recouvrirait part aussi.
  */
  const poussees = new Set<string>();
  const coincee = (): boolean => {
    const file = voisines.map((r) => r.id);
    while (file.length > 0) {
      const id = file.pop()!;
      if (poussees.has(id)) continue;
      poussees.add(id);
      const elle = ici.find((r) => r.id === id)!;
      const siens = new Set(idsDe(elle));
      for (const r of autres) {
        if (poussees.has(r.id)) continue;
        for (const w of idsDe(r).filter((x) => siens.has(x)).map((x) => parId.get(x)!)) {
          if (!w || Math.abs(w.a[o] - w.b[o]) < DROIT) continue;
          const derriere = (milieu(contour(r.id).length > 0 ? contour(r.id) : [w.a, w.b], k) - (w.a[k] + w.b[k]) / 2) * bord > 0;
          if (derriere) file.push(r.id);
          else if (!grandit) return true;
        }
      }
      if (file.length > 0) continue;
      const bouges: [string, Pt[]][] = [
        ...[...poussees].map((x): [string, Pt[]] => [x, contour(x).map(glisse)]),
        [roomId, contour(roomId).map((p) => (Math.abs(p[k] - c) < DROIT ? glisse(p) : p))],
      ];
      for (const r of autres) {
        if (poussees.has(r.id) || contour(r.id).length < 3) continue;
        const dessus = bouges.some(([x, pts]) => empiete(contour(x), pts, contour(r.id)));
        if (!dessus) continue;
        if (!grandit) return true;
        file.push(r.id);
      }
    }
    return false;
  };
  // En rétrécissant, elle ne peut pas tirer à elle une voisine que d'autres retiennent : elle s'en détache.
  if (ensemble) for (const id of ensemble) poussees.add(id);
  else if (coincee()) poussees.clear();
  // Rien à pousser par un mur commun, mais peut-être une pièce sur son chemin.
  if (!ensemble && voisines.length === 0 && grandit) {
    const grande = contour(roomId).map((p) => (Math.abs(p[k] - c) < DROIT ? glisse(p) : p));
    const genee = autres.find(
      (r) => contour(r.id).length >= 3 && empiete(contour(roomId), grande, contour(r.id)),
    );
    if (genee) {
      voisines.push(genee);
      coincee();
    }
  }

  const listes = (id: string) => ici.filter((r) => idsDe(r).includes(id)).map((r) => r.id);
  const partent = new Set<string>();
  const copies: Pas<W, R>['copies'] = new Map();
  const enDeux = new Set<string>();
  const neufs = new Set<string>();
  const ajouts: W[] = [];
  const etiquettes = new Map<string, string>();
  let rs = rooms;
  const remplacer = (qui: (r: R) => boolean, id: string, par: string[]) => {
    rs = rs.map((r) => (qui(r) && r.wallIds?.includes(id) ? { ...r, wallIds: r.wallIds.flatMap((x) => (x === id ? par : [x])) } : r));
  };
  for (const w of walls) {
    if (w.type !== 'wall' || niveauDe(w) !== niveau) continue;
    const a = listes(w.id);
    const suit = a.some((id) => poussees.has(id)) || (a.length === 0 && poussees.has(roomOf(w) ?? ''));
    const mur = face.has(w.id);
    if (!suit && !mur) {
      // Un pan libre, planté dans le bord qui bouge, part avec lui.
      if (a.length === 0 && [w.a, w.b].some((p) => surLeBord(p)) && Math.abs(w.a[o] - w.b[o]) < SOUDE) partent.add(w.id);
      continue;
    }
    const reste = a.some((id) => !poussees.has(id) && (id !== roomId || !mur));
    if (!reste) {
      partent.add(w.id);
      continue;
    }
    const id = nomLibre(w.id);
    const pour = new Set(a.filter((x) => poussees.has(x) || (x === roomId && mur)));
    // Chacune le sien : c'est l'étiquette qui dit de quel côté est le dedans. Un mur qui n'en
    // avait pas n'en reçoit pas : sa face changeait de côté, et la pièce poussée perdait sept centimètres.
    ajouts.push({ ...w, id, ...(w.roomId ? { roomId: [...pour][0] ?? w.roomId } : {}) });
    if (w.roomId && pour.has(w.roomId)) etiquettes.set(w.id, a.find((x) => !pour.has(x))!);
    neufs.add(id);
    partent.add(id);
    copies.set(w.id, { id, pour });
    remplacer((r) => poussees.has(r.id) || (r.id === roomId && mur), w.id, [id]);
  }
  function surLeBord(p: Pt): boolean {
    return enFace.some((w) => Math.abs(p[k] - c) < SOUDE && p[o] > Math.min(w.a[o], w.b[o]) - SOUDE && p[o] < Math.max(w.a[o], w.b[o]) + SOUDE);
  }
  const deplaces = [...walls, ...ajouts].map((w) => (partent.has(w.id) ? glisser(w) : etiquettes.has(w.id) ? { ...w, roomId: etiquettes.get(w.id) } : w));

  /* LES DEUX CÔTÉS QUI LE SUIVENT s'allongent ou se coupent, chacun sur sa ligne. */
  const encore = () => new Set(rs.find((r) => r.id === roomId)?.wallIds ?? [...mesIds]);
  const aDAutres = (id: string) => rs.some((r) => r.id !== roomId && r.wallIds?.includes(id));
  let etires = deplaces;
  const cotes = miens.filter((w) => !face.has(w.id) && Math.abs(w.a[o] - w.b[o]) < DROIT);
  const auCoin = (p: Pt) => Math.abs(p[k] - c) < DROIT;
  const auBout = (p: Pt): Pt => ({ ...p, [k]: c2 });
  let finis: W[] | null = null;
  if (grandit) {
    for (const w of cotes) {
      if (!auCoin(w.a) && !auCoin(w.b)) continue;
      if (!aDAutres(w.id)) {
        etires = etires.map((x) => (x.id === w.id ? { ...x, a: auCoin(x.a) ? auBout(x.a) : x.a, b: auCoin(x.b) ? auBout(x.b) : x.b } : x));
        neufs.add(w.id);
        continue;
      }
      const coin = auCoin(w.a) ? w.a : w.b;
      const id = nomLibre(w.id);
      etires = [...etires, { ...w, id, ...(w.roomId ? { roomId } : {}), a: coin, b: auBout(coin) }];
      neufs.add(id);
      remplacer((r) => r.id === roomId, w.id, [w.id, id]);
    }
  } else {
    finis = etires;
    for (const w of cotes) {
      const dehors = (p: Pt) => (p[k] - c2) * bord > DROIT;
      if (!dehors(w.a) && !dehors(w.b)) continue;
      const partage = aDAutres(w.id);
      if (dehors(w.a) && dehors(w.b)) {
        remplacer((r) => r.id === roomId, w.id, []);
        if (!partage) finis = finis.filter((x) => x.id !== w.id);
        continue;
      }
      const [garde, loin]: [Pt, Pt] = dehors(w.a) ? [w.b, w.a] : [w.a, w.b];
      // Une coupe au ras d'un bout ne fait pas un mur.
      if (Math.abs(garde[k] - c2) < DROIT) {
        remplacer((r) => r.id === roomId, w.id, []);
        if (!partage) finis = finis.filter((x) => x.id !== w.id);
        continue;
      }
      const coupe = auBout(garde);
      finis = finis.map((x) => (x.id === w.id ? (dehors(w.a) ? { ...x, a: coupe } : { ...x, b: coupe }) : x));
      if (partage) {
        enDeux.add(w.id);
        const id = nomLibre(w.id);
        finis.push({ ...w, id, a: coupe, b: loin });
        remplacer((r) => r.id !== roomId, w.id, [w.id, id]);
      }
    }
  }
  if (encore().size < 4) return null;
  // Pile l'un sur l'autre seulement : à deux centimètres, c'est une cote qu'on a tapée.
  const soude = souderLesRecouvrements(finis ?? etires, rs, neufs, ICI);
  return { walls: soude.walls, rooms: soude.rooms, deplaces, etires, coupes: finis ?? etires, enDeux, poussees, de: pas, bord: c2, partis: partent, copies };

  /** LA CLOISON BOUGE, et la pièce qui l'enveloppe lui cède la place. */
  function laCloison(): Pas<W, R> | null {
    const bouts = [
      { [k]: c, [o]: o === 'x' ? rect!.x0 : rect!.z0 } as unknown as Pt,
      { [k]: c, [o]: o === 'x' ? rect!.x1 : rect!.z1 } as unknown as Pt,
    ];
    const suit = (p: Pt) => bouts.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < SOUDE);
    const tenues = new Set([roomId, ...enveloppe.map((r) => r.id)]);
    for (const w of walls) {
      if (w.type !== 'wall' || niveauDe(w) !== niveau || face.has(w.id) || (!suit(w.a) && !suit(w.b))) continue;
      // Une troisième pièce tient ce coin, ou un mur qu'il tordrait.
      if (ici.some((r) => !tenues.has(r.id) && idsDe(r).includes(w.id))) return null;
      if (Math.abs(w.a[o] - w.b[o]) > DROIT) return null;
    }
    const neuf = walls.map((w) => {
      if (w.type !== 'wall' || niveauDe(w) !== niveau) return w;
      if (face.has(w.id)) return glisser(w);
      const [a, b] = [suit(w.a) ? auBoutDe(w.a) : w.a, suit(w.b) ? auBoutDe(w.b) : w.b];
      return a === w.a && b === w.b ? w : { ...w, a, b };
    });
    const avant = walls.map((w) => (face.has(w.id) ? glisser(w) : w));
    return { walls: neuf, rooms, deplaces: avant, etires: neuf, coupes: neuf, enDeux: new Set(), poussees: new Set(), de: pas, bord: c2, partis: face, copies: new Map() };
  }
  function auBoutDe(p: Pt): Pt {
    return { ...p, [k]: c2 };
  }
}
