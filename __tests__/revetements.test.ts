/**
 * LA CRÉDENCE ET LA FAÏENCE — inventaire du logement (30/12/2026) : le mur
 * derrière la plaque et celui de la douche étaient peints comme un salon.
 */
import { colonnes } from '../src/geometry/revetements';
import { luminance, mixHex } from '../src/geometry/appearance';
import { CATALOGUE, catalogTransform } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import { buildScene, type Face3D } from '../src/geometry/scene3d';
import { maillageDeLaMaquette } from '../src/geometry/maquette3d';
import { maillageDeLaVisite, oublierLesAretesGardees } from '../src/geometry/visite3d';
import { MAQUETTE, matieresDesSols, plinthesDesPieces } from '../src/ui/maquette';

const mur = (id: string, ax: number, az: number, bx: number, bz: number) =>
  ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as WallSeg;
const MURS = [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('o', 0, 3, 0, 0)];
const FENETRE = { id: 'f', type: 'window', a: { x: 1, z: 0 }, b: { x: 1.6, z: 0 }, height: 1.1, yCenter: 1.65 } as WallSeg;
const meuble = (key: string, x: number, z: number) => {
  const item = CATALOGUE.flatMap((f) => f.items).find((i) => i.key === key)!;
  return { id: key, category: item.category, width: item.w, depth: item.d, height: item.h, transform: catalogTransform(item, x, z, 0), modele: key };
};
const rooms = [{ id: 'p', name: 'Cuisine', wallIds: ['n', 'e', 's', 'o'] }];
const faces = (objets: unknown[], baies: WallSeg[] = [], avec = true) =>
  buildScene(MURS, baies, objets as never, {
    palette: MAQUETTE, showSurfaces: true, showSol: true, rooms: rooms as never, matieres: matieresDesSols(rooms),
    ...(avec ? { plinthes: plinthesDesPieces(rooms) } : {}),
  }).faces;
/** La crédence est assortie au carrelage de la cuisine : sa teinte, ses cinq tons. */
const DU_SOL = mixHex(MAQUETTE.floor, '#E3E6E4', 0.6);
const CREDENCE = [0, 0.055, 0.02, 0.085, 0.035].map((k) => mixHex(DU_SOL, '#8E867A', k));
/** L'étendue de plusieurs carreaux le long du mur du nord : gauche, droite, bas, haut. */
const etendue = (fs: Face3D[]) => [Math.min(...fs.flatMap((f) => f.pts.map((q) => q.x))), Math.max(...fs.flatMap((f) => f.pts.map((q) => q.x))), Math.min(...fs.map((f) => ys(f)[0])), Math.max(...fs.map((f) => ys(f)[1]))];
/** Dans la douche, un blanc chaud, et cinq tons voisins : aucun carreau n'a celui de son voisin. */
const FAIENCE = mixHex(mixHex(MAQUETTE.floor, '#E3E6E4', 0.6), '#F1EEE8', 0.62);
const TONS = [0, 0.055, 0.02, 0.085, 0.035].map((k) => mixHex(FAIENCE, '#8E867A', k));
/** Les panneaux posés sur les murs : ni meuble, ni maçonnerie (elle a son numéro de pan), ni plinthe. */
const panneaux = (objets: unknown[], baies: WallSeg[] = [], haut = 0.5) =>
  faces(objets, baies).filter(
    (f) => !f.meuble && [...CREDENCE, ...TONS].includes(f.fill!) && !f.isFloor && f.panId === undefined && f.wallId && f.fill && f.pts.length === 4 && Math.abs(f.normal?.y ?? 1) < 1e-6 && large(f) > 0.05 && f.cutaway === undefined && ys(f)[1] > haut,
  );
/** Les carreaux : ce que la douche pose de plus large que trois millimètres. */
const carreaux = (objets: unknown[]) => panneaux(objets, [], 0).filter((f) => f.luisant && ys(f)[1] - ys(f)[0] > 0.05);
const large = (f: Face3D) => Math.hypot(f.pts[1].x - f.pts[0].x, f.pts[1].z - f.pts[0].z);
const ys = (f: Face3D) => [Math.min(...f.pts.map((p) => p.y)), Math.max(...f.pts.map((p) => p.y))];

