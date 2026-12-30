/**
 * LA JUSTESSE DE LA RECONSTRUCTION — spécialiste LiDAR, 30/12/2026.
 *
 * Sept logements imaginés (droit, deux pièces, en biais, couloir de 90 cm, en
 * U, portes au ras des angles, six pièces) passent toute la chaîne de fin de
 * scan, tournés de 0, 17 et 41°. Relevés sans erreur, ils ressortent au
 * millimètre ; avec le tremblement d'un vrai relevé (5 mm sur le plan du mur,
 * bouts trop courts), le plan ne doit pas en rajouter.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import type { ScanResult } from 'react-native-room-scan';
import { roomParts, segLength } from '../src/geometry/floorplan';
import { sansCeQuOnAVuParLaPorte } from '../src/geometry/traversee';
import { useScanStore } from '../src/store/scanStore';

type P = [number, number];
interface Logement {
  pieces: P[][];
  portes: [P, P][];
  trajet: P[];
  /** Un point au milieu de chaque pièce, quand la moyenne des coins tombe dehors. */
  milieu?: P;
}
const rect = (a: number, b: number, c: number, d: number): P[] => [[a, b], [c, b], [c, d], [a, d]];

const LOGEMENTS: Record<string, Logement> = {
  droit: { pieces: [rect(0, 0, 5, 4)], portes: [[[2, 4], [2.83, 4]]], trajet: [[2.4, 3.6], [1, 1], [4, 1], [4, 3]] },
  'deux pièces': {
    pieces: [rect(0, 0, 4, 3.5), rect(4.1, 0, 7.6, 3.5)],
    portes: [[[4.05, 1.3], [4.05, 2.13]]],
    trajet: [[1, 1], [2, 2.5], [3.5, 1.7], [4.6, 1.7], [6, 1], [6, 3]],
  },
  'en biais': { pieces: [[[0, 0], [5, 0], [5, 3], [3.5, 4.5], [0, 4.5]]], portes: [[[1, 4.5], [1.83, 4.5]]], trajet: [[1.4, 4], [2, 2], [4, 1.5], [3.3, 3.5]] },
  couloir: {
    pieces: [rect(0, 0, 6, 0.9), rect(0, 0.97, 2.9, 4), rect(2.97, 0.97, 6, 4)],
    portes: [[[1, 0.935], [1.83, 0.935]], [[4, 0.935], [4.83, 0.935]], [[6, 0.05], [6, 0.85]]],
    trajet: [[5.5, 0.45], [4.4, 0.45], [4.4, 2], [5, 3], [4.4, 0.45], [1.4, 0.45], [1.4, 2], [2, 3]],
  },
  'en U': {
    pieces: [[[0, 0], [2, 0], [2, 3], [4, 3], [4, 0], [6, 0], [6, 5], [0, 5]]],
    portes: [[[2.6, 5], [3.43, 5]]],
    trajet: [[3, 4.6], [1, 4], [1, 1], [1, 4], [5, 4], [5, 1]],
    milieu: [3, 4],
  },
  'portes aux angles': { pieces: [rect(0, 0, 4, 3)], portes: [[[0.06, 3], [0.89, 3]], [[4, 2.17], [4, 3]]], trajet: [[0.6, 2.6], [2, 1.5], [3, 1], [3, 2.4]] },
  'six pièces': {
    pieces: [rect(0, 0, 6, 5), rect(6.12, 0, 9.5, 2.9), rect(6.12, 2.97, 9.5, 5), rect(0, 5.07, 3, 8), rect(3.07, 5.07, 4.2, 8), rect(4.27, 5.07, 9.5, 8)],
    portes: [[[6.06, 1], [6.06, 1.83]], [[6.06, 3.5], [6.06, 4.23]], [[1, 5.035], [1.83, 5.035]], [[3.2, 5.035], [4.03, 5.035]], [[5, 5.035], [5.83, 5.035]]],
    trajet: [[3, 2], [5.5, 1.4], [8, 2], [5.5, 1.4], [5.5, 3.9], [7, 3.9], [3, 4], [1.4, 4.6], [1.4, 6.5], [1.4, 4.6], [3.6, 4.6], [3.6, 7], [3.6, 4.6], [5.4, 4.6], [5.4, 6.5], [8, 6.5]],
  },
};

const distance = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const aire = (p: P[]) => Math.abs(p.reduce((s, a, i) => s + a[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * a[1], 0)) / 2;
const dedans = ([x, z]: P, p: P[]) =>
  p.reduce((r, a, i) => {
    const b = p[(i + p.length - 1) % p.length];
    return a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0] ? !r : r;
  }, false);

