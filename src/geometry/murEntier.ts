/**
 * LE MUR ENTIER, VU DE SA PIÈCE — demande du patron (02/01/2027) : « il y a
 * plusieurs portions de murs au lieu d'avoir un seul mur, sur la partie liée à
 * la pièce jointe ».
 *
 * Le plan se range par morceaux : un WC collé sous le bureau coupe la façade du
 * bureau en deux traits, parce que chaque pièce tient la liste des siens. La
 * personne, elle, voit UN mur, d'un angle à l'autre : ni une porte, ni une pièce
 * accolée derrière, ni une cloison qui arrive de l'AUTRE côté ne le coupent. Seul
 * le coupe ce qui arrive de son côté à elle.
 *
 * Le rangement ne change pas (les pièces, les scans, les anciens plans en
 * dépendent). Tout ce qui se voit ou se touche passe par ici : `murEntier` dit le
 * mur, `dUnSeulTenant` rend le plan où il ne fait qu'un trait, `enMorceaux`
 * repose sur les morceaux ce qui vient d'y être posé.
 *
 * Le même mur se lit autrement de l'autre côté : 2,60 m dans le bureau, 1,40 dans
 * le WC. C'est donc toujours le mur D'UNE PIÈCE.
 */
import {
  epaisseurDe,
  estGardeCorps,
  faceEntiere,
  insidePoly,
  longueurCotee,
  niveauDe,
  segLength,
  wallQuads,
  wallQuadsOf,
  wallRuns, wallRunsAuNu,
  type Pt,
  type RoomSurface,
  type WallQuad,
  type WallRun,
  type WallSeg,
} from './floorplan';
import { wallFace } from './electrical';

/** Deux nus confondus à cet écart près sont le même mur (m). */
const MEME_NU = 0.015;
/** Deux bouts de mur qui se touchent à cet écart près se suivent ; une cloison de ce côté-ci, même mince, les sépare. */
const SE_SUIVENT = 0.025;

/** Ce qu'on lit d'une pièce : ses murs, son contour. */
export interface PieceVue {
  roomId: string;
  walls: WallSeg[];
  surface: RoomSurface | null;
}

export interface Morceau {
  id: string;
  /** Où il commence et finit, en mètres depuis `mur.a`. */
  de: number;
  a: number;
  /** −1 : il est tracé dans l'autre sens que le mur. */
  sens: 1 | -1;
}

export interface MurEntier {
  /** D'un angle à l'autre. Il garde le nom, le sens et l'épaisseur du morceau touché. */
  mur: WallSeg;
  /** Ce qui le range dans le plan, de `mur.a` à `mur.b`. Un seul : le mur est entier tel quel. */
  morceaux: Morceau[];
  ids: string[];
  /** Le côté d'où on le regarde, et la pièce qui s'y trouve. */
  cote: 1 | -1;
  piece: string | null;
}

