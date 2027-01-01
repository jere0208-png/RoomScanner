/**
 * LE PREMIER DESSIN NE FIGE PAS L'ÉCRAN, ET NE MONTRE QUE DU FINI (01/01/2027).
 * Ouvrir un plan rangeait tous ses noms d'un seul tenant : 62 ms sur un T3, 127 sur
 * trente pièces, quatre fois plus sur un vieux téléphone. Ils se rangent par tranches,
 * le plan paraît entier ou pas du tout, et ce qu'une retouche a changé se voit toujours.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));

import React from 'react';
import { View } from 'react-native';
import { Path, Polygon, Text as SvgText } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

const g = globalThis as unknown as { planDunTrait: boolean };
const st = () => useScanStore.getState();
let arbres: TestRenderer.ReactTestRenderer[] = [];
beforeEach(() => {
  jest.useFakeTimers();
  useUsage.setState({ modeElec: false, charge: true, choisi: true });
  act(() => {
    st().ouvrirLogement('t3');
    // Un étage au-dessus : les mêmes murs, d'autres noms.
    const { walls, rooms, openings } = st();
    const la = <T extends { id: string }>(x: T) => ({ ...x, id: `e-${x.id}`, niveau: 1 });
    useScanStore.setState({
      walls: [...walls, ...walls.map(la)],
      openings: [...openings, ...openings.map(la)],
      rooms: [...rooms, ...rooms.map((r, i) => ({ ...la(r), name: `Étage ${i + 1}`, wallIds: r.wallIds?.map((w) => `e-${w}`) }))],
    });
  });
});
afterEach(() => {
  act(() => arbres.forEach((a) => a.unmount()));
  arbres = [];
  g.planDunTrait = true;
  jest.useRealTimers();
});

function editeur(dunTrait: boolean) {
  g.planDunTrait = dunTrait;
  let t!: TestRenderer.ReactTestRenderer;
  act(() => { t = TestRenderer.create(<FloorplanEditor editable showMeasures selectedWallId={null} onSelectWall={() => {}} onSelectOpening={() => {}} />); });
  arbres.push(t);
  act(() => t.root.findAllByType(View).forEach((n) => n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 700 } } })));
  return t;
}
const passer = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
const arrondi = (v: unknown) => (typeof v === 'number' ? Math.round(v * 100) / 100 : String(v));
/** Chaque mot, chaque aplat, chaque tracé : ce qu'il dit, où il est. */
const dessin = (t: TestRenderer.ReactTestRenderer) => [
  ...t.root.findAllByType(SvgText).map((n) => [n.props.children, n.props.fontSize, n.props.x, n.props.y].map(arrondi).join(' ')),
  ...t.root.findAllByType(Polygon).map((n) => String(n.props.points)),
  ...t.root.findAllByType(Path).map((n) => String(n.props.d)),
];

it('par tranches : rien d’abord, puis le plan entier, le même que d’un trait', () => {
  const t = editeur(false);
  expect(t.root.findAllByType(SvgText)).toHaveLength(0);
  passer(3000);
  const plan = dessin(t);
  expect(plan.length).toBeGreaterThan(40);
  expect(plan).toEqual(dessin(editeur(true)));
});

it('le plan change pendant qu’il se range : c’est le nouveau qui paraît', () => {
  const t = editeur(false);
  act(() => { st().setRoomName(st().rooms[0].id, 'Atelier'); });
  passer(3000);
  expect(dessin(t).join()).toContain('Atelier');
  expect(dessin(t)).toEqual(dessin(editeur(true)));
});

it('l’écran parti avant la fin : rien ne reste en route', () => {
  const t = editeur(false);
  act(() => t.unmount());
  arbres = [];
  passer(0);
  expect(() => passer(3000)).not.toThrow();
});

it('montré, il suit tout de suite : épaisseur, porte, étage, et chaque « Annuler »', () => {
  const t = editeur(false);
  passer(3000);
  const mur = st().walls.find((w) => w.nature === 'cloison' && !w.niveau)!.id;
  const porte = st().openings.find((o) => o.type === 'door' && !o.niveau)!;
  const gestes: [string, () => void, boolean][] = [
    ['un mur épaissi', () => st().setEpaisseurMur(mur, 0.3), true],
    ['une porte retournée', () => st().flipBattant(porte.id, 'pivot'), true],
    ['une pièce renommée', () => st().setRoomName(st().rooms[0].id, 'Chambre parentale avec dressing'), true],
    ['l’étage', () => st().allerAuNiveau(1), false],
    ['le retour au rez-de-chaussée', () => st().allerAuNiveau(0), false],
  ];
  for (const [quoi, faire, annuler] of gestes) {
    const avant = dessin(t);
    act(faire);
    const apres = dessin(t);
    expect([quoi, apres.join() === avant.join()]).toEqual([quoi, false]);
    expect([quoi, ...apres]).toEqual([quoi, ...dessin(editeur(true))]);
    if (!annuler) continue;
    act(() => st().undo());
    expect([quoi, ...dessin(t)]).toEqual([quoi, ...avant]);
  }
});
