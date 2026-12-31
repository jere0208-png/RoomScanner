/**
 * UN LOGEMENT ENTIER, ET CE QUE PORTENT SES MURS.
 *
 * Séjour, cuisine, couloir, deux chambres ; chaque pièce relevée sur ses
 * propres faces, comme RoomPlan les rend, à quelques millimètres près. Le banc
 * d'une pièce seule (`retoursDeRoomPlan`) ne voyait pas ce qui se passe quand
 * un décroché s'adosse à la cloison d'à côté.
 */
import type { SurfaceData } from 'react-native-room-scan';
import { mursDe, type Coin } from './retoursDeRoomPlan';
import type { hasard } from './scenesDuScan';

type Hasard = ReturnType<typeof hasard>;

/** Ce que porte le séjour, et où : contre la façade, ou contre une cloison. */
export const DECROCHES = {
  rien: ([a, b]: Coin): Coin[] => [[0, 0], [a, 0], [a, b], [0, b]],
  gaineFacade: ([a, b]: Coin, w: number, av: number): Coin[] => [[0, 0], [a - w, 0], [a - w, av], [a, av], [a, b], [0, b]],
  gaineCloisons: ([a, b]: Coin, w: number, av: number): Coin[] => [[0, 0], [a, 0], [a, b - av], [a - w, b - av], [a - w, b], [0, b]],
  gaineDehors: ([a, b]: Coin, w: number, av: number): Coin[] => [[w, 0], [a, 0], [a, b], [0, b], [0, av], [w, av]],
  saillieFacade: ([a, b]: Coin, w: number, av: number, x: number): Coin[] => [[0, 0], [x, 0], [x, av], [x + w, av], [x + w, 0], [a, 0], [a, b], [0, b]],
  saillieCloison: ([a, b]: Coin, w: number, av: number): Coin[] => [[0, 0], [a, 0], [a, 1], [a - av, 1], [a - av, 1 + w], [a, 1 + w], [a, b], [0, b]],
  doublageCloison: ([a, b]: Coin, _w: number, av: number): Coin[] => [[0, 0], [a, 0], [a, 1], [a - av, 1], [a - av, b], [0, b]],
};
export type Decroche = keyof typeof DECROCHES;

export interface Logement {
  surfaces: SurfaceData[];
  /** Le contour vrai de chaque pièce ; le séjour d'abord. */
  pieces: Coin[][];
  /** Le milieu de chaque baie. */
  baies: Coin[];
}

/** `n` passe-t-il là où est `m`, d'un bout à l'autre ? */
function recouvre(n: SurfaceData, m: SurfaceData): boolean {
  if (n === m) return false;
  const [N, M] = [n.transform!, m.transform!];
  if (Math.abs(N[0] * M[0] + N[2] * M[2]) < 0.99) return false;
  const [dx, dz] = [M[12] - N[12], M[14] - N[14]];
  return Math.abs(dx * N[2] - dz * N[0]) < 0.15 && Math.abs(dx * N[0] + dz * N[2]) + m.length / 2 < n.length / 2 + 0.1;
}

/**
 * Ce qu'on fait varier (m) : le décroché, l'épaisseur des cloisons, le bruit du
 * relevé, ce que RoomPlan a sauté. `decale` : la façade de la cuisine en
 * retrait de celle du séjour. `derive` : chaque pièce relevée d'un bloc, à tant
 * de sa place. `unTrait` : une cloison rendue d'un seul mur, pas de deux faces.
 */
export const PLAGES = { large: [0.31, 0.6], avance: [0.13, 0.3], cloison: [0.07, 0.1], bruit: 0.007, sansJoues: 0, decale: [0, 0], derive: 0, unTrait: false };

export function logement(h: Hasard, quoi: Decroche, plages: Partial<typeof PLAGES> = {}): Logement {
  const { large, avance, cloison, bruit, sansJoues, decale, derive, unTrait } = { ...PLAGES, ...plages };
  const [a, b, c, d, e] = [h.entre(4, 5.2), h.entre(3, 3.8), h.entre(2.6, 3.4), h.entre(1, 1.3), unTrait ? 0 : h.entre(cloison[0], cloison[1])];
  const [X, B] = [a + e + c, b + 2 * e + d];
  const piece = (x0: number, z0: number, x1: number, z1: number): Coin[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const [w, av, x] = [h.entre(large[0], large[1]), h.entre(avance[0], avance[1]), h.entre(2.9, 3.2)];
  const recul = decale[1] === 0 ? 0 : h.entre(decale[0], decale[1]) * (h.nu() < 0.5 ? -1 : 1);
  const pieces = [
    DECROCHES[quoi]([a, b], w, av, x),
    piece(a + e, recul, X, b),
    piece(0, b + e, X, b + e + d),
    piece(0, B, X / 2 - e / 2, B + 3),
    piece(X / 2 + e / 2, B, X, B + 3),
  ];
  const murs = pieces.flatMap((p, i) => {
    const [gx, gz] = derive === 0 ? [0, 0] : [h.bruit(derive), h.bruit(derive)];
    const releve = p.map(([x0, z0]): Coin => [x0 + gx, z0 + gz]);
    return mursDe(releve, h, bruit, sansJoues).map((m) => ({ ...m, id: `0000000${i}${m.id.slice(8)}` }));
  });
  const rendus = unTrait ? murs.filter((m, i) => !murs.some((n, j) => recouvre(n, m) && (!recouvre(m, n) || j < i))) : murs;
  const baie = (i: number, type: string, x0: number, z: number, large: number, haut: number, y: number) => ({
    id: `00000009-0000-4000-8000-${String(i).padStart(12, '0')}`, type, category: type, confidence: 'high', length: large, height: haut,
    transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x0 + large / 2, y, z, 1],
  } as unknown as SurfaceData);
  const [zc, zd] = [b + e / 2, b + 1.5 * e + d];
  const baies = [
    baie(0, 'door', 1, zc, 0.8, 2.04, -0.23), baie(1, 'door', a + 1, zc, 0.8, 2.04, -0.23),
    baie(2, 'door', 1, zd, 0.8, 2.04, -0.23), baie(3, 'door', X / 2 + 1, zd, 0.8, 2.04, -0.23),
    baie(4, 'window', 1.2, 0, 1.2, 1.2, 0.2), baie(5, 'window', a + 1, recul, 1, 1, 0.3), baie(6, 'window', 1, B + 3, 1, 1.2, 0.2),
  ];
  return { surfaces: [...rendus, ...baies], pieces, baies: baies.map((o) => [o.transform![12], o.transform![14]] as Coin) };
}

/** Deux pièces dont la cloison fait un coude, relevé des deux côtés : un placard rentré dans la voisine. */
export function baionnette(h: Hasard, { coude = [0.1, 0.4], cloison = [0.07, 0.15], bruit = PLAGES.bruit } = {}): Logement {
  const [a, b, c] = [h.entre(3, 5), h.entre(3, 4), h.entre(2.6, 4)];
  const [e, x, p] = [h.entre(cloison[0], cloison[1]), h.entre(1, 2), h.entre(coude[0], coude[1])];
  const [n, X] = [a + e, a + e + c];
  const pieces: Coin[][] = [
    [[0, 0], [a, 0], [a, x], [a + p, x], [a + p, b], [0, b]],
    [[n, 0], [X, 0], [X, b], [n + p, b], [n + p, x - e], [n, x - e]],
  ];
  return { surfaces: pieces.flatMap((q, i) => mursDe(q, h, bruit).map((m) => ({ ...m, id: `0000000${i}${m.id.slice(8)}` }))), pieces, baies: [] };
}