it('pose une crédence d’un seul tenant derrière l’évier et ses voisins', () => {
  const p = panneaux([meuble('evier', 1.4, 0.302), meuble('meubleBas', 2.1, 0.302)]);
  const [g, d, bas, haut] = etendue(p);
  expect(d - g).toBeCloseTo(1.4, 2);
  expect([bas, haut].map((y) => Math.round(y * 1000))).toEqual([900, 1450]);
  // Du seul rang de grands carreaux du sol, deux entiers et la coupe au bout.
  expect(p.map((f) => Math.round(large(f) * 100)).sort()).toEqual([19, 60, 60]);
  expect(p.every((f) => f.luisant)).toBe(true);
  // Devant le mur, de huit millimètres : ni dedans, ni confondue avec lui.
  expect(p[0].pts[0].z).toBeCloseTo(0.008, 3);
});

it('court aussi derrière le lave-linge glissé sous le même plan de travail', () => {
  const linge = { ...meuble('ll', 2, 0.302), height: 0.9 };
  const long = (fs: Face3D[]) => etendue(fs)[1] - etendue(fs)[0];
  expect(long(panneaux([meuble('evier', 1.3, 0.302), linge]))).toBeCloseTo(0.8, 2);
  const p = panneaux([meuble('evier', 1.3, 0.302), { ...linge, attributes: ['SousPlan:oui'] }]);
  expect(long(p)).toBeCloseTo(1.4, 2);
});

it('passe sous la fenêtre sans la couvrir', () => {
  const p = panneaux([meuble('evier', 1.3, 0.302)], [FENETRE]);
  const dessous = p.filter((f) => f.pts.every((q) => q.x > 0.99 && q.x < 1.61));
  expect(dessous.length).toBeGreaterThan(0);
  expect(etendue(dessous)[3]).toBeCloseTo(1.1, 3);
});

it('n’en pose ni derrière un meuble bas tout seul, ni derrière un îlot', () => {
  expect(panneaux([meuble('meubleBas', 2, 0.302)])).toHaveLength(0);
  expect(panneaux([meuble('evier', 2, 1.5)])).toHaveLength(0);
});

it('ne pose pas de carreaux derrière une baignoire îlot : elle se tient à distance du mur', () => {
  expect(carreaux([meuble('baignoire', 2, 0.38)]).length).toBeGreaterThan(0);
  expect(carreaux([meuble('baignoireIlot', 2, 0.42)])).toHaveLength(0);
});

it('carrelle les murs de la douche sur sept rangs entiers, et eux seuls', () => {
  const p = carreaux([meuble('douche', 0.452, 0.452)]);
  expect(new Set(p.map((f) => f.wallId))).toEqual(new Set(['n', 'o']));
  // Quatre-vingt-dix centimètres : un carreau entier dans l'angle, une coupe au bord.
  expect(p).toHaveLength(2 * 7 * 2);
  for (const f of p) expect(ys(f)[1] - ys(f)[0]).toBeCloseTo(0.3, 6);
  expect(Math.min(...p.map((f) => ys(f)[0]))).toBe(0);
  const duNord = p.filter((f) => f.wallId === 'n').map((f) => [Math.min(...f.pts.map((q) => q.x)), large(f)]);
  for (const [x, l] of duNord) expect(l).toBeCloseTo(x < 0.3 ? 0.6 : 0.288, 2);
  // Une douche à trois centimètres de l'angle ne laisse pas une bande de peinture : on carrelle jusqu'au mur.
  const bord = (x: number) => Math.min(...faces([meuble('douche', x, 0.452)]).filter((f) => f.wallId === 'n' && f.normal?.z === 1 && f.pts.every((q) => Math.abs(q.z - 0.008) < 1e-6)).flatMap((f) => f.pts.map((q) => q.x)));
  expect(bord(0.482)).toBeCloseTo(bord(0.452), 3);
});

it('ne donne jamais le même ton à deux carreaux voisins', () => {
  const p = carreaux([meuble('baignoire', 2, 0.38)]).filter((f) => f.wallId === 'n');
  const cle = (f: Face3D) => [Math.min(...f.pts.map((q) => q.x)), ys(f)[0]] as const;
  let vus = 0;
  for (const a of p) for (const b of p) {
    const [dx, dy] = [cle(b)[0] - cle(a)[0], cle(b)[1] - cle(a)[1]];
    const cote = Math.abs(dy) < 1e-6 && dx > 0.05 && dx < 0.61;
    const dessus = Math.abs(dx) < 1e-6 && dy > 0.05 && dy < 0.31;
    if (!cote && !dessus) continue;
    vus++;
    expect(a.fill).not.toBe(b.fill);
  }
  expect(vus).toBeGreaterThan(20);
});