/** Un hasard qui se rejoue : entre -1 et 1. */
const hasard = (graine: number) => {
  let g = graine;
  return () => ((g = (g * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
};

/** Relève le logement (tremblement en mètres), le fait passer à la fin de scan, et rend les pires écarts. */
function mesurer(l: Logement, degres: number, tremble: { plan: number; bouts: number }, graine: number) {
  const alea = hasard(graine);
  const th = (degres * Math.PI) / 180;
  const R = ([x, z]: P): P => [x * Math.cos(th) - z * Math.sin(th) + 1.3, x * Math.sin(th) + z * Math.cos(th) - 0.7];
  const surfaces: unknown[] = [];
  const poser = (type: string, a: P, b: P, h: number, parentId?: string) => {
    const L = distance(a, b);
    const ux = (b[0] - a[0]) / L;
    const uz = (b[1] - a[1]) / L;
    const id = `${type}-${surfaces.length}`;
    surfaces.push({
      id, type, length: L, height: h, confidence: 'high', category: type, ...(parentId ? { parentId } : {}),
      transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (a[0] + b[0]) / 2, h / 2 - 1.3, (a[1] + b[1]) / 2, 1],
    });
    return id;
  };
  const murs = l.pieces.flatMap((p) =>
    p.map((a, i) => {
      const b = p[(i + 1) % p.length];
      const L = distance(a, b);
      const u: P = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      const o = alea() * tremble.plan;
      const [e, f] = [Math.abs(alea()) * tremble.bouts, Math.abs(alea()) * tremble.bouts];
      const vers = (s: number): P => [a[0] + u[0] * s - u[1] * o, a[1] + u[1] * s + u[0] * o];
      return { a, u, L, vers, id: poser('wall', R(vers(e)), R(vers(L - f)), 2.5) };
    }),
  );
  for (const [a, b] of l.portes) {
    const m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const L = distance(a, b);
    const porteur = murs
      .map((w) => ({ w, s: (m[0] - w.a[0]) * w.u[0] + (m[1] - w.a[1]) * w.u[1], e: Math.abs((m[1] - w.a[1]) * w.u[0] - (m[0] - w.a[0]) * w.u[1]) }))
      .filter((x) => Math.abs(x.w.u[0] * (b[0] - a[0]) + x.w.u[1] * (b[1] - a[1])) > 0.9 * L && x.s > 0 && x.s < x.w.L)
      .sort((x, y) => x.e - y.e)[0];
    poser('door', R(porteur.w.vers(porteur.s - L / 2)), R(porteur.w.vers(porteur.s + L / 2)), 2.04, porteur.w.id);
  }
  const trajet = l.trajet.slice(1).flatMap((b, i) => {
    const a = l.trajet[i];
    const n = Math.ceil(distance(a, b) / 0.15);
    return Array.from({ length: n }, (_, k) => R([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n])).flat();
  });

  useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  const { releve } = sansCeQuOnAVuParLaPorte({ modelPath: '', surfaces, objects: [], trajet } as unknown as ScanResult);
  useScanStore.getState().finalize(releve);
  const { walls, rooms, openings } = useScanStore.getState();

  const trouvees = roomParts(walls, rooms).filter((p) => p.surface?.exact);
  let ecartAire = 0;
  let ecartCote = 0;
  for (const p of l.pieces) {
    const c = R(l.milieu ?? [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]);
    const contour = (x: (typeof trouvees)[number]) => (x.surface!.nu ?? x.surface!.pts).map((k): P => [k.x, k.z]);
    const la = trouvees.find((x) => dedans(c, contour(x)));
    if (!la) throw new Error('pièce perdue');
    ecartAire = Math.max(ecartAire, Math.abs(la.surface!.area - aire(p)) / aire(p));
    const coin = (q: P) => contour(la).reduce((m, k) => (distance(k, q) < distance(m, q) ? k : m));
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length];
      ecartCote = Math.max(ecartCote, Math.abs(distance(coin(R(a)), coin(R(b))) - distance(a, b)));
    });
  }
  const ecartPorte = Math.max(
    ...l.portes.map(([a, b]) => {
      const m = R([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
      const o = openings.find((x) => distance([(x.a.x + x.b.x) / 2, (x.a.z + x.b.z) / 2], m) < 0.3);
      return o ? Math.abs(segLength(o) - distance(a, b)) : Infinity;
    }),
  );
  return { pieces: trouvees.length, ecartAire, ecartCote, ecartPorte };
}

describe.each(Object.entries(LOGEMENTS))('%s', (_, l) => {
  it('relevé sans erreur : au millimètre, quel que soit l’angle', () => {
    for (const degres of [0, 17, 41]) {
      const m = mesurer(l, degres, { plan: 0, bouts: 0 }, 7);
      expect(m.pieces).toBe(l.pieces.length);
      expect(m.ecartAire).toBeLessThan(0.001);
      expect(m.ecartCote).toBeLessThan(0.002);
      expect(m.ecartPorte).toBeLessThan(0.002);
    }
  });

  it.each([['bouts à 1 cm', 0.01], ['bouts trop courts de 12 cm', 0.12]])('mur à 5 mm près, %s : cotes à 2 cm', (_nom, bouts) => {
    for (let t = 0; t < 6; t++) {
      const m = mesurer(l, [0, 17, 41][t % 3], { plan: 0.005, bouts }, 101 + t * 7919);
      expect(m.pieces).toBe(l.pieces.length);
      expect(m.ecartCote).toBeLessThan(0.02);
      // Un couloir de 90 cm : un centimètre de travers en fait déjà plus d'un pour cent.
      expect(m.ecartAire).toBeLessThan(Math.min(...l.pieces.map(aire)) < 6 ? 0.015 : 0.01);
      expect(m.ecartPorte).toBeLessThan(0.03);
    }
  });
});
