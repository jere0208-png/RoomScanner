/**
 * UN STYLE SUR TOUTES LES PIÈCES GARDE LES SOLS D'EAU ET DE DEHORS — hésitation du
 * débutant (01/01/2027) : « Surprise » sur « Toutes » posait du noyer au balcon et
 * dans la salle d'eau. Un parquet ou une moquette s'y arrête ; un carrelage, lui,
 * va partout. Le frère : « Chic » (noyer) sur « Toutes » en faisait autant.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { DecorSheet } from '../src/components/DecorSheet';
import { AMBIANCES } from '../src/geometry/ambiances';
import { useScanStore } from '../src/store/scanStore';
import { SOLS } from '../src/ui/habillage';

const st = () => useScanStore.getState();
const PIECES = [
  { id: 'sejour', name: 'Séjour' }, { id: 'sc', name: 'Séjour-cuisine' }, { id: 'ch', name: 'Chambre' }, { id: 'bu', name: 'Bureau' }, { id: 'en', name: 'Entrée' },
  { id: 'cu', name: 'Cuisine' }, { id: 'se', name: 'Salle d’eau' }, { id: 'sb', name: 'Salle de bains' }, { id: 'wc', name: 'WC' }, { id: 'bd', name: 'Buanderie' },
  { id: 'ba', name: 'Balcon', sol: 'ardoise' }, { id: 'te', name: 'Terrasse', solTeinte: '#AA7755' }, { id: 'ga', name: 'Garage' }, { id: 'mu', name: 'Pièce 3' },
];
/** La pièce dont le nom ne dit rien, et qui a un WC. */
const wc = { id: 'o', category: 'toilet', width: 0.4, depth: 0.6, height: 0.8, roomId: 'mu', transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0.5, 1, 1] };
const MOUILLEES = ['cu', 'se', 'sb', 'wc', 'bd', 'ba', 'te', 'ga', 'mu'];
const SEC = /^(parquet)$/;
const estSec = (cle?: string) => cle === 'moquette' || SEC.test(SOLS.find((s) => s.cle === cle)?.motif ?? '');

let t: TestRenderer.ReactTestRenderer;
const appuyer = (label: string) => act(() => t.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function', { deep: false })[0].props.onPress());
const piece = (id: string) => st().rooms.find((r) => r.id === id)!;
beforeEach(() => {
  act(() => { st().reset(); useScanStore.setState({ screen: 'result', rooms: PIECES.map((p) => ({ floor: null, ...p })) as never, objects: [wc] as never }); });
  act(() => { t = TestRenderer.create(<DecorSheet visible onClose={() => {}} pieceInitiale="sejour" />); });
  appuyer('Style');
  appuyer('Toutes les pièces');
});
afterEach(() => { act(() => t.unmount()); jest.restoreAllMocks(); });

const juger = () => {
  const neuf = piece('sejour').sol;
  for (const p of PIECES.filter((x) => !MOUILLEES.includes(x.id))) expect([p.name, piece(p.id).sol]).toEqual([p.name, neuf]);
  for (const id of MOUILLEES) {
    const avant = PIECES.find((p) => p.id === id)!;
    const r = piece(id);
    if (estSec(neuf)) expect([avant.name, r.sol, r.solTeinte]).toEqual([avant.name, avant.sol, avant.solTeinte]);
    else expect([avant.name, r.sol, r.solTeinte]).toEqual([avant.name, neuf, undefined]);
    // Les murs, eux, suivent toujours.
    expect([avant.name, r.peinture]).toEqual([avant.name, piece('sejour').peinture]);
  }
};

it('« Surprise » : tous les tirages, toutes les pièces', () => {
  const vus = new Set<string | undefined>();
  for (let k = 0; k < 24; k++) {
    act(() => useScanStore.setState({ rooms: PIECES.map((p) => ({ floor: null, ...p })) as never }));
    jest.spyOn(Math, 'random').mockReturnValue((k + 0.5) / 24);
    appuyer('Surprise : un style au hasard');
    vus.add(piece('sejour').sol);
    juger();
  }
  expect([...vus].some(estSec) && ![...vus].every(estSec)).toBe(true);
});

it.each(AMBIANCES.filter((a) => a.palette).map((a) => a.nom))('style %s sur toutes les pièces, et un « Annuler » rend tout', (nom) => {
  const avant = JSON.stringify(st().rooms);
  appuyer(`Style : ${nom}`);
  juger();
  appuyer('Annuler le dernier changement');
  expect(JSON.stringify(st().rooms)).toBe(avant);
});

it('la pièce d’eau qui garde son sol dit quand même son style', () => {
  appuyer('Style : Chic');
  act(() => t.update(<DecorSheet visible={false} onClose={() => {}} pieceInitiale="se" />));
  act(() => t.update(<DecorSheet visible onClose={() => {}} pieceInitiale="se" />));
  appuyer('Style');
  const chic = t.root.findAll((n) => n.props.accessibilityLabel === 'Style : Chic' && !!n.props.onPress)[0];
  expect(chic.props.accessibilityState.selected).toBe(true);
});

it('choisie pour la salle d’eau seule, le style y met bien son sol : c’est demandé', () => {
  act(() => t.unmount());
  act(() => { t = TestRenderer.create(<DecorSheet visible onClose={() => {}} pieceInitiale="se" />); });
  appuyer('Style');
  appuyer('Style : Chic');
  expect(piece('se').sol).toBe('noyer');
});