const unite = (w: WallSeg): Pt => {
  const L = segLength(w) || 1;
  return { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
};

/**
 * LA FACE D'UN SEUL TENANT : ce mur, et ceux qui prolongent son nu sans rupture
 * de ce côté-ci. `x` se compte sur la face du premier. `ressaut` : un morceau
 * plus épais, sur le même axe, reste le même mur (on y a réglé l'épaisseur d'une
 * partie) ; pour y poser un cadre, non : il flotterait.
 */
export function memeFace(walls: WallSeg[], w: WallSeg, cote: 1 | -1, ressaut = false, quads: ReadonlyMap<string, WallQuad> = wallQuadsOf(walls)) {
  const faceBrute = (x: WallSeg, c: 1 | -1) => wallFace(x, quads.get(x.id), c);
  const f = faceBrute(w, cote);
  const s = (p: Pt) => (p.x - f.A.x) * f.ux + (p.z - f.A.z) * f.uz;
  const loin = (p: Pt) => Math.abs((p.x - f.A.x) * f.nx + (p.z - f.A.z) * f.nz);
  let [x0, x1, haut] = [0, f.len, w.height];
  const murs = [w.id];
  const reste = walls.flatMap((x) => {
    if (x === w || x.type !== 'wall' || niveauDe(x) !== niveauDe(w) || estGardeCorps(x) !== estGardeCorps(w) || segLength(x) < 1e-3) return [];
    return ([1, -1] as const).flatMap((c) => {
      const g = faceBrute(x, c);
      const jeu = MEME_NU + (ressaut ? Math.abs(epaisseurDe(x) - epaisseurDe(w)) / 2 : 0);
      if (g.nx * f.nx + g.nz * f.nz < 0.9995 || loin(g.A) > jeu || loin(g.B) > jeu) return [];
      return [{ id: x.id, x0: s(g.A), x1: s(g.B), h: x.height }];
    });
  });
  /*
    BOUT À BOUT SUR LE MÊME AXE, et rien n'arrive là de ce côté-ci : c'est le même
    mur, même si l'onglet d'un tout petit morceau, au coin d'un mur relevé, part de travers.
  */
  const u = unite(w);
  const pres = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z) < SE_SUIVENT;
  const hors = (p: Pt) => (p.z - w.a.z) * u.x - (p.x - w.a.x) * u.z;
  const suite = (): { id: string; x0: number; x1: number; h: number } | null => {
    if (!ressaut) return null;
    const miens = walls.filter((x) => murs.includes(x.id));
    for (const x of walls) {
      if (murs.includes(x.id) || x.type !== 'wall' || niveauDe(x) !== niveauDe(w) || estGardeCorps(x) !== estGardeCorps(w) || segLength(x) < 1e-3) continue;
      if (Math.abs(hors(x.a)) > MEME_NU || Math.abs(hors(x.b)) > MEME_NU) continue;
      const noeud = miens.flatMap((m) => [m.a, m.b]).find((p) => pres(p, x.a) || pres(p, x.b));
      if (!noeud) continue;
      const arrive = walls.some((v) => v !== x && !murs.includes(v.id) && v.type === 'wall' && (pres(v.a, noeud) || pres(v.b, noeud)) && [v.a, v.b].some((p) => hors(p) * cote > SE_SUIVENT));
      if (arrive) continue;
      const [p, q] = [s(x.a), s(x.b)];
      return { id: x.id, x0: Math.min(p, q), x1: Math.max(p, q), h: x.height };
    }
    return null;
  };
  for (let encore = true; encore; ) {
    encore = false;
    for (let i = 0; i < reste.length; i++) {
      const r = reste[i];
      if (murs.includes(r.id)) continue;
      if (r.x0 > x1 + SE_SUIVENT || r.x1 < x0 - SE_SUIVENT) continue;
      // Entièrement dedans : un mur confondu, il n'ajoute rien.
      x0 = Math.min(x0, r.x0);
      x1 = Math.max(x1, r.x1);
      haut = Math.min(haut, r.h);
      murs.push(r.id);
      reste.splice(i, 1);
      encore = true;
      break;
    }
    const la = encore ? null : suite();
    if (!la) continue;
    x0 = Math.min(x0, la.x0);
    x1 = Math.max(x1, la.x1);
    haut = Math.min(haut, la.h);
    murs.push(la.id);
    encore = true;
  }
  return { f, x0, x1, haut, murs };
}

const le = (w: WallSeg, d: number): Pt => {
  const u = unite(w);
  return { x: w.a.x + u.x * d, z: w.a.z + u.z * d };
};

/** La pièce de ce côté du mur, à son étage : trois points pris devant lui, comme `pieceDuCote`. */
export function pieceEnFace<P extends PieceVue>(w: WallSeg, cote: 1 | -1, parts: readonly P[]): P | null {
  const n = niveauDe(w);
  parts = parts.filter((p) => p.surface && p.walls.length > 0 && niveauDe(p.walls[0]) === n);
  const u = unite(w);
  const L = segLength(w);
  const voix = new Map<P, number>();
  for (const t of [0.25, 0.5, 0.75]) {
    const p = le(w, L * t);
    const q = { x: p.x - u.z * cote * 0.3, z: p.z + u.x * cote * 0.3 };
    const ici = parts.find((r) => r.surface && insidePoly(q, r.surface.pts));
    if (ici) voix.set(ici, (voix.get(ici) ?? 0) + 1);
  }
  return [...voix].sort((p, q) => q[1] - p[1])[0]?.[0] ?? null;
}

