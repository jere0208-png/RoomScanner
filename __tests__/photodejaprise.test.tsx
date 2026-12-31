/**
 * « PHOTO » MONTRE D'ABORD CELLE QU'ON A.
 *
 * Le scan photographie et redresse chaque mur, et cela ne se voyait que par
 * « De face », puis « Photo au fond ». Le bouton « Photo » du mur, lui, ouvrait
 * l'appareil photo comme si rien n'existait.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { RoomScan } from 'react-native-room-scan';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { Presse } from '../src/components/Presse';
import { SNAPSHOT_ROOMS, SNAPSHOT_WALLS } from '../src/export/snapshotFixture';
import { interiorSide } from '../src/geometry/electrical';
import { PhotoSheet } from '../src/screens/result/PhotoSheet';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { useAlerte } from '../src/ui/alerte';

const takePhoto = RoomScan.takePhoto as unknown as jest.Mock;
const PIECES = SNAPSHOT_ROOMS.map((r, i) => ({ ...r, name: `Pièce ${i + 1}`, floor: null }));
/** Le refend : une pièce de chaque côté, donc une photo du scan par face. */
const REFEND = SNAPSHOT_WALLS.find((w) => w.id.startsWith('refend'))!;
const FACE = interiorSide(REFEND, SNAPSHOT_WALLS, PIECES);
const duScan = (id: string, side: 1 | -1, at: number) => ({
  id, wallId: REFEND.id, along: 1, path: `/docs/${id}.jpg`, at, side, auto: true as const, calage: { dx: 0, dy: 0, k: 1 },
});

let arbre: TestRenderer.ReactTestRenderer | null = null;
beforeAll(() => jest.useFakeTimers());
beforeEach(() => {
  takePhoto.mockReset();
  takePhoto.mockResolvedValue(null);
});
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});
afterAll(() => {
  jest.useRealTimers();
  useUsage.setState({ charge: true, modeElec: true, choisi: true });
});

const presser = async (nom: string) => {
  const b = arbre!.root
    .findAll((n) => n.type === TouchableOpacity || (n.type as unknown) === Presse)
    .find((n) => n.props.accessibilityLabel === nom || n.findAllByType(Text).some((x) => x.props.children === nom));
  expect([nom, !!b]).toEqual([nom, true]);
  await act(async () => {
    await b!.props.onPress();
  });
  act(() => jest.advanceTimersByTime(600));
};
/** Le mur choisi, en édition, puis son bouton « Photo ». */
const toucherPhoto = async (photos: object[]) => {
  act(() => {
    useUsage.setState({ charge: true, modeElec: false, choisi: true });
    useScanStore.getState().reset();
    useScanStore.setState({
      screen: 'result', scanName: 'Appartement', walls: SNAPSHOT_WALLS, openings: [], objects: [], rooms: PIECES, fixtures: [], ceiling: [], photos,
    } as never);
    arbre = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of arbre!.root.findAllByType(View)) {
      n.props.onLayout?.({ nativeEvent: { layout: { width: 390, height: 520 } } });
    }
  });
  act(() => jest.advanceTimersByTime(400));
  await presser('Édition');
  act(() => arbre!.root.findAllByType(FloorplanEditor)[0].props.onSelectWall(REFEND.id));
  act(() => jest.advanceTimersByTime(400));
  await presser('Photo');
};
const ouverte = () => arbre!.root.findByType(PhotoSheet).props.photoId;

it('la photo du scan s’ouvre en grand, sans appareil photo', async () => {
  await toucherPhoto([duScan('ici', FACE, 1)]);
  expect(takePhoto).not.toHaveBeenCalled();
  expect(ouverte()).toBe('ici');
});

it('la face montrée est celle de « De face », même si l’autre est plus récente', async () => {
  await toucherPhoto([duScan('ici', FACE, 1), duScan('dos', FACE === 1 ? -1 : 1, 9)]);
  expect(ouverte()).toBe('ici');
});

it('faute de cette face-là, l’autre vaut mieux que rien', async () => {
  await toucherPhoto([duScan('dos', FACE === 1 ? -1 : 1, 9)]);
  expect(ouverte()).toBe('dos');
});

it('« En prendre une autre » : la nouvelle s’ajoute et prend la place de l’ancienne', async () => {
  await toucherPhoto([duScan('ici', FACE, 1)]);
  takePhoto.mockResolvedValueOnce({ path: '/docs/neuve.jpg' });
  await presser('En prendre une autre');
  const { photos } = useScanStore.getState();
  expect(photos.map((p) => p.path)).toEqual(['/docs/ici.jpg', '/docs/neuve.jpg']);
  expect(ouverte()).toBe(photos[1].id);
});

it('renoncer à la prise laisse la photo ouverte, et rien ne s’ajoute', async () => {
  await toucherPhoto([duScan('ici', FACE, 1)]);
  await presser('En prendre une autre');
  expect(takePhoto).toHaveBeenCalledTimes(1);
  expect(useScanStore.getState().photos).toHaveLength(1);
  expect(ouverte()).toBe('ici');
});

it('un refus d’accès aux Photos peut se dire par-dessus la photo ouverte', async () => {
  await toucherPhoto([duScan('ici', FACE, 1)]);
  expect(useAlerte.getState().hotes.length).toBeGreaterThan(0);
});

it('sans photo, rien ne change : l’appareil s’ouvre tout de suite', async () => {
  await toucherPhoto([{ ...duScan('ailleurs', 1, 1), wallId: 'un-autre-mur' }]);
  expect(takePhoto).toHaveBeenCalledTimes(1);
  expect(ouverte()).toBeNull();
});
