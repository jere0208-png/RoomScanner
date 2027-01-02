/**
 * LES TRAITS DU SOL SONT DANS LE LOGEMENT : ils tournent et s'agrandissent avec lui.
 *
 * Vu sur l'iPhone simulé le 1/1/2027 : plan tourné, les lames du parquet
 * éclataient en petits traits droits, ou disparaissaient. C'étaient des motifs
 * (`<Pattern>`), que `react-native-svg` pose droits à l'écran sur iPhone, quel
 * que soit leur groupe. Ce sont de vrais traits (voir `geometry/traitsDuSol`).
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act } from 'react-test-renderer';
import { Line } from 'react-native-svg';
import { pointInPolygon } from '../src/geometry/appearance';
import { roomParts, type Pt } from '../src/geometry/floorplan';
import { tracerLeSemis, tracerLesLames } from '../src/geometry/traitsDuSol';
import { ecartAuTrait } from '../src/geometry/viserJuste';
import { useScanStore } from '../src/store/scanStore';
import { aLEcran } from '../tools/epreuves/feuille';
import { monterLePlan } from '../tools/epreuves/motsDuPlan';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
let demonter: (() => void) | null = null;
afterEach(() => {
  demonter?.();
  demonter = null;
});

type P = { x: number; y: number };
/** Chaque trait d'un tracé, par ses deux bouts. */
const traits = (d: string): [P, P][] => [...d.matchAll(/M(-?[\d.]+) (-?[\d.]+)L(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [{ x: +m[1], y: +m[2] }, { x: +m[3], y: +m[4] }]);

function plan(editable: boolean) {
  act(() => useScanStore.getState().ouvrirExemple());
  const murs = useScanStore.getState().walls;
  const m = monterLePlan({ editable, filigrane: murs }, 390, 700);
  demonter = m.demonter;
  /** De l'écran au logement, en mètres : trois bouts de mur suffisent à la dire. */
  const auLogement = () => {
    const axes = m.r.findAllByType(Line).filter((n) => n.props.strokeOpacity === 0.16);
    const w = murs.findIndex((x) => Math.abs(x.a.x - x.b.x) > 1);
    const v = murs.findIndex((x) => Math.abs(x.a.z - x.b.z) > 1);
    const ecran = (i: number, bout: 1 | 2) => aLEcran(axes[i], { x: axes[i].props[`x${bout}`], y: axes[i].props[`y${bout}`] });
    const sens = (i: number, axe: 'x' | 'z') => {
      const [p, q] = [ecran(i, 1), ecran(i, 2)];
      const l = murs[i].b[axe] - murs[i].a[axe];
      return { x: (q.x - p.x) / l, y: (q.y - p.y) / l };
    };
    const [ex, ez, o] = [sens(w, 'x'), sens(v, 'z'), ecran(w, 1)];
    const det = ex.x * ez.y - ex.y * ez.x;
    return (p: P): Pt => {
      const [dx, dy] = [p.x - o.x, p.y - o.y];
      return { x: murs[w].a.x + (dx * ez.y - dy * ez.x) / det, z: murs[w].a.z + (ex.x * dy - ex.y * dx) / det };
    };
  };
  /** Les traits d'une pièce, dans le logement. */
  const auSol = (genre: 'lames' | 'semis') => {
    const vers = auLogement();
    const nds = m.r.findAll((n) => new RegExp(`^${genre}-`).test(String(n.props.testID ?? '')) && typeof n.props.d === 'string' && typeof n.type !== 'string', { deep: false });
    return new Map(nds.map((n) => [String(n.props.testID), traits(n.props.d).map((t) => t.map((p) => vers(aLEcran(n, p))) as [Pt, Pt])]));
  };
  return { ...m, auSol };
}
const memes = (a: Map<string, [Pt, Pt][]>, b: Map<string, [Pt, Pt][]>) => {
  expect([...b.keys()]).toEqual([...a.keys()]);
  for (const [k, l] of a) {
    const m = b.get(k)!;
    expect([k, m.length]).toEqual([k, l.length]);
    const loin = Math.max(...l.flatMap((t, i) => t.map((p, j) => Math.hypot(p.x - m[i][j].x, p.z - m[i][j].z))));
    // Un centimètre : l'arrondi du tracé.
    expect(loin).toBeLessThan(0.01);
  }
};

describe.each([['les lames du parquet', 'lames', false], ['le semis de l’Édition', 'semis', true]] as const)('%s', (_, genre, editable) => {
  it.each([['agrandi', 2.2, 0], ['vu de tout près', 4, 0], ['tourné de vingt-huit degrés', 1.3, 0.49], ['tourné d’un quart', 1.4, Math.PI / 2], ['à peine tourné', 1.2, 0.1]])('%s : le même dessin, à la même place dans le logement', (_nom, k, rot) => {
    const t = plan(editable);
    const avant = t.auSol(genre);
    expect(avant.size).toBeGreaterThan(1);
    for (const l of avant.values()) expect(l.length).toBeGreaterThan(3);
    t.doigts.pincer(k, rot)();
    memes(avant, t.auSol(genre));
  });
  it('reste dans sa pièce', () => {
    const t = plan(editable);
    const { walls, rooms } = useScanStore.getState();
    const contours = new Map(roomParts(walls, rooms).map((p) => [`${genre}-${p.roomId}`, p.surface!.pts]));
    for (const [id, l] of t.auSol(genre))
      for (const [a, b] of l) expect([id, pointInPolygon({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, contours.get(id)!)]).toEqual([id, true]);
  });
});

it('sortir de l’Édition rend des lames pleines : elles ne reprennent pas le tracé du semis', () => {
  // L'iPhone garde les tirets d'un tracé repris (voir `attributsGardes`, qui refuserait ici).
  const t = plan(true);
  t.changer({ editable: false });
  expect(t.auSol('semis').size).toBe(0);
  expect(t.auSol('lames').size).toBeGreaterThan(1);
});

describe('le tracé', () => {
  // Un L : la branche de droite s'arrête à mi-hauteur.
  const L = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 50, y: 50 }, { x: 50, y: 100 }, { x: 0, y: 100 }];
  it('les lames s’arrêtent au contour, même d’une pièce en L', () => {
    const l = traits(tracerLesLames(L, { sens: Math.PI / 2, pas: 20, origine: { x: 3, y: 0 } }));
    expect(l.map(([a]) => a.x).sort((a, b) => a - b)).toEqual([13, 33, 53, 73, 93]);
    for (const [a, b] of l) expect(Math.abs(b.y - a.y)).toBeCloseTo(a.x < 50 ? 100 : 50, 1);
  });
  it('deux pièces voisines partagent la grille du semis', () => {
    const trame = { sens: 0, pas: 16, origine: { x: 3, y: 5 } };
    for (const c of [L, L.map((p) => ({ x: p.x + 100, y: p.y }))])
      for (const [a] of traits(tracerLeSemis(c, trame))) {
        expect(Math.abs(Math.round((a.x - 11) / 16) * 16 + 11 - a.x)).toBeLessThan(0.02);
        expect(Math.abs(Math.round((a.y - 13) / 16) * 16 + 13 - a.y)).toBeLessThan(0.02);
      }
  });
  it('aucun point n’est coupé par un mur, le long d’un côté comme au bout d’une rangée', () => {
    // La première colonne tombe à un demi-point du mur de gauche ; la dernière rangée, à un point de celui du bas.
    const points = traits(tracerLeSemis(L, { sens: Math.PI / 2, pas: 16, origine: { x: -7.5, y: -5 } })).flatMap(([a, b]) => Array.from({ length: Math.round((b.y - a.y) / 16) + 1 }, (_, i) => ({ x: a.x, y: a.y + 16 * i })));
    expect(points.length).toBe(27);
    for (const q of points) expect(ecartAuTrait(q, [...L, L[0]])).toBeGreaterThan(1);
  });
  it('un contour qui n’en est pas un ne trace rien', () => {
    expect(tracerLesLames([], { sens: 0, pas: 10, origine: { x: 0, y: 0 } })).toBe('');
    expect(tracerLesLames(L, { sens: 0, pas: 0, origine: { x: 0, y: 0 } })).toBe('');
  });
});

it('aucun motif dans l’app : l’iPhone les pose droits à l’écran, sans tourner ni grandir avec leur groupe', () => {
  const fichiers = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? fichiers(join(d, f.name)) : /\.tsx?$/.test(f.name) ? [join(d, f.name)] : []));
  const fautes = fichiers(join(__dirname, '../src')).filter((f) => /<Pattern[\s>]|<pattern[\s>]/.test(readFileSync(f, 'utf8').replace(/`<[Pp]attern>`/g, '')));
  expect(fautes).toEqual([]);
});
