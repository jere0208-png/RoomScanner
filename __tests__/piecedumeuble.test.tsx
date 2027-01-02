/**
 * « OÙ POSER ? » NE SE DEMANDE PLUS — accord du patron : « les questions restent
 * des éléments intempestifs et néfastes pour l'expérience utilisateur ». La
 * pièce se devine, dans cet ordre, et chaque règle a son épreuve : la pièce
 * choisie ; celle du dernier meuble posé ; celle qui va avec le meuble ; la plus
 * visible à l'écran. Et la famille du meuble l'emporte sur le dernier posé : un
 * lavabo ne va pas au salon parce que le canapé d'avant y était.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { ActionSheet } from '../src/components/Sheet';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { CATALOG_ITEMS, catalogItem, motDeLaPose, SUR_MESURE } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import { pieceDuMeuble, piecesALEcran, type PiecePossible } from '../src/geometry/pieceDuMeuble';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';
import { Toolbar2D } from '../src/screens/result/ResultToolbar';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { useAstuce } from '../src/ui/astuce';

const rect = (nom: string, x: number, l: number, p = 4): PiecePossible => ({
  roomId: nom,
  nom,
  pts: [{ x, z: 0 }, { x: x + l, z: 0 }, { x: x + l, z: p }, { x, z: p }],
});
const rien = { famille: null, choisie: null, derniere: null, vue: null };
const ou = (pieces: PiecePossible[], o: Partial<Parameters<typeof pieceDuMeuble>[1]>) =>
  pieceDuMeuble(pieces, { ...rien, ...o })?.nom;
/** Un écran de 400 × 800 points, à `echelle` points le mètre, dont le bord gauche est à `x0` mètres. */
const ecran = (echelle: number, x0: number) => ({
  toPx: (p: { x: number; z: number }) => ({ x: (p.x - x0) * echelle, y: p.z * echelle }),
  w: 400,
  h: 800,
});