/** Le mur seul, tel qu'il est rangé : un bout demandé exprès, ou un mur d'aucune pièce. */
export const unMorceau = (w: WallSeg, cote: 1 | -1, piece: string | null): MurEntier => ({
  mur: w,
  morceaux: [{ id: w.id, de: 0, a: segLength(w), sens: 1 }],
  ids: [w.id],
  cote,
  piece,
});

/** Les murs d'une pièce ne changent pas sans que la pièce change : une fois par pièce, pas une fois par cote écrite. */
const deLaPiece = new WeakMap<PieceVue, { quads: Map<string, WallQuad>; vus: Map<string, MurEntier> }>();

function vuDIci(w: WallSeg, cote: 1 | -1, piece: PieceVue): MurEntier {
  const chez = piece.walls.includes(w);
  const murs = chez ? piece.walls : [...piece.walls, w];
  let garde = chez ? deLaPiece.get(piece) : undefined;
  if (!garde) {
    garde = { quads: wallQuads(murs), vus: new Map() };
    if (chez) deLaPiece.set(piece, garde);
  }
  const cle = `${w.id} ${cote}`;
  const vu = garde.vus.get(cle) ?? vuSansMemoire(murs, garde.quads, w, cote, piece.roomId);
  garde.vus.set(cle, vu);
  return vu;
}

function vuSansMemoire(walls: WallSeg[], quads: Map<string, WallQuad>, w: WallSeg, cote: 1 | -1, piece: string): MurEntier {
  const ids = memeFace(walls, w, cote, true, quads).murs;
  return ids.length < 2 ? unMorceau(w, cote, piece) : assembler(walls, w, ids, cote, piece);
}

/** Ces morceaux bout à bout, dans le sens et sous le nom de `w`. */
function assembler(walls: WallSeg[], w: WallSeg, ids: string[], cote: 1 | -1, piece: string | null): MurEntier {
  const u = unite(w);
  const s = (p: Pt) => (p.x - w.a.x) * u.x + (p.z - w.a.z) * u.z;
  const bruts = ids
    .map((id) => {
      const x = walls.find((v) => v.id === id)!;
      const [d, e] = [s(x.a), s(x.b)];
      return { id, de: Math.min(d, e), a: Math.max(d, e), sens: (d <= e ? 1 : -1) as 1 | -1 };
    })
    .sort((p, q) => p.de - q.de);
  const debut = bruts[0].de;
  const fin = Math.max(...bruts.map((m) => m.a));
  // Le vrai bout du dernier morceau, pas son aplomb : c'est à lui que tiennent les coins.
  const bout = (id: string, d: number): Pt => {
    const x = walls.find((v) => v.id === id)!;
    return Math.abs(s(x.a) - d) < Math.abs(s(x.b) - d) ? x.a : x.b;
  };
  const mur = {
    ...w,
    a: debut < -1e-9 ? { ...bout(bruts[0].id, debut) } : w.a,
    b: fin > segLength(w) + 1e-9 ? { ...bout(bruts.find((m) => m.a === fin)!.id, fin) } : w.b,
  };
  return {
    mur,
    morceaux: bruts.map((m) => ({ ...m, de: m.de - debut, a: m.a - debut })),
    ids: bruts.map((m) => m.id),
    cote,
    piece,
  };
}

/**
 * LE MUR DONT CE MORCEAU FAIT PARTIE, d'un angle de la pièce à l'autre.
 *
 * `vuDe` : la pièce d'où on le regarde. Sans elle (touché au milieu de son
 * épaisseur, ou désigné autrement), c'est le plus long des deux côtés.
 */
