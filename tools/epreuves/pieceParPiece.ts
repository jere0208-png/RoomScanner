/**
 * LE LOGEMENT RELEVÉ PIÈCE PAR PIÈCE, et ce qu'ARKit y met de travers.
 *
 * Chaque pièce est un passage : ses murs vus de dedans, ses portes vues de son
 * côté. D'un passage à l'autre, ARKit a dérivé : tout le passage se décale et
 * tourne d'un bloc. Et pour se retrouver, on a d'abord montré la pièce d'avant :
 * un ou deux de ses murs reviennent avec la suivante.
 *
 * Les formes sont tirées sans regarder ce que le plan sait réunir (leçon 10).
 */
import type { SurfaceData } from 'react-native-room-scan';
import { mursDe, type Coin } from './retoursDeRoomPlan';
import type { hasard } from './scenesDuScan';

type Hasard = ReturnType<typeof hasard>;

/** Décalage (m) et rotation (degrés) d'un passage à l'autre, en écarts types. */
export const DERIVES = {
  aucune: [0, 0],
  legere: [0.015, 0.3],
  moyenne: [0.03, 0.8],
  forte: [0.06, 1.5],
  extreme: [0.1, 3],
} as const;
export type Derive = keyof typeof DERIVES;

export interface PieceParPiece {
  /** Les surfaces de chaque passage, dans l'ordre. */
  passages: SurfaceData[][];
  /** Le contour vrai de chaque pièce. */
  pieces: Coin[][];
  /** Les portes entre deux pièces : leur milieu, leur largeur, l'épaisseur du mur qu'elles percent. */
  portes: { x: number; z: number; large: number; epais: number; enX: boolean }[];
  /** Les portes et fenêtres qui donnent dehors. */
  dehors: number;
}

