/**
 * LES PORTES ET FENÊTRES AU TABLEUR (choix 87). Le PDF les listait, le fichier qu'on
 * chiffre les taisait : il fallait les recopier pour demander un devis.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan } from 'react-native-room-scan';
import { baiesDuMetre, buildMetreCsv } from '../src/export/csv';
import { nomDuNiveau, segLength } from '../src/geometry/floorplan';
import { carnetDesMenuiseries } from '../src/geometry/menuiseries';
import { ResultScreen } from '../src/screens/ResultScreen';
import { ExportSheet } from '../src/screens/result/ExportSheet';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

const st = () => useScanStore.getState();
let arbre: TestRenderer.ReactTestRenderer | null = null;
beforeEach(() => {
  jest.useFakeTimers();
  useAccountStore.setState({ exportOuvert: () => true });
  useUsage.setState({ modeElec: false });
});
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  jest.restoreAllMocks();
  jest.useRealTimers();
});

/** Le fichier qui part quand on touche « Tableur ». */
const tableur = async () => {
  let texte = '';
  jest.spyOn(RoomScan, 'shareText').mockImplementation((async (t: string) => void (texte = t)) as never);
  act(() => { arbre = TestRenderer.create(<ResultScreen />); });
  act(() => jest.advanceTimersByTime(500));
  act(() => arbre!.root.findByType(ExportSheet).props.onCsv());
  await act(async () => arbre!.root.findByType(ExportSheet).props.onDismiss());
  return texte.split('\r\n');
};
const rubrique = (l: string[]) => {
  const i = l.findIndex((x) => x.startsWith('PORTES ET FENÊTRES'));
  return i < 0 ? null : l.slice(i, l.indexOf('', i) < 0 ? undefined : l.indexOf('', i));
};
const fr = (v: number) => v.toFixed(2).replace(/\.?0+$/, '').replace('.', ',');

it.each(['studio', 't2', 't3'] as const)('%s : chaque baie, son type, ses cotes, sa pièce', async (cle) => {
  act(() => st().ouvrirLogement(cle));
  const r = rubrique(await tableur())!;
  expect(r.slice(0, 2)).toEqual(['PORTES ET FENÊTRES', 'Type;Largeur (m);Hauteur (m);Pièce']);
  const noms = Object.fromEntries(st().rooms.map((x) => [x.id, x.name ?? '']));
  // Les lignes du PDF, dans le même ordre.
  expect(r.slice(2)).toEqual(carnetDesMenuiseries(st().walls, st().openings, st().rooms, noms).map((l) => [l.type, fr(l.largeur), fr(l.hauteur), l.pieces].join(';')));
  expect(r).toHaveLength(2 + st().openings.length);
  expect(r.join('\n')).toMatch(/Séjour/);
});

it('deux étages : toute la maison, l’étage dit à chaque ligne, d’où qu’on l’envoie', async () => {
  act(() => st().ouvrirLogement('t2'));
  const bas = st();
  const e = (id: string) => `haut-${id}`;
  const n = bas.openings.length;
  act(() => useScanStore.setState({
    walls: [...bas.walls, ...bas.walls.map((w) => ({ ...w, id: e(w.id), niveau: 1 }))],
    openings: [...bas.openings, ...bas.openings.map((o) => ({ ...o, id: e(o.id), niveau: 1, ...(o.parentId ? { parentId: e(o.parentId) } : {}) }))],
    rooms: [...bas.rooms, ...bas.rooms.map((r) => ({ ...r, id: e(r.id), wallIds: r.wallIds?.map(e), niveau: 1 }))],
  }));
  const r = rubrique(await tableur())!;
  expect(r.slice(0, 2)).toEqual(['PORTES ET FENÊTRES — TOUTE LA MAISON', 'Type;Largeur (m);Hauteur (m);Pièce;Étage']);
  const etages = r.slice(2).map((l) => l.split(';')[4]);
  expect(etages).toEqual([...Array(n).fill(nomDuNiveau(0)), ...Array(n).fill(nomDuNiveau(1))]);
  act(() => arbre!.unmount());
  act(() => useScanStore.setState({ niveauCourant: 1 }));
  expect(rubrique(await tableur())).toEqual(r);
});

it('ni porte ni fenêtre : pas de rubrique', async () => {
  act(() => st().ouvrirLogement('studio'));
  act(() => useScanStore.setState({ openings: [] }));
  expect(rubrique(await tableur())).toBeNull();
  const passage = { id: 'p', type: 'opening' as const, a: { x: 1, z: 0 }, b: { x: 2, z: 0 }, height: 2.1, yCenter: 1.05 };
  expect(baiesDuMetre(st().walls, [passage], st().rooms, [0])).toEqual([]);
  expect(buildMetreCsv('Essai', [], null)).not.toMatch(/PORTES/);
});

it('une baie qu’aucune pièce ne borde garde sa ligne, sans pièce', () => {
  const o = { id: 'o', type: 'window' as const, a: { x: 0, z: 0 }, b: { x: 1.2, z: 0 }, height: 1.1, yCenter: 1.5 };
  expect(baiesDuMetre([], [o], [], [0])).toEqual([{ type: 'Fenêtre', largeur: segLength(o), hauteur: 1.1, piece: '' }]);
});
