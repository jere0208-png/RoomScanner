/**
 * « QUEL MEUBLE ? » — relevé du patron : un meuble haut et un meuble bas au même
 * endroit, deux lignes « Rangement », et rien pour savoir lequel. La carte les
 * montre de face, les nomme, allume sur le plan celui qu'on tient, et se pose
 * loin d'eux. Un seul meuble sous le doigt : rien ne change.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));

import React from 'react';
import { Dimensions, StyleSheet, Text, View } from 'react-native';
import type { ObjectData } from 'react-native-room-scan';
import TestRenderer, { act, type ReactTestInstance } from 'react-test-renderer';
import { FloorplanEditor, ObjectDragHandle } from '../src/components/FloorplanEditor';
import { ObjectBar } from '../src/components/ObjectBar';
import { StripBar } from '../src/components/StripBar';
import type { WallSeg } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { finirLeGeste, mettreEnVol } from '../src/store/geste';
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const SOL = -1.2;
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: SOL + 1.25, deuxFaces: true,
});
const meuble = (id: string, category: string, x: number, width: number, depth: number, height: number, base = 0, z = 0.07 + depth / 2): ObjectData =>
  ({ id, category, width, depth, height, roomId: 'r', transform: [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, x, SOL + base + height / 2, z, 1] }) as ObjectData;
const BAS = meuble('bas', 'storage', 2, 1.5, 0.6, 0.9);
const FOUR = meuble('four', 'oven', 2, 0.5, 0.4, 0.3, 0.9);
const HAUT = meuble('haut', 'storage', 2, 1.1, 0.36, 0.72, 1.45);
const FRIGO = meuble('frigo', 'refrigerator', 4.2, 0.6, 0.6, 1.9);

const st = () => useScanStore.getState();
const le = (id: string) => st().objects.find((o) => o.id === id)!;
let t: TestRenderer.ReactTestRenderer;
const ouvrir = (objects: ObjectData[], hauteur = 800) => {
  act(() => {
    st().ouvrirExemple();
    useScanStore.setState({
      walls: [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('w', 0, 4, 0, 0)],
      openings: [], fixtures: [], ceiling: [], objects, niveauCourant: 0,
      rooms: [{ id: 'r', name: 'Cuisine', kind: 'kitchen', center: { x: 2.5, z: 2 } }] as never,
    });
  });
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of t.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: hauteur } } });
  });
};
afterEach(() => {
  act(() => t.unmount());
  mettreEnVol(null);
  finirLeGeste();
});

const plan = () => t.root.findByType(FloorplanEditor);
const G = (id: string) => plan().findAll((n) => n.props.testID === `meuble-${id}` && typeof n.props.transform === 'string')[0];
/** Le centre d'un meuble à l'écran : celui de la poignée qui le tient, lue puis rendue. */
const ou = (id: string) => {
  act(() => plan().props.onSelectObject(id));
  const { x, y } = plan().findByType(ObjectDragHandle).props.center;
  act(() => plan().props.onSelectObject(null));
  return { x, y } as { x: number; y: number };
};
/** La cible d'un meuble sur le plan : elles sont posées du plus grand au plus petit. */
const prise = (id: string) => {
  const rang = [...st().objects].sort((a, b) => b.width * b.depth - a.width * a.depth).findIndex((o) => o.id === id);
  return plan().findAll((n) => /^Meuble /.test(n.props.accessibilityLabel ?? '') && typeof n.props.onPress === 'function', { deep: false })[rang].props;
};
const prendre = (id: string) => act(() => prise(id).onPress());
/** Le vrai appui : le doigt se pose, puis le meuble dessiné sous lui le reçoit. */
const appuyer = (id: string, en = id) => {
  const p = ou(en);
  const hote = plan().findAllByType(View).find((n) => typeof n.props.onTouchStart === 'function')!;
  act(() => hote.props.onTouchStart({ nativeEvent: { locationX: p.x, locationY: p.y, pageX: p.x, pageY: p.y, touches: [{}] } }));
  prendre(id);
};
const carte = (): ReactTestInstance | undefined => t.root.findAll((n) => n.props.testID === 'carte-du-choix')[0];
const lignes = () => carte()!.findAll((n) => n.props.accessibilityRole === 'menuitem' && typeof n.props.onPress === 'function' && typeof n.props.onPressIn === 'function');
const nomsDesLignes = () => [...new Set(lignes().map((n) => n.props.accessibilityLabel))];
const ligne = (nom: string) => lignes().find((n) => n.props.accessibilityLabel === `Choisir ${nom}`)!;
const textes = (n: ReactTestInstance) => n.findAllByType(Text).map((x) => [x.props.children].flat().join(''));
const fiche = () => t.root.findAllByType(StripBar)[0]?.props as React.ComponentProps<typeof StripBar> | undefined;
const faceDe = (id: string) => carte()!.findAll((n) => n.props.testID === `face-${id}` && typeof n.props.onPress === 'function')[0];

