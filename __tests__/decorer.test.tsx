/**
 * DÉCORER — les murs, le sol et les meubles d'une pièce, depuis la maquette.
 *
 * Relevé du patron : « je ne vois pas la possibilité de changer la couleur
 * des meubles ou du sol ».
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ScrollView, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { DecorSheet } from '../src/components/DecorSheet';
import { Iso3DView } from '../src/components/Iso3DView';
import { useScanStore } from '../src/store/scanStore';
import { hexDeTeinte } from '../src/ui/habillage';

const lire = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');
const objet = (id: string, roomId: string, modele: string, category: string) => ({
  id,
  category,
  modele,
  width: 1,
  depth: 1,
  height: 1,
  roomId,
  transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0.5, 1, 1],
});

beforeEach(() => {
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({
      screen: 'result',
      rooms: [
        { id: 'r1', name: 'Séjour', floor: null },
        { id: 'r2', name: 'Chambre', floor: null },
      ] as never,
      objects: [
        objet('o1', 'r1', 'canape2', 'sofa'),
        objet('o2', 'r1', 'chaise', 'chair'),
        objet('o3', 'r1', 'chaise', 'chair'),
        objet('o4', 'r2', 'lit140', 'bed'),
      ] as never,
    });
  });
});

const monter = (piece: string | null = 'r1') => {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(<DecorSheet visible onClose={jest.fn()} pieceInitiale={piece} />);
  });
  return t;
};
const appuyer = (t: TestRenderer.ReactTestRenderer, label: string) => {
  const b = t.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function', { deep: false })[0];
  expect([label, !!b]).toEqual([label, true]);
  act(() => b.props.onPress());
};
const textes = (t: TestRenderer.ReactTestRenderer) =>
  t.root.findAllByType(Text).map((n) => [].concat(n.props.children ?? []).join(''));

describe('la feuille « Décorer »', () => {
  it('peint les murs, pose le sol, teinte un meuble — aussitôt', () => {
    const t = monter();
    appuyer(t, 'Murs : Vert sauge');
    // Un onglet par chose à décorer : le sol, puis les meubles.
    appuyer(t, 'Sol');
    appuyer(t, 'Sol : Noyer');
    appuyer(t, 'Meubles');
    appuyer(t, 'Canapé 2 places');
    appuyer(t, 'Canapé 2 places : Bleu nuit');
    const r1 = useScanStore.getState().rooms.find((r) => r.id === 'r1')!;
    expect(r1.peinture).toBe('sauge');
    expect(r1.sol).toBe('noyer');
    expect(useScanStore.getState().objects.find((o) => o.id === 'o1')!.teinte).toBe(hexDeTeinte('bleuNuit'));
    // « D'origine » rend la couleur du meuble.
    appuyer(t, 'Canapé 2 places : D’origine');
    expect(useScanStore.getState().objects.find((o) => o.id === 'o1')!.teinte).toBeUndefined();
    act(() => t.unmount());
  });

  it('deux meubles du même nom se distinguent, et l’on passe d’une pièce à l’autre', () => {
    const t = monter();
    appuyer(t, 'Meubles');
    // Le numéro est une pastille à part ; le nom entier reste dit à VoiceOver.
    const libelles = () => t.root.findAll((n) => typeof n.props.accessibilityLabel === 'string' && n.props.onPress).map((n) => n.props.accessibilityLabel);
    expect(libelles()).toEqual(expect.arrayContaining(['Chaise 1', 'Chaise 2']));
    expect(textes(t)).toEqual(expect.arrayContaining(['1', '2', 'Chaise']));
    appuyer(t, 'Chambre');
    // Une autre pièce repart des murs : on rouvre ses meubles.
    appuyer(t, 'Meubles');
    expect(libelles()).toContain('Lit double 140');
    expect(libelles()).not.toContain('Chaise 1');
    act(() => t.unmount());
  });
});

/*
  RELEVÉ DU PATRON : « le scroll des éléments est trop capricieux », « les
  murs avant sont gênants, modèle trop petit ».
*/
describe('décorer sans se battre avec l’écran', () => {
  it('la maquette est en écorché, et cadrée plus serré', () => {
    const t = monter();
    const vue = t.root.findAllByType(Iso3DView)[0];
    expect(vue.props.cutaway).toBe(true);
    // Serrée, sans que le coin avant sorte de l'image quand la pièce tourne en perspective.
    expect(vue.props.value.zoom).toBeGreaterThan(1.1);
    expect(vue.props.value.zoom).toBeLessThan(1.2);
    act(() => t.unmount());
  });

  it('un doigt dans la liste arrête la maquette, qui repart ensuite', () => {
    jest.useFakeTimers();
    const t = monter();
    // Sur « Murs », elle ne tourne pas (vote 64).
    appuyer(t, 'Sol');
    const theta = () => t.root.findAllByType(Iso3DView)[0].props.value.theta;
    const liste = t.root.findAllByType(ScrollView).find((n) => typeof n.props.onScrollBeginDrag === 'function')!;
    act(() => liste.props.onTouchStart());
    const arretee = theta();
    act(() => jest.advanceTimersByTime(1500));
    expect(theta()).toBe(arretee);
    act(() => jest.advanceTimersByTime(2000));
    expect(theta()).not.toBe(arretee);
    act(() => t.unmount());
    jest.useRealTimers();
  });

  it('sur « Murs », la pièce s’arrête en douceur, et reprend au même angle ailleurs (vote 64)', () => {
    jest.useFakeTimers();
    const t = monter();
    const theta = () => t.root.findAllByType(Iso3DView)[0].props.value.theta;
    const passer = (ms: number) => act(() => jest.advanceTimersByTime(ms));
    const tour = (ms: number) => {
      const avant = theta();
      passer(ms);
      return (theta() - avant + 360) % 360;
    };
    // On arrive sur « Murs » : on peut viser tout de suite.
    passer(3000);
    expect(tour(2000)).toBe(0);
    const la = theta();
    appuyer(t, 'Sol');
    expect(theta()).toBe(la);
    const elan = tour(200);
    passer(3000);
    const plein = tour(200);
    expect(plein).toBeGreaterThan(3);
    // Elle repart sans à-coup.
    expect(elan).toBeLessThan(plein);
    appuyer(t, 'Murs');
    const un = tour(200);
    const deux = tour(200);
    expect(un).toBeGreaterThan(deux);
    expect(deux).toBeGreaterThan(0);
    passer(600);
    expect(tour(5000)).toBe(0);
    act(() => t.unmount());
    jest.useRealTimers();
  });

  it('chaque onglet dit sa teinte, et les meubles se choisissent un par un', () => {
    const t = monter();
    for (const o of ['Murs', 'Sol', 'Meubles']) {
      expect(t.root.findAll((n) => n.props.accessibilityLabel === o && n.props.accessibilityRole === 'tab').length).toBeGreaterThan(0);
    }
    appuyer(t, 'Meubles');
    // Un seul nuancier à la fois : celui du meuble choisi.
    appuyer(t, 'Chaise 2');
    expect(t.root.findAll((n) => n.props.accessibilityLabel === 'Chaise 2 : Bleu nuit').length).toBeGreaterThan(0);
    expect(t.root.findAll((n) => n.props.accessibilityLabel === 'Chaise 1 : Bleu nuit')).toHaveLength(0);
    act(() => t.unmount());
  });
});

