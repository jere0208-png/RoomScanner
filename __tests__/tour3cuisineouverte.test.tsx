/**
 * LA CUISINE OUVERTE D'UN « SALON » A SES CIRCUITS — tour 3, électricien (E1).
 *
 * Nommée « Séjour-cuisine », la pièce avait son circuit de prises de cuisine ;
 * renommée « Salon », la même, avec la même plaque et le même évier, envoyait
 * les prises de sa crédence sur le circuit des chambres.
 *
 * Le plan, le PDF, la liste, le CSV et le tableau forment chacun leurs circuits :
 * corrigé d'un côté seulement, « C5 » n'aurait plus désigné le même départ d'un
 * document à l'autre. On les compare donc tous, sortis des vrais écrans.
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
import { appartementExemple } from '../src/data/exemple';
import * as pdf from '../src/export/pdf';
import * as elecplan from '../src/geometry/elecplan';
import { roomParts } from '../src/geometry/floorplan';
import * as nfc from '../src/geometry/nfc15100';
import type { Circuit, MaterialList } from '../src/geometry/nfc15100';
import * as schema from '../src/geometry/schema';
import { circuitsDuLogement } from '../src/geometry/tableauFini';
import { ExportScreen } from '../src/screens/ExportScreen';
import { ResultScreen } from '../src/screens/ResultScreen';
import { ExportSheet } from '../src/screens/result/ExportSheet';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';
import { useTableauDeReference } from '../src/store/tableauDeReference';
import { useUsage } from '../src/store/usage';

const exemple = appartementExemple();
type Plan = typeof exemple;
/** L'exemple, sa cuisine ouverte nommée « Salon » : les meubles seuls disent la cuisine. */
const enSalon = (p: Plan): Plan => ({
  ...p,
  rooms: p.rooms.map((r) => (r.kind === 'sejourCuisine' ? { ...r, name: 'Salon', kind: 'living' as const } : r)),
});
const SALON = enSalon(exemple);
const sansCuisine: Plan = { ...SALON, objects: SALON.objects.filter((o) => !/stove|cooktop|oven|sink|counter/i.test(o.category)) };
const e = (id: string) => `haut-${id}`;
const etage = (p: Plan): Plan => ({
  ...p,
  walls: [...p.walls, ...p.walls.map((w) => ({ ...w, id: e(w.id), niveau: 1 }))],
  openings: [...p.openings, ...p.openings.map((o) => ({ ...o, id: e(o.id), niveau: 1 }))],
  rooms: [...p.rooms, ...p.rooms.map((r) => ({ ...r, id: e(r.id), wallIds: r.wallIds?.map(e), niveau: 1 }))],
  objects: [...p.objects, ...p.objects.map((o) => ({ ...o, id: e(o.id), roomId: o.roomId && e(o.roomId) }))],
  fixtures: [...p.fixtures, ...p.fixtures.filter((f) => f.kind !== 'tableau').map((f) => ({ ...f, id: e(f.id), wallId: e(f.wallId), commands: f.commands?.map(e) }))],
  ceiling: [...p.ceiling, ...p.ceiling.map((c) => ({ ...c, id: e(c.id), roomId: e(c.roomId), commands: c.commands?.map(e) }))],
});

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

/** Ce qu'un circuit est, sans son métré ni le nom de ses pièces. */
const depart = (c: Circuit) => ({ id: c.id, label: c.label.split(' — ')[0], appareils: [...c.fixtureIds, ...(c.ceilingIds ?? [])] });

