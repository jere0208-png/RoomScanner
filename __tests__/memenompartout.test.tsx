/**
 * UN MEUBLE, UN SEUL NOM — demandé par les superviseurs (1/01/2027). Le meuble
 * haut seul sur son mur s'appelait « Rangement » sur le plan et « Meuble haut »
 * dans le PDF ; face au mur, un nom tapé à la main ne s'écrivait pas ; et une
 * pièce renommée « Chambre » gardait dans le dossier les noms d'une cuisine.
 * Ici : les mêmes meubles, lus sur le plan, face au mur, dans le PDF et dans la
 * fiche de la pièce.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));

import React from 'react';
import { View } from 'react-native';
import type { ObjectData } from 'react-native-room-scan';
import { Text as SvgText } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { WallElevation } from '../src/components/WallElevation';
import { buildScanPdf } from '../src/export/pdf';
import { avecSonNom } from '../src/geometry/empiles';
import { ficheDeLaPiece } from '../src/geometry/fichePiece';
import type { WallSeg } from '../src/geometry/floorplan';
import type { RoomKind } from '../src/geometry/furniture';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const SOL = -1.2;
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: SOL + 1.25, roomId: 'r',
});
const MURS = [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('w', 0, 4, 0, 0)];
/** Contre le mur du nord, au milieu. */
const meuble = (category: string, w: number, d: number, h: number, base = 0, plus = {}): ObjectData =>
  ({ id: 'm', category, width: w, depth: d, height: h, roomId: 'r', transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 2.5, SOL + base + h / 2, 0.07 + d / 2, 1], ...plus }) as ObjectData;
const HAUT = meuble('storage', 1, 0.36, 0.72, 1.45);
const BAS = meuble('storage', 1.2, 0.6, 0.9);

let t: TestRenderer.ReactTestRenderer | null = null;
const fermer = () => {
  act(() => t?.unmount());
  t = null;
};
afterEach(fermer);

it.each([
  ['un meuble haut seul sur son mur', HAUT, 'Cuisine', 'kitchen', 'Meuble haut'],
  ['le même dans un salon', HAUT, 'Salon', 'living', 'Meuble haut'],
  ['un nom tapé à la main', { ...BAS, nom: 'Buffet de mamie' }, 'Cuisine', 'kitchen', 'Buffet de mamie'],
  ['un meuble du catalogue', { ...BAS, modele: 'commode' }, 'Cuisine', 'kitchen', 'Commode'],
  ['une cuisine renommée « Chambre »', BAS, 'Chambre', 'kitchen', 'Rangement'],
  ['une chambre renommée « Cuisine »', BAS, 'Cuisine', 'bedroom', 'Meuble bas'],
  ['un évier dans une pièce renommée « Salle de bain »', meuble('sink', 0.9, 0.5, 0.9), 'Salle de bain', 'kitchen', 'Lavabo'],
  ['une armoire relevée', meuble('storage', 1.2, 0.6, 2), 'Chambre', 'bedroom', 'Armoire'],
] as [string, ObjectData, string, RoomKind, string][])('%s', (_, o, name, kind, attendu) => {
  const rooms = [{ id: 'r', name, kind, wallIds: MURS.map((w) => w.id) }];
  act(() => {
    useScanStore.getState().ouvrirExemple();
    useScanStore.setState({ walls: MURS, openings: [], objects: [o], rooms: rooms as never, fixtures: [], ceiling: [], photos: [], niveauCourant: 0 });
  });
  const cadre = (w: number, h: number) =>
    act(() => {
      for (const n of t!.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: w, height: h } } });
    });

  // Le plan, tel que VoiceOver le lit.
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  cadre(390, 800);
  const surLePlan = t!.root.findAll((n) => typeof n.type !== 'string' && /^Autour d/.test(n.props.accessibilityLabel ?? ''))[0]?.props.accessibilityLabel;
  expect(surLePlan).toBe(`Autour du meuble ${attendu}`);
  fermer();

  // Face au mur : le nom, coupé aux espaces s'il est long, puis le dessus du meuble.
  act(() => {
    t = TestRenderer.create(<WallElevation wallId="n" selectedId={null} onSelect={() => {}} onClose={() => {}} />);
  });
  cadre(700, 420);
  const face = t!.root.findAllByType(SvgText).map((n) => [n.props.children].flat().join('')).join(' ');
  expect(face).toContain(`${attendu} ${Math.round((o.transform[13] + o.height / 2 - SOL) * 100)}`);
  fermer();

  // Le PDF.
  const prise = { id: 'p', kind: 'prise', wallId: 'n', along: 4.2, height: 0.25, side: 1 } as const;
  const octets = buildScanPdf({ name: 'T1', walls: MURS, openings: [], objects: [o], fixtures: [prise], rooms: rooms as never }, false, { metre: false, elevations: true });
  expect([...octets].map((n) => String.fromCharCode(n)).join('')).toContain(attendu);

  // La fiche de la pièce.
  const fiche = ficheDeLaPiece({
    contour: MURS.map((w) => w.a), surface: 20, surfaceExacte: true, centre: { x: 2.5, z: 2 }, murs: MURS, tousLesMurs: MURS, ouvertures: [],
    objets: avecSonNom([o], SOL, rooms), fixtures: [], north: null, hauteurPiece: 2.5,
  } as never);
  expect(fiche.equipements).toEqual([{ nom: attendu, n: 1 }]);
});
