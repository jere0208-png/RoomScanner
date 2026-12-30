/**
 * LE HAUT DES MURS EN NOIR DANS LA 3D — demande du patron (30/12/2026) :
 * « pour avoir une référence du plan 2D quand on est en vue du dessus », et un
 * réglage pour revenir à la couleur du mur.
 */
import { buildScene } from '../src/geometry/scene3d';
import { useScanStore } from '../src/store/scanStore';
import { ENCRE_DES_MURS, MAQUETTE } from '../src/ui/maquette';

const mockCles = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockCles.get(k) ?? null,
    setItem: async (k: string, v: string) => void mockCles.set(k, v),
    removeItem: async (k: string) => void mockCles.delete(k),
    getAllKeys: async () => [...mockCles.keys()],
    multiGet: async (ks: string[]) => ks.map((k) => [k, mockCles.get(k) ?? null]),
  },
}));

const mur = (id: string, ax: number, az: number, bx: number, bz: number) =>
  ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as never;
const MURS = [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('o', 0, 3, 0, 0), mur('r', 2, 0, 2, 3)];
const FENETRE = [{ id: 'f', type: 'window', a: { x: 0.5, z: 0 }, b: { x: 1.5, z: 0 }, height: 1.2, yCenter: 1.6 }] as never;
const dessus = (noir: boolean) =>
  buildScene(MURS, FENETRE, [], { palette: { ...MAQUETTE, ...(noir ? { arase: ENCRE_DES_MURS } : {}) }, showSurfaces: true })
    .faces.filter((f) => f.pts.length >= 3 && f.pts.every((p) => Math.abs(p.y - f.pts[0].y) < 1e-6));

it('noircit tout le haut des murs, cœur des jonctions compris, et lui seul', () => {
  const enHaut = dessus(true).filter((f) => f.pts[0].y > 2.49);
  expect(enHaut.length).toBeGreaterThan(4);
  expect([...new Set(enHaut.map((f) => f.fill))]).toEqual([ENCRE_DES_MURS]);
  // L'appui de la fenêtre et le dessous du linteau gardent la couleur du mur.
  const plusBas = dessus(true).filter((f) => f.pts[0].y < 2.49);
  expect(plusBas.length).toBeGreaterThan(0);
  expect(plusBas.map((f) => f.fill)).not.toContain(ENCRE_DES_MURS);
});

it('rend la couleur du mur quand on l’éteint', () => {
  expect([...new Set(dessus(false).filter((f) => f.pts[0].y > 2.49).map((f) => f.fill))]).toEqual([MAQUETTE.wallTop]);
});

it('est noir d’office, et le choix se retient', async () => {
  expect(useScanStore.getState().hautDesMursNoir).toBe(true);
  useScanStore.getState().setHautDesMursNoir(false);
  expect(mockCles.get('roomscanner.hautDesMursNoir.v1')).toBe('0');
  useScanStore.setState({ hautDesMursNoir: true });
  await useScanStore.getState().loadSaves();
  expect(useScanStore.getState().hautDesMursNoir).toBe(false);
});
