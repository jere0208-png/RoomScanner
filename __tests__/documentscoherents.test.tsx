/**
 * LE DOSSIER NE SE CONTREDIT PAS — relecture des exports par l'architecte qui
 * les reçoit (29/12/2026) : le schéma d'une maison laissait l'étage dehors, une
 * cloison mesurait deux longueurs, la vue 3D disparaissait de la garde.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import React from 'react';
import { View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { buildMetreCsv, type RoomMetre } from '../src/export/csv';
import { buildScanPdf } from '../src/export/pdf';
import { buyingList } from '../src/geometry/conduits';
import type { CeilingFixture } from '../src/geometry/ceiling';
import { wallFace, type Fixture } from '../src/geometry/electrical';
import { appartementExemple } from '../src/data/exemple';
import { detectRooms, roomParts, splitAtJunctions, wallQuads, longueurCotee, type WallSeg } from '../src/geometry/floorplan';
import { listeDuLogement } from '../src/geometry/listedulogement';
import { planCircuits } from '../src/geometry/nfc15100';
import { ExportScreen } from '../src/screens/ExportScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

const mur = (id: string, ax: number, az: number, bx: number, bz: number, plus: Partial<WallSeg> = {}): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, ...plus,
});
const latin1 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 1) s += String.fromCharCode(b[i]);
  return s;
};
const mots = (page: string) => [...page.matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj/g)].map((m) => m[1]);
const pagesDe = (b: Uint8Array) => latin1(b).split('stream\n').slice(1).filter((p) => p.includes(' Tj'));
const compte = (liste: string[], mot: string) => liste.filter((m) => m === mot).length;

it('le schéma d’une maison porte les départs de tous ses niveaux, numérotés comme la liste du matériel', () => {
  jest.useFakeTimers();
  const rdc = [mur('a1', 0, 0, 6, 0), mur('a2', 6, 0, 6, 5), mur('a3', 6, 5, 0, 5), mur('a4', 0, 5, 0, 0)];
  const haut = [mur('b1', 0, 0, 4, 0), mur('b2', 4, 0, 4, 3), mur('b3', 4, 3, 0, 3), mur('b4', 0, 3, 0, 0)].map((w) => ({ ...w, niveau: 1 }));
  const rooms = [
    { id: 'sejour', name: 'Séjour', wallIds: detectRooms(rdc)[0].wallIds },
    { id: 'chambre', name: 'Chambre', wallIds: detectRooms(haut)[0].wallIds, niveau: 1 },
  ];
  const f = (id: string, kind: Fixture['kind'], wallId: string, along: number): Fixture => ({ id, kind, wallId, along, height: 0.3, side: 1 }) as Fixture;
  const fixtures = [f('t', 'tableau', 'a1', 1), f('p1', 'prise', 'a2', 1), f('p2', 'prise', 'b1', 1), f('i2', 'inter', 'b2', 1)];
  const { liste } = listeDuLogement([...rdc, ...haut], rooms, fixtures, [], []);
  const pdf = require('../src/export/pdf');
  const espion = jest.spyOn(pdf, 'chantierDuDossier');
  useUsage.setState({ modeElec: true });
  let arbre: TestRenderer.ReactTestRenderer;
  act(() => {
    useScanStore.setState({
      screen: 'export', scanName: 'Maison', walls: [...rdc, ...haut], openings: [], objects: [], rooms, fixtures, ceiling: [], photos: [], niveauCourant: 0,
    } as never);
    arbre = TestRenderer.create(<ExportScreen />);
  });
  act(() => {
    for (const v of arbre.root.findAllByType(View)) v.props.onLayout?.({ nativeEvent: { layout: { width: 390, height: 520 } } });
  });
  act(() => { jest.advanceTimersByTime(1200); });
  const opts = espion.mock.calls[espion.mock.calls.length - 1][2] as { schemas: { rows: { id?: string }[]; marks: Map<string, string> } };
  act(() => arbre.unmount());
  jest.useRealTimers();
  expect(opts.schemas.rows).toHaveLength(liste.circuits.length);
  expect(opts.schemas.marks.has('p2')).toBe(true);
  expect(opts.schemas.marks.has('i2')).toBe(true);
});

it('une cloison qui bute en plein mur a la même longueur au plan et de face', () => {
  const nu = { auNu: true, epaisseur: 0.14 } as Partial<WallSeg>;
  const walls = [
    mur('n', 0, 0, 5, 0, nu), mur('e', 5, 0, 5, 4, nu), mur('s', 5, 4, 0, 4, nu), mur('o', 0, 4, 0, 0, nu),
    mur('epi', 2, 0, 2, 1.5, { auNu: true, epaisseur: 0.07 }),
  ];
  const parts = roomParts(walls, detectRooms(walls).map((r, i) => ({ id: `r${i}`, wallIds: r.wallIds })));
  const epi = walls[4];
  for (const cote of [1, -1] as const) {
    expect(wallFace(epi, wallQuads(walls).get('epi')!, cote).len).toBeCloseTo(longueurCotee(walls, epi, parts), 3);
  }
});

const garde = (avecVue: boolean) => {
  // Dix pièces en deux rangées : dix lignes de pièces au contenu.
  const bruts = [mur('n', 0, 0, 20, 0), mur('e', 20, 0, 20, 8), mur('s', 20, 8, 0, 8), mur('o', 0, 8, 0, 0), mur('m', 0, 4, 20, 4)];
  for (const x of [4, 8, 12, 16]) bruts.push(mur(`r${x}`, x, 0, x, 8));
  const walls = splitAtJunctions(bruts);
  const rooms = detectRooms(walls).map((r, i) => ({ id: `r${i}`, wallIds: r.wallIds }));
  const scan = {
    name: 'Grand', walls, openings: [], objects: [], rooms, client: 'Mme Durand', chantier: '3 rue des Lilas', modeElec: true,
    roomNames: Object.fromEntries(rooms.map((r, i) => [r.id, `Chambre ${i + 1}`])),
  };
  return pagesDe(buildScanPdf(scan as never, avecVue, { garde: true, metre: true, elevations: true } as never))[0];
};
it('la vue 3D tient sur la garde d’un grand logement, et l’interrupteur la retire', () => {
  const vue = / re W n/;
  expect(garde(true)).toMatch(vue);
  expect(garde(false)).not.toMatch(vue);
});

it('le plan ne recote pas dedans ce qui se lit déjà dehors', () => {
  const ex = appartementExemple();
  const plan = mots(pagesDe(buildScanPdf({ name: 'Exemple', ...ex, roomNames: Object.fromEntries(ex.rooms.map((r) => [r.id, r.name])) } as never, false, {} as never))[0]);
  expect(compte(plan, '2,53 m')).toBe(1);
  expect(compte(plan, '2,26 m')).toBe(1);
  expect(plan).not.toContain('0,53 m');
});

it('la légende dit le mur noir d’un plan dessiné, et pas un repère absent', () => {
  const walls = splitAtJunctions([
    mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('o', 0, 4, 0, 0), mur('c', 2, 0, 2, 4, { nature: 'cloison' }),
  ]);
  const rooms = detectRooms(walls).map((r, i) => ({ id: `r${i}`, wallIds: r.wallIds }));
  const plan = mots(pagesDe(buildScanPdf({ name: 'Trace', walls, openings: [], objects: [], rooms, roomNames: {} } as never, false, { metre: true } as never))[0]).join('|');
  expect(plan).toContain('Mur, nature non');
  expect(plan).not.toContain('menuiserie');
});

it('la lampe d’un WC commandée du couloir garde le nom du WC', () => {
  const inter = { id: 'i', kind: 'inter', wallId: 'couloir', along: 1, height: 1.1, side: 1 } as Fixture;
  const lampe = { id: 'd', kind: 'dcl', roomId: 'wc', at: { x: 0, z: 0 }, commands: ['i'] } as CeilingFixture;
  const c = planCircuits([inter], () => 'Couloir', () => false, () => 'couloir', [lampe], (id) => ({ wc: 'WC' })[id]);
  expect(c.find((x) => x.nature === 'eclairage')!.rooms).toContain('WC');
});

it('un point DCL se commande une fois, et le tableau n’est pas un mécanisme', () => {
  const t = { id: 't', kind: 'tableau', wallId: 'm', along: 1, height: 1.1, side: 1 } as Fixture;
  const dcl = { id: 'd', kind: 'dcl', roomId: 'r', at: { x: 0, z: 0 }, commands: [] } as CeilingFixture;
  const liste = buyingList([], [t], [dcl]);
  expect(liste.filter((l) => l.label.includes('DCL')).map((l) => l.quantity)).toEqual([1]);
  expect(liste.some((l) => /Tableau électrique|rayon/.test(`${l.label} ${l.spec}`))).toBe(false);
});

it('le total du CSV est la somme de sa colonne', () => {
  const p = (name: string, area: number): RoomMetre => ({ name, area, perimeter: 8, height: 2.5, walls: 4 });
  const csv = buildMetreCsv('Essai', [p('A', 10.004), p('B', 10.004), p('C', 10.004)], null);
  expect(csv).toMatch(/TOTAL;30;/);
});
