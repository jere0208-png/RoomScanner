/**
 * UN MODÈLE CHOISI RESTE CE MODÈLE PARTOUT — catalogue des quinze portes et
 * fenêtres (accord du patron du 30/12/2026) : ce qu'on a ajouté se retrouve tel
 * quel après l'enregistrement, dans le volume, dans la visite et dans les fichiers.
 */
const mockMagasin = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockMagasin.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => void mockMagasin.set(k, v)),
  removeItem: jest.fn(async (k: string) => void mockMagasin.delete(k)),
}));

import { useScanStore } from '../src/store/scanStore';
import { CATALOGUE, estRond, ficheDe, modeleDe, type CleModele } from '../src/geometry/modelesOuvertures';
import { buildScene } from '../src/geometry/scene3d';
import { MAQUETTE } from '../src/ui/maquette';
import { buildScanPdf } from '../src/export/pdf';
import { buildDxf } from '../src/export/dxf';
import { largeursDuModele } from '../src/ui/cotesCourantes';
import type { WallSeg } from '../src/geometry/floorplan';

const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r1',
});
const PIECE = [mur('n', 0, 0, 6, 0), mur('e', 6, 0, 6, 4), mur('s', 6, 4, 0, 4), mur('o', 0, 4, 0, 0)];
const vider = () =>
  useScanStore.setState({
    walls: PIECE.map((w) => ({ ...w })), openings: [], objects: [], fixtures: [], ceiling: [], photos: [],
    rooms: [{ id: 'r1', name: 'Séjour', floor: null }], screen: 'result', currentSaveId: null, scanName: 'Essai',
  } as never);
const pose = () => st().openings[0];
const largeur = (o: WallSeg) => Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z);
const TOUS = CATALOGUE.map((m) => [m.nomLong, m.cle] as [string, CleModele]);
const volume = () =>
  buildScene(st().walls, st().openings, [], { palette: MAQUETTE, rooms: st().rooms as never, showSurfaces: true });
const signature = () => JSON.stringify(volume()).replace(/op-[\w-]+/g, 'x');

beforeEach(vider);

describe.each(TOUS)('%s', (_nom, cle) => {
  const f = ficheDe(cle);

  it('se pose à ses cotes, au bon endroit du mur', () => {
    st().addOpening('n', cle);
    const o = pose();
    expect(modeleDe(o, 0)).toBe(cle);
    expect(o.type).toBe(f.type);
    expect(largeur(o)).toBeCloseTo(f.largeur, 2);
    expect(o.yCenter - o.height / 2).toBeCloseTo(f.allege, 2);
    expect(o.yCenter + o.height / 2).toBeLessThanOrEqual(2.5 + 1e-6);
    // La largeur du catalogue est aussi une de celles qu'on propose ensuite.
    expect(largeursDuModele(cle).some((l) => Math.abs(l - f.largeur) < 0.005)).toBe(true);
  });

  it('se retrouve après l’enregistrement', () => {
    st().addOpening('n', cle);
    const lu = JSON.parse(JSON.stringify(st().openings)) as WallSeg[];
    expect(modeleDe(lu[0], 0)).toBe(cle);
    useScanStore.setState({ openings: lu });
    st().saveAsCopy('Essai');
    const id = st().saves[0]?.id;
    expect(id).toBeTruthy();
    vider();
    st().openSave(id);
    expect(modeleDe(pose(), 0)).toBe(cle);
  });

  it('passe dans le volume, le PDF et le DXF sans point perdu', () => {
    st().addOpening('n', cle);
    const sc = volume();
    expect(sc.faces.length).toBeGreaterThan(0);
    expect(sc.faces.every((x) => x.pts.every((p) => [p.x, p.y, p.z].every(Number.isFinite)))).toBe(true);
    const pdf = buildScanPdf(
      { name: 'Essai', walls: st().walls, openings: st().openings, objects: [], rooms: st().rooms, roomNames: { r1: 'Séjour' } } as never,
      false,
      { metre: true } as never,
    );
    expect(pdf.length).toBeGreaterThan(1000);
    expect(Buffer.from(pdf).toString('latin1')).not.toMatch(/NaN|Infinity/);
    const dxf = buildDxf({
      walls: st().walls, openings: st().openings, fixtures: [], objects: [],
      rooms: [{ id: 'r1', name: 'Séjour', wallIds: PIECE.map((w) => w.id) }],
    } as never);
    expect(dxf).not.toMatch(/NaN|Infinity/);
  });

  it('un voisin qui change ne le change pas', () => {
    st().addOpening('n', cle);
    st().addOpening('s', 'porte');
    st().resizeOpening(st().openings[1].id, 0.73);
    expect(modeleDe(pose(), 0)).toBe(cle);
  });
});

