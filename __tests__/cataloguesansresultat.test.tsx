/**
 * UNE RECHERCHE SANS RÉSULTAT N'EST PLUS UN CUL-DE-SAC.
 *
 * Tournée des testeurs : on cherche « trampoline » ou « mon canapé » dans le
 * catalogue, et la fenêtre se vide — pas un mot, pas une issue. Le lien du
 * meuble sur mesure, qui répond justement à ce cas, est masqué clavier
 * ouvert, c'est-à-dire pendant qu'on cherche.
 *
 * Et un piège : ouvert depuis la cuisine, le catalogue est déjà filtré sur
 * la famille « Cuisine ». Y chercher un lit donnait le même vide, alors que
 * le lit existe deux puces plus loin.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Dimensions, Keyboard, Text, TextInput } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';

type Ecouteur = (e: { endCoordinates: { screenY: number; height: number } }) => void;

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  jest.restoreAllMocks();
});

/** La fenêtre et sa recherche, tenues comme l'écran les tient. */
function Banc({ depart, famille }: { depart: string; famille: string | null }) {
  const [quete, setQuete] = React.useState(depart);
  const [visible, setVisible] = React.useState(false);
  // Le catalogue s'ouvre toujours sur une recherche vide : la famille de la
  // pièce est alors présélectionnée, PUIS on tape.
  React.useEffect(() => setVisible(true), []);
  return (
    <FurnitureSheet
      visible={visible}
      quete={quete}
      onQuete={setQuete}
      onClose={() => {}}
      onPick={() => {}}
      familleConseillee={famille}
    />
  );
}

function catalogue(cherche: string, { famille = null, clavier = false }: { famille?: string | null; clavier?: boolean } = {}) {
  const ecouteurs = new Map<string, Ecouteur>();
  jest.spyOn(Keyboard, 'addListener').mockImplementation((nom: string, fn: unknown) => {
    ecouteurs.set(nom, fn as Ecouteur);
    return { remove: () => ecouteurs.delete(nom) } as never;
  });
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(<Banc depart="" famille={famille} />);
  });
  arbre = t;
  if (clavier) {
    const bouge = ecouteurs.get('keyboardWillChangeFrame') ?? ecouteurs.get('keyboardDidShow');
    act(() => bouge!({ endCoordinates: { screenY: Dimensions.get('window').height - 340, height: 340 } }));
  }
  taper(t, cherche);
  return t;
}
const taper = (t: TestRenderer.ReactTestRenderer, mot: string) =>
  act(() => t.root.findAllByType(TextInput).find((n) => /Rechercher/.test(n.props.placeholder))!.props.onChangeText(mot));
const vu = (t: TestRenderer.ReactTestRenderer) =>
  t.root
    .findAllByType(Text)
    .map((n) => [].concat(n.props.children ?? '').join(''))
    .join(' | ');
const bouton = (t: TestRenderer.ReactTestRenderer, nom: string) =>
  t.root.findAll((n) => n.props?.accessibilityLabel === nom && typeof n.props?.onPress === 'function')[0];

describe('un mot que le catalogue ne connaît pas', () => {
  it.each(['trampoline', 'mon canapé'])('« %s », clavier ouvert : on le dit, et le sur-mesure s’offre', (mot) => {
    const t = catalogue(mot, { clavier: true });
    expect(vu(t)).toContain('Aucun meuble à ce nom.');
    expect(bouton(t, 'Meuble sur mesure')).toBeDefined();
  });

  it('clavier fermé : la même phrase, le même lien', () => {
    const t = catalogue('trampoline');
    expect(vu(t)).toContain('Aucun meuble à ce nom.');
    expect(bouton(t, 'Meuble sur mesure')).toBeDefined();
  });

  it('le meuble sur mesure reprend le nom cherché', () => {
    const t = catalogue('trampoline ', { clavier: true });
    act(() => bouton(t, 'Meuble sur mesure').props.onPress());
    const nom = t.root.findAllByType(TextInput).find((n) => n.props.accessibilityLabel === 'Nom du meuble')!;
    expect(nom.props.value).toBe('trampoline');
    // L'issue est prise : la phrase rend sa place au bouton « Poser ».
    expect(vu(t)).not.toContain('Aucun meuble à ce nom.');
    expect(vu(t)).toContain('Fermer le meuble sur mesure');
  });

  it('même filtré sur la cuisine : absent partout, on n’envoie pas chercher ailleurs', () => {
    const t = catalogue('trampoline', { famille: 'Cuisine', clavier: true });
    expect(vu(t)).toContain('Aucun meuble à ce nom.');
    expect(bouton(t, 'Chercher partout')).toBeUndefined();
  });
});

describe('un mot qui existe dans une autre famille', () => {
  /*
    La fenêtre rouvre sur la dernière famille : après une lampe, « vase »
    répondait « Rien dans Chambre. » Taper, c'est chercher partout.
  */
  it.each([['Cuisine', 'lit', /Lit /], ['Chambre', 'vase', /[Vv]ase/], ['Salle d’eau', 'canapé', /Canapé/]] as const)(
    'ouvert sur « %s », « %s » se trouve aussitôt',
    (famille, mot, attendu) => {
      const t = catalogue(mot, { famille, clavier: true });
      expect(vu(t)).toMatch(attendu);
      expect(vu(t)).not.toContain('Rien dans');
      expect(bouton(t, 'Famille Tout').props.accessibilityState.selected).toBe(true);
    },
  );

  it('une famille touchée trie les résultats ; le mot changé cherche de nouveau partout', () => {
    const t = catalogue('lit', { famille: 'Cuisine' });
    act(() => bouton(t, 'Famille Cuisine').props.onPress());
    expect(vu(t)).toContain('Rien dans Cuisine.');
    act(() => bouton(t, 'Chercher partout').props.onPress());
    expect(vu(t)).toMatch(/Lit /);
    act(() => bouton(t, 'Famille Cuisine').props.onPress());
    taper(t, 'vase');
    expect(vu(t)).not.toContain('Rien dans');
  });

  it('le mot effacé, on retrouve la famille qu’on feuilletait', () => {
    const t = catalogue('vase', { famille: 'Chambre' });
    taper(t, '');
    expect(bouton(t, 'Famille Chambre').props.accessibilityState.selected).toBe(true);
  });
});

describe('ce qui ne change pas', () => {
  it('des résultats, clavier ouvert : ni phrase ni lien, toute la place aux meubles', () => {
    const t = catalogue('frig', { clavier: true });
    expect(vu(t)).toMatch(/Réfrigérateur/);
    expect(vu(t)).not.toContain('Aucun meuble');
    expect(bouton(t, 'Meuble sur mesure')).toBeUndefined();
  });

  it('ouvrir le sur-mesure sans chercher, ou avec des résultats, laisse le nom vide', () => {
    const t = catalogue('table');
    act(() => bouton(t, 'Meuble sur mesure').props.onPress());
    const nom = t.root.findAllByType(TextInput).find((n) => n.props.accessibilityLabel === 'Nom du meuble')!;
    expect(nom.props.value).toBe('');
  });

  it('on efface le mot : la phrase s’en va', () => {
    const t = catalogue('trampoline');
    taper(t, '');
    expect(vu(t)).not.toContain('Aucun meuble');
  });
});