describe('la règle', () => {
  const T3 = [rect('Salon', 0, 6), rect('Chambre', 6, 4), rect('Salle d’eau', 10, 2)];

  it('la pièce choisie passe devant tout : la famille, le dernier posé, l’écran', () => {
    expect(ou(T3, { choisie: 'Chambre', famille: 'Salle d’eau', derniere: 'Salon', vue: ecran(60, 0) })).toBe('Chambre');
  });

  it('les pièces qu’on a sous les yeux : tout le plan, une seule de près, la plus visible à défaut (vote 54)', () => {
    const vues = (echelle: number, x0: number) => piecesALEcran(T3, ecran(echelle, x0)).map((p) => p.nom);
    expect(vues(30, 0)).toEqual(['Salon', 'Chambre', 'Salle d’eau']);
    expect(vues(95, 6)).toEqual(['Chambre']);
    // De si près qu'aucune n'est vue à moitié : celle qui remplit l'écran.
    expect(vues(400, 2)).toEqual(['Salon']);
    expect(piecesALEcran(T3, null)).toBe(T3);
    // Le plan glissé hors de l'écran ne dit rien.
    expect(vues(30, 500)).toHaveLength(3);
  });

  it('la pièce choisie où il ne tient pas n’est pas proposée : la suite de l’ordre décide', () => {
    expect(ou(T3.slice(0, 2), { choisie: 'Salle d’eau', famille: 'Chambre' })).toBe('Chambre');
  });

  it('le dernier meuble posé retient sa pièce quand rien ne le contredit', () => {
    // Un meuble qui ne dit pas sa pièce : on continue où l'on en est.
    expect(ou(T3, { derniere: 'Chambre' })).toBe('Chambre');
    // Une famille qu'aucune pièce ne porte (« Décoration ») : pareil.
    expect(ou(T3, { famille: 'Décoration', derniere: 'Salle d’eau' })).toBe('Salle d’eau');
  });

  it('un lavabo ne va pas au salon parce que le canapé d’avant y était', () => {
    expect(ou(T3, { famille: 'Salle d’eau', derniere: 'Salon' })).toBe('Salle d’eau');
  });

  it('deux chambres : celle où l’on meublait', () => {
    const deux = [rect('Chambre', 0, 4), rect('Chambre 2', 4, 3), rect('Salon', 7, 6)];
    expect(ou(deux, { famille: 'Chambre', derniere: 'Chambre 2' })).toBe('Chambre 2');
    // Le dernier posé était au salon : une chambre, la plus grande faute d'écran.
    expect(ou(deux, { famille: 'Chambre', derniere: 'Salon' })).toBe('Chambre');
  });

  it('la seule pièce de sa famille, même hors de l’écran', () => {
    expect(ou(T3, { famille: 'Salle d’eau', vue: ecran(100, 0) })).toBe('Salle d’eau');
  });

  it('sans cuisine, le réfrigérateur va au séjour, même si l’on vient de poser un WC', () => {
    expect(ou(T3, { famille: 'Cuisine', derniere: 'Salle d’eau', vue: ecran(100, 9) })).toBe('Salon');
  });

  it('la même règle pour tout meuble dont la pièce n’existe pas', () => {
    const studio = [rect('Salle d’eau', 0, 9), rect('Séjour', 9, 4), rect('Entrée', 13, 2)];
    for (const famille of ['Chambre', 'Bureau', 'Cuisine', 'Enfant', 'Buanderie et garage', 'Sport et animaux', 'Balcon et jardin'])
      expect([famille, ou(studio, { famille, derniere: 'Salle d’eau' })]).toEqual([famille, 'Séjour']);
    expect(ou(T3, { famille: 'Enfant', derniere: 'Salon' })).toBe('Chambre');
  });

  it('sans séjour : la pièce regardée, jamais la salle d’eau', () => {
    const sans = [rect('Salle d’eau', 0, 9), rect('Chambre', 9, 4), rect('Entrée', 13, 2)];
    expect(ou(sans, { famille: 'Cuisine', derniere: 'Salle d’eau', vue: ecran(100, 0) })).toBe('Chambre');
    expect(ou(sans, { famille: 'Cuisine', vue: ecran(100, 13) })).toBe('Entrée');
    // Il n'y a qu'elle : on l'y pose quand même.
    expect(ou(sans.slice(0, 1), { famille: 'Cuisine' })).toBe('Salle d’eau');
  });

  it('un séjour-cuisine est une cuisine pour le réfrigérateur', () => {
    expect(ou([rect('Séjour-cuisine', 0, 4), rect('Chambre', 4, 6)], { famille: 'Cuisine' })).toBe('Séjour-cuisine');
  });

  it('sinon la plus visible à l’écran, pas la plus grande du plan', () => {
    // À cent points le mètre, l'écran montre quatre mètres : de x = 5 à x = 9.
    expect(ou(T3, { vue: ecran(100, 5) })).toBe('Chambre');
    expect(ou(T3, { vue: ecran(100, 0) })).toBe('Salon');
  });

  it('le plan glissé hors de l’écran, ou pas encore mesuré : la plus grande', () => {
    expect(ou(T3, { vue: ecran(100, 500) })).toBe('Salon');
    expect(ou(T3, {})).toBe('Salon');
  });

  it('aucune pièce où il tienne : rien', () => {
    expect(ou([], { choisie: 'Salon', famille: 'Chambre' })).toBeUndefined();
  });
});

const MASCULINS = [
  'Cactus', 'Figuier', 'Monstera', 'Mur', 'Olivier', 'Palmier', 'Secrétaire', 'Store', 'Vase', 'Voilage',
  'Abri', 'Aquarium', 'Arbre', 'Baby-foot', 'Bac', 'Bain', 'Ballon', 'Banc', 'Barbecue', 'Billard', 'Bout', 'Buffet',
  'Bureau', 'Caisson', 'Canapé', 'Chauffe-eau', 'Climatiseur', 'Coffre', 'Congélateur', 'Convertible', 'Dressing',
  'Fauteuil', 'Four', 'Grand', 'Lampadaire', 'Lavabo', 'Lave', 'Lave-linge', 'Lave-mains', 'Lave-vaisselle', 'Lit',
  'Meuble', 'Micro-ondes', 'Miroir', 'Panier', 'Parasol', 'Petit', 'Piano', 'Portant', 'Porte-parapluies',
  'Portemanteau', 'Pouf', 'Poêle', 'Radiateur', 'Réfrigérateur', 'Siège', 'Spa', 'Sèche-linge', 'Sèche-serviettes',
  'Tableau', 'Tabouret', 'Tapis', 'Transat', 'Triptyque', 'Ventilateur', 'Vestiaire', 'Vélo', 'WC', 'Écran',
  'Claustra', 'Paravent', 'Plaid', 'Porte-papier', 'Porte-serviettes', 'Rideau',
  'Cadre', 'Grille-pain', 'Ordinateur', 'Établi', 'Étendoir', 'Évier', 'Îlot',
];