export function murEntier(walls: WallSeg[], parts: readonly PieceVue[], id: string, vuDe?: string | null): MurEntier | null {
  const w = walls.find((x) => x.id === id);
  if (!w) return null;
  if (w.type !== 'wall' || segLength(w) < 1e-3) return unMorceau(w, 1, null);
  const vues = ([1, -1] as const).flatMap((cote) => {
    const piece = pieceEnFace(w, cote, parts);
    return piece ? [vuDIci(w, cote, piece)] : [];
  });
  const choisie = vues.find((v) => vuDe && v.piece === vuDe);
  if (choisie) return choisie;
  return vues.sort((p, q) => segLength(q.mur) - segLength(p.mur))[0] ?? unMorceau(w, 1, null);
}

/** Un même mur, quel que soit le morceau touché. */
export const memeMur = (p: MurEntier | null, q: MurEntier | null): boolean =>
  !!p && !!q && p.piece === q.piece && p.ids.length === q.ids.length && p.ids.every((id) => q.ids.includes(id));

/**
 * QUEL CÔTÉ LE DOIGT A TOUCHÉ : la pièce devant le point, ou `null` au cœur du
 * mur, où rien ne départage. Dehors, le mur est celui de la pièce de derrière.
 */
export function pieceTouchee(w: WallSeg, p: Pt, parts: readonly PieceVue[]): string | null {
  const u = unite(w);
  const d = (p.z - w.a.z) * u.x - (p.x - w.a.x) * u.z;
  if (Math.abs(d) < epaisseurDe(w) / 6) return null;
  const cote = d > 0 ? 1 : -1;
  return (pieceEnFace(w, cote, parts) ?? pieceEnFace(w, -cote as 1 | -1, parts))?.roomId ?? null;
}

interface PlanAUnMur {
  walls: WallSeg[];
  rooms?: { wallIds?: string[] }[];
  fixtures?: { wallId: string; along: number; side: 1 | -1 }[];
  photos?: { wallId: string; along: number; side?: 1 | -1 }[];
}

/** Où est, sur le mur entier, ce qui tient à l'un de ses morceaux. */
function surLeMur<T extends { wallId: string; along: number; side?: 1 | -1 }>(x: T, e: MurEntier): T {
  const m = e.morceaux.find((v) => v.id === x.wallId);
  if (!m || (m.id === e.mur.id && m.de === 0)) return x;
  return {
    ...x,
    wallId: e.mur.id,
    along: m.sens > 0 ? m.de + x.along : m.a - x.along,
    ...(x.side && m.sens < 0 ? { side: -x.side as 1 | -1 } : {}),
  };
}

/** LE PLAN OÙ CE MUR NE FAIT QU'UN TRAIT, avec ce qui y tient. Pour le regarder ou y poser ; il ne s'enregistre jamais tel quel. */
export function dUnSeulTenant<P extends PlanAUnMur>(plan: P, e: MurEntier): P {
  if (e.ids.length < 2) return plan;
  const siens = new Set(e.ids);
  const uni = (l: string[]) => [...new Set(l.map((id) => (siens.has(id) ? e.mur.id : id)))];
  return {
    ...plan,
    walls: plan.walls.flatMap((w) => (w.id === e.mur.id ? [e.mur] : siens.has(w.id) ? [] : [w])),
    ...(plan.rooms ? { rooms: plan.rooms.map((r) => (r.wallIds?.some((id) => siens.has(id)) ? { ...r, wallIds: uni(r.wallIds) } : r)) } : {}),
    ...(plan.fixtures ? { fixtures: plan.fixtures.map((x) => (siens.has(x.wallId) ? surLeMur(x, e) : x)) } : {}),
    ...(plan.photos ? { photos: plan.photos.map((x) => (siens.has(x.wallId) ? surLeMur(x, e) : x)) } : {}),
  };
}

/** Le morceau qui porte cette abscisse, et où elle tombe sur lui. */
export function surSonMorceau(e: MurEntier, along: number): { id: string; along: number; sens: 1 | -1 } {
  const m = e.morceaux.find((v) => along <= v.a + 1e-9) ?? e.morceaux[e.morceaux.length - 1];
  return { id: m.id, along: Math.min(m.a - m.de, Math.max(0, m.sens > 0 ? along - m.de : m.a - along)), sens: m.sens };
}

