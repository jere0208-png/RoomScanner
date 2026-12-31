/**
 * TOUR 2, ROBUSTESSE — ce qu'un geste ne doit pas emporter : la pièce restée
 * ouverte, le numéro des autres, les mètres carrés d'une pièce scannée, la
 * place de l'interrupteur, et le geste d'avant sous « Annuler ».
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { useAstuce, astuce } from '../src/ui/astuce';
import { poserAuxNormes } from '../src/geometry/auto';
import { roomParts, type WallSeg } from '../src/geometry/floorplan';

const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25,
});
const meuble = (id: string, category: string, x: number, z: number, roomId: string, w = 0.6, d = 0.6, h = 0.8) => ({
  id, category, width: w, depth: d, height: h, confidence: 'high', roomId,
  transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, h / 2, z, 1],
});

/** Un relevé : salon 5 × 4,20 à gauche, chambre 3 × 4,20 à droite. */
const releve = () => {
  st().reset();
  useScanStore.setState({
    screen: 'result',
    walls: [
      mur('no', 0, 0, 5, 0), mur('ne', 5, 0, 8, 0), mur('e', 8, 0, 8, 4.2),
      mur('se', 8, 4.2, 5, 4.2), mur('so', 5, 4.2, 0, 4.2), mur('o', 0, 4.2, 0, 0),
      mur('refend', 5, 0, 5, 4.2),
    ],
    rooms: [
      { id: 'room-1', name: 'Grand salon', wallIds: ['no', 'refend', 'so', 'o'], floor: null, peinture: 'lin' },
      { id: 'room-2', name: 'Chambre', wallIds: ['ne', 'e', 'se', 'refend'], floor: null },
    ] as never,
    openings: [], fixtures: [], photos: [], ceiling: [],
    objects: [meuble('canape', 'sofa', 2, 2, 'room-1'), meuble('lit', 'bed', 7, 2, 'room-2')] as never,
    niveauCourant: 0,
  });
};
/** Une cloison courte à l'abscisse x, puis son bout tiré jusqu'au mur d'en face. */
const fermer = (x: number) => {
  const avant = new Set(st().walls.map((w) => w.id));
  st().poserLeTrace([{ x, z: 0 }, { x, z: 3 }], { ferme: false });
  const w = st().walls.find((m) => !avant.has(m.id) && Math.abs(m.a.x - x) < 0.01 && Math.abs(m.b.x - x) < 0.01)!;
  st().poserLeCoin(w.id, w.a.z > w.b.z ? 'a' : 'b', { x, z: 4.2 });
};
const aire = (nom: string) => {
  const r = st().rooms.find((x) => x.name === nom);
  return roomParts(st().walls, st().rooms).find((p) => p.roomId === r?.id)?.surface?.area ?? 0;
};

it('une pièce ouverte reste, avec son nom, sa peinture et ses meubles, quand on ferme une cloison ailleurs', () => {
  releve();
  st().removeWall('o');
  fermer(6.5);
  expect(st().rooms).toHaveLength(3);
  const salon = st().rooms.find((r) => r.name === 'Grand salon');
  expect(salon?.peinture).toBe('lin');
  expect(st().objects.find((o) => o.id === 'canape')?.roomId).toBe(salon?.id);
  // Remise à sa place, elle n'est pas en double.
  st().addWallBetween({ x: 0, z: 0 }, { x: 0, z: 4.2 });
  expect(st().rooms.filter((r) => /Grand salon/.test(r.name))).toHaveLength(1);
  expect(st().rooms).toHaveLength(3);
});

it('les pièces gardent leur identifiant : la pièce isolée en 3D les suit par lui', () => {
  releve();
  fermer(2.5);
  expect(st().rooms).toHaveLength(3);
  expect(st().rooms.find((r) => r.name === 'Chambre')?.id).toBe('room-2');
  expect(st().objects.find((o) => o.id === 'lit')?.roomId).toBe('room-2');
  expect(new Set(st().rooms.map((r) => r.id)).size).toBe(3);
});

it('une cloison tracée dans une pièce scannée ne retire que sa propre épaisseur', () => {
  releve();
  const avant = aire('Grand salon') + aire('Chambre');
  st().addWallBetween({ x: 6.5, z: 0 }, { x: 6.5, z: 4.2 });
  const apres = roomParts(st().walls, st().rooms).reduce((t, p) => t + (p.surface?.area ?? 0), 0);
  expect(avant - apres).toBeCloseTo(0.14 * 4.2, 1);
});

it('« Normes auto » ne pose pas l’interrupteur sur une prise du plan de travail', () => {
  let k = 0;
  const murs = [mur('n', 0, 0, 3.6, 0), mur('e', 3.6, 0, 3.6, 3), mur('s', 3.6, 3, 0, 3), mur('o', 0, 3, 0, 0)];
  const { fixtures } = poserAuxNormes({
    rooms: [{ id: 'room-1', name: 'Cuisine', kind: 'kitchen', area: 10.8, wallIds: ['n', 'e', 's', 'o'], interieur: { x: 1.8, z: 1.5 } }],
    walls: murs,
    openings: [{ ...mur('porte', 0.2, 0, 1.03, 0), type: 'door', height: 2.04, yCenter: 1.02 }],
    objects: [
      meuble('plan', 'storage', 1.55, 0.3, 'room-1', 0.9, 0.6, 0.9),
      meuble('frigo', 'refrigerator', 2.4, 0.35, 'room-1', 0.6, 0.65, 1.8),
    ],
    fixtures: [], ceiling: [], placement: new Map(), id: (p) => `${p}-${++k}`,
  });
  const inter = fixtures.find((f) => f.kind === 'inter')!;
  const ecarts = fixtures
    .filter((f) => f !== inter && f.wallId === inter.wallId && Math.abs(f.height - inter.height) < 0.08)
    .map((f) => Math.abs(f.along - inter.along));
  expect(ecarts.length).toBeGreaterThan(0);
  expect(Math.min(...ecarts)).toBeGreaterThan(0.08);
});

it('« Mur retiré · Annuler » s’en va au geste suivant, qu’il déferait', () => {
  releve();
  st().removeWall('o');
  astuce('Mur retiré.', { action: { label: 'Annuler', faire: () => st().undo() } });
  expect(useAstuce.getState().courante?.action).toBeDefined();
  st().rotateObject('lit', 1);
  expect(useAstuce.getState().courante?.action).toBeUndefined();
});

it('« Murs droits » ne retourne aucune porte : chacune s’ouvre toujours dans sa pièce', () => {
  st().ouvrirExemple();
  const dans = () => st().openings.filter((o) => o.roomId).map((o) => [o.id, st().rooms.find((r) => r.id === o.roomId)?.name]);
  const avant = dans();
  expect(avant.length).toBeGreaterThan(3);
  st().straightenPlan();
  expect(dans()).toEqual(avant);
});

it('à l’étage aussi, où les pièces prennent un numéro de niveau', () => {
  releve();
  useScanStore.setState({
    niveauCourant: 1,
    walls: st().walls.map((w) => ({ ...w, niveau: 1 })),
    rooms: st().rooms.map((r) => ({ ...r, niveau: 1 })),
    objects: [],
    openings: [{ ...mur('porte', 5, 1, 5, 1.83), type: 'door', niveau: 1, roomId: 'room-2' }] as never,
  });
  st().redetectRooms(1);
  const porte = st().openings[0];
  expect(st().rooms.find((r) => r.id === porte.roomId)?.name).toBe('Chambre');
});
