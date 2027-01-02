/**
 * UNE TABLE PLIANTE NE SE COLLE PAS À LA TABLE À MANGER — superviseur design,
 * 02/01/2027 : posée depuis « Meubler », elle touchait la table du séjour,
 * dépliée au milieu du passage. Elle va contre un mur libre, ou on tourne
 * autour. Par le geste du magasin, dans l'exemple et les logements tout prêts.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined), multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])) }));
import type { ObjectData } from 'react-native-room-scan';
import { appartementExemple } from '../src/data/exemple';
import { CLES_DES_LOGEMENTS, logementPret } from '../src/data/logements';
import { catalogItem } from '../src/geometry/catalogue';
import { roomParts } from '../src/geometry/floorplan';
import { PASSAGE } from '../src/geometry/poseMeubles';
import { useScanStore } from '../src/store/scanStore';

const coins = (o: ObjectData) =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => {
    const [x, z] = [(i * o.width) / 2, (k * o.depth) / 2];
    return { x: o.transform[12] + x * o.transform[0] - z * o.transform[2], z: o.transform[14] + x * o.transform[2] + z * o.transform[0] };
  });
type Pt = { x: number; z: number };
const auTrait = (p: Pt, a: Pt, b: Pt) => {
  const l2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / (l2 || 1)));
  return Math.hypot(p.x - a.x - t * (b.x - a.x), p.z - a.z - t * (b.z - a.z));
};
/** L'air entre deux meubles qui ne se croisent pas. */
const entre = (p: Pt[], q: Pt[]) => Math.min(...p.flatMap((a) => q.map((b, k) => auTrait(a, b, q[(k + 1) % 4]))), ...q.flatMap((a) => p.map((b, k) => auTrait(a, b, p[(k + 1) % 4]))));
const estUneTable = (o: ObjectData) => o.category === 'table' && !/Basse|Gigogne/i.test(o.modele ?? '');

const PLANS: [string, () => object][] = [['exemple', appartementExemple], ...CLES_DES_LOGEMENTS.map((c): [string, () => object] => [c, () => logementPret(c)])];
const AUTRES = ['tablePliante', 'tableRepas', 'tableRonde', 'tableHaute'];

it.each(PLANS)('%s', (_nom, plan) => {
  const depart = plan() as { walls: never[]; rooms: never[]; objects: ObjectData[] };
  const siennes = depart.objects.filter(estUneTable);
  expect(siennes.length).toBeGreaterThan(0);
  for (const cle of AUTRES) {
    useScanStore.getState().reset();
    useScanStore.setState({ ...depart } as never);
    const t = siennes[0];
    const id = useScanStore.getState().addObject(catalogItem(cle)!, t.transform[12], t.transform[14], true);
    const o = useScanStore.getState().objects.find((x) => x.id === id)!;
    const air = Math.min(...siennes.map((s) => entre(coins(o), coins(s))));
    const murs = roomParts(useScanStore.getState().walls, useScanStore.getState().rooms).flatMap((p) => p.surface?.nu ?? p.surface?.pts ?? []);
    const auMur = Math.min(...coins(o).map((c) => Math.min(...murs.map((m, k) => auTrait(c, m, murs[(k + 1) % murs.length])))));
    if (cle === 'tablePliante') expect([air >= PASSAGE - 0.01, auMur < 0.03 || air >= PASSAGE - 0.01]).toEqual([true, true]);
    else expect(air).toBeGreaterThan(0.25);
  }
});
