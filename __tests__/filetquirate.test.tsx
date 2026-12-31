/**
 * LE FILET QUI NE PEUT PAS S'ÉCRIRE — lecture « robustesse ».
 *
 * En mode Électricité, rien ne s'enregistre tout seul : le brouillon est seul
 * à garder le travail. Stockage plein, son échec se taisait, et l'app fermée
 * emportait tout.
 */
const mockDisque = new Map<string, string>();
/** Les clés que le stockage refuse d'écrire. */
let mockRefus: (cle: string) => boolean = () => false;
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    if (mockRefus(k)) throw new Error('disque plein');
    mockDisque.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockDisque.delete(k);
  }),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan, type SurfaceData } from 'react-native-room-scan';
import {
  continuerAvecCePlan,
  demarrerEtage,
  lancerUnScan,
  refaireLeReleve,
  useRoomScan,
} from '../src/native/useRoomScan';
import { useAccountStore } from '../src/store/accountStore';
import { useFinDuScan } from '../src/store/finDuScan';
import { resetPersistCache, useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import type { WallSeg } from '../src/geometry/floorplan';

const BROUILLON = 'roomscanner.brouillon.v1';
const CHOIX = 'roomscanner.choix.v1';
const st = () => useScanStore.getState();
const mur = (id: string, x: number): WallSeg => ({
  id, type: 'wall', a: { x: 0, z: 0 }, b: { x, z: 0 }, height: 2.5, yCenter: 1.25, roomId: 'r1',
});
const souffler = () => jest.advanceTimersByTimeAsync(3000);

beforeEach(() => {
  jest.useFakeTimers();
  mockDisque.clear();
  mockRefus = () => false;
  resetPersistCache();
  useUsage.setState({ modeElec: true });
  st().reset();
  useScanStore.setState({ saves: [], choixGarde: null, brouillon: null, panne: null });
});
afterEach(() => jest.useRealTimers());

describe('un filet qui rate le dit', () => {
  /** On change le plan, et le filet s'écrit. */
  const retoucher = async (x: number) => {
    useScanStore.setState({ walls: [mur('m', x)], currentSaveId: null, dirty: true });
    st().ecrireBrouillon();
    await souffler();
  };

  it('une fois, pas toutes les trente secondes', async () => {
    mockRefus = (k) => k === BROUILLON;
    await retoucher(4);
    expect(st().panne?.message).toMatch(/pas pu être gardés/);
    st().oublierPanne();
    await retoucher(5);
    await retoucher(6);
    expect(st().panne).toBeNull();
  });

  it('la place revenue, puis reperdue : il le redit', async () => {
    mockRefus = (k) => k === BROUILLON;
    await retoucher(4);
    st().oublierPanne();
    mockRefus = () => false;
    await retoucher(5);
    expect(JSON.parse(mockDisque.get(BROUILLON)!).walls[0].b.x).toBe(5);
    expect(st().panne).toBeNull();
    mockRefus = (k) => k === BROUILLON;
    await retoucher(6);
    expect(st().panne).toBeTruthy();
  });

  it('un filet qui s’écrit ne dit rien', async () => {
    await retoucher(4);
    expect(st().panne).toBeNull();
  });
});

/**
 * L'ÉTAGE REFAIT EN ATTENTE : le brouillon s'effaçait avant que sa relève soit
 * écrite, et la relève avant que le brouillon le soit. Stockage plein, il ne
 * restait ni l'un ni l'autre.
 */
describe('un étage refait ne quitte jamais le disque', () => {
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
  const scanner = async (depart: () => Promise<void>, l: number) => {
    (RoomScan.stop as jest.Mock).mockResolvedValueOnce({ surfaces: boite(l), objects: [], modelPath: '', passages: 1 });
    await act(async () => {
      await depart();
      await cmd.stop();
    });
    await act(async () => {
      await souffler();
    });
  };
  /** La largeur de l'étage que porte cette clé du disque, ou `null`. */
  const etageGarde = (cle: string) => {
    const lu = JSON.parse(mockDisque.get(cle) ?? 'null') as { walls: WallSeg[] } | null;
    return lu && Math.round(Math.max(...lu.walls.filter((w) => w.niveau === 1).map((w) => Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z))));
  };

  beforeEach(async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    useFinDuScan.getState().fermer();
    useAccountStore.setState({ pro: true });
    act(() => useScanStore.setState({ supported: true }));
    await act(async () => {
      porteur = TestRenderer.create(<Porteur />);
    });
    await scanner(lancerUnScan, 4);
    await scanner(() => demarrerEtage(1), 5);
  });
  afterEach(() => {
    act(() => porteur.unmount());
    jest.restoreAllMocks();
  });

  it('la relève refusée, le brouillon reste ; écrite, il s’en va', async () => {
    mockRefus = (k) => k === CHOIX;
    await scanner(refaireLeReleve, 7);
    expect([etageGarde(BROUILLON), etageGarde(CHOIX)]).toEqual([7, null]);
    mockRefus = () => false;
    await act(async () => {
      st().ecrireBrouillon();
      await souffler();
    });
    expect([etageGarde(BROUILLON), etageGarde(CHOIX)]).toEqual([null, 7]);
  });

  it('choisi, mais le brouillon refusé : la relève reste', async () => {
    await scanner(refaireLeReleve, 7);
    expect(etageGarde(CHOIX)).toBe(7);
    mockRefus = (k) => k === BROUILLON;
    await act(async () => {
      continuerAvecCePlan();
      await souffler();
    });
    expect(etageGarde(CHOIX)).toBe(7);
  });

  it('choisi, et le brouillon écrit : il ne reste que lui', async () => {
    await scanner(refaireLeReleve, 7);
    await act(async () => {
      continuerAvecCePlan();
      await souffler();
    });
    expect([etageGarde(BROUILLON), etageGarde(CHOIX)]).toEqual([7, null]);
  });
});
