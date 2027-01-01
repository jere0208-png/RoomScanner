/**
 * LES LUMINAIRES DE LA VISITE, ALLUMÉS EN ENTRANT — demande du patron (31/12/2026) : « refais entièrement le système
 * d'éclairage, allume-les par défaut lors de la visite ».
 *
 * Ni bouton ni lampe à calculer pendant la marche : chaque luminaire donne ses FOYERS (voir `lumieres`), que le calcul du
 * jour ajoute à l'image des murs et des sols. Le calcul mesuré ici est celui de l'iPhone, compilé (`tools/essai-web/jour`).
 */
import { foyersDeLaScene, foyersEnNombres, NOMBRES_PAR_FOYER } from '../src/geometry/lumieres';
import { affinerSousLesLampes } from '../src/geometry/flaques';
import { groupesDesAppareils } from '../src/geometry/appareils3d';
import { maillageDesMeubles } from '../src/geometry/modeles3d';
import { buildScene, type ScenePalette } from '../src/geometry/scene3d';
import { wallFace, type Fixture } from '../src/geometry/electrical';
import type { CeilingFixture } from '../src/geometry/ceiling';
import { detectRooms, mergeColinear, splitAtJunctions, weldCorners, type WallSeg } from '../src/geometry/floorplan';

const PAL: ScenePalette = {
  floor: '#EEEEEE', floorStroke: '#CCCCCC', wall: '#FFFFFF', wallStroke: '#888888', wallTop: '#F4F4F4',
  wallTopStroke: '#949494', opening: '#B9C2CE', door: '#E8A13B', window: '#3EB8E5', passage: '#2F6BFF',
  object: '#D8E1F2', objectTop: '#E9EEF9', objectStroke: '#9FACBF',
};
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25,
});
const MURS = mergeColinear(
  splitAtJunctions(weldCorners([mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('w', 0, 3, 0, 0)])),
).map((w) => ({ ...w, roomId: 'room-1' }));
const ROOMS = detectRooms(MURS).map((r, i) => ({ id: `room-${i + 1}`, name: 'Séjour', wallIds: r.wallIds }));
const murDuNord = MURS.find((w) => Math.abs(w.a.z) < 1e-6 && Math.abs(w.b.z) < 1e-6)!;
const coteInterieur = (w: WallSeg): 1 | -1 => {
  const f = wallFace(w, undefined, 1);
  const mx = (w.a.x + w.b.x) / 2 + f.nx * 0.5;
  const mz = (w.a.z + w.b.z) / 2 + f.nz * 0.5;
  return mx > 0 && mx < 4 && mz > 0 && mz < 3 ? 1 : -1;
};

const fix = (id: string, kind: Fixture['kind'], w: WallSeg, along: number, height: number, o: Partial<Fixture> = {}): Fixture => ({
  id, kind, wallId: w.id, along, height, side: coteInterieur(w), ...o,
});

describe('ce que la scène envoie', () => {
  const fixtures = [fix('ap', 'applique', murDuNord, 1, 1.9), fix('i', 'inter', murDuNord, 3, 1.1)];
  const ceiling: CeilingFixture[] = [
    { id: 's', kind: 'spot', roomId: 'room-1', at: { x: 1, z: 1.5 } },
    { id: 'd', kind: 'dcl', roomId: 'room-1', at: { x: 2, z: 1.5 }, luminaire: { modele: 'abat-jour' } },
    { id: 'f', kind: 'daaf', roomId: 'room-1', at: { x: 3, z: 1.5 } },
  ];
  const scene = buildScene(MURS, [], [], { palette: PAL, rooms: ROOMS as never, showSurfaces: true, fixtures, ceiling });
  const foyers = foyersDeLaScene(scene.appareils ?? []);

  it('une applique, un spot, une suspension éclairent ; un détecteur de fumée, non', () => {
    const pres = (x: number, z: number) => foyers.filter((f) => Math.hypot(f.x - x, f.z - z) < 0.3);
    expect(pres(1, 1.5)).toHaveLength(1);
    expect(pres(2, 1.5).length).toBeGreaterThan(0);
    expect(pres(3, 1.5)).toHaveLength(0);
    // L'applique : devant son mur (z = 0), du côté de la pièce.
    const mur = foyers.filter((f) => f.z < 0.35);
    expect(mur.length).toBeGreaterThan(0);
    for (const f of mur) expect(f.z).toBeGreaterThan(0.05);
    // Le spot vise le sol ; la suspension éclaire de son diffuseur, sous le plafond et non contre lui.
    expect(pres(1, 1.5)[0].dy).toBeCloseTo(-1, 2);
    expect(Math.min(...pres(2, 1.5).map((f) => f.y))).toBeLessThan(2.3);
    expect(foyersEnNombres(foyers)).toHaveLength(foyers.length * NOMBRES_PAR_FOYER);
  });

  it('leurs matières partent marquées, réunies : quarante spots ne font pas quarante dessins', () => {
    const codes = (v: number[]) => { const c: number[] = []; for (let k = 0; k < v.length; k += 8 + v[k + 6] * 8 + v[k + 7]) c.push(v[k]); return c; };
    const beaucoup = Array.from({ length: 40 }, (_, k): CeilingFixture => ({ id: `s${k}`, kind: 'spot', roomId: 'room-1', at: { x: 0.3 + (k % 8) * 0.45, z: 0.4 + Math.floor(k / 8) * 0.5 } }));
    const avec = (c: CeilingFixture[]) => codes(maillageDesMeubles([], groupesDesAppareils(buildScene(MURS, [], [], { palette: PAL, rooms: ROOMS as never, showSurfaces: true, ceiling: c }).appareils ?? [], true)));
    expect(avec(beaucoup)).toEqual(avec(beaucoup.slice(0, 1)));
    expect(avec(beaucoup).length).toBeLessThanOrEqual(4);
    expect(avec(beaucoup).every((c) => c >= 100)).toBe(true);
    // Sans la marque (la maquette), rien ne la porte.
    expect(codes(maillageDesMeubles([], groupesDesAppareils(scene.appareils ?? []))).every((c) => c < 100)).toBe(true);
  });
});