it('coupe pareil aux deux bouts plutôt que de finir sur un filet', () => {
  const tailles = (L: number) => colonnes(L).map(([a, b]) => Math.round((b - a) * 100));
  expect(tailles(0.9)).toEqual([60, 30]);
  expect(tailles(1.8)).toEqual([60, 60, 59]);
  expect(tailles(1.25)).toEqual([32, 60, 32]);
});

it('taille les joints dans le panneau : ni trou, ni recouvrement, ni matière de plus', () => {
  const avec = faces([meuble('douche', 0.452, 0.452)]);
  // Tout ce qui est à huit millimètres du mur du nord, carreaux et joints : la même aire qu'un panneau plein.
  const devant = avec.filter((f) => f.wallId === 'n' && f.normal?.z === 1 && f.pts.every((q) => Math.abs(q.z - 0.008) < 1e-6));
  const aire = devant.reduce((s, f) => s + large(f) * (ys(f)[1] - ys(f)[0]), 0);
  const xs = devant.flatMap((f) => f.pts.map((q) => q.x));
  expect(aire).toBeCloseTo((Math.max(...xs) - Math.min(...xs)) * 7 * 0.303, 5);
  // Cinq tons de carreau et le joint : des couleurs de face, pas un lot de dessin de plus (voir plus bas).
  expect(new Set(devant.map((f) => f.fill)).size).toBe(6);
  const lots = (f: Face3D[]) => {
    const m = maillageDeLaMaquette(f, { sansMeubles: true });
    return [m.legers.length, m.textures.length, m.maillage.length];
  };
  expect(lots(avec)).toEqual(lots(faces([])));
});

it('accorde la faïence au carrelage choisi dans « Décorer »', () => {
  const teinte = (hex?: string) =>
    buildScene(MURS, [], [meuble('douche', 0.452, 0.452)] as never, {
      palette: MAQUETTE, showSurfaces: true, showSol: true, rooms: rooms as never, matieres: matieresDesSols(rooms), plinthes: { p: true },
      sols: hex ? { p: { hex, motif: 'carrelage' } } : {},
    }).faces.find((f) => f.wallId === 'n' && f.normal?.z === 1 && f.pts.every((q) => Math.abs(q.z - 0.008) < 1e-6) && large(f) > 0.1)!.fill;
  expect(teinte()).toBe(FAIENCE);
  expect(parseInt(teinte('#5F6468')!.slice(1, 3), 16)).toBeLessThan(parseInt(FAIENCE.slice(1, 3), 16) - 30);
});

it('pose une prise du plan de travail sur la crédence, pas dessous', () => {
  const prise = { id: 'pr', kind: 'prise', wallId: 'n', along: 1.4, height: 1.1, side: 1 };
  const z = (objets: unknown[]) =>
    buildScene(MURS, [], objets as never, {
      palette: MAQUETTE, showSurfaces: true, showSol: true, rooms: rooms as never, plinthes: { p: true }, fixtures: [prise] as never,
    }).appareils!.map((a) => a.z);
  const [nu] = z([]);
  expect(Math.abs(nu)).toBeLessThan(0.001);
  // Le fond de la prise passe devant les huit millimètres du panneau.
  expect(z([meuble('evier', 1.4, 0.302)])[0]).toBeCloseTo(nu + 0.008, 5);
});

it('reste hors du canevas et des documents', () => {
  const n = (avec: boolean) => faces([meuble('evier', 1.4, 0.302)], [], avec).filter((f) => !f.meuble && f.pts.some((q) => Math.abs(q.y - 1.45) < 1e-3)).length;
  expect(n(true)).toBeGreaterThan(0);
  expect(n(false)).toBe(0);
});

it('déplacer une douche ne refait pas les arêtes du bâti', () => {
  // Relevé de fluidité, 30 pièces : 7 → 217 ms à chaque lâcher, quand la faïence entrait dans le calcul.
  for (const maille of [maillageDeLaMaquette, maillageDeLaVisite]) {
    oublierLesAretesGardees();
    const aretes = (x: number) => maille(faces([meuble('douche', x, 0.452)]), { sansMeubles: true }).aretes;
    expect(aretes(1.2)).toBe(aretes(1.3));
  }
});