it('un seul meuble sous le doigt : sa fiche, sans question, et « Meuble bas » dans une cuisine', () => {
  ouvrir([BAS, HAUT, FRIGO, meuble('seul', 'storage', 2.5, 1, 0.4, 0.8, 0, 3)]);
  appuyer('frigo');
  expect(carte()).toBeUndefined();
  expect(fiche()!.strong).toBe('Réfrigérateur');
  act(() => plan().props.onSelectObject('seul'));
  expect(fiche()!.strong).toBe('Meuble bas');
});

describe('Deux meubles l’un sur l’autre', () => {
  beforeEach(() => ouvrir([BAS, HAUT, FRIGO]));
  it('« Quel meuble ? » : le haut en haut, chacun son nom et où il tient, et plus de rond au doigt', () => {
    appuyer('haut');
    expect(textes(carte()!)[0]).toBe('Quel meuble ?');
    expect(nomsDesLignes()).toEqual(['Choisir Meuble haut', 'Choisir Meuble bas']);
    expect(['Meuble haut', 'Meuble bas'].map((n) => ligne(n).props.accessibilityValue.text)).toEqual(['Accroché au mur', 'Posé au sol']);
    expect(faceDe('haut')).toBeTruthy();
    const ronds = plan().findAllByType(View).filter((n) => {
      const s = StyleSheet.flatten(n.props.style) ?? {};
      return s.width === 18 && s.height === 18 && s.position === 'absolute';
    });
    expect(ronds).toHaveLength(0);
  });
  it('le nom tenu s’allume sur le plan, les autres s’effacent ; relâché ailleurs, tout revient', () => {
    appuyer('haut');
    act(() => ligne('Meuble bas').props.onPressIn());
    expect([G('bas').props.opacity, G('haut').props.opacity, G('frigo').props.opacity]).toEqual([undefined, 0.28, 0.28]);
    act(() => ligne('Meuble bas').props.onPressOut());
    expect([G('bas').props.opacity, G('haut').props.opacity]).toEqual([undefined, undefined]);
    expect(carte()).toBeTruthy();
  });
  it('le nom choisit, le dessin aussi, et la fiche dit le même nom', () => {
    appuyer('haut');
    act(() => ligne('Meuble bas').props.onPress());
    expect(carte()).toBeUndefined();
    expect(fiche()!.strong).toBe('Meuble bas');
    act(() => plan().props.onSelectObject(null));
    appuyer('haut');
    act(() => faceDe('haut').props.onPress());
    expect(fiche()!.strong).toBe('Meuble haut');
  });
  it('autre chose est pris, ou un meuble s’en va : la question ne reste pas sous la fiche', () => {
    act(() => useScanStore.setState({ ceiling: [{ id: 'l', kind: 'dcl', at: { x: 4, z: 3 }, roomId: 'r' }] as never }));
    act(() => t.root.findAll((n) => n.props.accessibilityLabel === 'Édition' && typeof n.props.onPress === 'function')[0].props.onPress());
    for (const prendreAutre of [
      () => plan().props.onSelectCeiling!('l'),
      () => plan().props.onSelectWall('s'),
      () => plan().props.onSelectObject('frigo'),
      () => st().removeObject('haut'),
    ]) {
      act(() => plan().props.onSelectObject(null));
      appuyer('haut');
      expect(carte()).toBeTruthy();
      act(prendreAutre);
      expect(carte()).toBeUndefined();
    }
  });
  it('le meuble choisi passe devant celui qui le cachait', () => {
    act(() => plan().props.onSelectObject('bas'));
    const ordre = plan().findAll((n) => typeof n.type !== 'string' && /^meuble-/.test(n.props.testID ?? '')).map((n) => n.props.testID);
    expect(ordre[ordre.length - 1]).toBe('meuble-bas');
  });
  it('glissé, il n’emporte pas l’autre, et passe dessous sans être écarté', () => {
    act(() => plan().props.onSelectObject('bas'));
    const poignees = plan().findAllByType(ObjectDragHandle);
    expect(poignees.map((n) => n.props.objectId)).toEqual(['bas']);
    const avant = le('haut');
    act(() => {
      st().setObjectCenter('bas', 2.3, le('bas').transform[14], true);
      st().rangerMeuble('bas', 2.3, le('bas').transform[14]);
    });
    expect(le('haut')).toEqual(avant);
    expect(le('bas').transform[12]).toBeCloseTo(2.3, 2);
  });
});