/** L'inverse de `dUnSeulTenant` : chaque chose sur le morceau qui la porte. */
export function enMorceaux<T extends { wallId: string; along: number; side?: 1 | -1 }>(items: T[], e: MurEntier): T[] {
  if (e.ids.length < 2) return items;
  return items.map((x) => {
    if (x.wallId !== e.mur.id) return x;
    const la = surSonMorceau(e, x.along);
    return { ...x, wallId: la.id, along: la.along, ...(x.side && la.sens < 0 ? { side: -x.side as 1 | -1 } : {}) };
  });
}

/** La longueur du mur, d'un angle à l'autre, de nu à nu : celle du mètre posé contre lui. */
export function longueurDuMur(walls: WallSeg[], e: MurEntier, parts: readonly PieceVue[]): number {
  const piece = parts.find((p) => p.roomId === e.piece);
  if (!piece) return longueurCotee(walls, e.mur, [...parts]);
  const plan = dUnSeulTenant({ walls, rooms: [] }, e).walls;
  const vue = { surface: piece.surface, walls: [...piece.walls.filter((w) => !e.ids.includes(w.id)), e.mur] };
  const cote = longueurCotee(plan, e.mur, [vue]);
  // Le contour garde parfois un nœud, ou un cran d'un cheveu, là où la pièce d'à côté s'accroche.
  return piece.surface?.nu && e.ids.length > 1 ? Math.max(cote, faceEntiere(e.mur, vue) ?? 0) : cote;
}

/** Ses pleins et ses baies, d'un angle à l'autre : une pièce accolée derrière n'y fait pas de coupe. */
export function pansDuMur(walls: WallSeg[], e: MurEntier, openings: WallSeg[], parts: readonly PieceVue[], boutsAuNu = false): WallRun[] {
  const piece = parts.find((p) => p.roomId === e.piece);
  const plan = dUnSeulTenant({ walls, rooms: [] }, e).walls;
  const pans = wallRunsAuNu(plan, e.mur, openings, piece ? [{ surface: piece.surface, walls: [...piece.walls, e.mur] }] : undefined, boutsAuNu);
  const nu = piece?.surface?.nu;
  if (e.ids.length < 2 || !nu) return pans;
  // Le contour garde un nœud là où une cloison arrive derrière : les pans d'au-delà se lisaient « 0,00 ».
  const L = segLength(e.mur);
  const u = unite(e.mur);
  const s = (p: Pt) => (p.x - e.mur.a.x) * u.x + (p.z - e.mur.a.z) * u.z;
  const loin = (p: Pt) => Math.abs((p.x - e.mur.a.x) * u.z - (p.z - e.mur.a.z) * u.x);
  const bords = nu.flatMap((p, i) => {
    const q = nu[(i + 1) % nu.length];
    const [d, f] = [Math.min(s(p), s(q)), Math.max(s(p), s(q))];
    return f - d > 0.01 && loin(p) < 0.25 && loin(q) < 0.25 && f > 0.01 && d < L - 0.01 ? [d, f] : [];
  });
  if (bords.length < 4) return pans;
  const [s0, s1] = [Math.min(...bords), Math.max(...bords)];
  return wallRuns(e.mur, openings).map((r) => {
    const [d, f] = [Math.max(r.t0 * L, s0), Math.min(r.t1 * L, s1)];
    return { ...r, ...(boutsAuNu && f > d ? { t0: d / L, t1: f / L } : {}), length: Math.max(0, f - d) };
  });
}

/* ------------------------------------------------------------------ */
/* LE MUR QU'ON BOUGE                                                  */
/* ------------------------------------------------------------------ */

/**
 * TOUT CE QUI DOIT BOUGER AVEC LUI POUR RESTER DROIT. Le mur du bureau est un
 * bout de celui du couloir : ne bouger que le premier laissait un décroché dans
 * le second. De proche en proche, des deux côtés.
 */
export function ligneDuMur(walls: WallSeg[], parts: readonly PieceVue[], id: string, vuDe?: string | null): MurEntier | null {
  const e = murEntier(walls, parts, id, vuDe);
  if (!e || e.mur.type !== 'wall') return e;
  const ids = new Set(e.ids);
  for (const x of ids) {
    const w = walls.find((v) => v.id === x)!;
    for (const cote of [1, -1] as const) {
      const piece = pieceEnFace(w, cote, parts);
      if (piece) for (const y of vuDIci(w, cote, piece).ids) ids.add(y);
    }
  }
  return ids.size === e.ids.length ? e : assembler(walls, walls.find((w) => w.id === id)!, [...ids], e.cote, e.piece);
}

