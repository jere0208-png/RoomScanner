/**
 * LES RETOURS DE PLACO SE LISENT APRÈS LE PLAN — d'abord le plan, tout de
 * suite ; puis la lecture, qui ne change rien à l'écran et part au diagnostic.
 */
const mockMemoire = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockMemoire.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => void mockMemoire.set(k, v)),
  removeItem: jest.fn(async (k: string) => void mockMemoire.delete(k)),
}));
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan } from 'react-native-room-scan';
import { dunTrait, enRendantLaMain, type ParEtapes } from '../src/geometry/parEtapes';
import { lireLesMurs } from '../src/geometry/retours';
import { useRoomScan } from '../src/native/useRoomScan';
import { useFinDuScan } from '../src/store/finDuScan';
import { useScanStore } from '../src/store/scanStore';
import { usePannes } from '../src/ui/journalPannes';
import { fichierDuReleveBrut, lesRelevesBruts } from '../src/ui/relevesBruts';
import { mursDe } from '../tools/epreuves/retoursDeRoomPlan';
import { filmerLeMur, plier, tirerMur } from '../tools/epreuves/scenesDesMurs';
import { hasard } from '../tools/epreuves/scenesDuScan';

const st = () => useScanStore.getState();
let cmd: ReturnType<typeof useRoomScan>;
const Porteur = () => { cmd = useRoomScan(); return null; };
let arbre: TestRenderer.ReactTestRenderer;

/** Une pièce de 4 × 3 m, une gaine de 40 cm au milieu d'un mur ; le même mur, lu une seconde fois sans place. */
const rendu = () => {
  const h = hasard(43);
  const s = tirerMur('murNu', h);
  s.L = 4;
  s.boites.push({ u: [1.5, 1.9], v: [0, s.H], w: [0, 0.15] });
  const surfaces = mursDe([[0, 0], [4, 0], [4, 3], [0, 3]], h, 0);
  const d = { id: surfaces[0].id, longueur: 4, hauteur: s.H, cote: 1, cases: plier(filmerLeMur(s, h)), baies: [], meubles: [], place: [2, 0, 1, 0] };
  return { surfaces, objects: [], modelPath: '', passages: 1, energie: { secondes: 60 }, devants: [d, { ...d, id: 'x', place: undefined }] };
};
const scanner = async (r: object) => {
  await act(async () => { await cmd.start(); });
  (RoomScan.stop as jest.Mock).mockResolvedValueOnce(r);
  await act(async () => { await cmd.stop(); });
};
const attendre = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const retours = () => usePannes.getState().dernierScan?.reliefs?.retours;
const fichier = async () => JSON.parse((await fichierDuReleveBrut((await lesRelevesBruts())[0]))!.contenu);
const releveGarde = async () => (await fichier()).releve;

beforeEach(async () => {
  jest.useFakeTimers();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockMemoire.clear();
  (RoomScan.isSupported as jest.Mock).mockResolvedValue(true);
  act(() => { st().reset(); useScanStore.setState({ saves: [], supported: true } as never); });
  await act(async () => { arbre = TestRenderer.create(<Porteur />); });
});
afterEach(() => {
  act(() => arbre.unmount());
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it('le plan d’abord ; la lecture ensuite, sans toucher au plan ni à « Annuler »', async () => {
  await scanner(rendu());
  expect(useFinDuScan.getState().fin).toBeTruthy();
  expect(retours()).toBeUndefined();
  // Même lu nulle part encore, le relevé est à l'abri, sans les points.
  expect(await releveGarde()).not.toHaveProperty('devants');
  const avant = st();
  await attendre(20000);
  expect(retours()).toMatchObject({ murs: 2, saillies: 2, poses: 1, ecartes: { place: 1 } });
  expect(retours()!.pire).toBeLessThanOrEqual(retours()!.calcul!);
  // Le magasin du plan n'a pas été écrit : ni les murs, ni les baies, ni l'historique.
  for (const k of ['walls', 'openings', 'objects', 'rooms', 'fixtures', 'canUndo', 'dirty'] as const) expect([k, st()[k]]).toEqual([k, avant[k]]);
  expect(st().walls).toBe(avant.walls);
  expect(st().walls).toHaveLength(4);
  const brut = await releveGarde();
  expect(brut.retours).toHaveLength(2);
  expect(brut).not.toHaveProperty('devants');
  // Ses points sont à côté : un vrai relevé se relit au banc, avec le lecteur du jour.
  expect(dunTrait(lireLesMurs((await fichier()).points.devants))).toEqual(brut.retours);
  expect(await lesRelevesBruts()).toHaveLength(1);
});

it('la baie prise pour une double porte : le doute du LiDAR arrive avec le plan, pas après', async () => {
  const r = rendu();
  const [mur] = r.surfaces;
  const porte = { ...mur, id: 'baie', type: 'door', category: 'door(isOpen: false)', length: 1.63, height: 2.1, parentId: mur.id, transform: mur.transform!.map((x, k) => (k === 13 ? x - 0.2 : x)) };
  // Aucun point sûr sur la vitre, du doute partout ; le mur nu, à côté, n'hésite pas.
  const cases = plier(Array.from({ length: 200 * 25 }, (_, i) => {
    const [u, v] = [((i % 200) + 0.5) * 0.02, (Math.floor(i / 200) + 0.5) * 0.1];
    const vitre = Math.abs(u - 2) < 0.815 && v < 2.1;
    return { u, v, w: 0, face: 0 as const, n: 5, seul: false, moyen: vitre };
  }));
  await scanner({ ...r, surfaces: [...r.surfaces, porte], devants: [{ ...r.devants[0], cases }] });
  expect(st().openings).toEqual([expect.objectContaining({ id: 'baie', vitreAuLidar: true })]);
});

it('un autre scan part : la lecture s’arrête, et n’écrit rien', async () => {
  await scanner(rendu());
  await act(async () => { await cmd.start(); });
  await attendre(20000);
  expect(retours()).toBeUndefined();
  expect(await releveGarde()).not.toHaveProperty('retours');
});

it('le calcul est le même d’un trait ou par étapes ; interrompu, il ne rend rien', async () => {
  function* compter(n: number): ParEtapes<number> {
    let s = 0;
    for (let i = 1; i <= n; i++) { s += i; jest.setSystemTime(Date.now() + 10); yield; }
    return s;
  }
  expect(dunTrait(compter(10))).toBe(55);
  const fini = enRendantLaMain(compter(10), () => true);
  await jest.advanceTimersByTimeAsync(1000);
  expect(await fini).toEqual({ valeur: 55, cout: { calcul: 100, pire: 10 } });
  let reste = 3;
  const coupe = enRendantLaMain(compter(10), () => reste-- > 0);
  await jest.advanceTimersByTimeAsync(1000);
  expect(await coupe).toBeNull();
});
