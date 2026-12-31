/**
 * AUCUN CARRÉ GRIS CHEZ LE CLIENT.
 *
 * L'aperçu du dossier pose une photo à blanc (un carré gris) à la place de
 * chaque photo du plan. Quand AUCUNE ne se relisait sur le disque, l'envoi
 * croyait l'aperçu bon et l'envoyait tel quel : le PDF partait avec ses
 * carrés gris légendés « Photo de repérage ».
 *
 * On relit donc le PDF REÇU PAR LE PARTAGE, pas l'écran.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan } from 'react-native-room-scan';
import { ExportScreen } from '../src/screens/ExportScreen';
import { useScanStore } from '../src/store/scanStore';
import { useAccountStore } from '../src/store/accountStore';
import { useAlerte } from '../src/ui/alerte';
import {
  SNAPSHOT_FIXTURES,
  SNAPSHOT_OBJECTS,
  SNAPSHOT_OPENINGS,
  SNAPSHOT_ROOMS,
  SNAPSHOT_WALLS,
} from '../src/export/snapshotFixture';

const partager = RoomScan.sharePDF as unknown as jest.Mock;
const relire = RoomScan.readPhoto as unknown as jest.Mock;
const apercu = RoomScan.apercuPdf as unknown as jest.Mock;

/** Un vrai JPEG de 8 × 6 : son en-tête suffit au PDF, et ses côtés le distinguent du gris (2 × 2). */
const JPEG_8_6 = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0,
  0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x06, 0x00, 0x08, 0x03, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0xff, 0xd9,
]).toString('base64');

/** Les images d'un PDF reçu en base64, par leurs côtés. */
const images = (base64: string) =>
  [...Buffer.from(base64, 'base64').toString('latin1').matchAll(/\/Subtype \/Image \/Width (\d+) \/Height (\d+)/g)].map(
    (m) => `${m[1]}x${m[2]}`,
  );
const GRIS = '2x2';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  relire.mockReset();
  relire.mockImplementation(async () => null);
  act(() => useAccountStore.setState({ compte: null, pro: false }));
  act(() => useAlerte.setState({ courante: null, file: [] } as never));
});

const avancer = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
    for (let i = 0; i < 10; i++) await Promise.resolve();
  });
};

/** L'écran monté, et l'aperçu fini : c'est lui qui partait à la place du dossier. */
const monter = async (photos: unknown[]) => {
  apercu.mockReset();
  apercu.mockImplementation(async () => ['IMG0']);
  partager.mockClear();
  act(() => {
    useAccountStore.setState({ compte: { id: 'u1', methode: 'apple' }, pro: true } as never);
    useScanStore.getState().setClientInfo('Mme Durand', '12 rue des Lilas');
    useScanStore.setState({
      screen: 'export',
      scanName: 'Chantier test',
      walls: SNAPSHOT_WALLS,
      openings: SNAPSHOT_OPENINGS,
      objects: SNAPSHOT_OBJECTS,
      rooms: SNAPSHOT_ROOMS.map((r, i) => ({ id: r.id, name: `Pièce ${i + 1}`, floor: null })),
      fixtures: SNAPSHOT_FIXTURES,
      ceiling: [],
      photos: photos as never,
      north: 0,
    });
    arbre = TestRenderer.create(<ExportScreen />);
  });
  act(() => {
    for (const n of arbre!.root.findAllByType(View)) {
      if (typeof n.props.onLayout === 'function') {
        n.props.onLayout({ nativeEvent: { layout: { width: 390, height: 520 } } });
      }
    }
  });
  for (let i = 0; i < 200 && apercu.mock.calls.length === 0; i++) await avancer(100);
  // Le banc lui-même : l'aperçu est prêt, et il porte bien le carré gris.
  expect(apercu).toHaveBeenCalled();
  return images(apercu.mock.calls[apercu.mock.calls.length - 1][0]);
};
const exporter = async () => {
  const bouton = arbre!.root.findAll(
    (n) => n.props.accessibilityLabel === 'Exporter le PDF' && typeof n.props.onPress === 'function',
    { deep: false },
  )[0];
  act(() => {
    bouton.props.onPress();
  });
  await avancer(50);
  await avancer(50);
};
const recu = () => images(partager.mock.calls[0][0]);

const photo = {
  id: 'ph1',
  wallId: SNAPSHOT_WALLS[0].id,
  along: 0.5,
  path: '/var/mobile/Containers/Data/Application/AAAA/Documents/photos/p-1.jpg',
  at: 1,
};

it('une photo prise à la main qui ne se relit pas : « Exporter quand même » envoie sans carré gris', async () => {
  expect(await monter([photo])).toContain(GRIS);
  await exporter();
  const question = useAlerte.getState().courante!;
  expect(question.titre).toBe('Une photo introuvable');
  act(() => {
    question.actions!.find((x) => x.label === 'Exporter quand même')!.onPress!();
  });
  await avancer(50);
  await avancer(50);
  expect(partager).toHaveBeenCalledTimes(1);
  expect(recu()).toEqual([]);
});

it('une photo prise par le scan (`auto`) qui ne se relit pas : pas de question, pas de carré gris', async () => {
  expect(await monter([{ ...photo, auto: true }])).toContain(GRIS);
  await exporter();
  expect(useAlerte.getState().courante).toBeNull();
  expect(partager).toHaveBeenCalledTimes(1);
  expect(recu()).toEqual([]);
});

it('une photo sur deux se relit : la vraie est dans le dossier, et elle seule', async () => {
  relire.mockImplementation(async (p: string) => (p.endsWith('p-2.jpg') ? JPEG_8_6 : null));
  await monter([
    { ...photo, auto: true },
    { ...photo, id: 'ph2', at: 2, path: photo.path.replace('p-1', 'p-2') },
  ]);
  await exporter();
  expect(partager).toHaveBeenCalledTimes(1);
  expect(recu()).toEqual(['8x6']);
});

it('sans aucune photo, l’aperçu déjà prêt part tel quel', async () => {
  expect(await monter([])).toEqual([]);
  await exporter();
  expect(partager).toHaveBeenCalledTimes(1);
  expect(partager.mock.calls[0][0]).toBe(apercu.mock.calls[apercu.mock.calls.length - 1][0]);
});