const MEME_POINT = 1e-3;
const pres = (p: Pt, q: Pt, d = MEME_POINT) => Math.hypot(p.x - q.x, p.z - q.z) < d;

/**
 * LES PIÈCES ACCOLÉES À CE MUR, du côté où l'on n'est pas : elles n'y tiennent que
 * par lui (leurs autres murs ne sont qu'à elles) et n'en prennent qu'une partie.
 * Le mur avance, elles partent avec. Deux vraies pièces de part et d'autre d'un
 * refend, non : là, ce que l'une gagne, l'autre le donne.
 */
export function accoleesAuMur(
  walls: readonly WallSeg[],
  rooms: readonly { id: string; wallIds?: string[] }[],
  ligne: MurEntier,
  vu: MurEntier,
): { pieces: string[]; murs: Set<string> } {
  const surLaLigne = new Set(ligne.ids);
  const parId = new Map(walls.map((w) => [w.id, w]));
  const aElle = (r: { wallIds?: string[] }) => (r.wallIds ?? []).filter((id) => !surLaLigne.has(id) && parId.has(id));
  const u = unite(ligne.mur);
  const cote = (r: { wallIds?: string[] }) => {
    const l = aElle(r).map((id) => parId.get(id)!).flatMap((w) => [w.a, w.b]).map((p) => (p.z - ligne.mur.a.z) * u.x - (p.x - ligne.mur.a.x) * u.z);
    const v = l.reduce((t, x) => t + x, 0);
    return l.length === 0 || l.some((x) => x * v < -MEME_POINT * Math.abs(v)) ? 0 : Math.sign(v);
  };
  const garde = vu.piece;
  const prise = (qui: (r: { id: string; wallIds?: string[] }) => boolean) =>
    ligne.morceaux.filter((m) => rooms.some((r) => qui(r) && r.wallIds?.includes(m.id))).reduce((t, m) => t + m.a - m.de, 0);
  // Vue du WC, c'est le WC qui change : le bureau, plus long que lui sur ce mur, ne lui est pas accolé.
  const plusCourte = (r: { id: string }) => prise((x) => x.id === r.id) < segLength(vu.mur) + 0.05;
  const moi = rooms.find((r) => r.id === garde);
  const chezMoi = (moi && cote(moi)) || ligne.cote;
  const miennes = new Set(
    rooms.filter((r) => r.id !== garde && r.wallIds?.some((id) => surLaLigne.has(id)) && cote(r) === -chezMoi && plusCourte(r)).map((r) => r.id),
  );
  // Celle qui tient aussi à une pièce restée là (ou à tout le logement, derrière elle) ne part pas : elle s'adapte.
  for (let change = true; change; ) {
    change = false;
    for (const r of rooms) {
      if (!miennes.has(r.id) || !rooms.some((x) => !miennes.has(x.id) && aElle(r).some((id) => x.wallIds?.includes(id)))) continue;
      miennes.delete(r.id);
      change = true;
    }
  }
  const murs = new Set(rooms.filter((r) => miennes.has(r.id)).flatMap(aElle));
  // Large comme le mur entier : ce n'est pas une pièce accolée, c'est l'autre moitié du logement.
  if (miennes.size === 0 || prise((r) => miennes.has(r.id)) > segLength(ligne.mur) - 0.05) return { pieces: [], murs: new Set() };
  return { pieces: [...miennes], murs };
}

/**
 * LE MUR A BOUGÉ D'UN SEUL TENANT, IL REPREND SES MORCEAUX, sous leurs noms : les
 * cloisons qui y arrivent glissent jusqu'à lui, chacune sur sa ligne. `null` : il
 * n'y a plus la place de l'un d'eux.
 */
