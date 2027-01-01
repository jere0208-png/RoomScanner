/**
 * POSER UN MEUBLE NE FAIT CHERCHER QUE SA PIÈCE.
 *
 * Chaque lâcher cherchait de nouveau la place des trente noms : au banc, bridé
 * quatre fois, 560 ms d'arrêt au lâcher contre 175 dans la version publiée. Ici, on
 * compte les questions posées à la géométrie, pas des millisecondes : le même
 * chiffre sur toutes les machines. Et une place gardée doit être LA place : après
 * chaque retouche, le plan se compare à celui d'un éditeur tout neuf.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));
jest.mock('../src/geometry/floorplan', () => {
  const vrai = jest.requireActual('../src/geometry/floorplan');
  const compte = globalThis as unknown as { __questions: number };
  compte.__questions = 0;
  const compter = (nom: string) => (...a: unknown[]) => {
    compte.__questions++;
    return vrai[nom](...a);
  };
  return { ...vrai, insidePoly: compter('insidePoly'), pointOnSeg: compter('pointOnSeg') };
});

import React from 'react';
import { View } from 'react-native';
import { Text as SvgText } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { EtiquetteDuPlan } from '../src/components/EtiquetteDuPlan';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import type { WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const g = globalThis as unknown as { __questions: number };
const st = () => useScanStore.getState();
let arbres: TestRenderer.ReactTestRenderer[] = [];
afterEach(() => {
  act(() => arbres.forEach((a) => a.unmount()));
  arbres = [];
});

/** Trente pièces de `L` sur `P`, une porte et trois meubles chacune. */
function trentePieces(L: number, P: number) {
  const mur = (id: string, a: { x: number; z: number }, b: { x: number; z: number }): WallSeg => ({ id, type: 'wall', a, b, height: 2.5, yCenter: 1.25 });
  const walls: WallSeg[] = [];
  for (let r = 0; r <= 5; r++) for (let c = 0; c < 6; c++) walls.push(mur(`h-${r}-${c}`, { x: c * L, z: r * P }, { x: (c + 1) * L, z: r * P }));
  for (let r = 0; r < 5; r++) for (let c = 0; c <= 6; c++) walls.push(mur(`v-${r}-${c}`, { x: c * L, z: r * P }, { x: c * L, z: (r + 1) * P }));
  const cases = Array.from({ length: 30 }, (_, i) => ({ r: Math.floor(i / 6), c: i % 6 }));
  const rooms = cases.map(({ r, c }, i) => ({
    id: `p-${r}-${c}`,
    name: `${i % 3 ? 'Chambre' : 'Salle de bain'} ${i + 1}`,
    wallIds: [`h-${r}-${c}`, `h-${r + 1}-${c}`, `v-${r}-${c}`, `v-${r}-${c + 1}`],
  }));
  const openings: WallSeg[] = cases.map(({ r, c }) => ({
    id: `o-${r}-${c}`, type: 'door', a: { x: c * L + 0.3, z: r * P }, b: { x: c * L + 1.03, z: r * P }, height: 2.1, yCenter: 1.05,
  }));
  const objects = cases.flatMap(({ r, c }) =>
    [['bed', 0.55, 0.62, 1.4, 1.9], ['table', 0.2, 0.75, 0.6, 0.5], ['chair', 0.8, 0.25, 0.45, 0.45]].map(([category, fx, fz, width, depth], k) => ({
      id: `m-${r}-${c}-${k}`, category, width: Math.min(width as number, L * 0.6), depth: Math.min(depth as number, P * 0.6), height: 0.5, confidence: 'high',
      transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, (c + (fx as number)) * L, 0.25, (r + (fz as number)) * P, 1],
    })),
  );
  return { walls, rooms, openings, objects: objects as never, fixtures: [], ceiling: [], photos: [] };
}