const rect = (x0: number, z0: number, x1: number, z1: number): Coin[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/**
 * `vientDe` : par quelle pièce on y entre ; sinon, la précédente. `revoit` : le
 * mur de la pièce d'avant que le passage remontre en entier, lui seul.
 * `deDedans` : chaque passage lit la porte, de sa pièce, et une seule fois.
 */
type Plan = { pieces: Coin[][]; portes: PieceParPiece['portes']; vientDe?: number[]; revoit?: number; deDedans?: boolean };
/** Le même plan, tourné de `k` quarts de tour : ses murs gardent leur ordre. */
const tourne = (l: Plan, k: number): Plan => (k === 0 ? l : tourne({
  ...l, pieces: l.pieces.map((c) => c.map(([x, z]): Coin => [-z, x])), portes: l.portes.map((p) => ({ ...p, x: -p.z, z: p.x, enX: !p.enX })),
}, k - 1));
const epaisseur = (h: Hasard) => (h.nu() < 0.7 ? h.entre(0.05, 0.1) : h.entre(0.14, 0.22));
const porte = (h: Hasard, de: number, a: number, autre: number, epais: number, enX: boolean): PieceParPiece['portes'][number] => {
  const large = h.entre(0.7, Math.min(0.95, a - de - 0.3));
  const m = h.entre(de + large / 2 + 0.12, a - large / 2 - 0.12);
  return { x: enX ? m : autre, z: enX ? autre : m, large, epais, enX };
};

export const LOGEMENTS: Record<string, (h: Hasard) => Plan> = {
  /** Deux pièces, aux façades rarement alignées. */
  cote: (h) => {
    const [L, l, c, e] = [h.entre(3, 6), h.entre(2.8, 5), h.entre(2.2, 4.5), epaisseur(h)];
    const z0 = h.nu() < 0.4 ? 0 : h.entre(-1.2, l - 1.8);
    const z1 = h.nu() < 0.3 ? l : z0 + h.entre(2, 4.5);
    const [d, f] = [Math.max(0, z0), Math.min(l, Math.max(z1, z0 + 1.5))];
    return { pieces: [rect(0, 0, L, l), rect(L + e, z0, L + e + c, Math.max(z1, z0 + 1.5))], portes: [porte(h, d, f, L + e / 2, e, false)] };
  },
  /** Séjour, couloir, deux chambres : tout passe par le couloir. */
  couloir: (h) => {
    const [L, l, k, p, e, g] = [h.entre(6, 8.5), h.entre(3, 4.5), h.entre(0.9, 1.3), h.entre(2.6, 3.8), epaisseur(h), epaisseur(h)];
    const m = h.entre(0.4, 0.6) * L;
    const [z1, z2] = [l + e, l + e + k + g];
    return {
      pieces: [rect(0, 0, L, l), rect(0, z1, L, z1 + k), rect(0, z2, m, z2 + p), rect(m + e, z2, L, z2 + p)],
      portes: [porte(h, 0, L, l + e / 2, e, true), porte(h, 0, m, z2 - g / 2, g, true), porte(h, m + e, L, z2 - g / 2, g, true)],
      vientDe: [0, 0, 1, 1],
    };
  },
  /** Une salle d'eau dans le coin d'un séjour en L : deux murs en commun. */
  coin: (h) => {
    const [L, l, c, d, e] = [h.entre(4.5, 7), h.entre(4, 6), h.entre(1.5, 2.4), h.entre(1.6, 2.6), epaisseur(h)];
    return {
      pieces: [[[0, 0], [L - c - e, 0], [L - c - e, d + e], [L, d + e], [L, l], [0, l]], rect(L - c, 0, L, d)],
      portes: [h.nu() < 0.5 ? porte(h, 0, d, L - c - e / 2, e, false) : porte(h, L - c, L, d + e / 2, e, true)],
    };
  },
  /** Quatre pièces en carré autour d'un refend : on en fait le tour. */
  carre: (h) => {
    const [a, b, c, d, e, g] = [h.entre(2.8, 4.5), h.entre(2.8, 4.5), h.entre(2.8, 4), h.entre(2.8, 4), epaisseur(h), epaisseur(h)];
    return {
      pieces: [rect(0, 0, a, b), rect(a + e, 0, a + e + c, b), rect(a + e, b + g, a + e + c, b + g + d), rect(0, b + g, a, b + g + d)],
      portes: [porte(h, 0, b, a + e / 2, e, false), porte(h, a + e, a + e + c, b + g / 2, g, true), porte(h, b + g, b + g + d, a + e / 2, e, false)],
    };
  },
  /**
   * Un long couloir, une chambre plus courte que sa moitié, à n'importe lequel de
   * ses quatre côtés ; en entrant, on a revu tout le mur du couloir, mais pas
   * sa porte, lue une fois par passage : rien ne dit que la chambre a bougé (juge, 02/01/2027).
   */
  couloirLong: (h) => {
    const [L, k, p, e] = [h.entre(4, 9), h.entre(0.9, 1.4), h.entre(1.8, 4), h.entre(0.05, 0.2)];
    const c = h.entre(0.3, 0.48) * L;
    // Devant le milieu du couloir : c'est là que son mur passait pour celui de la chambre.
    const x = h.entre(Math.max(0, L / 2 - c + 0.2), L / 2 - 0.2);
    return tourne({
      pieces: [rect(0, 0, L, k), rect(x, k + e, x + c, k + e + p)], portes: [porte(h, x, x + c, k + e / 2, e, true)], revoit: 2, deDedans: true,
    }, Math.floor(h.nu() * 4));
  },
  /** Un immeuble ancien : la pièce d'à côté est vraiment de travers, sauf sa cloison. */
  ancien: (h) => {
    const [L, l, c, e] = [h.entre(3, 6), h.entre(3, 5), h.entre(2.8, 4.5), epaisseur(h)];
    const [p, q, x] = [h.entre(-0.35, 0.35), h.entre(-0.35, 0.35), L + e];
    return { pieces: [rect(0, 0, L, l), [[x, 0], [x + c, p], [x + c + h.entre(-0.3, 0.3), l + q], [x, l]]], portes: [porte(h, 0, l, L + e / 2, e, false)] };
  },
};

const baie = (id: string, type: string, x: number, z: number, enX: boolean, large: number, haut: number): SurfaceData => ({
  id, type, category: type, confidence: 'high', length: large, height: haut,
  transform: [enX ? 1 : 0, 0, enX ? 0 : 1, 0, 0, 1, 0, 0, enX ? 0 : -1, 0, enX ? 1 : 0, 0, x, type === 'window' ? 0.2 : haut / 2 - 1.25, z, 1],
}) as unknown as SurfaceData;

/** Tout un passage, tourné de `a` autour de `c` puis poussé de `d`. */
const deplacer = (s: SurfaceData, a: number, c: Coin, d: Coin): SurfaceData => {
  const t = [...s.transform!];
  const [cs, sn] = [Math.cos(a), Math.sin(a)];
  for (const k of [0, 4, 8]) [t[k], t[k + 2]] = [t[k] * cs - t[k + 2] * sn, t[k] * sn + t[k + 2] * cs];
  const [x, z] = [t[12] - c[0], t[14] - c[1]];
  [t[12], t[14]] = [c[0] + d[0] + x * cs - z * sn, c[1] + d[1] + x * sn + z * cs];
  return { ...s, transform: t };
};

/** `revient` : chaque fois, on a d'abord montré un coin de la pièce d'avant ; sinon une fois sur deux, et n'importe lesquels de ses murs. */
export function pieceParPiece(h: Hasard, quoi: keyof typeof LOGEMENTS, derive: Derive, { bruit = 0.007, revient = false } = {}): PieceParPiece {
  const { pieces, portes, vientDe, revoit, deDedans } = LOGEMENTS[quoi](h);
  const uuid = (p: number, k: number) => `0000000${p}-0000-4000-8000-${String(k).padStart(12, '0')}`;
  let dehors = 0;
  // Fermée, ou derrière un meuble : une fois sur sept, l'un des deux côtés ne l'a pas vue.
  const aveugle = portes.map(() => (!deDedans && h.nu() < 0.3 ? Math.floor(h.nu() * 2) : -1));
  const cotesVus = portes.map(() => 0);
  const passages = pieces.map((c, p) => {
    const murs = mursDe(c, h, bruit).map((m, i) => ({ ...m, id: uuid(p, i) }));
    const milieu: Coin = [c.reduce((s, q) => s + q[0], 0) / c.length, c.reduce((s, q) => s + q[1], 0) / c.length];
    const vues: SurfaceData[] = [];
    portes.forEach((o, i) => {
      // De ce côté-ci : une face du mur percé est un mur de cette pièce.
      const face = [-1, 1].map((k) => (o.enX ? [o.x, o.z + (k * o.epais) / 2] : [o.x + (k * o.epais) / 2, o.z]) as Coin)
        .find((f) => c.some((q, j) => {
          const r = c[(j + 1) % c.length];
          return o.enX
            ? Math.abs(q[1] - r[1]) < 1e-9 && Math.abs(q[1] - f[1]) < 1e-6 && f[0] > Math.min(q[0], r[0]) && f[0] < Math.max(q[0], r[0])
            : Math.abs(q[0] - r[0]) < 1e-9 && Math.abs(q[0] - f[0]) < 1e-6 && f[1] > Math.min(q[1], r[1]) && f[1] < Math.max(q[1], r[1]);
        }));
      if (!face || cotesVus[i]++ === aveugle[i]) return;
      const type = h.nu() < 0.2 ? 'opening' : 'door';
      vues.push(baie(uuid(p, 20 + i), type, face[0] + (o.enX ? h.bruit(0.012) : h.bruit(bruit)), face[1] + (o.enX ? h.bruit(bruit) : h.bruit(0.012)), o.enX, o.large + h.bruit(0.015), 2.04 + h.bruit(0.01)));
    });
    // Une fenêtre sur le premier mur qui n'a personne en face.
    const libre = c.findIndex((q, j) => {
      const r = c[(j + 1) % c.length];
      const [mx, mz] = [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2];
      const [nx, nz] = [Math.sign(mx - milieu[0]) * (q[0] === r[0] ? 1 : 0), Math.sign(mz - milieu[1]) * (q[1] === r[1] ? 1 : 0)];
      return Math.hypot(q[0] - r[0], q[1] - r[1]) > 1.8 && ![-0.7, 0, 0.7].some((t) => pieces.some((autre, k) => k !== p && dedans([mx + nx * 0.5 + nz * t, mz + nz * 0.5 + nx * t], autre)));
    });
    if (libre >= 0) {
      const [q, r] = [c[libre], c[(libre + 1) % c.length]];
      vues.push(baie(uuid(p, 40), 'window', (q[0] + r[0]) / 2 + h.bruit(0.01), (q[1] + r[1]) / 2 + h.bruit(0.01), q[1] === r[1], 1.1, 1.2));
      dehors++;
    }
    // On a d'abord montré la pièce d'avant : ses murs autour de la porte reviennent.
    const coin = Math.floor(h.nu() * 4);
    const revus = p === 0 || (revoit === undefined && !revient && h.nu() < 0.5) ? []
      : mursDe(pieces[vientDe?.[p] ?? p - 1], h, bruit).filter((_, i) => (revoit !== undefined ? i === revoit : revient ? i === coin || i === (coin + 1) % 4 : h.nu() < 0.4)).map((m, i) => ({ ...m, id: uuid(p, 60 + i) }));
    const [s, deg] = DERIVES[derive];
    const [a, d] = p === 0 ? [0, [0, 0] as Coin] : [(h.bruit(deg) * Math.PI) / 180, [h.bruit(s), h.bruit(s)] as Coin];
    return [...murs, ...vues, ...revus].map((x) => deplacer(x, a, milieu, d));
  });
  return { passages, pieces, portes, dehors };
}

function dedans([x, z]: Coin, c: Coin[]): boolean {
  let oui = false;
  c.forEach(([ax, az], i) => {
    const [bx, bz] = c[(i + 1) % c.length];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) oui = !oui;
  });
  return oui;
}
