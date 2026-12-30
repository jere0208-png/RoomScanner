/**
 * CHAQUE PIÈCE A SON SOL. Le relevé rend une carte des couleurs pour tout le
 * logement, et la 3D en prenait la majoritaire pour CHAQUE pièce : la cuisine
 * carrelée sortait couleur parquet. Géométrie inventée : un séjour de 4 × 3 en
 * bois, une cuisine de 2 × 3 en grès clair, une cloison entre les deux.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import { solDeLaPiece } from '../src/geometry/appearance';
import { useScanStore } from '../src/store/scanStore';

const BOIS = '#9A6B3F';
const GRES = '#D5D8DA';
const pas = 0.4;
const carte = (vide?: boolean) => {
  const [cols, rows] = [16, 8];
  const texels = Array.from({ length: cols * rows }, (_, k) => {
    const x = ((k % cols) + 0.5) * pas;
    const z = (Math.floor(k / cols) + 0.5) * pas;
    return z > 3 || x > 6 || (vide && x > 4) ? '' : x < 4 ? BOIS : GRES;
  });
  return { color: '#B09070', texture: { cols, rows, texels, minX: 0, maxX: cols * pas, minZ: 0, maxZ: rows * pas } };
};
let n = 0;
const mur = ([ax, az, bx, bz]: number[]) => {
  const L = Math.hypot(bx - ax, bz - az);
  const [ux, uz] = [(bx - ax) / L, (bz - az) / L];
  return {
    id: `w${++n}`, type: 'wall', length: L, height: 2.5, confidence: 'high', category: 'wall',
    transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, 0, (az + bz) / 2, 1],
  };
};
const releve = (floor: object) => ({
  surfaces: [[0, 0, 6, 0], [6, 0, 6, 3], [6, 3, 0, 3], [0, 3, 0, 0], [4, 0, 4, 3]].map(mur),
  objects: [], modelPath: '', floor,
});
/** La clarté dit laquelle des deux matières c'est. */
const clair = (h?: string) => !!h && parseInt(h.slice(1, 3), 16) > 0xb8;
const sols = () =>
  useScanStore.getState().rooms
    .map((r) => {
      const xs = useScanStore.getState().walls.filter((w) => r.wallIds?.includes(w.id)).flatMap((w) => [w.a.x, w.b.x]);
      return { sejour: Math.min(...xs) < 1, floor: r.floor };
    })
    .sort((a, b) => Number(b.sejour) - Number(a.sejour));

beforeEach(() => useScanStore.getState().reset());

it('au scan, le séjour est en bois et la cuisine en grès', () => {
  useScanStore.getState().finalize(releve(carte()) as never);
  const s = sols();
  expect(s).toHaveLength(2);
  expect(clair(s[0].floor?.color)).toBe(false);
  expect(clair(s[1].floor?.color)).toBe(true);
  // Et chacune le garde quand on redétecte les pièces.
  useScanStore.getState().redetectRooms();
  expect(sols().map((x) => clair(x.floor?.color))).toEqual([false, true]);
});

it('une pièce dont on n’a pas vu le sol ne prend pas celui du voisin', () => {
  useScanStore.getState().finalize(releve(carte(true)) as never);
  const s = sols();
  expect(s[0].floor).toBeTruthy();
  expect(s[1].floor).toBeNull();
});

it('une carte sans détail, ou d’un ancien plan, passe telle quelle', () => {
  const uni = { color: BOIS };
  expect(solDeLaPiece(uni, [{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 1, z: 1 }])).toBe(uni);
  expect(solDeLaPiece(null, [])).toBeNull();
});
