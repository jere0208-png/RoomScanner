/**
 * LES RETOURS QUE ROOMPLAN REND, ET CE QUE L'APP EN FAIT.
 *
 * Une pièce rectangulaire portant un décroché, ses murs tels que RoomPlan les
 * livre : à un centimètre près, et souvent SANS les joues, trop courtes pour
 * qu'il en fasse des murs. Le juge compare le plan fini au contour vrai.
 */
import type { SurfaceData } from 'react-native-room-scan';
import type { hasard } from './scenesDuScan';

type Hasard = ReturnType<typeof hasard>;
export type Coin = [x: number, z: number];

export const FORMES = {
  /** Un coffrage dans l'angle : `a` le long du mur, `b` d'avancée. */
  gaine: ([L, l]: Coin, a: number, b: number): Coin[] => [[0, 0], [L - a, 0], [L - a, b], [L, b], [L, l], [0, l]],
  /** Un poteau pris dans le mur. */
  saillie: ([L, l]: Coin, a: number, b: number, x: number): Coin[] => [[0, 0], [x, 0], [x, b], [x + a, b], [x + a, 0], [L, 0], [L, l], [0, l]],
  /** Un doublage qui s'arrête en chemin. */
  doublage: ([L, l]: Coin, _a: number, b: number, x: number): Coin[] => [[0, 0], [x, 0], [x, b], [L, b], [L, l], [0, l]],
  /** Une niche toute hauteur : la saillie, à l'envers. */
  niche: ([L, l]: Coin, a: number, b: number, x: number): Coin[] => [[0, 0], [x, 0], [x, -b], [x + a, -b], [x + a, 0], [L, 0], [L, l], [0, l]],
  /** Un bout de cloison de 10 cm, relevé sur ses trois faces. */
  refend: ([L, l]: Coin, _a: number, b: number, x: number): Coin[] => [[0, 0], [x, 0], [x, b], [x + 0.1, b], [x + 0.1, 0], [L, 0], [L, l], [0, l]],
};
export type Forme = keyof typeof FORMES;

export const aire = (p: { x: number; z: number }[]) =>
  Math.abs(p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q.x * r.z - r.x * q.z; }, 0)) / 2;

/** Les murs d'un contour, comme RoomPlan les livre ; `sansJoues` : il a sauté ceux de moins de tant. */
export function mursDe(contour: Coin[], h: Hasard, bruit = 0.01, sansJoues = 0): SurfaceData[] {
  return contour.flatMap((p, i) => {
    const q = contour[(i + 1) % contour.length];
    if (Math.hypot(q[0] - p[0], q[1] - p[1]) < sansJoues) return [];
    const [ax, az, bx, bz] = [p[0], p[1], q[0], q[1]].map((x) => x + h.bruit(bruit));
    const L = Math.hypot(bx - ax, bz - az);
    const [ux, uz] = [(bx - ax) / L, (bz - az) / L];
    return [{
      id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      type: 'wall', category: 'wall', confidence: 'high', length: L, height: 2.5,
      transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, 0, (az + bz) / 2, 1],
    } as unknown as SurfaceData];
  });
}

/** Chaque coin vrai a-t-il un coin du plan à moins de `tol` ? Et le plan n'en a-t-il pas d'autres ? */
export function contourTenu(vrai: Coin[], plan: { x: number; z: number }[], tol = 0.05): boolean {
  const pres = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z) < tol;
  const v = vrai.map(([x, z]) => ({ x, z }));
  return v.every((p) => plan.some((q) => pres(p, q))) && plan.every((q) => v.some((p) => pres(p, q)));
}