const { cuire, programme } = require('../tools/essai-web/jour');
const siCompilateur = programme() ? describe : describe.skip;
siCompilateur('la lumière cuite', () => {
  /** Deux pièces de 3 m séparées par une cloison en x = 3, sans fenêtre ; le sol en carreaux de 25 cm. */
  const maillage: number[] = [];
  const quad = (p: number[][]) => { for (const t of [[0, 1, 2], [0, 2, 3]]) maillage.push(...t.flatMap((k) => p[k]), 0.95, 0.95, 0.95); };
  const plan = (x0: number, z0: number, x1: number, z1: number) => quad([[x0, 0, z0], [x1, 0, z1], [x1, 2.5, z1], [x0, 2.5, z0]]);
  plan(0, 0, 6, 0); plan(6, 0, 6, 3); plan(6, 3, 0, 3); plan(0, 3, 0, 0); plan(2.95, 0, 2.95, 3); plan(3.05, 3, 3.05, 0);
  quad([[0, 2.5, 0], [6, 2.5, 0], [6, 2.5, 3], [0, 2.5, 3]]);
  const sols: number[] = [];
  for (let x = 0; x < 24; x++) for (let z = 0; z < 12; z++) {
    const [a, b, c, d] = [x / 4, x / 4 + 0.25, z / 4, z / 4 + 0.25];
    sols.push(a, 0, c, a, 0, d, b, 0, d, a, 0, c, b, 0, d, b, 0, c);
  }
  const base = { maillage, sols: [1, 0, 0.7, 0.6, 0.5, sols.length / 9, ...sols], meubles: [] as number[], baies: [] as number[] };
  type Cuit = { largeur: number; hauteur: number; pixels: Uint8Array; uvSols: Float32Array; meubles: Float32Array };
  const auSol = (c: Cuit, x: number, z: number, canal = 1) => {
    for (let k = 0; k < sols.length / 3; k++) if (Math.abs(sols[k * 3] - x) < 0.01 && Math.abs(sols[k * 3 + 2] - z) < 0.01) {
      return c.pixels[(Math.floor(c.uvSols[k * 2 + 1] * c.hauteur) * c.largeur + Math.floor(c.uvSols[k * 2] * c.largeur)) * 4 + canal];
    }
    throw new Error('point absent');
  };
  const spot = (x: number, z: number, blanc = 2700) =>
    foyersEnNombres(foyersDeLaScene([{ id: 's', genre: 'plafond', plafond: 'spot', x, y: 2.5, z, nx: 0, nz: 1, luminaire: { modele: 'spot-rond', finition: 'blanc', taille: 0.085, angle: 0, blanc, intensite: 1 } as never }]));
  const eteint = cuire(base) as Cuit;
  const allume = cuire({ ...base, foyers: spot(1.5, 1.5) }) as Cuit;

  it('sans luminaire, l’image du jour ne change pas d’un ton', () => {
    expect(Buffer.from((cuire({ ...base, foyers: [] }) as Cuit).pixels).equals(Buffer.from(eteint.pixels))).toBe(true);
  });

  it('un spot fait un rond de lumière sous lui, et rien derrière la cloison', () => {
    expect(auSol(allume, 1.5, 1.5)).toBeGreaterThan(auSol(allume, 0.25, 0.25) + 15);
    expect(auSol(allume, 1.5, 1.5)).toBeGreaterThan(auSol(eteint, 1.5, 1.5) + 5);
    // De l'autre côté, une pièce sans luminaire : son jour ne baisse pas d'un ton.
    expect(auSol(allume, 4.5, 1.5)).toBe(auSol(eteint, 4.5, 1.5));
  });

  it('il n’est jamais brûlé, et un blanc chaud ne jaunit que ce qu’il éclaire', () => {
    for (let x = 1; x < 12; x++) for (let z = 1; z < 12; z++) expect(auSol(allume, x / 4, z / 4)).toBeLessThan(250);
    const jaune = (c: Cuit) => auSol(c, 1.5, 1.5, 0) - auSol(c, 1.5, 1.5, 2);
    expect(jaune(allume)).toBeGreaterThan(jaune(cuire({ ...base, foyers: spot(1.5, 1.5, 4000) }) as Cuit));
    expect(jaune(allume)).toBeLessThan(40);
  });

  it('une table fait son ombre sous elle ; le corps d’un luminaire n’en fait pas à sa lampe', () => {
    const plateau = (code: number) => {
      const v: number[] = [], i: number[] = [];
      for (const [ny, y] of [[1, 0.75], [-1, 0.6]]) { const r = v.length / 8; for (const [x, z] of [[1, 1], [2, 1], [2, 2], [1, 2]]) v.push(x, y, z, 0, ny, 0, 1, 0); i.push(r, r + 1, r + 2, r, r + 2, r + 3); }
      return [code, 0.5, 0.4, 0.3, 0.8, 0, v.length / 8, i.length, ...v, ...i];
    };
    const table = cuire({ ...base, meubles: plateau(1), foyers: spot(1.5, 1.5) }) as Cuit;
    const luminaire = cuire({ ...base, meubles: plateau(101), foyers: spot(1.5, 1.5) }) as Cuit;
    expect(auSol(table, 1.5, 1.5)).toBeLessThan(auSol(allume, 1.5, 1.5) - 10);
    expect(Math.abs(auSol(luminaire, 1.5, 1.5) - auSol(allume, 1.5, 1.5))).toBeLessThan(3);
  });

  // Une grande table de chêne, quatre coins ; une suspension en dôme au-dessus de son milieu.
  const table = (couleur = [0.72, 0.6, 0.45]) => {
    const v: number[] = [], i: number[] = [];
    for (const [ny, y] of [[1, 0.75], [-1, 0.7]]) { const r = v.length / 8; for (const [x, z] of [[0.6, 1], [2.4, 1], [2.4, 2], [0.6, 2]]) v.push(x, y, z, 0, ny, 0, 1, 0.3); i.push(r, r + 1, r + 2, r, r + 2, r + 3); }
    return [0, ...couleur, 0.8, 0, v.length / 8, i.length, ...v, ...i];
  };
  const dome = foyersDeLaScene([{ id: 'd', genre: 'plafond', plafond: 'dcl', x: 1.5, y: 2.5, z: 1.5, nx: 0, nz: 1, luminaire: { modele: 'dome', finition: 'noir', taille: 0.45, angle: 0, blanc: 2700, intensite: 1, descente: 0.95 } as never }]);
  const jourA = (m: Float32Array, x: number, z: number, y = 0.75) => {
    let [mieux, loin] = [NaN, 1e9];
    for (let k = 0; k < m[6]; k++) { const o = 8 + k * 8; const d = Math.hypot(m[o] - x, m[o + 2] - z); if (Math.abs(m[o + 1] - y) < 0.01 && m[o + 4] > 0.9 && d < loin) [mieux, loin] = [m[o + 6], d]; }
    return mieux;
  };

  it('une suspension pose une flaque chaude sur la table : vive au milieu, douce au bord', () => {
    const fine = affinerSousLesLampes(table(), dome);
    const c = cuire({ ...base, meubles: fine, foyers: foyersEnNombres(dome) }) as Cuit & { ambres: Float32Array };
    expect(jourA(c.meubles, 1.5, 1.5)).toBeGreaterThan(jourA(c.meubles, 0.6, 1) * 1.25);
    expect(Math.max(...c.ambres)).toBeGreaterThan(0.2);
    // Un plan de travail blanc s'éclaire aussi, sans brûler.
    const blanc = cuire({ ...base, meubles: affinerSousLesLampes(table([0.96, 0.96, 0.95]), dome), foyers: foyersEnNombres(dome) }) as Cuit;
    expect(jourA(blanc.meubles, 1.5, 1.5)).toBeLessThan(1.25);
    expect(jourA(blanc.meubles, 1.5, 1.5)).toBeGreaterThan(1);
  });

  // Vu sur l'iPhone simulé (31/12/2026) : le halo était au plafond, et le plateau, dessous, de la même clarté que le reste.
  it('sous un abat-jour, la table ronde se détache du sol, et son bord s’adoucit', () => {
    const abat = foyersDeLaScene([{ id: 'a', genre: 'plafond', plafond: 'dcl', x: 1.5, y: 2.5, z: 1.5, nx: 0, nz: 1, luminaire: { modele: 'abat-jour', finition: 'blanc', taille: 0.45, angle: 0, blanc: 2700, intensite: 1, descente: 0.75 } as never }]);
    const chene = [0.8, 0.73, 0.62];
    const m = affinerSousLesLampes(table(chene), abat);
    const milieu = (foyers: number[]) => jourA((cuire({ ...base, meubles: m, foyers }) as Cuit).meubles, 1.5, 1.5);
    const allumee = milieu(foyersEnNombres(abat));
    expect(allumee).toBeGreaterThan(milieu([]) * 1.2);
    expect(allumee).toBeGreaterThan(jourA((cuire({ ...base, meubles: m, foyers: foyersEnNombres(abat) }) as Cuit).meubles, 0.6, 1.5) * 1.15);
    expect(allumee * chene[0] ** 2.2).toBeLessThan(0.91); // vive, jamais brûlée
  });

  // Vu sur l'iPhone simulé : dans une chambre à quatre lampes, le drap écru virait au jaune citron.
  it('un tissu clair sous plusieurs lampes s’approche du blanc sans y buter', () => {
    const lampes = [0.9, 1.3, 1.7, 2.1].flatMap((x) => foyersDeLaScene([{ id: `l${x}`, genre: 'plafond', plafond: 'dcl', x, y: 2.5, z: 1.5, nx: 0, nz: 1, luminaire: { modele: 'dome', finition: 'noir', taille: 0.45, angle: 0, blanc: 3000, intensite: 1, descente: 0.95 } as never }]));
    const drap = [0.82, 0.79, 0.75];
    const m = affinerSousLesLampes(table(drap), lampes);
    m[0] = 2;
    const c = cuire({ ...base, meubles: m, foyers: foyersEnNombres(lampes) }) as Cuit;
    const vif = Math.max(...Array.from({ length: c.meubles[6] }, (_, k) => c.meubles[8 + k * 8 + 6]));
    expect(vif * drap[0] ** 2.2).toBeLessThan(0.91); // au-delà, le rouge et le vert saturent, et le bleu reste seul en arrière
    expect(vif).toBeGreaterThan(1.2); // il s'éclaire pour de bon
  });

  it('un plateau ne se découpe que sous une lampe, sans changer de forme', () => {
    const t = table();
    expect(affinerSousLesLampes(t, [])).toBe(t);
    expect(affinerSousLesLampes(t, dome.map((f) => ({ ...f, x: 9 })))).toBe(t);
    const f = affinerSousLesLampes([...t, ...t], dome);
    const aire = (m: number[]) => {
      let s = 0;
      for (let k = 0; k < m.length;) {
        const [nV, nI] = [m[k + 6], m[k + 7]]; const v = k + 8; const i = v + nV * 8;
        for (let q = 0; q < nI; q += 3) {
          const [a, b, c] = [0, 1, 2].map((e) => v + m[i + q + e] * 8);
          expect(Math.max(m[i + q], m[i + q + 1], m[i + q + 2])).toBeLessThan(nV);
          s += Math.abs((m[b] - m[a]) * (m[c + 2] - m[a + 2]) - (m[c] - m[a]) * (m[b + 2] - m[a + 2])) / 2;
        }
        k = i + nI;
      }
      return s;
    };
    expect(aire(f)).toBeCloseTo(aire([...t, ...t]), 6);
    expect(f[7] / 3).toBeGreaterThan(60);
    expect(f[7] / 3).toBeLessThan(500);
  });

  // Relevé sur l'iPhone simulé : allumer les lampes doublait la finesse des murs, et la tache de soleil s'y lisait en marches.
  it('une lampe ailleurs laisse la tache de soleil d’un mur douce, sans marches', () => {
    // Le mur z = 0 percé d'une fenêtre : le soleil tombe de biais sur le mur x = 0, dans la pièce sans lampe.
    const perce: number[] = [];
    for (const [x0, y0, x1, y1] of [[0, 0, 0.3, 2.5], [1.7, 0, 6, 2.5], [0.3, 0, 1.7, 0.4], [0.3, 2.2, 1.7, 2.5]]) {
      const p = [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]];
      for (const t of [[0, 1, 2], [0, 2, 3]]) perce.push(...t.flatMap((k) => p[k]), 0.95, 0.95, 0.95);
    }
    const scene = { ...base, maillage: [...maillage.slice(24), ...perce], baies: [1, 1.3, 0, 0.7, 0, 0.9, 0, 1] };
    const jour = cuire(scene) as Cuit & { uvMaillage: Float32Array };
    const soir = cuire({ ...scene, foyers: spot(4.5, 1.5) }) as Cuit & { uvMaillage: Float32Array };
    // La clarté d'un mur entre quatre points d'image, comme la carte graphique la lit.
    const lire = (c: typeof jour, mur: number, a: number, b: number) => {
      const uv = (s: number, k: number) => c.uvMaillage[mur * 6 + s * 2 + k];
      const x = (uv(0, 0) + (uv(1, 0) - uv(0, 0)) * a + (uv(2, 0) - uv(1, 0)) * b) * c.largeur - 0.5;
      const y = (uv(0, 1) + (uv(1, 1) - uv(0, 1)) * a + (uv(2, 1) - uv(1, 1)) * b) * c.hauteur - 0.5;
      const [x0, y0] = [Math.floor(x), Math.floor(y)];
      const p = (i: number, k: number) => c.pixels[((y0 + k) * c.largeur + x0 + i) * 4];
      return (p(0, 0) * (1 - x + x0) + p(1, 0) * (x - x0)) * (1 - y + y0) + (p(0, 1) * (1 - x + x0) + p(1, 1) * (x - x0)) * (y - y0);
    };
    let [ecart, clair, sombre] = [0, 0, 255];
    for (let a = 0.02; a < 1; a += 0.007) for (let b = 0.05; b < 0.95; b += 0.02) {
      const mur = 4; // le mur x = 0
      const j = lire(jour, mur, a, b);
      [clair, sombre] = [Math.max(clair, j), Math.min(sombre, j)];
      ecart = Math.max(ecart, Math.abs(j - lire(soir, mur, a, b)));
    }
    expect(clair - sombre).toBeGreaterThan(25); // le soleil touche bien un mur
    expect(ecart).toBeLessThan(6);
  });

  // Relevé sur l'iPhone simulé : au ras de la crédence, un sommet sur deux tombait dans le mur, et le plateau avait des dents sombres.
  it('le fond d’un plan de travail collé au mur est éclairé d’un seul tenant', () => {
    const lampe = foyersDeLaScene([{ id: 's', genre: 'plafond', plafond: 'spot', x: 1.5, y: 2.5, z: 0.6, nx: 0, nz: 1, luminaire: { modele: 'spot-rond', finition: 'blanc', taille: 0.085, angle: 0, blanc: 2700, intensite: 1 } as never }]);
    const v: number[] = [], i: number[] = [];
    for (const [ny, y] of [[1, 0.9], [-1, 0.86]]) { const r = v.length / 8; for (const [x, z] of [[0.6, 0.005], [2.4, 0.005], [2.4, 0.6], [0.6, 0.6]]) v.push(x, y, z, 0, ny, 0, 1, 0.3); i.push(r, r + 1, r + 2, r, r + 2, r + 3); }
    const m = affinerSousLesLampes([0, 0.72, 0.6, 0.45, 0.8, 0, v.length / 8, i.length, ...v, ...i], lampe);
    const c = cuire({ ...base, meubles: m, foyers: foyersEnNombres(lampe) }) as Cuit;
    const fond: number[] = [];
    for (let k = 0; k < c.meubles[6]; k++) { const o = 8 + k * 8; if (c.meubles[o + 4] > 0.9 && c.meubles[o + 2] < 0.01 && Math.abs(c.meubles[o] - 1.5) < 0.5) fond.push(c.meubles[o + 6]); }
    expect(fond.length).toBeGreaterThan(4);
    const devant = jourA(c.meubles, 1.5, 0.15, 0.9);
    for (const f of fond) expect(f).toBeGreaterThan(devant * 0.85);
  });
});