/** Les circuits de chaque document, tels que les vrais écrans les fabriquent. */
async function partout(plan: Plan, niveauCourant = 0) {
  const repere = jest.spyOn(schema, 'pointMarks');
  const trace = jest.spyOn(elecplan, 'planRoutes');
  const materiel = jest.spyOn(pdf, 'buildMaterialPdf');
  const dossier = jest.spyOn(pdf, 'chantierDuDossier');
  const texte = jest.spyOn(RoomScan, 'shareText').mockResolvedValue(undefined as never);
  jest.spyOn(RoomScan, 'sharePDF').mockResolvedValue(undefined as never);
  const cables = () => [...(trace.mock.results[trace.mock.results.length - 1].value?.metre.keys() ?? [])];
  let reference: ReturnType<typeof useTableauDeReference> | undefined;
  const Tableau = () => {
    reference = useTableauDeReference();
    return null;
  };
  let arbre!: TestRenderer.ReactTestRenderer;
  act(() => {
    useUsage.setState({ modeElec: true });
    useAccountStore.setState({ exportOuvert: () => true });
    useScanStore.setState({ screen: 'result', scanName: 'Essai', ...plan, existant: null, photos: [], north: 0, niveauCourant } as never);
    arbre = TestRenderer.create(<><ResultScreen /><Tableau /></>);
  });
  act(() => jest.advanceTimersByTime(500));
  const surLePlan = repere.mock.calls[repere.mock.calls.length - 1][0] as Circuit[];
  const cablesDuPlan = cables();
  for (const document of ['onMaterial', 'onCsv']) {
    act(() => arbre.root.findByType(ExportSheet).props[document]());
    await act(async () => arbre.root.findByType(ExportSheet).props.onDismiss());
  }
  const liste = (materiel.mock.calls[0] as unknown as [string, MaterialList])[1];
  const csv = String(texte.mock.calls[texte.mock.calls.length - 1][0]);
  act(() => arbre.unmount());
  act(() => {
    useScanStore.setState({ screen: 'export' } as never);
    arbre = TestRenderer.create(<ExportScreen />);
  });
  act(() => {
    for (const v of arbre.root.findAllByType(View)) v.props.onLayout?.({ nativeEvent: { layout: { width: 390, height: 520 } } });
  });
  act(() => jest.advanceTimersByTime(1200));
  const marksPdf = (dossier.mock.calls[dossier.mock.calls.length - 1][2] as unknown as { schemas: { marks: Map<string, string> } }).schemas.marks;
  const cablesDuPdf = cables();
  act(() => arbre.unmount());
  jest.restoreAllMocks();
  return { surLePlan, liste, csv, marksPdf, cablesDuPlan, cablesDuPdf, tableau: reference!.tableau! };
}

/** Tous les documents portent les mêmes circuits, sous les mêmes repères. */
function memesReperes(d: Awaited<ReturnType<typeof partout>>) {
  const plan = d.surLePlan.map(depart);
  expect(d.liste.circuits.map(depart)).toEqual(plan);
  expect([...d.marksPdf].sort()).toEqual([...schema.pointMarks(d.surLePlan)].sort());
  // Au CSV : une ligne par circuit, dans le même ordre.
  const lignes = d.csv.replace(/^\uFEFF/, '').split('\r\n\r\n').find((b) => b.startsWith('CIRCUITS'))!.split('\r\n').slice(2);
  d.surLePlan.forEach((c, i) => expect(lignes[i]).toContain(c.label));
  // Le métré d'un circuit va sur son numéro, à l'écran comme au dossier.
  for (const cables of [d.cablesDuPlan, d.cablesDuPdf]) for (const id of cables) expect(plan.map((c) => c.id)).toContain(id);
  // Au tableau : un disjoncteur par circuit protégé, dont ceux de la cuisine.
  const proteges = d.surLePlan.filter((c) => c.breaker !== null);
  const poses = d.tableau.departs.filter((x) => x.organe === 'disjoncteur');
  expect(poses).toHaveLength(proteges.length);
  expect(poses.filter((x) => x.usage === 'Prises cuisine')).toHaveLength(proteges.filter((c) => /^Prises cuisine/.test(c.label)).length);
}
const cuisines = (l: Circuit[]) => l.filter((c) => /^Prises cuisine/.test(c.label)).length;

