/**
 * DES SOLS À PLUSIEURS HAUTEURS, ET TOUT CE QUI Y RESSEMBLE — le banc de
 * `src/geometry/marches`. Géométrie inventée : des pièces en enfilade, leurs murs
 * et leurs sols comme RoomPlan les rend, plus le bruit d'un vrai scan.
 */
import type { ObjectData, ScanResult, SurfaceData } from 'react-native-room-scan';
import type { hasard } from './scenesDuScan';

type Hasard = ReturnType<typeof hasard>;

/**
 * `sol` : la vraie hauteur. `lu`, `murs` : ce que RoomPlan rend du sol et du pied des murs, s'il se trompe.
 * `saut` : le suivi a sauté d'autant avant cette pièce, et TOUT ce qu'on y relève avec lui. La porte d'entrée,
 * relevée une fois, l'est de ce côté-ci ou de l'autre (`porte`, au hasard sinon). `seuilBas` : elle est au pied de la marche.
 */
interface PieceVue { large: number; sol: number; lu?: number; murs?: number; deuxieme?: number; sansSol?: boolean; plafond?: number; saut?: number; porte?: 'avant' | 'ici'; seuilBas?: boolean }
export interface SceneDeMarche { profond: number; pieces: PieceVue[]; mince: boolean; unSeulSol?: boolean }
/** Mètres : le pied des murs, le sol, la dérive d'une pièce à la suivante, les coins. */
export const BRUITS_DES_SOLS = {
  'bruit faible': { mur: 0.004, sol: 0.004, derive: 0.005, coin: 0.01 },
  'bruit moyen': { mur: 0.01, sol: 0.008, derive: 0.015, coin: 0.02 },
  'bruit fort': { mur: 0.018, sol: 0.012, derive: 0.03, coin: 0.035 },
} as const;
export type BruitDesSols = keyof typeof BRUITS_DES_SOLS;

const enfilade = (h: Hasard, sols: number[], plus: (i: number) => Partial<PieceVue> = () => ({})): SceneDeMarche => ({
  profond: h.entre(2.4, 4.5), mince: h.entre(0, 1) > 0.5, pieces: sols.map((sol, i) => ({ large: h.entre(2, 4.5), sol, ...plus(i) })),
});
export const MARCHES: Record<string, (h: Hasard) => SceneDeMarche> = {
  'une marche': (h) => enfilade(h, [0, h.entre(0.14, 0.2)]),
  'une marche basse': (h) => enfilade(h, [0, h.entre(0.115, 0.14)]),
  'deux ou trois marches': (h) => enfilade(h, [0, h.entre(0.3, 0.6)]),
  'demi-niveau': (h) => enfilade(h, [0, h.entre(0.8, 1.4)]),
  'une marche, et le plafond monte avec': (h) => enfilade(h, [0, h.entre(0.14, 0.2)], (i) => (i ? { plafond: 0.17 } : {})),
  'trois marches, et le plafond monte avec': (h) => enfilade(h, [0, 0.5], (i) => (i ? { plafond: 0.5 } : {})),
  'une pièce surélevée entre deux': (h) => enfilade(h, [0, h.entre(0.14, 0.2), 0]),
  'une marche sous un faux plafond': (h) => enfilade(h, [0, h.entre(0.14, 0.2)], (i) => (i ? { plafond: -h.entre(0.1, 0.3) } : {})),
  'une marche derrière la porte': (h) => enfilade(h, [0, h.entre(0.14, 0.2)], (i) => (i ? { seuilBas: true } : {})),
  'une pièce en contrebas': (h) => enfilade(h, [0, 0, -h.entre(0.14, 0.4)]),
};
export const SANS_MARCHE: Record<string, (h: Hasard) => SceneDeMarche> = {
  'tout de plain-pied': (h) => enfilade(h, [0, 0, 0]),
  'une barre de seuil, un parquet neuf': (h) => enfilade(h, [0, h.entre(0.01, 0.04), 0]),
  'un tapis épais pris pour le sol': (h) => enfilade(h, [0, 0], (i) => (i ? { lu: h.entre(0.02, 0.05) } : {})),
  'une estrade, un lit lu comme un second sol': (h) => enfilade(h, [0, 0], (i) => (i ? { deuxieme: h.entre(0.15, 0.5) } : {})),
  'un sol lu trop haut': (h) => enfilade(h, [0, 0], (i) => (i ? { lu: h.entre(0.12, 0.4) } : {})),
  'des murs lus trop haut': (h) => enfilade(h, [0, 0], (i) => (i ? { murs: h.entre(0.12, 0.4), plafond: 0 } : {})),
  'un seul sol pour deux pièces': (h) => ({ ...enfilade(h, [0, 0]), unSeulSol: true }),
  'un sol qui manque': (h) => enfilade(h, [0, 0, 0], (i) => (i === 1 ? { sansSol: true, murs: h.entre(0.12, 0.2) } : {})),
  // La dérive emporte le plafond avec le sol.
  'le scan qui dérive de pièce en pièce': (h) => { const k = h.entre(0.8, 1.2); return enfilade(h, [0, 0.05 * k, 0.1 * k, 0.15 * k], (i) => ({ plafond: 0.05 * i * k })); },
  // Le suivi saute en entrant dans la salle de bains, qui a son faux plafond (contre-expert, 01/01/2027).
  'un saut, plafond plus bas': (h) => enfilade(h, [0, 0], (i) => (i ? { saut: h.entre(0.1, 0.16), plafond: -h.entre(0.1, 0.3) } : {})),
  'un saut dans la pièce du milieu, plafond plus bas': (h) => enfilade(h, [0, 0, 0], (i) => (i === 1 ? { saut: h.entre(0.1, 0.16), plafond: -h.entre(0.1, 0.3) } : {})),
  'un saut qui reste, plafonds plus bas': (h) => { const [saut, plafond] = [h.entre(0.1, 0.16), -h.entre(0.1, 0.3)]; return enfilade(h, [0, 0, 0], (i) => (i ? { saut, plafond } : {})); },
  'un saut vers le bas, plafond plus haut': (h) => enfilade(h, [0, 0], (i) => (i ? { saut: -h.entre(0.1, 0.16), plafond: h.entre(0.1, 0.3) } : {})),
  // Le pire : le faux plafond descend juste d'autant que le suivi a monté.
  'un saut que le faux plafond cache': (h) => enfilade(h, [0, 0], (i) => { const k = h.entre(0.1, 0.16); return i ? { saut: k, plafond: -k } : {}; }),
  'des plafonds de toutes les hauteurs': (h) => enfilade(h, [0, 0, 0], (i) => (i ? { plafond: h.entre(-0.4, 0.3) } : {})),
  'le scan qui dérive d’un coup': (h) => { const k = h.entre(0.1, 0.18); return enfilade(h, [0, k, k], (i) => (i ? { plafond: k } : {})); },
};

