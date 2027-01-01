/**
 * LE MOT EXACT D'ABORD — demande du patron : « plante » montrait « Chaise pliante » avant
 * les plantes. Le mot exact, puis le début d'un mot, puis le reste ; accents, pluriels et
 * majuscules ne comptent pas ; rien de ce qu'on trouvait ne disparaît.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
}));
import React from 'react';
import { TextInput } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';

let t: TestRenderer.ReactTestRenderer;
function Banc() {
  const [quete, setQuete] = React.useState('');
  return <FurnitureSheet visible quete={quete} onQuete={setQuete} onClose={() => {}} onPick={() => {}} familleConseillee={null} />;
}
beforeEach(async () => {
  jest.useFakeTimers();
  await act(async () => { t = TestRenderer.create(<Banc />); });
});
afterEach(() => { act(() => t.unmount()); jest.useRealTimers(); });
/** Les tuiles, dans l'ordre où on les lit. */
const voir = (mot: string): string[] => {
  act(() => t.root.findAllByType(TextInput).find((n) => /Rechercher/.test(n.props.placeholder))!.props.onChangeText(mot));
  act(() => { jest.advanceTimersByTime(4000); });
  return t.root.findAll((n) => !!n.props.onPick && !!n.props.item?.label && n.parent?.props.item !== n.props.item).map((n) => n.props.item.label as string);
};

it.each([
  ['plante', ['Plante verte', 'Grande plante', 'Plante suspendue', 'Petite plante'], ['Chaise pliante']],
  ['lit', ['Lit simple 90', 'Lit 120'], ['Banquette-lit']],
  ['douche', ['Douche', 'Douche d’angle'], ['Baignoire-douche']],
  ['vélo', ['Vélo', 'Vélo fixe'], ['Chaise en velours']],
  ['bar', ['Tabouret de bar', 'Chaise à barreaux'], ['Îlot coin repas']],
  ['livre', ['Pile de livres'], ['Bibliothèque haute']],
  ['miroir', ['Miroir sur pied', 'Miroir éclairé', 'Miroir'], ['Bureau à tiroirs']],
])('« %s » : le mot exact en tête, l’à-peu-près après', (mot, tete, apres) => {
  const vus = voir(mot);
  expect(vus.slice(0, tete.length)).toEqual(tete);
  for (const a of apres) expect(vus.indexOf(a)).toBeGreaterThan(vus.indexOf(tete[tete.length - 1]));
});

it.each(['plante', 'lit', 'vase', 'fleur', 'livre', 'toilette', 'bureau', 'réfrigérateur', 'étagère', 'canapé', 'tapis', 'armoire', 'rideau'])(
  '« %s » au pluriel, en capitales, sans accent : la même liste, dans le même ordre', (mot) => {
    const un = voir(mot);
    expect(un.length).toBeGreaterThan(0);
    const pluriel = mot.endsWith('s') ? mot : mot.endsWith('eau') ? `${mot}x` : `${mot}s`;
    for (const autre of [pluriel, mot.toUpperCase(), mot.normalize('NFD').replace(/[\u0300-\u036f]/g, ''), ` ${pluriel} `]) expect([autre, voir(autre)]).toEqual([autre, un]);
  });

/** Trente mots de tous les jours, et ce qu'on trouvait déjà : un compte, et un article qu'on attend. */
it.each([
  ['chaise', 12, 'Chaise coque'], ['table', 41, 'Table de chevet'], ['lampe', 3, 'Lampadaire'], ['télé', 8, 'Télévision murale'], ['tv', 8, 'Télévision murale'],
  ['canapé', 12, 'Canapé d’angle'], ['fauteuil', 11, 'Fauteuil relax'], ['meuble', 14, 'Meuble bas 80'], ['évier', 3, 'Évier double'], ['frigo', 4, 'Réfrigérateur'],
  ['four', 2, 'Colonne four'], ['micro-ondes', 1, 'Micro-ondes'], ['lave-linge', 2, 'Lave-linge'], ['lave vaisselle', 2, 'Lave-vaisselle 45'], ['commode', 2, 'Commode'],
  ['chevet', 2, 'Table de chevet'], ['buffet', 1, 'Buffet'], ['rideaux', 6, 'Voilage'], ['baignoire', 4, 'Baignoire îlot'], ['wc', 4, 'WC suspendu'], ['toilettes', 4, 'WC'],
  ['lavabo', 1, 'Lavabo'], ['poubelle', 1, 'Poubelle de tri'], ['voiture', 1, 'Voiture'], ['cuisine', 41, 'Meuble bas 60'], ['chambre', 24, 'Lit 160'],
  ['salle de bain', 24, 'Douche'], ['radiateur', 4, 'Sèche-serviettes'], ['cheminée', 1, 'Cheminée'], ['canapé angle', 1, 'Canapé d’angle'], ['table basse', 5, 'Table basse'],
  ['bébé', 3, 'Chaise haute'], ['armore', 5, 'Armoire 2 portes'], ['bibliotheqe', 1, 'Bibliothèque haute'], ['refrigirateur', 4, 'Petit réfrigérateur'],
] as [string, number, string][])('« %s » : rien d’utile ne disparaît', (mot, combien, attendu) => {
  const vus = voir(mot);
  expect(vus.length).toBeGreaterThanOrEqual(combien);
  expect(vus).toContain(attendu);
  expect(new Set(vus).size).toBe(vus.length);
});

it('la ligature se cherche comme elle s’écrit : « Œuf »', () => {
  expect(voir('Œuf')).toEqual(voir('oeuf'));
  expect(voir('oeuf')).toContain('Fauteuil suspendu');
});
