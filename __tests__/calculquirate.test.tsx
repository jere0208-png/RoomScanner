/**
 * UNE ERREUR DE CALCUL NE COÛTE PAS LE SCAN — lecture « robustesse ». Les murs
 * étaient assemblés, un calcul d'à-côté levait, et l'écran répondait « Rien n'a
 * été enregistré ». Le relevé qu'on refaisait, lui, était déjà retiré.
 */
const mockDisque = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    mockDisque.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockDisque.delete(k);
  }),
}));

/** Le calcul qui lève, tant qu'il est nommé ici. */
let mockCasse = '';
// Une déclaration, pas une constante : les doublures se montent avant elle.
function mockCasser(chemin: string, noms: string[]) {
  const vrai = jest.requireActual(chemin);
  const faux = { ...vrai };
  for (const nom of noms) {
    faux[nom] = (...a: unknown[]) => {
      if (mockCasse === nom) throw new Error(`${nom} a levé`);
      return vrai[nom](...a);
    };
  }
  return faux;
}
jest.mock('../src/geometry/hautDeBaie', () => mockCasser('../src/geometry/hautDeBaie', ['avecLesHautsLus']));
jest.mock('../src/geometry/radiateurs', () => mockCasser('../src/geometry/radiateurs', ['avecLesRadiateursLus']));
jest.mock('../src/geometry/retours', () => mockCasser('../src/geometry/retours', ['avecLesRetoursLus']));
jest.mock('../src/geometry/traversee', () => mockCasser('../src/geometry/traversee', ['sansCeQuOnAVuParLaPorte']));
jest.mock('../src/geometry/reliefs', () => mockCasser('../src/geometry/reliefs', ['bilanDesReliefs']));
jest.mock('../src/geometry/bilan', () => mockCasser('../src/geometry/bilan', ['bilanDuReleve']));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan, type SurfaceData } from 'react-native-room-scan';
import { demarrerComplement, demarrerEtage, lancerUnScan, refaireLeReleve, useRoomScan } from '../src/native/useRoomScan';
import { useAccountStore } from '../src/store/accountStore';
import { useFinDuScan } from '../src/store/finDuScan';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { usePannes } from '../src/ui/journalPannes';

const st = () => useScanStore.getState();
let n = 0;
const surface = (ax: number, az: number, bx: number, bz: number): SurfaceData => {
  const l = Math.hypot(bx - ax, bz - az);
  const [ux, uz] = [(bx - ax) / l, (bz - az) / l];
  return {
    id: `${String(++n).padStart(8, '0')}-0000-4000-8000-000000000000`,
    type: 'wall', category: 'wall', length: l, height: 2.5, confidence: 'high',
    transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, 0, (az + bz) / 2, 1],
  } as SurfaceData;
};
const boite = (l: number) => [surface(0, 0, l, 0), surface(l, 0, l, 3), surface(l, 3, 0, 3), surface(0, 3, 0, 0)];
let cmd: ReturnType<typeof useRoomScan>;
const Porteur = () => {
  cmd = useRoomScan();
  return null;
};
let porteur: TestRenderer.ReactTestRenderer;
const finir = async (l: number) => {
  (RoomScan.stop as jest.Mock).mockResolvedValueOnce({
    surfaces: boite(l), objects: [], modelPath: '', passages: 1, energie: { duree: 1 },
  });
  await act(async () => {
    await cmd.stop();
    await jest.advanceTimersByTimeAsync(3000);
  });
};
const scanner = async (depart: () => Promise<void>, l: number) => {
  await act(async () => depart());
  await finir(l);
};
const leve = () => {
  throw new Error('le plan a levé');
};
/** Ce qu'on a sous les yeux, et ce que rendrait « Annuler ». */
const plan = () => JSON.stringify([st().walls, st().rooms, st().currentSaveId, st().canUndo, st().niveauCourant]);

beforeEach(async () => {
  jest.useFakeTimers();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockDisque.clear();
  mockCasse = '';
  useUsage.setState({ modeElec: false });
  useFinDuScan.getState().fermer();
  useAccountStore.setState({ pro: true });
  act(() => {
    st().reset();
    useScanStore.setState({ saves: [], choixGarde: null, supported: true });
  });
  await act(async () => {
    porteur = TestRenderer.create(<Porteur />);
  });
});
afterEach(() => {
  act(() => porteur.unmount());
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it.each(['avecLesHautsLus', 'avecLesRadiateursLus', 'avecLesRetoursLus', 'sansCeQuOnAVuParLaPorte', 'bilanDesReliefs', 'bilanDuReleve'])(
  '%s lève : le plan s’ouvre quand même, et le journal le sait',
  async (calcul) => {
    mockCasse = calcul;
    await scanner(lancerUnScan, 4);
    expect(st()).toMatchObject({ screen: 'result', error: null, processing: false });
    expect(st().walls).toHaveLength(4);
    expect(st().saves).toHaveLength(1);
    expect(useFinDuScan.getState().fin).not.toBeNull();
    expect(usePannes.getState().incidents.some((p) => p.message.includes(calcul))).toBe(true);
    // Le relevé tel que l'iPhone l'a rendu est gardé, quoi qu'il arrive.
    expect([...mockDisque.keys()].some((k) => k.startsWith('releve-brut:'))).toBe(true);
  },
);

it.each([
  ['un étage', 'finalizeEtage', () => demarrerEtage(1)],
  ['une pièce', 'finalizeMerge', demarrerComplement],
] as const)('%s dont le plan lève : quitter rend le plan d’avant, entier', async (_, geste, depart) => {
  await scanner(lancerUnScan, 4);
  const avant = plan();
  const vrai = st()[geste];
  useScanStore.setState({
    [geste]: () => {
      // À moitié fait, puis l'erreur.
      useScanStore.setState({ walls: [] });
      leve();
    },
  });
  await scanner(depart, 5);
  expect(st().error).toBeTruthy();
  await act(async () => cmd.cancel());
  useScanStore.setState({ [geste]: vrai });
  expect(st().screen).toBe('result');
  expect(plan()).toBe(avant);
});

it('un étage refait dont le plan lève : l’ancien, déjà retiré, revient avec sa page', async () => {
  await scanner(lancerUnScan, 4);
  await scanner(() => demarrerEtage(1), 5);
  const avant = plan();
  const vrai = st().finalizeEtage;
  await act(async () => refaireLeReleve());
  useScanStore.setState({ finalizeEtage: leve as never });
  await finir(7);
  useScanStore.setState({ finalizeEtage: vrai });
  await act(async () => cmd.cancel());
  expect(plan()).toBe(avant);
  expect(useFinDuScan.getState().fin).toMatchObject({ genre: 'etage', niveau: 1 });
  // Et « Refaire » marche encore.
  await scanner(refaireLeReleve, 7);
  expect(st().walls).toHaveLength(8);
});