const idDe = (k: number) => `${(0xa0000000 + k).toString(16).toUpperCase()}-1111-4111-8111-000000000000`;
const HAUT = 2.6;

/** Le relevé brut, et la vraie hauteur du sol au milieu de chaque pièce. */
export function releverLesSols(s: SceneDeMarche, h: Hasard, bruit: BruitDesSols, id0 = 0): { brut: ScanResult; milieux: { x: number; z: number; sol: number }[] } {
  const B = BRUITS_DES_SOLS[bruit];
  let k = id0;
  const surfaces: SurfaceData[] = [];
  const sols: NonNullable<ScanResult['sols']> = [];
  const milieux: { x: number; z: number; sol: number }[] = [];
  const y0 = h.entre(-1.6, -1.2);
  const [cap, ep] = [h.entre(-3, 3), s.mince ? 0.07 : 0.18];
  const tourner = (x: number, z: number) => ({ x: x * Math.cos(cap) - z * Math.sin(cap), z: x * Math.sin(cap) + z * Math.cos(cap) });
  const surface = (type: 'wall' | 'door', ax: number, az: number, bx: number, bz: number, bas: number, haut: number) => {
    const [a, b] = [tourner(ax, az), tourner(bx, bz)];
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    const [ux, uz] = [(b.x - a.x) / L, (b.z - a.z) / L];
    surfaces.push({
      id: idDe(k++), type, category: type, length: L, height: haut - bas, confidence: 'high',
      transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (a.x + b.x) / 2, y0 + (bas + haut) / 2, (a.z + b.z) / 2, 1],
    } as SurfaceData);
  };
  let [x, derive, avant] = [0, 0, 0];
  const tous: number[] = [];
  s.pieces.forEach((p, i) => {
    if (i) derive += h.bruit(1) * B.derive;
    // Ce que le suivi a d'écart dans cette pièce.
    const ecart = derive + (p.saut ?? 0);
    const j = () => h.bruit(1) * B.coin;
    const [x0, x1, z0, z1] = [x + j(), x + p.large + j(), j(), s.profond + j()];
    const pied = () => (p.murs ?? p.sol) + ecart + h.bruit(1) * B.mur;
    const c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    c.forEach(([ax, az], n) => {
      const [bx, bz] = c[(n + 1) % 4];
      surface('wall', ax, az, bx, bz, pied(), HAUT + (p.plafond ?? 0) + ecart + h.bruit(1) * B.mur);
    });
    const y = (p.lu ?? p.sol) + ecart + h.bruit(1) * B.sol;
    const plat = (q: number[][]) => q.flatMap(([a, b]) => { const t = tourner(a, b); return [t.x, t.z]; });
    if (!p.sansSol && !s.unSeulSol) sols.push({ id: idDe(5000 + k++), coins: plat(c), y: y0 + y });
    if (p.deuxieme) sols.push({ id: idDe(5000 + k++), coins: plat([[x0 + 0.1, z0 + 0.1], [x0 + 1.7, z0 + 0.1], [x0 + 1.7, z0 + 2.1], [x0 + 0.1, z0 + 2.1]]), y: y0 + p.deuxieme });
    if (i) {
      // La porte est au sol de la pièce la plus haute : c'est elle qui l'a dans son mur.
      const autre = s.pieces[i - 1].sol;
      const seuil = (p.seuilBas ? Math.min(p.sol, autre) : Math.max(p.sol, autre)) + ((p.porte ?? (h.nu() < 0.5 ? 'avant' : 'ici')) === 'avant' ? avant : ecart) + h.bruit(1) * B.mur;
      const u = s.profond * h.entre(0.35, 0.65);
      surface('door', x - ep / 2, u - 0.4, x - ep / 2, u + 0.4, seuil, seuil + 2.04);
    }
    milieux.push({ ...tourner(x + p.large / 2, s.profond / 2), sol: p.sol });
    tous.push(x0, x1);
    avant = ecart;
    x += p.large + ep;
  });
  if (s.unSeulSol) {
    const [g, d] = [Math.min(...tous), Math.max(...tous)];
    sols.push({ id: idDe(5000 + k++), coins: [[g, 0], [d, 0], [d, s.profond], [g, s.profond]].flatMap(([a, b]) => { const t = tourner(a, b); return [t.x, t.z]; }), y: y0 + h.bruit(1) * B.sol });
  }
  return { brut: { surfaces, objects: [] as ObjectData[], sols, modelPath: '', passages: 1 } as unknown as ScanResult, milieux };
}
