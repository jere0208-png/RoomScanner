/**
 * « REFAIRE », PUIS UN ÉTAGE COMMENCÉ — deux lots se croisent dans l'iPhone :
 * les passages du plan qu'on a refait attendent « Annuler », et ceux du plan
 * qu'on quitte pour un étage attendent que l'étage vienne. Il n'a qu'une main :
 * chacun doit retrouver les siens, et eux seuls.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan, type SurfaceData } from 'react-native-room-scan';
import { continuerAvecCePlan, demarrerEtage, refaireLeReleve, useRoomScan } from '../src/native/useRoomScan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useAccountStore } from '../src/store/accountStore';
import { useFinDuScan } from '../src/store/finDuScan';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { useAstuce } from '../src/ui/astuce';

const st = () => useScanStore.getState();
let n = 0;
const mur = (ax: number, az: number, bx: number, bz: number): SurfaceData => {
  const l = Math.hypot(bx - ax, bz - az);
  const [ux, uz] = [(bx - ax) / l, (bz - az) / l];
  return {
    id: `${String(++n).padStart(8, '0')}-0000-4000-8000-000000000000`,
    type: 'wall', category: 'wall', length: l, height: 2.5, confidence: 'high',
    transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, 0, (az + bz) / 2, 1],
  } as SurfaceData;
};
const boite = (l: number) => [mur(0, 0, l, 0), mur(l, 0, l, 3), mur(l, 3, 0, 3), mur(0, 3, 0, 0)];

/** L'iPhone, en doublure : un scan à neuf oublie ce qu'il tenait en main. */
let iphone: { plan: string[]; cote: Map<number, string[]> };
let cmd: ReturnType<typeof useRoomScan>;
const Porteur = () => {
  cmd = useRoomScan();
  return null;
};
let arbres: TestRenderer.ReactTestRenderer[] = [];
const monter = async (el: React.ReactElement) => {
  let t!: TestRenderer.ReactTestRenderer;
  await act(async () => { t = TestRenderer.create(el); });
  arbres.push(t);
  return t;
};
/** Le scan en cours s'assemble : `l` mètres de large, et l'iPhone tient `passages`. */
const finir = async (l: number, passages: string) => {
  (RoomScan.stop as jest.Mock).mockResolvedValueOnce({ surfaces: boite(l), objects: [], modelPath: '', passages: 1 });
  iphone.plan = [passages];
  await act(async () => {
    await cmd.stop();
    await jest.advanceTimersByTimeAsync(3000);
  });
};
/** « Continuer », l'écran du plan sous les yeux : en mode Électricité, l'installation se pose. */
const continuer = async () => {
  const page = await monter(<ResultScreen />);
  await act(async () => { continuerAvecCePlan(); });
  await act(async () => { await jest.advanceTimersByTimeAsync(1500); });
  act(() => page.unmount());
  arbres = arbres.filter((a) => a !== page);
};
const annuler = () =>
  act(async () => {
    useAstuce.getState().courante!.action!.faire();
    useAstuce.getState().fermer();
  });
const etageQuitte = async (niveau: number) => {
  await act(async () => demarrerEtage(niveau));
  expect(iphone.plan).toEqual([]);
  await act(async () => cmd.cancel());
};
const vu = () => JSON.stringify([st().walls, st().rooms]);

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
  useAstuce.setState({ courante: null, file: [] });
  act(() => {
    st().reset();
    useScanStore.setState({ saves: [], choixGarde: null, supported: true } as never);
  });
  await monter(<Porteur />);
  await act(async () => { await cmd.begin(); });
  await finir(4, 'ancien');
});
afterEach(() => {
  act(() => arbres.forEach((a) => a.unmount()));
  arbres = [];
  for (const nom of ['mettreDeCote', 'reprendreDeCote', 'garderDeCote']) delete (RoomScan as Record<string, unknown>)[nom];
  (RoomScan.start as jest.Mock).mockImplementation(async () => undefined);
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe.each([['grand public', false], ['électricité', true]])('%s', (_, modeElec) => {
  beforeEach(() => act(() => useUsage.setState({ modeElec })));

  it('logement refait, « Annuler », puis un étage quitté : ses passages sont ceux de l’ancien plan', async () => {
    const ancien = vu();
    await act(async () => refaireLeReleve());
    await finir(6, 'nouveau');
    await continuer();
    await annuler();
    expect([vu(), iphone.plan]).toEqual([ancien, ['ancien']]);
    await etageQuitte(1);
    expect([vu(), iphone]).toEqual([ancien, { plan: ['ancien'], cote: new Map() }]);
    expect(st().passagesDuPlanOuvert()).toBe(true);
  });

  it('logement refait et gardé, puis un étage quitté : le message est parti, et l’iPhone rend le nouveau', async () => {
    await act(async () => refaireLeReleve());
    await finir(6, 'nouveau');
    await continuer();
    const nouveau = vu();
    // Le message est encore là quand on lance l'étage : les deux attendent un instant ensemble.
    expect(useAstuce.getState().courante?.famille).toBe('refait');
    await etageQuitte(1);
    expect([vu(), iphone]).toEqual([nouveau, { plan: ['nouveau'], cote: new Map() }]);
    expect(st().passagesDuPlanOuvert()).toBe(true);
  });

  it('étage refait, « Annuler », un autre étage quitté, puis « Rétablir » : chacun retrouve les siens', async () => {
    await act(async () => { useFinDuScan.getState().fermer(); });
    await act(async () => demarrerEtage(1));
    await finir(5, 'étage');
    const premier = vu();
    await act(async () => refaireLeReleve());
    await finir(7, 'étage refait');
    const refait = vu();
    await continuer();
    await annuler();
    expect([vu(), iphone.plan]).toEqual([premier, ['étage']]);
    await etageQuitte(2);
    expect([vu(), iphone.plan]).toEqual([premier, ['étage']]);
    act(() => st().redo());
    expect([vu(), iphone.plan]).toEqual([refait, ['étage refait']]);
  });

  it('l’étage qu’on refait est quitté lui aussi : l’ancien garde son retour', async () => {
    await act(async () => { useFinDuScan.getState().fermer(); });
    await act(async () => demarrerEtage(1));
    await finir(5, 'étage');
    const premier = vu();
    await act(async () => refaireLeReleve());
    await act(async () => cmd.cancel());
    expect([vu(), iphone]).toEqual([premier, { plan: ['étage'], cote: new Map() }]);
    expect(useFinDuScan.getState().fin?.genre).toBe('etage');
  });
});