function editeur() {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(<FloorplanEditor editable showMeasures selectedWallId={null} onSelectWall={() => {}} onSelectOpening={() => {}} />);
  });
  arbres.push(tree);
  act(() => {
    for (const n of tree.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 700 } } });
  });
  return tree;
}
/** Chaque nom : ses mots, sa taille et sa place, au centième de point. */
const noms = (tree: TestRenderer.ReactTestRenderer) =>
  tree.root
    .findAll((n) => n.type === SvgText && n.props.testID === 'halo-nom')
    .map((n) => [n.props.children, n.props.fontSize, n.props.x, n.props.y].map((v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : String(v))).join(' '));

function ouvrir(L: number, P: number) {
  useUsage.setState({ modeElec: false, charge: true, choisi: true });
  act(() => {
    st().ouvrirExemple();
    useScanStore.setState(trentePieces(L, P));
  });
}
const pousser = (id: string, dx: number, dz: number) =>
  act(() =>
    useScanStore.setState({
      objects: st().objects.map((o) => (o.id === id ? { ...o, transform: o.transform.map((v, i) => (i === 12 ? v + dx : i === 14 ? v + dz : v)) } : o)),
    }),
  );

// À trois mètres les noms tiennent chez eux ; à un mètre quarante, ils se serrent, s'abrègent ou sortent.
describe.each([[4, 3.2], [2.2, 1.9], [1.4, 1.5]])('trente pièces de %s × %s m', (L, P) => {
  it('un meuble posé ne refait pas chercher les vingt-neuf autres noms', () => {
    ouvrir(L, P);
    g.__questions = 0;
    editeur();
    const ouverture = g.__questions;
    g.__questions = 0;
    pousser('m-2-3-1', 0.12, -0.1);
    console.log(`${L} × ${P} m : ${ouverture} questions à l'ouverture, ${g.__questions} au lâcher d'un meuble`);
    // Le compteur compte : 301 à 645, depuis que les boîtes répondent avant la géométrie.
    expect(ouverture).toBeGreaterThan(200);
    expect(g.__questions).toBeLessThan(ouverture / 4);
  });

  it('un meuble posé ne redessine que les mots qui ont bougé', () => {
    ouvrir(L, P);
    const tree = editeur();
    const dessins = () => tree.root.findAllByType(EtiquetteDuPlan).map((n) => n.props.children);
    const avant = new Set(dessins());
    pousser('m-2-3-1', 0.12, -0.1);
    const neufs = dessins().filter((d) => !avant.has(d)).length;
    expect(avant.size).toBeGreaterThan(20);
    // Son nom, et une ou deux voisines s'ils sont sortis.
    expect(neufs).toBeLessThan(avant.size / 4);
  });

  it('une place gardée est la bonne : le plan est celui d’un éditeur tout neuf', () => {
    ouvrir(L, P);
    const tree = editeur();
    const depart = noms(tree).join('\n');
    expect(noms(tree).length).toBeGreaterThan(10);
    const retouches: [string, () => void][] = [
      ['un meuble poussé', () => pousser('m-2-3-0', -0.35, -0.3)],
      ['un meuble qui change de pièce', () => pousser('m-1-1-0', L, 0)],
      ['une pièce renommée', () => act(() => useScanStore.setState({ rooms: st().rooms.map((r) => (r.id === 'p-0-2' ? { ...r, name: 'Chambre parentale avec dressing' } : r)) }))],
      ['un refend avancé', () => act(() => useScanStore.setState({ walls: st().walls.map((w) => (w.id === 'v-2-3' ? { ...w, epaisseur: 0.3 } : w)) }))],
      ['une porte déplacée', () => act(() => useScanStore.setState({ openings: st().openings.map((o) => (o.id === 'o-3-2' ? { ...o, a: { ...o.a, x: o.a.x + 0.25 }, b: { ...o.b, x: o.b.x + 0.25 } } : o)) }))],
      ['les meubles retirés', () => act(() => useScanStore.setState({ objects: st().objects.filter((o) => !o.id.startsWith('m-4')) }))],
    ];
    for (const [quoi, faire] of retouches) {
      faire();
      expect([quoi, ...noms(tree)]).toEqual([quoi, ...noms(editeur())]);
    }
    expect(noms(tree).join('\n')).not.toBe(depart);
  });
});