describe('le geste se trouve', () => {
  /*
    MIS À JOUR — revue des « découvreurs » : « Décorer » est sur la barre du
    bas, en 2D comme en 3D, à la même place (`actionsDeLaBarre`). Le menu du
    plan le répétait : il ne le porte plus — une fois chacun.
  */
  it('« Décorer » sur la barre, dans les deux vues — et plus en double au menu du plan', () => {
    const barre = lire('src/screens/result/ResultToolbar.tsx');
    expect(barre).toMatch(/key="decorer"\s+icon="rouleau"\s+label="Décorer"/);
    const ecran = lire('src/screens/ResultScreen.tsx');
    expect(ecran).toContain('onDecorer={() => setDecorant(true)}');
    expect(ecran).not.toContain("label: 'Décorer',");
    expect(ecran).toContain('<DecorSheet');
  });
});

/*
  LA REFONTE — relevé du patron, capture à l'appui : les puces des pièces
  passaient sous les onglets ; « trop compliqué pour choisir… plus ludique et
  moderne ».
*/
describe('décorer, la refonte : ambiances, surprise, annuler', () => {
  const piece = (id: string) => useScanStore.getState().rooms.find((r) => r.id === id)!;

  it('une ambiance pose les murs et le sol ensemble, sur la pièce seule', () => {
    const t = monter();
    appuyer(t, 'Style');
    appuyer(t, 'Style : Nature');
    expect([piece('r1').peinture, piece('r1').sol]).toEqual(['sauge', 'chene']);
    expect(piece('r2').peinture).toBeUndefined();
    // La tuile et l'aperçu disent l'ambiance prise.
    expect(textes(t)).toContain('Nature');
    // « D'origine » rend la pièce telle que relevée.
    appuyer(t, 'Style : D’origine');
    expect([piece('r1').peinture ?? null, piece('r1').sol ?? null]).toEqual([null, null]);
    act(() => t.unmount());
  });

  it('« Toutes » applique l’ambiance à chaque pièce', () => {
    const t = monter();
    appuyer(t, 'Style');
    appuyer(t, 'Toutes les pièces');
    appuyer(t, 'Style : Chic');
    expect([piece('r1').peinture, piece('r2').peinture, piece('r2').sol]).toEqual(['anthracite', 'anthracite', 'noyer']);
    act(() => t.unmount());
  });

  it('la surprise change les murs et le sol ; « Annuler » revient en arrière', () => {
    const t = monter();
    appuyer(t, 'Style');
    appuyer(t, 'Surprise : un style au hasard');
    const apres = piece('r1');
    expect(apres.peinture).toBeTruthy();
    expect(apres.sol).toBeTruthy();
    expect(apres.sol).not.toBe('auto');
    // UN appui défait toute l'ambiance : les murs ET le sol.
    appuyer(t, 'Annuler le dernier changement');
    expect([piece('r1').peinture ?? null, piece('r1').sol ?? null]).toEqual([null, null]);
    act(() => t.unmount());
  });

  it('la surprise ne met jamais de moquette dans une pièce d’eau ou de cuisine', () => {
    /** Tous les sols que le hasard peut donner à cette pièce. */
    const tires = (name: string, category?: string, toutes = false, kind?: string) => {
      const vus = new Set<string>();
      useScanStore.setState({
        rooms: [{ id: 'r1', name, kind, floor: null }, { id: 'r2', name: 'WC', floor: null }] as never,
        objects: (category ? [objet('o1', 'r1', undefined as never, category)] : []) as never,
      });
      const t = monter();
      appuyer(t, 'Style');
      if (toutes) appuyer(t, 'Toutes les pièces');
      for (let k = 0; k < 24; k++) {
        const hasard = jest.spyOn(Math, 'random').mockReturnValue((k + 0.5) / 24);
        act(() => useScanStore.setState({ rooms: useScanStore.getState().rooms.map((r) => ({ ...r, sol: undefined, peinture: undefined })) }));
        appuyer(t, 'Surprise : un style au hasard');
        vus.add(piece('r1').sol!);
        hasard.mockRestore();
      }
      act(() => t.unmount());
      return vus;
    };
    for (const n of ['Cuisine', 'Séjour-cuisine', 'Salle d’eau', 'Salle de bains', 'WC', 'Buanderie', 'Balcon', 'Garage']) {
      expect([n, tires(n).has('moquette'), tires(n).size]).toEqual([n, false, 7]);
    }
    // Le nom se tait, les meubles parlent ; ou le scan l'a vue ouverte sur la cuisine.
    for (const c of ['stove', 'sink', 'bathtub', 'toilet', 'washer']) expect([c, tires('Séjour', c).has('moquette')]).toEqual([c, false]);
    expect(tires('', undefined, false, 'bathroom').has('moquette')).toBe(false);
    expect(tires('Séjour', undefined, false, 'sejourCuisine').has('moquette')).toBe(false);
    // Partout à la fois : les toilettes aussi.
    expect(tires('Chambre', undefined, true).has('moquette')).toBe(false);
    // Une chambre, un salon la gardent.
    for (const n of ['Chambre', 'Salon', 'Bureau', 'Couloir']) expect([n, tires(n, 'sofa').has('moquette')]).toEqual([n, true]);
  });

  it('chaque pièce montre ses deux couleurs, et les bandes ne se compressent plus', () => {
    const src = lire('src/components/DecorSheet.tsx');
    expect(src).toMatch(/pucesBande: \{ flexGrow: 0, flexShrink: 0, height: 48/);
    expect(src).toMatch(/tuiles: \{[^}]*flexShrink: 0/);
  });
});
