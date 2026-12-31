/**
 * « OÙ POSER … ? » DIT CE QU'IL NE PROPOSE PAS.
 *
 * Relevé simulé : pour un canapé de 2,30 m la liste n'offrait que deux ou
 * trois pièces, sans un mot des autres — on cherchait le WC, on croyait le
 * relevé incomplet. Le sous-titre nomme les pièces trop petites. Et une pièce
 * sans nom compte parmi TOUTES les pièces : la troisième du plan s'appelait
 * « Pièce 2 » dès qu'une plus petite sortait de la liste, un autre nom que
 * dans « Décorer » ou « Pièce isolée ».
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { ActionSheet } from '../src/components/Sheet';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { SUR_MESURE } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id,
  type: 'wall',
  a: { x: ax, z: az },
  b: { x: bx, z: bz },
  height: 2.5,
  yCenter: 1.25,
});
/** Des pièces séparées, côte à côte : un nom, une largeur, 4 m de profondeur. */
function menuPour(pieces: [nom: string, largeur: number][]) {
  let x = 0;
  const walls: WallSeg[] = [];
  const rooms = pieces.map(([name, l], i) => {
    const ids = ['n', 'e', 's', 'o'].map((k) => `${k}${i}`);
    walls.push(mur(ids[0], x, 0, x + l, 0), mur(ids[1], x + l, 0, x + l, 4), mur(ids[2], x + l, 4, x, 4), mur(ids[3], x, 4, x, 0));
    x += l + 1;
    return { id: `r${i}`, name, wallIds: ids, floor: null };
  });
  const siens = walls.map((w) => ({ ...w, roomId: rooms.find((r) => r.wallIds.includes(w.id))!.id }));
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({ screen: 'result', scanName: 'T2', walls: siens, openings: [], objects: [], rooms: rooms as never });
  });
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() =>
    t.root.findByType(FurnitureSheet).props.onPick({ key: SUR_MESURE, label: 'Mon canapé', category: 'storage', w: 2.3, d: 1.5, h: 0.85 }),
  );
  const data = t.root.findAllByType(ActionSheet).map((n) => n.props.data).find((d) => !!d);
  act(() => t.unmount());
  // L'espace insécable garde les deux-points sur la ligne du mot.
  if (data) for (const k of ['title', 'subtitle']) data[k] = data[k]?.replace(/\u00A0/g, ' ');
  return data as { title: string; subtitle: string; actions: { label: string }[] };
}

it('nomme les pièces trop petites, et numérote parmi toutes', () => {
  const m = menuPour([['Salon', 5], ['WC', 1], ['', 4], ['', 1.1]]);
  expect(m.title).toBe('Où poser « Mon canapé » ?');
  expect(m.actions.map((a) => a.label)).toEqual(['Salon', 'Pièce 3']);
  expect(m.subtitle).toContain('Trop petit : WC, Pièce 4.');
});

it('trois noms au plus, le reste se compte', () => {
  expect(menuPour([['Salon', 5], ['Séjour', 4], ['WC', 1], ['Cellier', 1], ['Placard', 1], ['Entrée', 1], ['Sas', 1]]).subtitle).toContain(
    'Trop petit : WC, Cellier, Placard et 2 autres.',
  );
  expect(menuPour([['Salon', 5], ['Séjour', 4], ['WC', 1], ['Cellier', 1], ['Placard', 1], ['Entrée', 1]]).subtitle).toContain(
    'Trop petit : WC, Cellier, Placard et 1 autre.',
  );
});

it('se tait quand tout convient', () => {
  expect(menuPour([['Salon', 5], ['Séjour', 4]]).subtitle).not.toMatch(/Trop petit/);
});