it('aucun modèle n’est le jumeau d’un autre en volume', () => {
  const vus = new Map<string, string>();
  for (const [nom, cle] of TOUS) {
    vider();
    st().addOpening('n', cle);
    const s = signature();
    expect([nom, vus.get(s)]).toEqual([nom, undefined]);
    vus.set(s, nom);
  }
});

it('changer de modèle garde la largeur mesurée, et le hublot reste rond', () => {
  st().addOpening('n', 'porte');
  const avant = largeur(pose());
  st().setModeleOuverture(pose().id, 'coulissante');
  expect(modeleDe(pose(), 0)).toBe('coulissante');
  expect(largeur(pose())).toBeCloseTo(avant, 3);
  vider();
  st().addOpening('n', 'hublot');
  expect(estRond(pose())).toBe(true);
  expect(largeur(pose())).toBeCloseTo(pose().height, 3);
});

/*
  « UNE FENÊTRE CHANGÉE EN PORTE DEVENAIT UNE PORTE DE 1,20 M » — superviseur
  design, 30/12/2026. Entre une fenêtre et une porte, le HAUT reste.
*/
describe('d’une fenêtre à une porte, et retour', () => {
  const bas = () => pose().yCenter - pose().height / 2;
  const sol = () => st().walls[0].yCenter - st().walls[0].height / 2;
  const haut = () => bas() + pose().height - sol();
  it.each(CATALOGUE.filter((f) => f.allege === 0).map((f) => f.cle))('la fenêtre devenue « %s » garde son linteau et va au sol', (cle) => {
    vider();
    st().addOpening('n', 'deux');
    const [l, h] = [largeur(pose()), haut()];
    expect(h).toBeCloseTo(2.1, 2);
    st().setModeleOuverture(pose().id, cle);
    expect([bas() - sol(), haut(), largeur(pose())].map((v) => Math.round(v * 100))).toEqual([0, Math.round(h * 100), Math.round(l * 100)]);
    st().undo();
    expect([Math.round((bas() - sol()) * 100), Math.round(haut() * 100)]).toEqual([95, 210]);
  });
  it('un hublot bas devenu porte prend la hauteur d’une porte', () => {
    vider();
    st().addOpening('n', 'hublot');
    st().coterOuverture(pose().id, { largeur: 0.4 } as never);
    st().setModeleOuverture(pose().id, 'porte');
    expect(pose().height).toBeCloseTo(haut(), 3);
    expect(haut()).toBeGreaterThanOrEqual(1.9);
  });
  it.each(['deux', 'un', 'hublot'] as const)('la porte devenue « %s » reste sous son linteau', (cle) => {
    vider();
    st().addOpening('n', 'porte');
    st().setModeleOuverture(pose().id, cle);
    expect(haut()).toBeLessThanOrEqual(2.05);
    expect(bas() - sol()).toBeGreaterThan(0.9);
    expect(pose().height).toBeGreaterThan(0.6);
    st().setModeleOuverture(pose().id, 'porte');
    expect(haut()).toBeCloseTo(2.04, 1);
  });
  it('d’une porte à une porte, rien ne bouge', () => {
    vider();
    st().addOpening('n', 'entree');
    st().setModeleOuverture(pose().id, 'galandage');
    expect(pose().height).toBeCloseTo(2.15, 3);
  });
});
