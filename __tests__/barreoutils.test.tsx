/**
 * LA RANGÉE D'OUTILS : CE QUI EST ALLUMÉ, ET CE QUE LE PEIGNE ANNONCE.
 *
 * Trois relevés du patron sur la même bande d'écran (le deuxième, le peigne,
 * a depuis été retiré — voir plus bas) :
 *
 *   1. « Sur la vue 3D de base au scan, on coche les boutons pour afficher
 *      les meubles et les murs seulement, le reste reste décoché. » Un
 *      modèle qui s'ouvre avec tout allumé — surfaces teintées, plafond,
 *      repères, cotes — ne montre plus le bâti qu'on vient regarder ;
 *   2. « La ligne du Afficher ne va pas jusqu'au dernier bouton… et même sur
 *      la colonne de droite quand c'est des éléments à afficher/cacher »,
 *      puis, la capture suivante à l'appui : « la barre s'arrête au dernier
 *      calque de la LIGNE, puis monte en équerre vers les boutons de la
 *      colonne qui sont des calques ». Le peigne s'est arrêté au dernier
 *      outil de la ligne (le trop-plein de droite restait dehors, annoté
 *      par rien), puis a couru jusqu'à la pile (et sa descente est tombée
 *      sur « Édition », qui n'affiche rien) : il monte désormais ;
 *   3. « Le bouton Enregistrer doit être au-dessus du bouton Nord et de tout
 *      autre bouton de la colonne, lorsqu'il est affiché. » Il vivait avec
 *      les commandes, en bas de la colonne, sous le trop-plein de calques :
 *      le geste le plus important de l'écran était le plus bas.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ResultScreen } from '../src/screens/ResultScreen';
import { ECART_DOCK, H_DOCK } from '../src/components/ToolPill';
import { H_VERRE } from '../src/components/Verre';
import { useUsage } from '../src/store/usage';
import { useScanStore } from '../src/store/scanStore';
import { light } from '../src/theme';
import {
  SNAPSHOT_FIXTURES,
  SNAPSHOT_OBJECTS,
  SNAPSHOT_OPENINGS,
  SNAPSHOT_ROOMS,
  SNAPSHOT_WALLS,
} from '../src/export/snapshotFixture';
import { Presse } from '../src/components/Presse';

/** Un bouton de l'app : `TouchableOpacity`, ou `Presse` (pastilles, ronds d'en-tête). */
const estUneTouche = (n: { type: unknown }) => n.type === TouchableOpacity || n.type === Presse;

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  useUsage.setState({ modeElec: false });
});

function monter(dirty = false) {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({
      screen: 'result',
      scanName: 'Chantier',
      walls: SNAPSHOT_WALLS,
      openings: SNAPSHOT_OPENINGS,
      objects: SNAPSHOT_OBJECTS,
      rooms: SNAPSHOT_ROOMS.map((r, i) => ({
        id: r.id,
        name: `Pièce ${i + 1}`,
        floor: null,
      })),
      fixtures: SNAPSHOT_FIXTURES,
      ceiling: [],
      photos: [],
      dirty,
    });
    // « Enregistrer » ne reste que là où lui seul enregistre : la retouche d'un plan client, en électricité.
    useUsage.setState({ modeElec: dirty });
    if (dirty) {
      useScanStore.getState().commitCurrent();
      useScanStore.setState({ dirty: true });
    }
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of t.root.findAllByType(View)) {
      if (typeof n.props.onLayout === 'function') {
        n.props.onLayout({ nativeEvent: { layout: { width: 390, height: 520 } } });
      }
    }
  });
  act(() => jest.advanceTimersByTime(400));
  arbre = t;
  return t;
}

const presser = (t: TestRenderer.ReactTestRenderer, label: string) => {
  const b = t.root
    .findAll(estUneTouche)
    .find((n) => n.props.accessibilityLabel === label);
  expect(b).toBeDefined();
  act(() => b!.props.onPress());
  act(() => jest.advanceTimersByTime(400));
};

