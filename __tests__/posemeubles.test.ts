/**
 * LE BON SENS D'UNE POSE — le T2 créé de zéro au banc, le 01/01/2027. Sur ses
 * quatorze meubles choisis d'un appui, SEPT étaient à replacer : la table sur
 * le canapé, le meuble TV au milieu du séjour, le chevet derrière la porte, et
 * quatre meubles de cuisine dans la salle de bains.
 */
import { catalogItem } from '../src/geometry/catalogue';
import { meublesQuiSeChevauchent, type Pt } from '../src/geometry/floorplan';
import { juger, placer, places, placerTout, tient, type Article, type MeublePose, type PieceAMeubler } from '../src/geometry/poseMeubles';

const article = (cle: string): Article => {
  const i = catalogItem(cle)!;
  return { cle, category: i.category, width: i.w, depth: i.d, height: i.h, base: i.base };
};
/** Un battant de 83 : son quart de cercle, tenu pour un carré, et 40 cm derrière. */
const carre = (x0: number, z0: number, x1: number, z1: number): Pt[] => [
  { x: x0, z: z0 },
  { x: x1, z: z0 },
  { x: x1, z: z1 },
  { x: x0, z: z1 },
];
const piece = (x0: number, z0: number, x1: number, z1: number, o: Partial<PieceAMeubler> = {}): PieceAMeubler => ({
  contour: carre(x0, z0, x1, z1),
  portes: [],
  zones: [],
  fenetres: [],
  meubles: [],
  ...o,
});
const seg = (ax: number, az: number, bx: number, bz: number) => ({ a: { x: ax, z: az }, b: { x: bx, z: bz } });

/** Le séjour : 5,00 × 4,00. Entrée à gauche, salle de bains et chambre en bas, baie à droite. */
const sejour = (): PieceAMeubler =>
  piece(0, 0, 5, 4, {
    portes: [seg(0, 2.1, 0, 2.93), seg(0.32, 4, 1.15, 4), seg(2.9, 4, 3.73, 4)],
    zones: [carre(0, 2.1, 0.83, 2.93), carre(0.32, 3.17, 1.15, 4), carre(2.9, 3.17, 3.73, 4)],
    fenetres: [{ ...seg(5, 0.8, 5, 3.2), bas: 0 }],
  });
/** La chambre : 3,40 × 3,00, la porte en haut, la fenêtre à droite. */
const chambre = (): PieceAMeubler =>
  piece(0, 0, 3.4, 3, { portes: [seg(1.3, 0, 2.13, 0)], zones: [carre(1.4, 0, 2.03, 0.4)], fenetres: [{ ...seg(3.4, 0.9, 3.4, 2.1), bas: 1 }] });
const bains = (): PieceAMeubler => piece(0, 0, 2, 2.4, { portes: [seg(0.5, 0, 1.33, 0)], zones: [carre(0.6, 0, 1.23, 0.4)] });

/** Un appui après l'autre, comme au doigt : chacun se pose, le suivant fait avec. */
function meubler(p: PieceAMeubler, cles: string[]): MeublePose[] {
  for (const cle of cles) {
    const a = article(cle);
    const ou = placer(p, a);
    if (!ou) throw new Error(`${cle} ne tient pas`);
    p.meubles.push({ id: cle + p.meubles.length, cle, category: a.category, cx: ou.x, cz: ou.z, width: a.width, depth: a.depth, yaw: ou.yaw, bas: a.base ?? 0, haut: (a.base ?? 0) + a.height });
  }
  return p.meubles;
}
const par = (ms: MeublePose[], cle: string) => ms.find((m) => m.cle === cle)!;
const dos = (m: MeublePose) => ({ x: -Math.sin(m.yaw), z: Math.cos(m.yaw) });
/** Jusqu'au mur, dans son dos (m). */
const jourDerriere = (m: MeublePose, p: PieceAMeubler) => {
  const d = dos(m);
  const xs = p.contour.map((q) => q.x);
  const zs = p.contour.map((q) => q.z);
  const t = Math.abs(d.x) > 0.5 ? ((d.x > 0 ? Math.max(...xs) : Math.min(...xs)) - m.cx) / d.x : ((d.z > 0 ? Math.max(...zs) : Math.min(...zs)) - m.cz) / d.z;
  return t - m.depth / 2;
};
const ecart = (a: MeublePose, b: MeublePose) => Math.hypot(a.cx - b.cx, a.cz - b.cz);

