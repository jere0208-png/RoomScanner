/**
 * LES VOLETS, FENÊTRE PAR FENÊTRE — demande du patron (30/12/2026, « fais les 3 »).
 * Aucun tant qu'on n'a rien dit ; ouverts partout ; jamais devant la fenêtre
 * voisine, ni à travers un mur, ni sur une fenêtre qui ne donne pas dehors.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { type WallSeg } from '../src/geometry/floorplan';
import { fenetresAVolet, groupesDesVolets, piecesDuVolet, posesDesVolets, traitsDuVolet, voletSuivant } from '../src/geometry/volets';
import { CATALOGUE } from '../src/geometry/modelesOuvertures';
import { carnetDesMenuiseries } from '../src/geometry/menuiseries';
import { maillageDesMeubles } from '../src/geometry/modeles3d';
import { buildScene } from '../src/geometry/scene3d';
import { buildDxf } from '../src/export/dxf';
import { MAQUETTE } from '../src/ui/maquette';

const mur = (id: string, ax: number, az: number, bx: number, bz: number, roomId = 'sejour', extra: Partial<WallSeg> = {}): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId, epaisseur: 0.2, ...extra,
});
const fen = (id: string, x0: number, x1: number, extra: Partial<WallSeg> = {}): WallSeg => ({
  ...mur(id, x0, 0, x1, 0), type: 'window', height: 1.2, yCenter: 1.5, ...extra,
});
/** Un séjour de 6 × 4 et une chambre à sa droite ; la façade du séjour est en haut (z = 0). */
const walls = [
  mur('h', 0, 0, 6, 0), mur('d', 6, 0, 6, 4), mur('b', 6, 4, 0, 4), mur('g', 0, 4, 0, 0),
  mur('ch', 6, 0, 9, 0, 'ch'), mur('cd', 9, 0, 9, 4, 'ch'), mur('cb', 9, 4, 6, 4, 'ch'),
];
const rooms = [
  { id: 'sejour', name: 'Séjour', wallIds: ['h', 'd', 'b', 'g'] },
  { id: 'ch', name: 'Chambre', wallIds: ['ch', 'cd', 'cb', 'd'] },
];
const poses = (openings: WallSeg[], r: typeof rooms = rooms, w = walls) => posesDesVolets(w, openings, r);
const charger = (openings: WallSeg[]) =>
  useScanStore.setState({ walls, rooms, openings, objects: [], fixtures: [], ceiling: [], past: [], future: [] } as never);
const laFenetre = (id = 'f') => useScanStore.getState().openings.find((o) => o.id === id)!;
const scene = (openings: WallSeg[]) =>
  buildScene(walls, openings, [], { palette: MAQUETTE, colorOpenings: false, showSurfaces: true, rooms } as never);

describe('le choix', () => {
  it('un appui après l’autre : aucun, roulant, battants, aucun ; et « Annuler » revient', () => {
    charger([fen('f', 2, 3.2)]);
    const st = useScanStore.getState();
    const vus: (string | undefined)[] = [];
    for (let k = 0; k < 3; k++) {
      st.setVolet(['f'], voletSuivant(laFenetre()));
      vus.push(laFenetre().volet);
    }
    expect(vus).toEqual(['roulant', 'battant', undefined]);
    useScanStore.getState().undo();
    expect(laFenetre().volet).toBe('battant');
  });

  it('va avec chaque fenêtre du catalogue, ou s’en va clairement', () => {
    for (const m of CATALOGUE) {
      charger([fen('f', 2, 3.2, { volet: 'battant' })]);
      useScanStore.getState().setModeleOuverture('f', m.cle);
      const attendu = m.type === 'window' && !['hublot', 'baie2', 'baie3'].includes(m.cle) ? 'battant' : undefined;
      expect([m.cle, laFenetre().volet]).toEqual([m.cle, attendu]);
    }
    expect(voletSuivant(fen('f', 1, 3.4, { modele: 'baie2' }))).toBe('roulant');
    expect(voletSuivant(fen('f', 1, 3.4, { modele: 'baie2', volet: 'roulant' }))).toBeNull();
  });

  it('ne se propose ni entre deux pièces, ni sur une porte ; sur un balcon, si', () => {
    const dedans: WallSeg = { ...mur('i', 6, 1, 6, 2), type: 'window', height: 1.2, yCenter: 1.5 };
    const porte: WallSeg = { ...fen('p', 4, 4.9), type: 'door' };
    expect(fenetresAVolet(walls, [fen('f', 2, 3.2), dedans, porte], rooms).map((o) => o.id)).toEqual(['f']);
    expect(poses([{ ...dedans, volet: 'roulant' }])).toEqual([]);
    const balcon = rooms.map((r) => (r.id === 'ch' ? { ...r, name: 'Balcon' } : r));
    expect(fenetresAVolet(walls, [dedans], balcon).map((o) => o.id)).toEqual(['i']);
  });

  it('choisir un volet ne crée ni coffre ni commande électrique', () => {
    charger([fen('f', 2, 3.2)]);
    useScanStore.getState().setVolet(['f'], 'roulant');
    expect(laFenetre().coffre).toBeUndefined();
    expect(useScanStore.getState().fixtures).toEqual([]);
  });
});

