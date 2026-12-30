/**
 * TOUR 5 — L'ASSEMBLAGE RATÉ APRÈS UN VRAI RELEVÉ.
 *
 * Seize murs vus, « Terminer », et l'iPhone n'arrive pas à en faire un plan :
 * le panneau répondait « Éclairez la pièce, tenez le téléphone à hauteur de
 * poitrine… », comme si l'on n'avait rien balayé, et n'offrait que « Quitter
 * le scan ». Il dit maintenant ce qui s'est passé, et « Recommencer » relance
 * LE MÊME scan (logement neuf, pièce de plus ou étage), à neuf.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Text } from 'react-native';
import { RoomScan } from 'react-native-room-scan';
import TestRenderer, { act } from 'react-test-renderer';
import { demarrerComplement, demarrerEtage, lancerUnScan } from '../src/native/useRoomScan';
import { ScanScreen } from '../src/screens/ScanScreen';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
let t: TestRenderer.ReactTestRenderer;
const textes = () => t.root.findAllByType(Text).map((x) => [x.props.children].flat().join(''));
const bouton = (label: string) =>
  t.root.findAll((x) => typeof x.props?.onPress === 'function' && x.props?.accessibilityLabel === label, { deep: false })[0];
const presser = async (label: string) => {
  await act(async () => {
    await bouton(label).props.onPress();
  });
};

/** Le scan part, voit des murs, et l'assemblage échoue. */
async function rate(partir: () => Promise<void>, murs = 16) {
  await act(async () => {
    await partir();
  });
  act(() => {
    t = TestRenderer.create(<ScanScreen />);
  });
  act(() =>
    st().applyLiveUpdate({
      wallCount: murs, objectCount: 2, doorCount: 1, windowCount: 1, mursDouteux: 2, trouContour: 0,
    } as never),
  );
  (RoomScan.stop as jest.Mock).mockRejectedValueOnce(new Error('CaptureError error 3.'));
  await presser('Terminer');
}

beforeEach(() => {
  jest.clearAllMocks();
  useAccountStore.setState({ plansUtilises: 0, pro: true });
  act(() => st().reset());
  useScanStore.setState({ saves: [], supported: true });
});
afterEach(() => act(() => t.unmount()));

/** Un scan qui vient de s'ouvrir : rien de l'essai raté ne traîne. */
function toutNeuf() {
  const s = st();
  expect([s.screen, s.scanning, s.processing, s.paused, s.error]).toEqual(['scan', true, false, false, null]);
  expect([s.wallCount, s.doorCount, s.windowCount, s.objectCount, s.mursDouteux]).toEqual([0, 0, 0, 0, 0]);
  expect(bouton('Recommencer')).toBeUndefined();
  expect(bouton('Terminer')).toBeDefined();
}

it('dit ce qui s’est passé, et offre « Recommencer » à côté de « Quitter »', async () => {
  await rate(lancerUnScan);
  expect(textes()).toContain('L’iPhone n’a pas pu assembler ce scan. Rien n’a été enregistré.');
  expect(textes().join(' ')).not.toMatch(/Éclairez/);
  expect(bouton('Recommencer')).toBeDefined();
  expect(bouton('Quitter le scan')).toBeDefined();
});

it('sans un mur vu, la consigne d’avant reste, sans bouton de plus', async () => {
  await rate(lancerUnScan, 0);
  expect(textes().join(' ')).toMatch(/Éclairez la pièce/);
  expect(bouton('Recommencer')).toBeUndefined();
});

it('« Recommencer » un logement neuf', async () => {
  await rate(lancerUnScan);
  await presser('Recommencer');
  expect(RoomScan.start).toHaveBeenCalledTimes(2);
  toutNeuf();
  // Quitter ramène à l'accueil : ce scan ne partait pas d'un plan.
  await presser('Arrêter le scan');
  expect(st().screen).toBe('home');
});

it('« Recommencer » une pièce de plus : le plan est intact, et la pièce s’y ajoutera', async () => {
  act(() => {
    st().addRoomBox(4, 3, 'Salon');
  });
  const murs = st().walls;
  await rate(demarrerComplement);
  await presser('Recommencer');
  expect(st().complementEnCours).toBe(true);
  expect(st().walls).toBe(murs);
  toutNeuf();
  await presser('Arrêter le scan');
  expect(st().screen).toBe('result');
});

it('« Recommencer » un étage : c’est toujours le même étage', async () => {
  act(() => {
    st().addRoomBox(4, 3, 'Salon');
  });
  const murs = st().walls;
  await rate(() => demarrerEtage(1));
  await presser('Recommencer');
  expect(st().etageEnCours).toBe(1);
  expect(st().walls).toBe(murs);
  toutNeuf();
});

it('une session qui refuse de repartir le dit : pas d’écran mort', async () => {
  await rate(lancerUnScan);
  (RoomScan.start as jest.Mock).mockRejectedValueOnce(new Error('Caméra occupée'));
  await presser('Recommencer');
  expect(textes()).toContain('Le relevé n’a pas abouti');
  expect(bouton('Quitter le scan')).toBeDefined();
});