describe('les quatorze meubles du T2, un appui chacun', () => {
  const salon = sejour();
  const lit = chambre();
  const eau = bains();
  // Sans cuisine, l'évier, la plaque et le réfrigérateur vont au séjour (voir `pieceDuMeuble`).
  meubler(salon, ['canape3', 'tableBasse', 'meubleTv', 'tableRepas', 'meubleBas120', 'frigo', 'evier', 'plaque']);
  meubler(lit, ['lit140', 'chevet', 'armoire2p']);
  meubler(eau, ['douche', 'meubleVasque', 'wc']);
  const tout: [PieceAMeubler, MeublePose][] = [salon, lit, eau].flatMap((p) => p.meubles.map((m): [PieceAMeubler, MeublePose] => [p, m]));

  it('AUCUN N’EST À REPLACER : ni sur un autre, ni devant une porte, ni en travers', () => {
    const aReprendre = tout.filter(([p, m]) => !tient(juger(p, m))).map(([p, m]) => [m.cle, juger(p, m)]);
    expect(tout).toHaveLength(14);
    expect(aReprendre).toEqual([]);
  });

  it('et l’on se sert des autres : seule la cuisine est à l’étroit', () => {
    // Trois portes, une baie, un canapé de 2,28 m posé d'abord : il ne reste nulle part 2,60 m de mur.
    const genes = tout.filter(([p, m]) => juger(p, m).length > 0).map(([, m]) => m.cle);
    expect(genes.filter((c) => !['meubleBas120', 'frigo', 'evier', 'plaque', 'tableRepas'].includes(c!))).toEqual([]);
    // À deux, le réfrigérateur mordait de deux centimètres sur la télé, et le plan les cernait de rouge.
    expect(genes.length).toBeLessThanOrEqual(3);
    for (const p of [salon, lit, eau]) {
      expect(meublesQuiSeChevauchent(p.meubles.map((m) => ({ id: m.cle!, cx: m.cx, cz: m.cz, width: m.width, depth: m.depth, yaw: m.yaw, y0: m.bas, y1: m.haut })))).toEqual([]);
    }
  });

  it('tous dos au mur, sauf les deux tables', () => {
    const loin = tout.filter(([p, m]) => !/^table/.test(m.cle!) && jourDerriere(m, p) > 0.02).map(([, m]) => m.cle);
    expect(loin).toEqual([]);
  });

  it('la table basse est devant le canapé, et la télé en face', () => {
    const [c, b, t] = ['canape3', 'tableBasse', 'meubleTv'].map((k) => par(salon.meubles, k));
    const d = dos(c);
    expect((c.cx - b.cx) * d.x + (c.cz - b.cz) * d.z).toBeGreaterThan(0.9);
    expect(ecart(c, b)).toBeLessThan(1.5);
    // Deux portes prennent le mur d'en face : elle est devant, de biais, jamais derrière.
    expect((c.cx - t.cx) * d.x + (c.cz - t.cz) * d.z).toBeGreaterThan(0.5);
  });

  it('le mur d’en face est libre : la télé y va, dans l’axe', () => {
    const p = piece(0, 0, 4, 4, { portes: [seg(0, 0.2, 0, 1.03)], zones: [carre(0, 0.2, 0.83, 1.03)] });
    const [c, m, t] = meubler(p, ['canape3', 'meubleTv', 'tv']);
    const d = dos(c);
    for (const e of [m, t]) {
      expect(dos(e).x * d.x + dos(e).z * d.z).toBeLessThan(-0.99);
      expect(Math.abs((e.cx - c.cx) * d.z - (e.cz - c.cz) * d.x)).toBeLessThan(0.3);
    }
    expect(ecart(m, t)).toBeLessThan(0.3);
  });

  it('le chevet touche la tête du lit', () => {
    const [l, c] = ['lit140', 'chevet'].map((k) => par(lit.meubles, k));
    const d = dos(l);
    expect(Math.abs((c.cx - l.cx) * d.z - (c.cz - l.cz) * d.x)).toBeCloseTo((l.width + c.width) / 2 + 0.03, 2);
    expect(jourDerriere(c, lit)).toBeLessThan(0.02);
  });

  it('la cuisine d’abord : elle se suit sans un jour, et le salon va plus loin', () => {
    const p = sejour();
    const cui = meubler(p, ['meubleBas120', 'evier', 'plaque', 'frigo']).slice();
    for (const m of cui) expect(Math.min(...cui.filter((o) => o !== m).map((o) => ecart(m, o) - (m.width + o.width) / 2))).toBeLessThan(0.02);
    expect(new Set(cui.map((m) => m.yaw.toFixed(2))).size).toBe(1);
    meubler(p, ['canape2', 'tableRepas', 'meubleTvSuspendu']);
    expect(p.meubles.filter((m) => !tient(juger(p, m)))).toEqual([]);
  });
});