describe('La carte se pose loin de ce qu’on touche', () => {
  const place = () => {
    const s = StyleSheet.flatten(carte()!.props.style);
    return { haut: s.top as number, bas: (s.top as number) + 172 };
  };
  it('touché en haut du plan : sous le plan, sans le couvrir', () => {
    ouvrir([BAS, HAUT, FRIGO], 950);
    const echelle = (ou('frigo').x - ou('bas').x) / 2.2;
    const basDuPlan = ou('haut').y + 3.75 * echelle;
    appuyer('haut');
    expect(place().haut).toBeGreaterThan(basDuPlan);
  });
  it('sans la place dessous : au bord, et jamais sur la pile', () => {
    ouvrir([BAS, HAUT, FRIGO], 640);
    appuyer('haut');
    const pile = ou('bas').y;
    appuyer('haut');
    expect(place().haut).toBeGreaterThan(pile + 20);
  });
  it('touché en bas du plan : au-dessus', () => {
    const [b, h] = [BAS, HAUT].map((o) => ({ ...o, transform: o.transform.map((v, i) => (i === 14 ? 4 - v : v)) })) as ObjectData[];
    ouvrir([b, h, FRIGO]);
    appuyer('haut');
    expect(place().bas).toBeLessThan(ou('haut').y);
  });
});

describe('VoiceOver', () => {
  beforeEach(() => {
    ouvrir([BAS, HAUT, FRIGO]);
    appuyer('haut');
  });
  it('reste dans la carte, et le geste « retour » la ferme', () => {
    const c = t.root.findAll((n) => n.props.testID === 'carte-du-choix' && typeof n.props.onAccessibilityEscape === 'function')[0];
    expect(c.props.accessibilityViewIsModal).toBe(true);
    act(() => c.props.onAccessibilityEscape());
    expect(carte()).toBeUndefined();
  });
  it('sur le plan aussi, les deux ne portent plus le même nom', () => {
    const dit = (id: string) => prise(id).accessibilityLabel;
    expect([dit('haut'), dit('bas'), dit('frigo')]).toEqual(['Meuble haut', 'Meuble bas', 'Meuble Réfrigérateur']);
  });
  it('lit la question et les noms, pas le dessin qui les double', () => {
    expect(carte()!.findAll((n) => n.props.accessibilityRole === 'header').length).toBeGreaterThan(0);
    let n: ReactTestInstance | null = faceDe('haut');
    while (n && n.props.accessibilityElementsHidden !== true) n = n.parent;
    expect(n).toBeTruthy();
  });
});

it('trois empilés : le four entre les deux, le plus haut d’abord', () => {
  ouvrir([FOUR, BAS, HAUT]);
  appuyer('haut');
  expect(nomsDesLignes()).toEqual(['Choisir Meuble haut', 'Choisir Four', 'Choisir Meuble bas']);
});

