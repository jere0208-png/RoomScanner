/**
 * « VISITER » S'OUVRE SANS ATTENDRE — la moitié de l'attente était le calcul
 * des arêtes : chaque côté se mesurait aux deux bouts de tous ses voisins, le
 * même coin six fois. Chaque coin ne se mesure plus qu'une fois.
 */
import { aretesDuBati, oublierLesAretesGardees } from '../src/geometry/visite3d';

type P = { x: number; y: number; z: number };

/** Des pièces en damier : `n` × `n` chambres de trois mètres, chaque mur un bloc de cinq faces. */
function maison(n: number) {
  const faces: { pts: P[]; n: P }[] = [];
  const bloc = (x0: number, z0: number, x1: number, z1: number) => {
    const p = (x: number, z: number, y: number): P => ({ x, y, z });
    const cote = (ax: number, az: number, bx: number, bz: number, nx: number, nz: number) =>
      faces.push({ pts: [p(ax, az, 0), p(bx, bz, 0), p(bx, bz, 2.5), p(ax, az, 2.5)], n: { x: nx, y: 0, z: nz } });
    cote(x0, z0, x1, z0, 0, -1);
    cote(x1, z0, x1, z1, 1, 0);
    cote(x1, z1, x0, z1, 0, 1);
    cote(x0, z1, x0, z0, -1, 0);
    faces.push({ pts: [p(x0, z0, 2.5), p(x1, z0, 2.5), p(x1, z1, 2.5), p(x0, z1, 2.5)], n: { x: 0, y: 1, z: 0 } });
  };
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j < n; j++) {
      bloc(3 * i - 0.05, 3 * j + 0.05, 3 * i + 0.05, 3 * j + 2.95);
      bloc(3 * j + 0.05, 3 * i - 0.05, 3 * j + 2.95, 3 * i + 0.05);
    }
  }
  return faces;
}

it('les arêtes de vingt-cinq chambres ne mesurent chaque coin qu’une fois', () => {
  oublierLesAretesGardees();
  const faces = maison(5);
  const mesures = jest.spyOn(Math, 'hypot');
  const aretes = aretesDuBati(faces);
  const n = mesures.mock.calls.length;
  mesures.mockRestore();
  console.log(`${faces.length} faces, ${aretes.length / 6} traits, ${n} mesures`);
  expect(aretes.length / 6).toBeGreaterThan(300);
  // 175 par face avant, 97 ici.
  expect(n / faces.length).toBeLessThan(130);
});