describe('un « Salon » équipé d’une cuisine', () => {
  it('a les circuits d’un « Séjour-cuisine », sous les mêmes repères partout', async () => {
    const salon = await partout(SALON);
    const temoin = await partout(exemple);
    expect(cuisines(temoin.surLePlan)).toBeGreaterThan(0);
    expect(salon.surLePlan.map(depart)).toEqual(temoin.surLePlan.map(depart));
    memesReperes(salon);
    // Un seul niveau : le dossier et l'écran tracent le même logement.
    expect(salon.cablesDuPlan.length).toBeGreaterThan(0);
    expect(salon.cablesDuPdf).toEqual(salon.cablesDuPlan);
    memesReperes(temoin);
  });

  it('à l’étage aussi : la maison entière garde un seul jeu de repères', async () => {
    const haut = await partout(etage(SALON), 1);
    const temoin = await partout(etage(exemple), 0);
    expect(haut.surLePlan.map(depart)).toEqual(temoin.surLePlan.map(depart));
    memesReperes(haut);
  });

  it('la liste ne réclame rien de plus que le contrôle : la marque ne sert qu’aux circuits', async () => {
    // Un four seul dans le salon : la plaque et l'évier décident au contrôle, pas lui.
    const plaque = SALON.objects.find((o) => /stove|cooktop/.test(o.category))!;
    const four: Plan = { ...sansCuisine, objects: [...sansCuisine.objects, { ...plaque, id: 'four', category: 'oven', height: 0.9 }] };
    const { liste, surLePlan } = await partout(four);
    expect(cuisines(surLePlan)).toBeGreaterThan(0);
    const { liste: avant } = await partout(sansCuisine);
    expect(liste.issues.map((i) => i.message).filter((m) => /plan de travail|spécialisé|cuisson/.test(m)))
      .toEqual(avant.issues.map((i) => i.message).filter((m) => /plan de travail|spécialisé|cuisson/.test(m)));
  });
});

describe('un logement sans cuisine ouverte', () => {
  it('garde ses circuits, et les mêmes repères partout', async () => {
    const d = await partout(sansCuisine);
    expect(cuisines(d.surLePlan)).toBe(0);
    memesReperes(d);
  });

  it('ses pièces ne sont pas refaites : rien ne se recalcule', () => {
    const parts = roomParts(sansCuisine.walls, sansCuisine.rooms);
    expect(nfc.marquerCuisines(sansCuisine.rooms, parts, sansCuisine.objects)).toBe(sansCuisine.rooms);
    // Un micro-ondes sur un buffet ne fait pas une cuisine.
    const plaque = SALON.objects.find((o) => /stove|cooktop/.test(o.category))!;
    const micro = { ...plaque, id: 'micro', category: 'oven', height: 0.3 };
    expect(nfc.marquerCuisines(sansCuisine.rooms, parts, [micro])).toBe(sansCuisine.rooms);
    expect(nfc.marquerCuisines(SALON.rooms, parts, SALON.objects)).not.toBe(SALON.rooms);
  });
});

it('un tableau déjà constitué ne bouge pas : il ne tient à aucun numéro de circuit', () => {
  const s = useScanStore;
  act(() => s.setState({ ...SALON, existant: null } as never));
  // Constitué avant la correction : sans les meubles, les prises du salon étaient aux chambres.
  const { tableauDeReference } = require('../src/geometry/tableauFini');
  const avant = circuitsDuLogement(SALON.walls, SALON.rooms, SALON.fixtures, SALON.ceiling);
  act(() => s.getState().constituerLeTableau(tableauDeReference(null, avant, 60)));
  const fige = s.getState().existant!;
  let vu: unknown;
  const Tableau = () => {
    vu = useTableauDeReference().tableau;
    return null;
  };
  let arbre!: TestRenderer.ReactTestRenderer;
  act(() => { arbre = TestRenderer.create(<Tableau />); });
  expect(vu).toBe(fige);
  // Aucun organe ne garde l'identifiant de son circuit : il n'y a pas de lien à perdre.
  expect(JSON.stringify(fige)).not.toMatch(/plan-c\d|"c\d+"/);
  act(() => arbre.unmount());
});