export function recouper(
  avant: readonly WallSeg[],
  apres: WallSeg[],
  ligne: MurEntier,
  pas: Pt,
  /** Ces murs-là se décalent d'un bloc. */
  portes: ReadonlySet<string>,
): WallSeg[] | null {
  const mur = apres.find((w) => w.id === ligne.mur.id);
  if (!mur) return null;
  const u = unite(mur);
  const s = (p: Pt) => (p.x - mur.a.x) * u.x + (p.z - mur.a.z) * u.z;
  const parId = new Map(avant.map((w) => [w.id, w]));
  const debut = (m: Morceau) => (m.sens > 0 ? parId.get(m.id)!.a : parId.get(m.id)!.b);
  const noeuds = ligne.morceaux.slice(1).map(debut);
  const glisse = (p: Pt): Pt => ({ x: p.x + pas.x, z: p.z + pas.z });
  const tientLa = (p: Pt) => apres.filter((w) => w.id !== mur.id && w.type === 'wall' && niveauDe(w) === niveauDe(mur) && (pres(w.a, p) || pres(w.b, p)));
  const neufs = noeuds.map((p) => {
    // Ce qui y tenait a déjà suivi, jusqu'à ce mur : il s'arrête là.
    const suivi = avant.flatMap((w) => {
      const la = !ligne.ids.includes(w.id) && w.type === 'wall' && niveauDe(w) === niveauDe(mur) ? (['a', 'b'] as const).find((k) => pres(w[k], p)) : undefined;
      const q = la && apres.find((x) => x.id === w.id)?.[la];
      return q && !pres(q, p) && Math.abs((q.z - mur.a.z) * u.x - (q.x - mur.a.x) * u.z) < MEME_POINT ? [q] : [];
    })[0];
    if (suivi) return suivi;
    const la = tientLa(p);
    if (la.some((w) => portes.has(w.id))) return glisse(p);
    // Le plus d'équerre mène, comme pour `moveWall`.
    const droit = (w: WallSeg) => Math.abs(unite(w).x * u.z - unite(w).z * u.x);
    const meneur = la.sort((v, w) => droit(w) - droit(v))[0];
    if (!meneur || droit(meneur) < 0.17) return glisse(p);
    const v = unite(meneur);
    const t = ((mur.a.x - p.x) * u.z - (mur.a.z - p.z) * u.x) / (v.x * u.z - v.z * u.x);
    return { x: p.x + v.x * t, z: p.z + v.z * t };
  });
  const bornes = [mur.a, ...neufs, mur.b];
  if (bornes.some((p, i) => i > 0 && s(p) - s(bornes[i - 1]) < 0.02)) return null;
  const morceaux = ligne.morceaux.map((m, i) => {
    const [p, q] = m.sens > 0 ? [bornes[i], bornes[i + 1]] : [bornes[i + 1], bornes[i]];
    const w = parId.get(m.id)!;
    return { ...w, a: { ...p }, b: { ...q } };
  });
  const suivis = apres.map((w) => {
    if (w.id === mur.id || w.type !== 'wall' || niveauDe(w) !== niveauDe(mur)) return w;
    const v = parId.get(w.id);
    if (v && portes.has(w.id)) return { ...w, a: glisse(v.a), b: glisse(v.b) };
    const au = (p: Pt) => noeuds.findIndex((q) => pres(p, q));
    const [i, j] = [au(w.a), au(w.b)];
    return i < 0 && j < 0 ? w : { ...w, a: i < 0 ? w.a : { ...neufs[i] }, b: j < 0 ? w.b : { ...neufs[j] } };
  });
  return suivis.flatMap((w) => (w.id === mur.id ? morceaux : [w]));
}

/** Combien de murs une personne compte dans cette pièce : ce que le tableur écrit. */
export function combienDeMurs(walls: WallSeg[], parts: readonly PieceVue[], piece: PieceVue): number {
  const vus: MurEntier[] = [];
  for (const w of piece.walls) {
    const e = murEntier(walls, parts, w.id, piece.roomId);
    if (e && (e.piece ?? piece.roomId) === piece.roomId && !vus.some((v) => memeMur(v, e))) vus.push(e);
  }
  return vus.length;
}
