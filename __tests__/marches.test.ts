/**
 * LA MARCHE ENTRE DEUX PIÈCES (`src/geometry/marches`), du relevé au plan fini.
 * Banc : `tools/epreuves/marches`. Le tableau complet se demande :
 * `MARCHES=/chemin/tableau.txt N=200 SCENE=saut npx jest --runTestsByPath __tests__/marches.test.ts`.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
}));
import { writeFileSync } from 'fs';
import { pointInPolygon } from '../src/geometry/appearance';
import { roomParts, type WallSeg } from '../src/geometry/floorplan';
import { buildScene } from '../src/geometry/scene3d';
import { useScanStore } from '../src/store/scanStore';
import { MAQUETTE } from '../src/ui/maquette';
import { BRUITS_DES_SOLS, MARCHES, SANS_MARCHE, releverLesSols, type BruitDesSols } from '../tools/epreuves/marches';
import { hasard } from '../tools/epreuves/scenesDuScan';

const st = () => useScanStore.getState();
const vider = () => {
  st().reset();
  useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
};
/** Le sol de la 3D, vu d'en haut, à cet endroit. */
const solVu = (p: { x: number; z: number }, walls: WallSeg[] = st().walls) => {
  const { faces } = buildScene(walls, st().openings, [], { palette: MAQUETTE, showSurfaces: true, rooms: st().rooms });
  const ys = faces.filter((f) => f.isFloor && f.pts.length > 2 && pointInPolygon(p, f.pts)).map((f) => f.pts[0].y);
  return ys.length ? Math.max(...ys) : NaN;
};
/** `porte` : de quel côté du saut les portes sont relevées ; au hasard sinon. */
function juger(nom: string, bruit: BruitDesSols, graine: number, porte?: 'avant' | 'ici') {
  const h = hasard(graine);
  const scene = (MARCHES[nom] ?? SANS_MARCHE[nom])(h);
  if (porte) scene.pieces = scene.pieces.map((p) => ({ ...p, porte }));
  const { brut, milieux } = releverLesSols(scene, h, bruit);
  vider();
  st().finalize(brut);
  const bas = Math.min(...milieux.map((m) => m.sol));
  const vus = milieux.map((m) => solVu(m));
  const dit = vus.some((y) => y > 0.005);
  const juste = vus.every((y, i) => Math.abs(y - (milieux[i].sol - bas)) < 0.06);
  return { pieces: roomParts(st().walls, st().rooms).length === milieux.length, dit, juste };
}

if (process.env.MARCHES) {
  it('tableau', () => {
    const n = Number(process.env.N ?? 50);
    const lignes = ['scène | bruit | justes | rien de dit | fausses | pièces mal lues'];
    for (const nom of [...Object.keys(MARCHES), ...Object.keys(SANS_MARCHE)].filter((x) => x.includes(process.env.SCENE ?? ''))) for (const b of Object.keys(BRUITS_DES_SOLS) as BruitDesSols[]) {
      const t = { juste: 0, rien: 0, faux: 0, pieces: 0 };
      for (let i = 0; i < n; i++) {
        const j = juger(nom, b, Number(process.env.GRAINE ?? 100) + 101 * i);
        if (!j.pieces) t.pieces++;
        if (nom in SANS_MARCHE ? !j.dit : !j.dit) t.rien++; else if (nom in MARCHES && j.juste) t.juste++; else t.faux++;
      }
      lignes.push([nom, b, t.juste, t.rien, t.faux, t.pieces].join(' | '));
    }
    writeFileSync(process.env.MARCHES!, lignes.join('\n') + '\n');
  }, 3_600_000);
}

/** Ce que rien ne sépare d'un saut du suivi : manqué, jamais inventé. */
const DOUTE = ['une marche, et le plafond monte avec', 'une marche sous un faux plafond', 'une marche derrière la porte'];

describe('la marche', () => {
  it.each(Object.keys(MARCHES).filter((n) => !DOUTE.includes(n)))('%s : chaque sol à sa hauteur en 3D', (nom) => {
    for (const g of [1, 2, 3]) expect(juger(nom, 'bruit faible', g)).toEqual({ pieces: true, dit: true, juste: true });
  });
  it.each(DOUTE)('%s : rien ne la sépare d’un saut du suivi, rien ne se pose', (nom) => {
    for (const g of [1, 2, 3]) expect(juger(nom, 'bruit faible', g).dit).toBe(false);
  });
  /*
    Quand le suivi saute, la porte commune le trahit si elle est relevée avec la pièce la plus
    BASSE des deux : son seuil n'est pas au sol du haut. Avant un saut vers le haut, après l'autre.
  */
  it.each(Object.keys(SANS_MARCHE))('%s : aucune marche', (nom) => {
    for (const g of [1, 2, 3]) for (const b of Object.keys(BRUITS_DES_SOLS) as BruitDesSols[]) expect(juger(nom, b, g, nom.includes('vers le bas') ? 'ici' : 'avant').dit).toBe(false);
  });
  /*
    LA LIMITE CONNUE : le suivi saute, la porte est relevée APRÈS le saut, et un faux plafond
    descend juste d'autant. Le relevé est alors, au centimètre, celui d'une vraie marche.
  */
  it('un saut que la porte et le faux plafond cachent tous les deux : la marche est inventée', () => {
    expect([1, 2, 3].map((g) => juger('un saut que le faux plafond cache', 'bruit faible', g, 'ici').dit)).toEqual([true, true, true]);
  });
  it('une télé posée sur son meuble, dans la pièce du haut : tous deux comptent depuis ce sol-là', () => {
    const h = hasard(1);
    const { brut, milieux } = releverLesSols(MARCHES['une marche'](h), h, 'bruit faible');
    vider();
    st().finalize(brut);
    const la = milieux.reduce((m, x) => (x.sol > m.sol ? x : m));
    const haut = solVu(la);
    const piece = roomParts(st().walls, st().rooms).find((p) => pointInPolygon(la, p.surface!.pts))!.roomId;
    expect(haut).toBeGreaterThan(0.1);
    const pied = Math.min(...st().walls.map((w) => w.yCenter - w.height / 2)) + haut;
    const boite = (id: string, category: string, [width, height, depth]: number[], yb: number) => ({
      id, roomId: piece, category, confidence: 'high', width, height, depth, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, la.x, pied + yb + height / 2, la.z, 1],
    });
    const objets = [boite('tv', 'television', [1, 0.6, 0.1], 0.55), boite('bas', 'storage', [1.4, 0.5, 0.4], 0)];
    const { meubles = [] } = buildScene(st().walls, st().openings, objets as never, { palette: MAQUETTE, showSurfaces: true, rooms: st().rooms });
    const yb = (id: string) => meubles.find((m) => m.id === id)!.yb;
    expect(yb('bas')).toBeCloseTo(haut, 2);
    expect(yb('tv')).toBeCloseTo(haut + 0.5, 2);
    // Posée par terre en haut de la marche, elle n'est pas accrochée au mur.
    const seule = buildScene(st().walls, st().openings, [boite('tv', 'television', [1, 0.6, 0.1], 0.03)] as never, { palette: MAQUETTE, showSurfaces: true, rooms: st().rooms }).meubles!.find((m) => m.id === 'tv')!;
    expect(seule.attributes ?? []).not.toContain('AuMur:oui');
  });
});
