/**
 * « MEUBLE BAS », LE MÊME NOM PARTOUT — tranché par les superviseurs
 * (1/01/2027). Le meuble bas glissé loin du meuble haut redevenait
 * « Rangement » sous le doigt. Dans une cuisine, un rangement bas posé au sol
 * s'appelle toujours « Meuble bas » ; ailleurs, « Rangement ».
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

jest.mock('react-native-room-scan', () => ({
  RoomScan: { takePhoto: jest.fn(async () => null) },
  scanEvents: { addListener: jest.fn(), removeAllListeners: jest.fn() },
}));

import React from 'react';
import { View } from 'react-native';
import type { ObjectData } from 'react-native-room-scan';
import { Text as SvgText } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { WallElevation } from '../src/components/WallElevation';
import { buildScanPdf } from '../src/export/pdf';
import type { WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { avecSonNom, nomDansLaPile } from '../src/geometry/empiles';
import { nomDuMeuble, type RoomKind } from '../src/geometry/furniture';

const SOL = -1.2;
const meuble = (w: number, d: number, h: number, base = 0, plus: Record<string, unknown> = {}): ObjectData =>
  ({ id: 'm', category: 'storage', width: w, depth: d, height: h, roomId: 'r', transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, SOL + base + h / 2, 1, 1], ...plus }) as ObjectData;
const nom = (o: ObjectData, name = 'Cuisine', kind: RoomKind | null = 'kitchen', autres: ObjectData[] = []) => nomDansLaPile(o, [o, ...autres], SOL, [{ id: 'r', name, kind }]);
const BAS = meuble(1.2, 0.6, 0.9);

it('seul ou empilé, dans une cuisine : « Meuble bas »', () => {
  expect(nom(BAS)).toBe('Meuble bas');
  expect(nom(BAS, 'Cuisine', 'kitchen', [meuble(1, 0.36, 0.72, 1.45, { id: 'haut' })])).toBe('Meuble bas');
  // Peu profond, ou plus bas que le plan de travail : toujours un rangement bas.
  expect(nom(meuble(0.8, 0.38, 0.9))).toBe('Meuble bas');
  expect(nom(meuble(0.8, 0.5, 0.6))).toBe('Meuble bas');
});

it('la cuisine se lit au nom qu’on lui a donné, puis à ce que le scan a vu', () => {
  expect(nom(BAS, 'Kitchenette', null)).toBe('Meuble bas');
  expect(nom(BAS, 'Pièce 1', 'kitchen')).toBe('Meuble bas');
  expect(nom(BAS, 'Chambre', 'kitchen')).not.toBe('Meuble bas');
});

it('cuisine ouverte sur le séjour : le meuble bas l’est, pas le meuble TV', () => {
  expect(nom(BAS, 'Séjour-cuisine', 'sejourCuisine')).toBe('Meuble bas');
  expect(nom(meuble(1.6, 0.4, 0.5), 'Séjour-cuisine', 'sejourCuisine')).not.toBe('Meuble bas');
  const evier = { ...meuble(0.6, 0.6, 0.9), id: 'evier', category: 'sink' } as ObjectData;
  expect(nom(BAS, 'Salon', 'living', [evier])).toBe('Meuble bas');
});

it('ailleurs : « Rangement », empilé ou non', () => {
  for (const [name, kind] of [['Salon', 'living'], ['Chambre', 'bedroom'], ['Garage', null]] as [string, RoomKind | null][]) {
    expect(nom(BAS, name, kind)).toBe('Rangement');
    expect(nom(BAS, name, kind, [meuble(1, 0.36, 0.72, 1.45, { id: 'haut' })])).toBe('Rangement');
  }
});

it('une colonne, une armoire, un meuble accroché ne le deviennent jamais', () => {
  for (const o of [meuble(0.6, 0.6, 2.1), meuble(1.2, 0.6, 1.9), meuble(1, 0.36, 0.72, 1.45), meuble(1, 0.6, 0.72, 1.3), meuble(0.6, 0.5, 0.72, 0.5)]) {
    expect(nom(o)).not.toBe('Meuble bas');
    expect(nom(o, 'Séjour-cuisine', 'sejourCuisine')).not.toBe('Meuble bas');
  }
  // Le mur de face et le PDF connaissent le dessous du meuble : pareil.
  expect(nomDuMeuble({ category: 'storage', width: 1, depth: 0.6, height: 0.72, base: 1.3 }, 'kitchen')).not.toBe('Meuble bas');
});

it('le nom tapé et celui du catalogue ne changent jamais', () => {
  expect(nom({ ...BAS, nom: 'Buffet de mamie' } as ObjectData)).toBe('Buffet de mamie');
  expect(nom({ ...BAS, modele: 'commode' } as ObjectData)).toBe('Commode');
  expect(nom({ ...BAS, category: 'sink' } as ObjectData)).toBe('Évier');
});

it('le mur de face et le PDF reçoivent le même nom, sans toucher au plan', () => {
  const haut = meuble(1, 0.36, 0.72, 1.45, { id: 'haut' });
  const objets = [BAS, haut];
  const nommes = avecSonNom(objets, SOL, [{ id: 'r', name: 'Cuisine', kind: 'kitchen' }]);
  expect((nommes[0] as { nom?: string }).nom).toBe('Meuble bas');
  expect((nommes[1] as { nom?: string }).nom).toBe('Meuble haut');
  expect((BAS as { nom?: string }).nom).toBeUndefined();
});

describe('écrit en toutes lettres', () => {
  const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
    id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: SOL + 1.25, roomId: 'r',
  });
  const murs = [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('w', 0, 4, 0, 0)];
  const bas = { ...BAS, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 2.5, SOL + 0.45, 0.37, 1] } as ObjectData;
  it.each([['Cuisine', 'Meuble bas'], ['Salon', 'Rangement']])('%s : « %s » face au mur et dans le PDF', (name, attendu) => {
    const rooms = [{ id: 'r', name, wallIds: murs.map((w) => w.id) }];
    const prise = { id: 'p', kind: 'prise', wallId: 'n', along: 4.2, height: 0.25, side: 1 } as const;
    const octets = buildScanPdf({ name: 'T1', walls: murs, openings: [], objects: [bas], fixtures: [prise], rooms }, false, { metre: false, elevations: true });
    const pdf = [...octets].map((n) => String.fromCharCode(n)).join('');
    expect(pdf).toContain(attendu);

    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      useScanStore.setState({ walls: murs, openings: [], objects: [bas], rooms: rooms as never, fixtures: [], photos: [] });
      t = TestRenderer.create(<WallElevation wallId="n" selectedId={null} onSelect={() => {}} onClose={() => {}} />);
    });
    act(() => t.root.findAllByType(View).find((n) => typeof n.props.onLayout === 'function')!.props.onLayout({ nativeEvent: { layout: { width: 700, height: 420 } } }));
    const dits = t.root.findAllByType(SvgText).map((n) => [n.props.children].flat().join(''));
    act(() => t.unmount());
    expect(dits.filter((d) => /^(Meuble bas|Rangement)/.test(d))).toEqual([`${attendu} 90`]);
  });
});