describe('la crédence assortie prend la matière du sol choisi', () => {
  const pose = (sol: { hex: string; motif?: 'parquet' | 'carrelage' | null } | undefined, objets: unknown[] = [meuble('evier', 1.4, 0.302)]) =>
    buildScene(MURS, [], objets as never, {
      palette: MAQUETTE, showSurfaces: true, showSol: true, rooms: rooms as never, matieres: matieresDesSols(rooms), plinthes: { p: true }, sols: sol ? { p: sol } : {},
    }).faces.filter((f) => f.wallId === 'n' && !f.meuble && f.normal?.z === 1 && f.pts.every((q) => Math.abs(q.z - 0.008) < 1e-6) && ys(f)[1] > 0.95 && large(f) > 0.01);
  const ligne = (valeur: string) => [{ ...meuble('evier', 1.4, 0.302), attributes: [`Credence:${valeur}`] }];
  const teinteDuSol = (sol: { hex: string }) => mixHex(MAQUETTE.floor, sol.hex, 0.85);

  it('choisie, un carrelage donne ses carreaux, qui luisent ; un parquet ses lames, mates', () => {
    const grisFonce = { hex: '#5F6468', motif: 'carrelage' as const };
    const chene = { hex: '#B98F66', motif: 'parquet' as const };
    const [carreaux60, lames] = [pose(grisFonce, ligne('assortie')), pose(chene, ligne('assortie'))];
    expect(carreaux60.some((f) => f.fill === teinteDuSol(grisFonce))).toBe(true);
    expect(carreaux60.every((f) => f.luisant || ys(f)[1] - ys(f)[0] < 0.01 || large(f) < 0.01)).toBe(true);
    expect(lames.some((f) => f.fill === teinteDuSol(chene))).toBe(true);
    expect(lames.some((f) => f.luisant)).toBe(false);
    // Quatre rangs de lames dans cinquante-cinq centimètres.
    expect(new Set(lames.filter((f) => ys(f)[1] - ys(f)[0] > 0.1).map((f) => Math.round(ys(f)[0] * 100))).size).toBe(4);
  });

  it('sans choix : le carrelage du sol, sinon un revêtement clair et lavable, jamais des lames de bois', () => {
    const carrelage = { hex: '#5F6468', motif: 'carrelage' as const };
    expect(pose(carrelage).map((f) => f.fill)).toEqual(pose(carrelage, ligne('assortie')).map((f) => f.fill));
    for (const sol of [{ hex: '#B98F66', motif: 'parquet' as const }, { hex: '#9A9A97', motif: null }]) {
      const bois = pose(sol);
      // Façades de bois : de petits carreaux clairs qui luisent.
      const carreaux = bois.filter((f) => f.luisant);
      expect(carreaux.length).toBeGreaterThan(8);
      expect(Math.max(...carreaux.map(large))).toBeLessThan(0.201);
      expect(Math.min(...carreaux.map((f) => luminance(f.fill!)))).toBeGreaterThan(0.8);
      expect(bois.some((f) => f.fill === teinteDuSol(sol))).toBe(false);
      // Façades franches : un panneau uni, clair.
      const franches = pose(sol, [{ ...meuble('evier', 1.4, 0.302), teinte: '#39544C' }]);
      expect(new Set(franches.map((f) => f.fill)).size).toBe(1);
      expect(luminance(franches[0].fill!)).toBeGreaterThan(0.75);
    }
  });

  it('un béton, une moquette ne donnent que leur teinte ; la crédence choisie passe devant, où qu’on l’ait choisie', () => {
    const beton = pose({ hex: '#9A9A97', motif: null }, ligne('assortie'));
    expect(new Set(beton.map((f) => f.fill)).size).toBe(1);
    const choisie = pose({ hex: '#B98F66', motif: 'parquet' }, [meuble('meubleBas', 0.5, 0.302), { ...meuble('evier', 1.2, 0.302), attributes: ['Credence:blanc'] }]);
    expect(new Set(choisie.map((f) => f.fill))).toEqual(new Set(['#F1F0EC']));
  });
});