describe('juger', () => {
  const pose = (cle: string, cx: number, cz: number, yaw = 0): MeublePose => {
    const a = article(cle);
    return { cle, cx, cz, yaw, width: a.width, depth: a.depth, bas: a.base ?? 0, haut: (a.base ?? 0) + a.height };
  };
  const sortes = (p: PieceAMeubler, m: MeublePose) => juger(p, m).map((d) => d.sorte);

  it('dans un mur, devant une porte, sur un autre : grave', () => {
    expect(sortes(sejour(), pose('canape3', 2.5, 0.2))).toContain('mur');
    expect(sortes(sejour(), pose('biblio', 0.5, 2.5))).toContain('porte');
    const p = { ...sejour(), meubles: [pose('canape3', 2.5, 0.5, Math.PI)] };
    expect(sortes(p, pose('tableRepas', 2.5, 1))).toContain('chevauche');
    for (const m of [pose('canape3', 2.5, 0.2), pose('biblio', 0.5, 2.5)]) expect(tient(juger(sejour(), m))).toBe(false);
  });

  it('une armoire devant la fenêtre se dit, sans être interdite ; une commode sous l’allège, non', () => {
    const d = juger(chambre(), pose('armoire2p', 3.4 - 0.3, 1.5, -Math.PI / 2));
    expect(d.map((x) => x.sorte)).toContain('fenetre');
    expect(tient(d)).toBe(true);
    expect(sortes(chambre(), pose('commode', 3.4 - 0.26, 1.5, -Math.PI / 2))).not.toContain('fenetre');
  });

  it('un couloir coupé entre deux portes : grave ; un tapis, une chaise, un tableau ne coupent rien', () => {
    const couloir = piece(0, 0, 4, 1.2, { portes: [seg(0, 0.2, 0, 1), seg(4, 0.2, 4, 1)] });
    expect(sortes(couloir, pose('bureau160', 2, 0.41, Math.PI))).toContain('passage');
    expect(sortes(couloir, pose('tapis', 2, 0.6))).not.toContain('passage');
    expect(sortes(couloir, pose('chaise', 2, 0.3))).not.toContain('passage');
    expect(sortes(couloir, pose('meubleChaussures', 2, 0.1, Math.PI))).not.toContain('passage');
  });

  it('un meuble ne se reproche pas sa propre place', () => {
    const p = { ...chambre(), meubles: [{ ...pose('lit140', 1.7, 1.95), id: 'x' }] };
    expect(juger(p, p.meubles[0]).filter((d) => d.sorte === 'chevauche')).toEqual([]);
  });
});