describe('le message de la pose s’accorde', () => {
  const premier = (label: string) => label.split(' ')[0];
  const dits = (fin: string) =>
    [...new Set(CATALOG_ITEMS.filter((i) => motDeLaPose(i) === `${i.label} ${fin}`).map((i) => premier(i.label)))].sort((a, b) => a.localeCompare(b, 'fr'));

  it('« Baignoire posée », « Lits superposés posés »', () => {
    const mot = (label: string) => motDeLaPose(CATALOG_ITEMS.find((i) => i.label === label)!);
    expect(['Lavabo', 'Baignoire', 'Baignoire-douche', 'Étagère flottante', 'Trois tablettes', 'Tables gigognes', 'Tableau', 'Lits superposés', 'Patères', 'Double vasque', 'Grand vase'].map(mot)).toEqual([
      'Lavabo posé', 'Baignoire posée', 'Baignoire-douche posée', 'Étagère flottante posée', 'Trois tablettes posées', 'Tables gigognes posées', 'Tableau posé', 'Lits superposés posés', 'Patères posées', 'Double vasque posée', 'Grand vase posé',
    ]);
  });

  // Un meuble de plus au catalogue, au masculin par défaut : cette liste oblige à se demander son genre.
  it('au masculin, il ne reste que des noms masculins', () => {
    expect(dits('posé')).toEqual([...MASCULINS].sort((a, b) => a.localeCompare(b, 'fr')));
  });

  it('un meuble sur mesure, nommé à la main : « Meuble posé », juste dans tous les cas', () => {
    expect(motDeLaPose({ key: SUR_MESURE, label: 'Caisse' })).toBe('Meuble posé');
  });
});

