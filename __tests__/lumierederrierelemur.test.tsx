/**
 * LA LUMIÈRE S'ARRÊTE AU MUR DE DEVANT — superviseur design, 02/01/2027 :
 * « la lumière des lampes traverse la façade ».
 *
 * Le juge ne sait rien de notre calcul : il prend les triangles exacts que
 * l'iPhone reçoit, et tire un rayon de chaque point du sol jusqu'à l'œil. Un
 * triangle plein en travers : ce point est caché, la lumière n'a pas à y être.
 * Plusieurs logements, tout le tour, de la verticale au plus couché.
 */
jest.mock('react-native-room-scan', () => ({
  poserOrbiteDeMaquette: () => false,
  poserLeveeDeMaquette: () => false,
  RoomScan: { isSupported: jest.fn(async () => true), viewModel: jest.fn(async () => false) },
  scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  laserEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  RoomScanView: 'RoomScanView',
  RoomScanCanvas: 'RoomScanCanvas',
  RoomScanVisite: 'RoomScanVisite',
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { readFileSync } from 'fs';
import { join } from 'path';
import React from 'react';
import { View } from 'react-native';
import { ClipPath, Path } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { Iso3DView } from '../src/components/Iso3DView';
import { ouvertureDuVoile } from '../src/geometry/lumiereCachee';
import { projeterParLaCamera } from '../src/geometry/maquette3d';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

const L = { w: 390, h: 620 };
type P = { x: number; y: number; z: number };
let t: TestRenderer.ReactTestRenderer;
beforeAll(() => jest.useFakeTimers());
afterEach(() => act(() => t.unmount()));
afterAll(() => jest.useRealTimers());

const st = () => useScanStore.getState();
const PLANS: Record<string, () => void> = {
  exemple: () => st().ouvrirExemple(),
  studio: () => st().ouvrirLogement('studio'),
  t2: () => st().ouvrirLogement('t2'),
  t3: () => st().ouvrirLogement('t3'),
};
const vue = (theta: number, tilt: number, [zoom, ox, oy] = [1, 0, 0]) => ({ theta, tilt, zoom, ox, oy });
const ouvrir = (plan: string, pleins: boolean, props = {}) => {
  act(() => {
    useUsage.setState({ charge: true, modeElec: false, choisi: true });
    st().reset();
    PLANS[plan]();
    useScanStore.setState({ solidWalls: pleins });
    t = TestRenderer.create(<Iso3DView value={vue(0, 34)} {...props} />);
  });
  act(() => {
    t.root.findAllByType(View).find((n) => typeof n.props.onLayout === 'function')!.props.onLayout({ nativeEvent: { layout: { width: L.w, height: L.h } } });
  });
};
const natif = () => t.root.findAll((n) => n.props?.testID === 'maquette-native' && Array.isArray(n.props?.orbite))[0].props;
/** Où la lumière a le droit d'être, pièce par pièce. */
const lumieres = () => {
  const out = new Map<string, [number, number][][]>();
  for (const c of t.root.findAllByType(ClipPath)) {
    if (!String(c.props.id).startsWith('sol-')) continue;
    const d = String(c.findByType(Path).props.d);
    out.set(String(c.props.id).slice(4), d.split('M').filter(Boolean).map((m) => m.replace('Z', '').split('L').map((q) => q.trim().split(' ').map(Number) as [number, number])));
  }
  return out;
};
const dedans = (m: [number, number][], x: number, y: number) => {
  let d = false;
  for (let i = 0, j = m.length - 1; i < m.length; j = i++) if (m[i][1] > y !== m[j][1] > y && x < ((m[j][0] - m[i][0]) * (y - m[i][1])) / (m[j][1] - m[i][1]) + m[i][0]) d = !d;
  return d;
};
/** Les triangles pleins, tels qu'ils partent vers la carte graphique. */
const pleins = (src: number[]) => {
  const out: P[][] = [];
  for (let i = 0; i + 12 <= src.length; i += 12) out.push([0, 3, 6].map((k) => ({ x: src[i + k], y: src[i + k + 1], z: src[i + k + 2] })));
  // Une plinthe ne fait pas de l'ombre à une pièce : ce qui reste sous dix centimètres ne compte pas.
  return out.filter((q) => Math.max(...q.map((p) => p.y)) > 0.1);
};
/** Le rayon a→b rencontre-t-il ce triangle, vu de face ? (Möller-Trumbore) */
const coupe = ([p, q, r]: P[], a: P, b: P) => {
  const s = (u: P, v: P) => ({ x: u.x - v.x, y: u.y - v.y, z: u.z - v.z });
  const c = (u: P, v: P) => ({ x: u.y * v.z - u.z * v.y, y: u.z * v.x - u.x * v.z, z: u.x * v.y - u.y * v.x });
  const d = (u: P, v: P) => u.x * v.x + u.y * v.y + u.z * v.z;
  const [e1, e2, dir] = [s(q, p), s(r, p), s(b, a)];
  const h = c(dir, e2);
  const det = d(e1, h);
  // L'œil doit être du côté de la normale : de dos, la face n'est pas dessinée.
  if (d(c(e1, e2), dir) <= 0 || Math.abs(det) < 1e-9) return false;
  const u = d(s(a, p), h) / det;
  const k = c(s(a, p), e1);
  const v = d(dir, k) / det;
  const w = d(e2, k) / det;
  return u >= 0 && v >= 0 && u + v <= 1 && w > 1e-4 && w < 1;
};

/** Les portes qui donnent dehors : sur le bord du logement, et fermées (voir `scene3d`, « rien derrière »). */
const entrees = () => {
  const coins = st().walls.flatMap((w) => [w.a, w.b]);
  const bords = (k: 'x' | 'z') => [Math.min(...coins.map((p) => p[k])), Math.max(...coins.map((p) => p[k]))];
  return st().openings.filter((o) => o.type === 'door' && (['x', 'z'] as const).some((k) => Math.abs(o.a[k] - o.b[k]) < 0.05 && bords(k).some((b) => Math.abs(o.a[k] - b) < 0.3)));
};
const vantaux = (): P[][] => entrees().flatMap(({ a, b, height: h }) => {
  const [p, q, s, u] = [{ ...a, y: 0 }, { ...b, y: 0 }, { ...b, y: h }, { ...a, y: h }];
  return [[p, q, s], [p, s, u], [s, q, p], [u, s, p]];
});

const juger = (v: ReturnType<typeof vue>, props = {}) => {
  act(() => t.update(<Iso3DView value={v} {...props} />));
  const n = natif();
  const cam: number[] = n.orbite;
  const murs = [...pleins([...n.orientes, ...n.ecorche]), ...vantaux()];
  const oeil = { x: cam[0] + cam[3] * cam[10], y: cam[1] + cam[4] * cam[10], z: cam[2] + cam[5] * cam[10] };
  const surs = lumieres();
  const bilan = { aTort: 0, eteint: 0, caches: 0, vus: 0 };
  for (const [id, pts] of sols) {
    const morceaux = surs.get(id) ?? [];
    for (const p of pts) {
      // Deux points voisins d'accord : on ne juge pas un bord au centimètre.
      const caches = [-0.06, 0.06].flatMap((e) => [{ ...p, x: p.x + e }, { ...p, z: p.z + e }]).map((q) => murs.some((m) => coupe(m, q, oeil)));
      if (new Set(caches).size > 1) continue;
      const e = projeterParLaCamera(cam, p, L);
      const allume = morceaux.some((m) => dedans(m, e.sx, e.sy));
      if (caches[0]) { bilan.caches++; if (allume) bilan.aTort++; } else { bilan.vus++; if (!allume) bilan.eteint++; }
    }
  }
  return bilan;
};
/** Le sol de chaque pièce, lu une fois vu d'aplomb : rien n'y cache rien, et la pièce est un polygone. */
let sols: [string, P[]][] = [];
const lireLesSols = (props = {}) => {
  act(() => t.update(<Iso3DView value={vue(0, 0)} {...props} />));
  const cam: number[] = natif().orbite;
  const surs = lumieres();
  const tous: P[] = [];
  const s: number[] = natif().sols;
  for (let i = 0; i < s.length;) { const k = s[i + 5]; i += 6; for (let j = 0; j < k * 9; j += 3) tous.push({ x: s[i + j], y: 0, z: s[i + j + 2] }); i += k * 9; }
  const [x0, x1, z0, z1] = [Math.min(...tous.map((p) => p.x)), Math.max(...tous.map((p) => p.x)), Math.min(...tous.map((p) => p.z)), Math.max(...tous.map((p) => p.z))];
  sols = [...surs.keys()].map((id) => {
    const pts: P[] = [];
    for (let x = x0; x <= x1; x += 0.3) for (let z = z0; z <= z1; z += 0.3) {
      // À douze centimètres des murs au moins : dessous, c'est la plinthe qui se juge.
      const dansLaPiece = [[0, 0], [0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]].every(([a, b]) => {
        const e = projeterParLaCamera(cam, { x: x + a, y: 0, z: z + b }, L);
        return surs.get(id)!.some((m) => dedans(m, e.sx, e.sy));
      });
      if (dansLaPiece) pts.push({ x, y: 0, z });
    }
    return [id, pts];
  });
};

describe.each(Object.keys(PLANS))('%s', (plan) => {
  it('aucune lumière sur un mur plein, et toute la lumière là où le sol se voit', () => {
    ouvrir(plan, true);
    lireLesSols();
    const total = { aTort: 0, eteint: 0, caches: 0, vus: 0 };
    for (let theta = 0; theta < 360; theta += 30) {
      for (const tilt of [10, 34, 50, 65, 80]) {
        const b = juger(vue(theta, tilt, theta % 60 ? [1, 0, 0] : [1.8, 60, -40]));
        for (const k of Object.keys(total) as (keyof typeof total)[]) total[k] += b[k];
      }
    }
    // Le chant d'une baie se néglige (voir `LARGE_AU_MOINS`) : un point sur cent au plus.
    // Le juge a bien vu des points cachés et des points vus : sans eux, il ne dirait rien.
    expect(total.caches).toBeGreaterThan(500);
    expect(total.vus).toBeGreaterThan(500);
    expect([total.aTort / total.caches, total.eteint / total.vus].map((x) => x < 0.012)).toEqual([true, true]);
  });
});

const etendue = (m: [number, number][]) => Math.abs(m.reduce((a, [x, y], i) => a + x * m[(i + 1) % m.length][1] - m[(i + 1) % m.length][0] * y, 0)) / 2;
/** Ce que l'œil reçoit du sol d'une pièce : la force de sa lumière, à hauteur de ce qu'on en voit, pleine à mille points carrés. */
const forces = () => {
  const surs = lumieres();
  const out: Record<string, number> = {};
  for (const e of t.root.findAll((n) => typeof n.type !== 'string' && /^flaque-/.test(String(n.props.testID)) && n.props.rx !== undefined)) {
    const id = String(e.props.fill).replace('url(#flaque-', '').replace(')', '');
    out[id] = Math.max(out[id] ?? 0, Number(e.props.opacity) * Math.min(1, (surs.get(id) ?? []).reduce((a, m) => a + etendue(m), 0) / 1000));
  }
  return out;
};

describe('les portes', () => {
  it.each(Object.keys(PLANS))('%s : la porte d’entrée, fermée, arrête la lumière', (plan) => {
    ouvrir(plan, true);
    const portes = entrees();
    expect(portes.length).toBeGreaterThan(0);
    const centre = st().walls.reduce((c, w) => ({ x: c.x + w.a.x / st().walls.length, z: c.z + w.a.z / st().walls.length }), { x: 0, z: 0 });
    for (const { a, b } of portes) {
      const m = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      const dehors = Math.abs(a.x - b.x) < 0.05 ? (m.x > centre.x ? 90 : -90) : m.z > centre.z ? 0 : 180;
      for (const ecart of [-40, -20, 0, 20, 40]) for (const tilt of [45, 52, 60, 70]) {
        act(() => t.update(<Iso3DView value={vue(dehors + ecart, tilt)} />));
        const cam: number[] = natif().orbite;
        const surs = [...lumieres().values()].flat();
        for (const y of [0.4, 1, 1.6]) {
          const q = projeterParLaCamera(cam, { ...m, y }, L);
          expect([ecart, tilt, y, surs.some((x) => dedans(x, q.sx, q.sy))]).toEqual([ecart, tilt, y, false]);
        }
      }
    }
  });
});

describe('les façades voilées de l’iPhone', () => {
  it('sous le voile, la lumière revient ; d’un degré à l’autre, elle ne saute jamais', () => {
    ouvrir('exemple', false);
    let avant: Record<string, number> | null = null;
    let pire = 0;
    const bas = new Set<string>();
    for (let tilt = 50; tilt <= 72; tilt += 0.5) {
      act(() => t.update(<Iso3DView value={vue(0, tilt)} />));
      const f = forces();
      for (const [id, x] of Object.entries(avant ?? {})) {
        const ecart = Math.abs((f[id] ?? 0) - x);
        pire = Math.max(pire, ecart);
        if ((f[id] ?? 0) < 0.2) bas.add(id);
      }
      avant = f;
    }
    expect(pire).toBeLessThan(0.25);
    // Une pièce de devant s'est éteinte derrière sa façade, et se rallume une fois le voile tiré.
    expect([...bas].filter((id) => (avant![id] ?? 0) > 0.3)).not.toEqual([]);
  });

  it('« Décorer » ouvre ses murs : la pièce reste éclairée sous tous les angles', () => {
    ouvrir('exemple', true, { cutaway: true });
    for (let theta = 0; theta < 360; theta += 45) {
      act(() => t.update(<Iso3DView value={vue(theta, 50)} cutaway />));
      expect([theta, Object.keys(forces()).length >= 4]).toEqual([theta, true]);
    }
  });

  it('suit la règle du Swift, au chiffre près', () => {
    const swift = readFileSync(join(__dirname, '../modules/react-native-room-scan/ios/RoomScanVisite.swift'), 'utf8');
    expect(swift).toContain('(0.616 - hauteur) / (0.616 - 0.375)');
    expect(swift).toContain('float a = 1.0 - 0.85 * force * smoothstep(0.08, 0.5, vers);');
    expect(ouvertureDuVoile(0.7, 0.616, false)).toBe(0);
    expect(ouvertureDuVoile(0.5, 0.375, false)).toBe(1);
    expect(ouvertureDuVoile(0.08, 0.1, true)).toBe(0);
    expect(ouvertureDuVoile(0.29, 0.9, true)).toBeCloseTo(0.5, 9);
  });
});