/** Une tuile d'« Afficher » est-elle allumée ? (fond bleu = calque montré) */
const allume = (t: TestRenderer.ReactTestRenderer, label: string) => {
  const b = t.root
    .findAll(estUneTouche)
    .find((n) => n.props.accessibilityLabel === label);
  if (!b) return undefined;
  const st = StyleSheet.flatten(b.props.style) as { backgroundColor?: string };
  return st?.backgroundColor === light.blue;
};

describe('la vue 3D à l’ouverture d’un scan', () => {
  // Les murs pleins et le sol sont passés au menu « Afficher » : le sol part
  // allumé ; les murs, en écorché.
  const ALLUMES = ['Meubles'];
  // « Dimensions » partout, même en mode électricité (revue des
  // « découvreurs » : « Cotes » ici, « Dimensions » là).
  const ETEINTS = ['Dimensions', 'Surfaces', 'Repères'];

  it('n’allume que les meubles et le sol, murs de face effacés', () => {
    const t = monter();
    presser(t, '3D');
    presser(t, 'Afficher');
    for (const nom of ALLUMES) {
      expect({ [nom]: allume(t, nom) }).toEqual({ [nom]: true });
    }
    // Relevé du patron : « la vue 3D doit par défaut ne pas afficher les
    // murs en face » — l'écorché d'office.
    expect(useScanStore.getState().solidWalls).toBe(false);
    expect(useScanStore.getState().showSol).toBe(true);
    for (const nom of ETEINTS) {
      const etat = allume(t, nom);
      if (etat === undefined) continue;
      expect({ [nom]: etat }).toEqual({ [nom]: false });
    }
  });
});

/*
  LE PEIGNE « AFFICHER » EST PARTI — revue des « découvreurs » : des traits
  qui ne faisaient que décorer, et un mot qui coiffait aussi des actions
  (« Meubler », « Décorer »). Ses tests (descentes, équerre vers la pile,
  axe du mot) sont retirés avec lui ; `afficher.test.tsx` vérifie qu'il ne
  revient pas.
*/

describe('le bouton Enregistrer', () => {
  /** À quelle hauteur une pastille se tient : le bloc absolu qui la porte. */
  const pastille = (t: TestRenderer.ReactTestRenderer, label: string) => {
    const b = t.root
      .findAll(estUneTouche)
      .find((n) => n.props.accessibilityLabel === label);
    if (!b) return null;
    let n: TestRenderer.ReactTestInstance | null = b;
    while (n) {
      const st = StyleSheet.flatten(n.props?.style) as
        | { position?: string; bottom?: number }
        | undefined;
      if (st?.position === 'absolute' && typeof st.bottom === 'number') {
        return st.bottom;
      }
      n = n.parent;
    }
    return null;
  };

  it('se tient au-dessus de la barre et de la ligne de vue', () => {
    const t = monter(true);
    const save = pastille(t, 'Enregistrer');
    expect(save).not.toBeNull();
    expect(save!).toBeGreaterThanOrEqual(pastille(t, 'Édition')! + H_DOCK + ECART_DOCK);
    expect(save!).toBeGreaterThanOrEqual(pastille(t, 'Visiter')! + H_VERRE + ECART_DOCK);
  });

  /*
    ET IL NE BOUGE PAS D'UNE VUE À L'AUTRE. Relevé du patron : « le bouton
    Enregistrer se place haut sans raison, il y a de la place plus bas » — il
    s'empilait sur une colonne dont la hauteur changeait. Il n'y a plus de
    colonne : il a sa place, la même partout.
  */
  it('garde la même place en plan, en 3D et en édition', () => {
    const t = monter(true);
    const enPlan = pastille(t, 'Enregistrer');
    expect(enPlan).not.toBeNull();
    presser(t, '3D');
    expect(pastille(t, 'Enregistrer')).toBe(enPlan);
    // La maquette se relève, puis se recouche : on attend la fin des mouvements.
    const finir = () => {
      for (let i = 0; i < 8; i++) act(() => jest.advanceTimersByTime(200));
    };
    finir();
    presser(t, '2D');
    finir();
    presser(t, 'Édition');
    expect(pastille(t, 'Enregistrer')).toBe(enPlan);
  });
});