describe('sur l’écran', () => {
  let t: TestRenderer.ReactTestRenderer;
  beforeAll(() => jest.useFakeTimers());
  afterAll(() => jest.useRealTimers());
  afterEach(() => act(() => t.unmount()));

  /** Des pièces séparées, côte à côte : un nom, une largeur, 4 m de profondeur. */
  const ouvrir = (pieces: [nom: string, largeur: number][]) => {
    let x = 0;
    const walls: WallSeg[] = [];
    const rooms = pieces.map(([name, l], i) => {
      const m = (id: string, a: number, b: number, c: number, d: number) =>
        walls.push({ id: `${id}${i}`, type: 'wall', a: { x: a, z: b }, b: { x: c, z: d }, height: 2.5, yCenter: 1.25, roomId: `r${i}` });
      m('n', x, 0, x + l, 0);
      m('e', x + l, 0, x + l, 4);
      m('s', x + l, 4, x, 4);
      m('o', x, 4, x, 0);
      x += l + 1;
      return { id: `r${i}`, name, wallIds: ['n', 'e', 's', 'o'].map((k) => `${k}${i}`), floor: null };
    });
    act(() => {
      useUsage.setState({ modeElec: false });
      useAstuce.setState({ courante: null, file: [] });
      useScanStore.getState().reset();
      useScanStore.setState({ screen: 'result', scanName: 'T3', walls, openings: [], objects: [], rooms: rooms as never });
    });
    act(() => {
      t = TestRenderer.create(<ResultScreen />);
    });
    act(() => jest.advanceTimersByTime(300));
  };
  const T3: [string, number][] = [['Salon', 6], ['Chambre', 5], ['Salle d’eau', 3]];
  const prendre = (item: object) => act(() => t.root.findByType(FurnitureSheet).props.onPick(item));
  const menu = () => t.root.findAllByType(ActionSheet).map((n) => n.props.data).find((d) => !!d);
  const meubles = () => useScanStore.getState().objects;
  const mot = () => useAstuce.getState().courante;
  const editeur = () => t.root.findByType(FloorplanEditor);

  it('le meuble se pose sans question ; le message dit où, et « Annuler » le reprend', () => {
    ouvrir(T3);
    prendre(catalogItem('lavabo')!);
    expect(menu()).toBeUndefined();
    expect(meubles().map((o) => o.roomId)).toEqual(['r2']);
    expect(mot()!.texte).toBe('Lavabo posé : Salle d’eau');
    expect(mot()!.action!.label).toBe('Annuler');
    act(() => mot()!.action!.faire());
    expect(meubles()).toEqual([]);
    expect(useScanStore.getState().canUndo).toBe(false);
  });

  it('la pièce choisie sur le plan le reçoit, quelle que soit sa famille', () => {
    ouvrir(T3);
    act(() => editeur().props.onSelectRoom('r1'));
    prendre(catalogItem('lavabo')!);
    expect(meubles()[0].roomId).toBe('r1');
    expect(mot()!.texte).toBe('Lavabo posé : Chambre');
  });

  it('un petit objet va dans la pièce où un meuble l’attend, et le message dit lequel ; posé, il ne chevauche rien', () => {
    ouvrir(T3);
    prendre(catalogItem('tableRepas')!);
    act(() => editeur().props.onSelectObject(null));
    prendre(catalogItem('meubleVasque')!);
    act(() => editeur().props.onSelectObject(null));
    // Le dernier posé est dans la salle d'eau : le vase y allait par terre.
    prendre(catalogItem('vaseFleurs')!);
    expect([meubles()[2].roomId, mot()!.texte]).toEqual(['r0', 'Vase de fleurs posé sur la table à manger : Salon']);
    act(() => editeur().props.onSelectRoom('r2'));
    prendre(catalogItem('bougies')!);
    expect([meubles()[3].roomId, mot()!.texte]).toEqual(['r2', 'Bougies posées sur le meuble vasque : Salle d’eau']);
    act(() => jest.advanceTimersByTime(2000));
    // Entre la vasque et le mur, plus bas que son bord : ce n'est pas un défaut du relevé.
    expect([...editeur().props.meublesEnConflit]).toEqual([]);
  });

  it('le plan approché d’une chambre : le vase y reste, même si une table l’attend au salon (vote 54)', () => {
    ouvrir(T3);
    prendre(catalogItem('tableRepas')!);
    act(() => editeur().props.onSelectObject(null));
    // Tout le logement à l'écran, puis la chambre seule : elle va de 7 à 12 m.
    for (const [echelle, x0, piece] of [[25, 0, 'r0'], [75, 6.9, 'r1']] as const) {
      const { toPx, w, h } = ecran(echelle, x0);
      act(() => editeur().props.onViseur({ cadrage: () => ({ toPx }), mesurer: (c: (m: object) => void) => c({ x: 0, y: 0, w, h }) }));
      act(() => t.root.findByType(Toolbar2D).props.onFurniture());
      prendre(catalogItem('vaseFleurs')!);
      expect([echelle, meubles().at(-1)!.roomId]).toEqual([echelle, piece]);
      act(() => editeur().props.onSelectObject(null));
    }
  });

  it('le suivant suit le dernier posé, sauf quand sa famille dit le contraire', () => {
    ouvrir(T3);
    const caisse = { key: SUR_MESURE, label: 'Caisse', category: 'storage', w: 0.5, d: 0.5, h: 0.5 };
    prendre(catalogItem('commode')!);
    act(() => editeur().props.onSelectObject(null));
    prendre(caisse);
    act(() => editeur().props.onSelectObject(null));
    prendre(catalogItem('lavabo')!);
    expect(meubles().map((o) => o.roomId)).toEqual(['r1', 'r1', 'r2']);
  });

  it('le dernier posé repris par « Annuler » ne décide plus de rien', () => {
    ouvrir(T3);
    const caisse = { key: SUR_MESURE, label: 'Caisse', category: 'storage', w: 0.5, d: 0.5, h: 0.5 };
    prendre(catalogItem('commode')!);
    act(() => mot()!.action!.faire());
    prendre(caisse);
    expect(meubles().map((o) => o.roomId)).toEqual(['r0']);
  });

  // Il allait dans une autre : il reste dans la pièce qu'on regarde, ou on dit pourquoi il n'y est pas.
  it('trop grand pour la pièce choisie : il n’est posé nulle part, et on le dit', () => {
    ouvrir([['Salon', 6], ['Chambre', 5], ['WC', 1]]);
    act(() => editeur().props.onSelectRoom('r2'));
    prendre(catalogItem('lit160')!);
    expect(meubles()).toEqual([]);
    expect(mot()!.texte).toBe('WC : trop grand pour cette pièce.');
  });

  it('trop grand partout : rien ne se pose, et la fenêtre dit la place qu’il faudrait', () => {
    ouvrir([['Entrée', 1], ['WC', 1]]);
    prendre(catalogItem('lit160')!);
    expect(meubles()).toEqual([]);
    expect(menu().title).toBe('Lit 160 : trop grand');
    expect(menu().actions.map((a: { label: string }) => a.label)).toEqual(['Revenir au catalogue']);
  });

  it('une pièce sans nom se compte parmi toutes, comme dans « Décorer »', () => {
    ouvrir([['Salon', 3], ['WC', 1], ['', 6]]);
    prendre({ key: SUR_MESURE, label: 'Caisse', category: 'storage', w: 2, d: 2, h: 0.5 });
    expect(mot()!.texte).toBe('Meuble posé : Pièce 3');
  });

  it('une seule pièce : il ne pouvait aller nulle part ailleurs, on ne dit rien', () => {
    ouvrir([['Studio', 6]]);
    prendre(catalogItem('lavabo')!);
    expect(meubles()[0].roomId).toBe('r0');
    expect(mot()).toBeNull();
  });
});
