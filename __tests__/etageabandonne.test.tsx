/**
 * UN ÉTAGE ABANDONNÉ REND SES PASSAGES AU PLAN — lecture « robustesse ». Le
 * scan d'un étage repart à neuf : l'iPhone oubliait le rez-de-chaussée, et
 * l'écran annonçait encore « se raccordera au plan » pour la pièce suivante.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan, type SurfaceData } from 'react-native-room-scan';
import { demarrerComplement, demarrerEtage, lancerUnScan, useRoomScan } from '../src/native/useRoomScan';
import { useAccountStore } from '../src/store/accountStore';
import { useFinDuScan } from '../src/store/finDuScan';
import { useScanStore } from '../src/store/scanStore';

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

/** L'iPhone, en doublure : un scan à neuf oublie les passages du plan. */
let iphone: { plan: string[]; cote: Map<number, string[]> };
let cmd: ReturnType<typeof useRoomScan>;
const Porteur = () => {
  cmd = useRoomScan();
  return null;
};
let porteur: TestRenderer.ReactTestRenderer;
const finir = async (surfaces: SurfaceData[]) => {
  (RoomScan.stop as jest.Mock).mockResolvedValueOnce({ surfaces, objects: [], modelPath: '', passages: 1 });
  await act(async () => {
    await cmd.stop();
    await jest.advanceTimersByTimeAsync(3000);
  });
};

beforeEach(async () => {
  jest.useFakeTimers();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  iphone = { plan: [], cote: new Map() };
  Object.assign(RoomScan, {
    mettreDeCote: (j: number) => { iphone.cote.set(j, iphone.plan); },
    reprendreDeCote: (j: number) => { iphone.plan = iphone.cote.get(j)!; iphone.cote.delete(j); },
    garderDeCote: (jetons: number[]) => { for (const k of [...iphone.cote.keys()]) if (!jetons.includes(k)) iphone.cote.delete(k); },
  });
  (RoomScan.start as jest.Mock).mockImplementation(async () => { iphone.plan = []; });
  useFinDuScan.getState().fermer();
  useAccountStore.setState({ pro: true });
  act(() => {
    st().reset();
    useScanStore.setState({ saves: [], choixGarde: null, supported: true });
  });
  await act(async () => {
    porteur = TestRenderer.create(<Porteur />);
  });
  await act(async () => lancerUnScan());
  await finir(boite(4));
  iphone.plan = ['rdc'];
});
afterEach(() => {
  act(() => porteur.unmount());
  for (const nom of ['mettreDeCote', 'reprendreDeCote', 'garderDeCote']) delete (RoomScan as Record<string, unknown>)[nom];
  (RoomScan.start as jest.Mock).mockImplementation(async () => undefined);
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it('quitté : la pièce suivante se raccorde, comme l’écran le dit', async () => {
  await act(async () => demarrerEtage(1));
  expect(iphone.plan).toEqual([]);
  await act(async () => cmd.cancel());
  expect(iphone).toEqual({ plan: ['rdc'], cote: new Map() });
  expect(st().passagesDuPlanOuvert()).toBe(true);
  (RoomScan.startAdditional as jest.Mock).mockClear();
  await act(async () => demarrerComplement());
  expect(RoomScan.startAdditional).toHaveBeenCalled();
});

it('terminé sans un mur : pareil', async () => {
  await act(async () => demarrerEtage(1));
  await finir([]);
  expect(iphone.plan).toEqual(['rdc']);
  expect(st().passagesDuPlanOuvert()).toBe(true);
});

it('l’assemblage rate, « Recommencer », puis quitté : ce sont toujours les siens', async () => {
  await act(async () => demarrerEtage(1));
  (RoomScan.stop as jest.Mock).mockRejectedValueOnce(new Error('assemblage'));
  await act(async () => cmd.stop());
  await act(async () => cmd.recommencer());
  await act(async () => cmd.cancel());
  expect(iphone.plan).toEqual(['rdc']);
});

it('le scan ne démarre pas : l’iPhone les reprend aussitôt', async () => {
  (RoomScan.start as jest.Mock).mockImplementationOnce(async () => {
    iphone.plan = [];
    throw new Error('caméra prise');
  });
  await act(async () => {
    await expect(demarrerEtage(1)).rejects.toThrow('caméra prise');
  });
  expect(iphone).toEqual({ plan: ['rdc'], cote: new Map() });
  expect(st().etageEnCours).toBeNull();
});

it('l’étage arrivé, l’iPhone n’a plus rien à garder', async () => {
  await act(async () => demarrerEtage(1));
  await finir(boite(5));
  expect(iphone.cote.size).toBe(0);
  expect(st().passagesNatifs?.niveau).toBe(1);
});

it('un iPhone qui ne les a pas gardés : l’écran n’annonce plus de raccord', async () => {
  Object.assign(RoomScan, { mettreDeCote: () => false });
  await act(async () => demarrerEtage(1));
  await act(async () => cmd.cancel());
  expect(st().passagesDuPlanOuvert()).toBe(false);
});