describe('le bouton bleu et les retours', () => {
  const touche = (t: TestRenderer.ReactTestRenderer, l: string) =>
    t.root.findAll(estUneTouche).find((n) => n.props.accessibilityLabel === l);

  it('la coche et la disquette se passent de mot, pas de nom', () => {
    const t = monter(true);
    presser(t, 'Édition');
    // Demande du patron : « le V suffit », « remets l'icône de sauvegarde ».
    for (const l of ['Terminer', 'Enregistrer']) {
      const b = touche(t, l)!;
      expect([l, b.findAllByType(Text)]).toEqual([l, []]);
      expect(b.props.accessibilityLargeContentTitle).toBe(l);
    }
  });

  it('Édition, puis Terminer, puis Édition : au même endroit', () => {
    const t = monter();
    expect(touche(t, 'Terminer')).toBeUndefined();
    presser(t, 'Édition');
    expect(touche(t, 'Édition')).toBeUndefined();
    presser(t, 'Terminer');
    expect(touche(t, 'Édition')).toBeDefined();
  });

  // Décision du patron, 30 décembre : plus de flèches grises qui ne font rien.
  it('en édition, chaque retour ne paraît que s’il a quelque chose à faire, et rien ne bouge autour', () => {
    const t = monter();
    presser(t, 'Édition');
    const place = () => StyleSheet.flatten(t.root.findAll((n) => n.props.testID === 'retours')[0].props.style);
    const vus = () => ['Annuler', 'Rétablir'].filter((l) => !!touche(t, l));
    const vide = place();
    expect(vus()).toEqual([]);
    act(() => useScanStore.setState({ canUndo: true }));
    expect(vus()).toEqual(['Annuler']);
    act(() => useScanStore.setState({ canRedo: true }));
    expect(vus()).toEqual(['Annuler', 'Rétablir']);
    act(() => useScanStore.setState({ canUndo: false }));
    expect(vus()).toEqual(['Rétablir']);
    // La place est gardée : ni « Mesurer » ni l'autre flèche ne passent sous le doigt.
    expect(place()).toEqual(vide);
    expect([vide.width, vide.height]).toEqual([88, 44]);
    act(() => useScanStore.setState({ canUndo: false, canRedo: false }));
    // « Mesurer » garde sa place en édition : la barre est aux outils de pose.
    expect(touche(t, 'Mesurer')).toBeDefined();
    expect(touche(t, '3D')).toBeDefined();
  });
});

describe('ce qui ne bouge pas, et ce qui ne se cache pas', () => {
  it('2D/3D garde sa place à gauche, en lecture comme en édition ; les retours sont à droite', () => {
    const t = monter();
    const ordre = () =>
      t.root
        .findAll(estUneTouche)
        .map((n) => String(n.props.accessibilityLabel))
        .filter((l) => ['2D', '3D', 'Visiter', 'Mesurer', 'Annuler', 'Rétablir'].includes(l));
    expect(ordre().slice(-3)).toEqual(['2D', '3D', 'Visiter']);
    presser(t, 'Édition');
    act(() => useScanStore.setState({ canUndo: true, canRedo: true }));
    // « Mesurer » tient le bord droit : sans retours, la ligne n'a pas de trou.
    expect(ordre()).toEqual(['2D', '3D', 'Annuler', 'Rétablir', 'Mesurer']);
    act(() => useScanStore.setState({ canUndo: false, canRedo: false }));
  });

  it('la consigne de pose se pose sous l’en-tête, jamais sous l’encoche', () => {
    const t = monter();
    presser(t, 'Édition');
    presser(t, 'Note');
    let n: TestRenderer.ReactTestInstance | null = t.root.findAll((x) => x.props.accessibilityLabel === 'Annuler la pose')[0];
    let haut: number | undefined;
    while (n && haut === undefined) {
      haut = (StyleSheet.flatten(n.props?.style) as { top?: number } | undefined)?.top;
      n = n.parent;
    }
    // L'en-tête : au moins 20 de marge du système, 4 d'air, 44 de hauteur.
    expect(haut).toBeGreaterThanOrEqual(20 + 4 + 44 + 8);
  });
});
