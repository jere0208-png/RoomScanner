/**
 * SIRI ET SPOTLIGHT : L'APP RANGE SEULE, PUIS OBÉIT — choix n° 14, tranché.
 *
 * Un plan modifié faisait répondre « Enregistrez le plan en cours avant… » :
 * une consigne, pour un travail que la flèche de retour fait sans rien
 * demander. Le plan se range AVANT de quitter l'écran ; ce que le stockage
 * refuse ne se quitte pas. Rien pendant un scan ou à la caméra.
 */
const mockDisque = new Map<string, string>();
const mockEtat = { plein: false };
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    if (mockEtat.plein) throw new Error('disque plein');
    mockDisque.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockDisque.delete(k);
  }),
}));
jest.mock('../src/screens/ResultScreen', () => ({ ResultScreen: () => null }));
jest.mock('../src/screens/ScanScreen', () => ({ ScanScreen: () => null }));
jest.mock('../src/screens/CameraScreen', () => ({ CameraScreen: () => null }));
jest.mock('../src/screens/PaywallScreen', () => ({ PaywallScreen: () => null }));
jest.mock('../src/components/SurprisePro', () => ({ SurprisePro: () => null }));

import React from 'react';
import { AppState, NativeModules } from 'react-native';
import { RoomScan } from 'react-native-room-scan';
import TestRenderer, { act } from 'react-test-renderer';
import App from '../App';
import { useAccountStore } from '../src/store/accountStore';
import { resetPersistCache, useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { useAstuce } from '../src/ui/astuce';

const st = () => useScanStore.getState();
const mur = (id: string, l: number) => ({ id, type: 'wall' as const, a: { x: 0, z: 0 }, b: { x: l, z: 0 }, height: 2.5, yCenter: 1.25 });
const VIDE = { modelPath: null, rooms: [], openings: [], objects: [], fixtures: [], ceiling: [], photos: [] };
const plan = (id: string, name: string, l: number) => ({ id, name, createdAt: 1, updatedAt: 1, walls: [mur(`m-${id}`, l)], ...VIDE });

let app: TestRenderer.ReactTestRenderer | null = null;
beforeEach(() => {
  jest.useFakeTimers();
  mockEtat.plein = false;
  (RoomScan.isSupported as jest.Mock).mockResolvedValue(true);
  (RoomScan.start as jest.Mock).mockClear();
  // Les écouteurs des apps d'avant prenaient la demande à la place de celle-ci.
  jest.spyOn(AppState, 'addEventListener').mockClear();
});
afterEach(async () => {
  await act(async () => app?.unmount());
  app = null;
  mockEtat.plein = false;
  jest.clearAllTimers();
  jest.useRealTimers();
});

const mots = () => {
  const a = useAstuce.getState();
  return [a.courante, ...a.file].map((x) => x?.texte ?? '').join(' | ');
};
/** L'app ouverte sur « Chantier » (à moins que `preparer` en décide autrement), puis la demande. */
const demander = async (demande: string, { elec = false, preparer }: { elec?: boolean; preparer: () => void }) => {
  mockDisque.clear();
  resetPersistCache();
  mockDisque.set('roomscanner.index.v2', JSON.stringify(['a', 'b']));
  mockDisque.set('roomscanner.scan.v2.a', JSON.stringify(plan('a', 'Chantier', 4)));
  mockDisque.set('roomscanner.scan.v2.b', JSON.stringify(plan('b', 'Studio', 6)));
  mockDisque.set('echoplan.usage.v1', JSON.stringify({ modeElec: elec }));
  const prendre = jest.fn().mockResolvedValue(null);
  NativeModules.RoomScanRaccourci = { prendre };
  st().reset();
  useScanStore.setState({ saves: [], savesCharges: false, brouillon: null, raccourciEnAttente: false, panne: null });
  useAccountStore.setState({ invite: true, charge: true });
  await act(async () => {
    app = TestRenderer.create(<App />);
  });
  await act(async () => { await jest.advanceTimersByTimeAsync(1500); });
  act(() => useAccountStore.setState({ invite: true }));
  expect(st().saves).toHaveLength(2);
  act(() => {
    useUsage.setState({ modeElec: elec, charge: true });
    useAstuce.setState({ courante: null, file: [] });
    st().openSave('a');
    preparer();
  });
  prendre.mockResolvedValueOnce(demande);
  await revenirDansLApp();
};
const revenirDansLApp = async () => {
  const poser = (AppState.addEventListener as unknown as jest.Mock).mock.calls.filter(([n]: string[]) => n === 'change');
  await act(async () => {
    for (const [, f] of poser) f('active');
    await jest.advanceTimersByTimeAsync(3000);
  });
};
const allonger = () => st().moveWallPoint('m-a', 'b', { x: 5, z: 0 });
const longueur = (id: string) => st().saves.find((s) => s.id === id)?.walls[0].b.x;
const surLeDisque = (id: string) => mockDisque.get(`roomscanner.scan.v2.${id}`) ?? '';

describe.each([
  ['Siri', 'nouveau-releve', 'scan'],
  ['Spotlight', 'ouvrir-plan:b', 'result'],
])('%s', (_, demande, ecran) => {
  const arrive = () => {
    expect(st().screen).toBe(ecran);
    if (ecran === 'result') expect(st().currentSaveId).toBe('b');
    else expect(RoomScan.start).toHaveBeenCalledTimes(1);
    expect(mots()).not.toMatch(/Enregistrez/);
  };

  it('un plan modifié : enregistré, puis obéi, sans une phrase', async () => {
    await demander(demande, { preparer: allonger });
    arrive();
    expect([longueur('a'), surLeDisque('a').includes('"x":5')]).toEqual([5, true]);
  });

  it('un tracé à deux coins : son mur est gardé', async () => {
    await demander(demande, {
      preparer: () =>
        useScanStore.setState({ traceEnCours: { coins: [{ x: 0, z: 3 }, { x: 4, z: 3 }], accroches: [], aimant: true, epaisseur: 0.1 } as never }),
    });
    arrive();
    expect(st().saves.find((s) => s.id === 'a')!.walls).toHaveLength(2);
  });

  it('en mode Électricité : la retouche reste à côté du plan remis', async () => {
    await demander(demande, { elec: true, preparer: allonger });
    arrive();
    const a = st().saves.find((s) => s.id === 'a')!;
    expect([a.walls[0].b.x, a.retouche?.plan.walls[0].b.x]).toEqual([4, 5]);
    expect(surLeDisque('a')).toContain('retouche');
  });

  it('un plan neuf, jamais enregistré : il entre dans « Mes plans »', async () => {
    await demander(demande, {
      preparer: () => {
        st().reset();
        useScanStore.setState({ screen: 'result', scanName: 'Visite', walls: [mur('v', 7)], dirty: true });
      },
    });
    arrive();
    expect(st().saves.map((s) => s.name).sort()).toEqual(['Chantier', 'Studio', 'Visite']);
  });

  it('le stockage plein : on reste sur le plan, rien n’est remplacé, et c’est dit', async () => {
    await demander(demande, {
      preparer: () => {
        allonger();
        mockEtat.plein = true;
      },
    });
    expect([st().screen, st().currentSaveId, st().walls[0].b.x, st().dirty]).toEqual(['result', 'a', 5, true]);
    expect(RoomScan.start).not.toHaveBeenCalled();
    expect(st().panne?.message).toMatch(/Libérez de la place/);
  });

  it.each(['scan', 'camera'] as const)('pendant « %s » : rien', async (ici) => {
    await demander(demande, {
      preparer: () => {
        allonger();
        useScanStore.setState({ screen: ici });
      },
    });
    expect([st().screen, st().dirty, longueur('a')]).toEqual([ici, true, 4]);
    expect(RoomScan.start).not.toHaveBeenCalled();
  });
});

it('Siri, la limite gratuite atteinte : l’offre s’ouvre, rien ne se scanne, le travail est rangé', async () => {
  const vrai = useAccountStore.getState().peutCreerPlan;
  const ouvrirSurprise = jest.fn();
  await demander('nouveau-releve', {
    preparer: () => {
      allonger();
      useAccountStore.setState({ peutCreerPlan: () => false, ouvrirSurprise });
    },
  });
  act(() => useAccountStore.setState({ peutCreerPlan: vrai }));
  expect(ouvrirSurprise).toHaveBeenCalledTimes(1);
  expect([st().screen, longueur('a')]).toEqual(['home', 5]);
  expect(RoomScan.start).not.toHaveBeenCalled();
});

it('Spotlight, sur le plan qu’on a déjà sous les yeux : rien ne bouge, ses « Annuler » restent', async () => {
  await demander('ouvrir-plan:a', { preparer: allonger });
  expect([st().screen, st().currentSaveId, st().walls[0].b.x, st().canUndo]).toEqual(['result', 'a', 5, true]);
});