it('deux vraiment pareils, au même endroit : deux noms, et chacun choisit le sien', () => {
  ouvrir([BAS, { ...BAS, id: 'copie' } as ObjectData]);
  appuyer('copie');
  expect(nomsDesLignes()).toEqual(['Choisir Meuble bas 1', 'Choisir Meuble bas 2']);
  const choisis = ['1', '2'].map((k) => {
    act(() => ligne(`Meuble bas ${k}`).props.onPress());
    const id = plan().props.selectedObjectId;
    act(() => plan().props.onSelectObject(null));
    appuyer('copie');
    return id;
  });
  expect(new Set(choisis).size).toBe(2);
});

it('un meuble devant une fenêtre : « Quel élément ? », la liste d’avant', () => {
  ouvrir([BAS]);
  act(() => useScanStore.setState({ openings: [{ id: 'f', type: 'window', a: { x: 1.5, z: 0 }, b: { x: 2.5, z: 0 }, height: 1, yCenter: SOL + 1.5 }] as never }));
  const p = ou('bas');
  act(() => plan().props.onSelectObject('bas'));
  const { scale } = plan().findByType(ObjectDragHandle).props.mapping;
  act(() => plan().props.onSelectObject(null));
  const hote = plan().findAllByType(View).find((n) => typeof n.props.onTouchStart === 'function')!;
  const viser = (y: number) => {
    act(() => hote.props.onTouchStart({ nativeEvent: { locationX: p.x, locationY: y, pageX: p.x, pageY: y, touches: [{}] } }));
    prendre('bas');
  };
  // Son dos touche le mur de la fenêtre. À cinq points de là, le doigt ne couvre que lui : rien à demander.
  viser(p.y - 0.3 * scale + 5);
  expect(carte()).toBeUndefined();
  act(() => plan().props.onSelectObject(null));
  // Sur leur bord commun, il couvre les deux.
  viser(p.y - 0.3 * scale + 0.5);
  expect(textes(carte()!)[0]).toBe('Quel élément ?');
  expect(carte()!.findAll((n) => /^face-/.test(n.props.testID ?? ''))).toHaveLength(0);
});

describe('Sous « Mesures »', () => {
  const barre = () => t.root.findByType(ObjectBar).props as React.ComponentProps<typeof ObjectBar>;
  const ouvrirLesMesures = (id: string) => {
    act(() => plan().props.onSelectObject(id));
    act(() => fiche()!.actions.find((a) => a.mot === 'Mesures')!.onPress());
  };
  it('« Même largeur que le meuble bas » : un appui, et le bouton s’en va', () => {
    ouvrir([BAS, HAUT, FRIGO]);
    ouvrirLesMesures('haut');
    expect(barre().nom).toBe('Meuble haut');
    expect(barre().onMemeLargeur!.mot).toBe('Même largeur que le meuble bas');
    act(() => barre().onMemeLargeur!.faire());
    expect(le('haut').width).toBe(1.5);
    expect(barre().onMemeLargeur).toBeUndefined();
  });
  it('un meuble seul, ou verrouillé : pas de bouton', () => {
    ouvrir([BAS, { ...HAUT, verrou: true } as ObjectData, FRIGO]);
    ouvrirLesMesures('frigo');
    expect(barre().onMemeLargeur).toBeUndefined();
  });
  it('la phrase se lit en entier, sur deux lignes : « faites glisser une table de che… »', () => {
    const avant = Dimensions.get('window');
    act(() => Dimensions.set({ window: { ...avant, fontScale: 1 } }));
    ouvrir([BAS, FOUR, HAUT]);
    ouvrirLesMesures('four');
    act(() => barre().onHeight!(0.9));
    const dite = t.root.findAll((n) => n.props.children === barre().retenu && 'numberOfLines' in n.props)[0].props.numberOfLines;
    act(() => Dimensions.set({ window: avant }));
    expect(dite).toBe(2);
  });
  it('une mesure retenue par un voisin dit laquelle passe et quoi faire ; la suivante, qui tient, l’efface', () => {
    ouvrir([BAS, FOUR, HAUT]);
    ouvrirLesMesures('four');
    act(() => barre().onHeight!(0.9));
    expect(le('four').height).toBeCloseTo(0.55, 2);
    expect(barre().retenu).toBe('0,55 m au plus : remontez le meuble haut.');
    act(() => barre().onHeight!(0.4));
    expect(le('four').height).toBeCloseTo(0.4, 2);
    expect(barre().retenu).toBeUndefined();
  });
});