describe('places', () => {
  it('plusieurs, vraiment différentes, toutes tenables, la meilleure d’abord', () => {
    const p = sejour();
    const trois = places(p, article('canape3'), 3);
    expect(trois.length).toBeGreaterThan(1);
    for (const [i, x] of trois.entries()) for (const y of trois.slice(i + 1)) expect(x.mur !== y.mur || Math.hypot(x.x - y.x, x.z - y.z) >= 1).toBe(true);
    expect([...trois].sort((a, b) => a.note - b.note)).toEqual(trois);
    expect(placer(p, article('canape3'))).toEqual(trois[0]);
  });

  it('ce que `placer` rend, `juger` l’accepte, pour tout le catalogue posé dans le séjour', () => {
    for (const cle of ['fauteuil', 'chaise', 'plante', 'lampadaire', 'tapis', 'buffet', 'bureau', 'piano', 'tableRonde', 'biblio', 'tv', 'commode', 'lit90']) {
      const p = sejour();
      meubler(p, ['canape3', 'tableBasse']);
      const a = article(cle);
      const ou = placer(p, a);
      if (!ou) continue;
      const m = { cle, category: a.category, cx: ou.x, cz: ou.z, yaw: ou.yaw, width: a.width, depth: a.depth, bas: a.base ?? 0, haut: (a.base ?? 0) + a.height };
      expect([cle, tient(juger(p, m))]).toEqual([cle, true]);
    }
  });

  it('ça ne tient pas : rien, plutôt qu’une place fausse', () => {
    expect(placer(piece(0, 0, 1.4, 1), article('canape3'))).toBeNull();
  });

  it('la même pièce rend les mêmes places', () => {
    expect(places(sejour(), article('tableRepas'), 3)).toEqual(places(sejour(), article('tableRepas'), 3));
  });

  it('une pièce en L, un mur de biais : jamais dehors', () => {
    const L: PieceAMeubler = { ...piece(0, 0, 1, 1), contour: [{ x: 0, z: 0 }, { x: 5, z: 0 }, { x: 5, z: 2.4 }, { x: 2.6, z: 2.4 }, { x: 2.6, z: 5 }, { x: 0, z: 5 }] };
    const biais: PieceAMeubler = { ...piece(0, 0, 1, 1), contour: [{ x: 0, z: 0 }, { x: 4, z: 0.6 }, { x: 4, z: 4 }, { x: 0, z: 4 }] };
    for (const p of [L, biais]) for (const cle of ['lit140', 'canape3', 'armoire2p', 'tableRepas'])
      for (const x of places(p, article(cle), 4)) expect(x.defauts.some((d) => d.grave)).toBe(false);
  });
});

describe('placerTout', () => {
  it('garde la place imposée, et range le reste autour', () => {
    const r = placerTout(sejour(), [
      { ...article('tableBasse') },
      { ...article('canape3'), impose: { x: 1.9, z: 0.48, yaw: Math.PI } },
    ]);
    expect(r.refuses).toEqual([]);
    expect(r.poses.map((m) => m.rang)).toEqual([0, 1]);
    expect(r.poses[1]).toMatchObject({ cx: 1.9, cz: 0.48 });
    expect(r.poses[0].cx).toBeCloseTo(1.9, 1);
  });

  it('dit ce qui n’a pas tenu, et pourquoi', () => {
    const r = placerTout(sejour(), [{ ...article('canape3'), impose: { x: 0, z: 0, yaw: 0 } }]);
    expect(r.poses).toEqual([]);
    expect(r.refuses[0].defauts.map((d) => d.sorte)).toContain('mur');
  });

  it('six chaises autour de la table, aucune en double', () => {
    const r = placerTout(sejour(), [article('tableRepas'), ...Array.from({ length: 6 }, () => article('chaise'))]);
    const chaises = r.poses.filter((m) => m.cle === 'chaise');
    expect(chaises.length).toBeGreaterThanOrEqual(4);
    for (const c of chaises) expect(Math.min(...chaises.filter((o) => o !== c).map((o) => ecart(c, o)))).toBeGreaterThan(0.44);
  });
});
if (process.env.VOIR_POSES)
  it('dessine', () => {
    const [s, c, b] = [sejour(), chambre(), bains()];
    meubler(s, ['canape3', 'tableBasse', 'meubleTv', 'tableRepas', 'meubleBas120', 'frigo', 'evier', 'plaque']);
    meubler(c, ['lit140', 'chevet', 'armoire2p', 'chevet', 'commode']);
    meubler(b, ['douche', 'meubleVasque', 'wc']);
    const t = sejour();
    meubler(t, ['meubleBas120', 'evier', 'plaque', 'frigo', 'canape2', 'tapis', 'tableBasse', 'meubleTv', 'tv', 'tableRepas', 'chaise', 'chaise', 'chaise', 'chaise', 'plante']);
    const u = piece(0, 0, 4, 5, { portes: [seg(1, 0, 1.83, 0)], zones: [carre(1, 0, 1.83, 0.83)], fenetres: [{ ...seg(1, 5, 3, 5), bas: 1 }] });
    meubler(u, ['canapeAngle', 'tapis', 'tableBasse', 'meubleTv', 'tv', 'fauteuil', 'tableRonde', 'chaise', 'chaise', 'buffet', 'lampadaire', 'plante']);
    require('fs').writeFileSync(process.env.VOIR_POSES, JSON.stringify([s, c, b, t, u]));
  });