describe('la place', () => {
  it('les battants sont dehors, à plat contre la façade, un de chaque côté', () => {
    const [p] = poses([fen('f', 2, 3.2, { volet: 'battant' })]);
    expect(p.n.z).toBeCloseTo(-1);
    const xs = traitsDuVolet(p).map((t) => t.pts.map((q) => q.x));
    expect(Math.min(...xs[0])).toBeCloseTo(1.4);
    expect(Math.max(...xs[1])).toBeCloseTo(3.8);
    for (const t of traitsDuVolet(p)) for (const q of t.pts) expect(q.z).toBeLessThan(-0.1);
  });

  it('jamais devant la fenêtre voisine : il se plie, ou reste d’équerre', () => {
    for (const ecart of [0.7, 0.45, 0.1]) {
      const deux = [fen('f', 1, 2.2, { volet: 'battant' }), fen('g', 2.2 + ecart, 3.4 + ecart, { volet: 'battant' })];
      const [f, g] = poses(deux).map((p) => traitsDuVolet(p).flatMap((t) => t.pts.map((q) => q.x)));
      expect(Math.max(...f)).toBeLessThanOrEqual(Math.min(...g) + 0.001);
      expect(Math.max(...f)).toBeLessThanOrEqual(2.2 + ecart);
      expect(Math.min(...g)).toBeGreaterThanOrEqual(2.2);
    }
  });

  it('une cloison qui rejoint la façade ne l’empêche pas de se rabattre', () => {
    const nu = { epaisseur: undefined };
    const w = [
      mur('g2', 0, 6, 0, 4.2, 'bureau', nu), mur('g1', 0, 4.2, 0, 0, 'sejour', nu), mur('h', 0, 0, 5, 0, 'sejour', nu), mur('d', 5, 0, 5, 4.2, 'sejour', nu),
      mur('c', 0, 4.2, 5, 4.2, 'sejour', { ...nu, deuxFaces: true }), mur('e', 5, 4.2, 5, 6, 'bureau', nu), mur('b', 5, 6, 0, 6, 'bureau', nu),
    ].map((x) => ({ ...x, roomId: undefined }));
    const r = [{ id: 'sejour', name: 'Séjour', wallIds: ['h', 'd', 'c', 'g1'] }, { id: 'bureau', name: 'Bureau', wallIds: ['g2', 'c', 'e', 'b'] }];
    const [p] = poses([{ ...mur('f', 0, 4.6, 0, 5.6, 'bureau', nu), type: 'window', height: 1.2, yCenter: 1.5, volet: 'battant' }], r, w as WallSeg[]);
    expect(p.vantaux.map((v) => v.largeur)).toEqual([0.5, expect.closeTo(0.5)]);
  });

  it('ne dépasse pas l’angle de la maison', () => {
    const [p] = poses([fen('f', 0.3, 1.5, { volet: 'battant' })]);
    for (const t of traitsDuVolet(p)) for (const q of t.pts) expect(q.x).toBeGreaterThan(-0.4);
  });

  it('le volet roulant tient dans la baie, sous le linteau', () => {
    const [p] = poses([fen('f', 2, 3.2, { volet: 'roulant' })]);
    expect(traitsDuVolet(p)[0].tirete).toBe(true);
    for (const { boite: [x0, x1, y0, y1, , z1] } of piecesDuVolet(p)) {
      expect(x0).toBeGreaterThanOrEqual(0);
      expect(x1).toBeLessThanOrEqual(1.2 + 1e-9);
      expect(y0).toBeGreaterThanOrEqual(0.9 - 1e-9);
      expect(y1).toBeLessThanOrEqual(2.1 + 1e-9);
      expect(z1).toBeLessThan(0);
    }
  });
});

describe('ce qu’on voit et ce qu’on donne', () => {
  it('sans volet, la maquette ne change pas ; avec, un seul lot de dessin pour tous', () => {
    const nues = [fen('f', 1, 2.2), fen('g', 4, 5.2)];
    expect(scene(nues).ouvrages).toEqual([]);
    const s = scene(nues.map((o, k) => ({ ...o, volet: k ? 'battant' : 'roulant' })));
    expect(s.ouvrages).toHaveLength(1);
    expect(maillageDesMeubles([], s.ouvrages).every(Number.isFinite)).toBe(true);
    expect(groupesDesVolets([])).toEqual([]);
  });

  it('au carnet des menuiseries et au DXF', () => {
    const o = [fen('f', 2, 3.2, { volet: 'battant', modele: 'deux' })];
    expect(carnetDesMenuiseries(walls, o, rooms, { sejour: 'Séjour' })[0].type).toBe('Fenêtre à deux battants, volets battants');
    const traces = (x: WallSeg[]) => buildDxf({ walls, openings: x, rooms, fixtures: [] }).split('ECHOPLAN-VOLETS').length;
    expect(traces(o)).toBeGreaterThan(traces([fen('f', 2, 3.2)]));
  });
});
