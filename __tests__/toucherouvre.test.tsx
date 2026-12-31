/**
 * TOUCHER UNE PORTE, UNE FENÊTRE OU UN MEUBLE L'OUVRE — accepté par le patron.
 *
 * Il fallait d'abord appuyer sur « Édition ». L'appui y entre désormais avec
 * l'élément choisi, et sa fiche fermée rend la vue d'avant. Un plan qu'on lit
 * ne doit pas changer pour autant : un glissé, un pincement, un mur, un sol et
 * les autres outils gardent l'effet qu'ils avaient.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import { G, Rect } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { ActionSheet } from '../src/components/Sheet';
import { ResultScreen } from '../src/screens/ResultScreen';
import { Toolbar2D } from '../src/screens/result/ResultToolbar';
import { useFinDuScan } from '../src/store/finDuScan';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { aLEcran } from '../tools/epreuves/feuille';

type Px = { x: number; y: number };
type Noeud = TestRenderer.ReactTestInstance;

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let arbre: TestRenderer.ReactTestRenderer | null = null;
beforeEach(() => {
  act(() => {
    useUsage.setState({ modeElec: false });
    useScanStore.getState().reset();
    useScanStore.getState().ouvrirExemple();
  });
});
afterEach(() => {
  act(() => {
    arbre?.unmount();
    useFinDuScan.getState().fermer();
  });
  arbre = null;
});

const t = () => arbre!.root;
const plan = () => t().findByType(FloorplanEditor).props as React.ComponentProps<typeof FloorplanEditor>;
const barre = () => t().findByType(Toolbar2D);
function monter() {
  act(() => {
    arbre = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of t().findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 520 } } });
  });
}
const bouton = (nom: string) =>
  t().findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function', { deep: false })[0];
const appuyer = (nom: string) => {
  expect([nom, !!bouton(nom)]).toEqual([nom, true]);
  act(() => bouton(nom).props.onPress());
  act(() => jest.advanceTimersByTime(500));
};

const PORTE = 'porte-chambre';
const FENETRE = 'fenetre-chambre';
const lit = () => useScanStore.getState().objects.find((o) => o.modele === 'lit140')!.id;
/** Ce qui répond au doigt sur le plan ; rien si l'élément ne se touche pas. */
const baie = (id: string): Noeud | undefined =>
  t().findAll((n) => n.type === (G as unknown) && n.props.testID === `baie-${id}` && typeof n.props.onPress === 'function')[0];
const meuble = (): Noeud | undefined =>
  t().findAll((n) => n.type === (Rect as unknown) && n.props.accessibilityLabel === 'Meuble Lit' && typeof n.props.onPress === 'function')[0];
const sol = () =>
  t()
    .findAll((n) => typeof n.props.onPress === 'function')
    .find((n) => n.findAll((x) => x.props.fill === 'url(#floorDots)').length > 0);
const vide = () =>
  t().findAll(
    (n) => n.type === (Rect as unknown) && n.props.x === 0 && n.props.y === 0 && n.props.fill === 'transparent' && n.props.width === 390 && typeof n.props.onPress === 'function',
  )[0];
const nomDe = (roomId: string) => t().findAll((n) => n.props.testID === `doigt-nom-${roomId}` && typeof n.props.onPress === 'function')[0];
const toucher = (n: Noeud | undefined) => {
  expect(n).toBeDefined();
  act(() => n!.props.onPress());
};
const ouverts = () => ({ edition: plan().editable, baie: plan().selectedOpeningId ?? null, meuble: plan().selectedObjectId ?? null });
const LECTURE = { edition: false, baie: null, meuble: null };

/* Les doigts, comme `PanResponder` les lit. */
const hote = () =>
  t()
    .findByType(FloorplanEditor)
    .findAllByType(View)
    .find((n) => typeof n.props.onTouchStart === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')!.props;
let heure = 1000;
const doigts = (avant: Px[], ici: Px[]) => {
  heure += 16;
  return {
    nativeEvent: {
      touches: ici.map((p, identifier) => ({ identifier, pageX: p.x, pageY: p.y, locationX: p.x, locationY: p.y })),
      pageX: ici[0].x, pageY: ici[0].y, locationX: ici[0].x, locationY: ici[0].y,
    },
    touchHistory: {
      touchBank: ici.map((p, i) => ({
        touchActive: true,
        startPageX: avant[i].x, startPageY: avant[i].y, startTimeStamp: heure,
        previousPageX: avant[i].x, previousPageY: avant[i].y, previousTimeStamp: heure,
        currentPageX: p.x, currentPageY: p.y, currentTimeStamp: heure,
      })),
      numberActiveTouches: ici.length, indexOfSingleActiveTouch: ici.length === 1 ? 0 : -1, mostRecentTimeStamp: heure,
    },
  };
};
const poser = (...ps: Px[]) => act(() => hote().onTouchStart(doigts(ps, ps)));
/** Le plan prend-il la main sur ce mouvement ? S'il la prend, le système retire son appui à ce qu'il y a dessous. */
const lePlanPrend = (avant: Px[], ici: Px[]): boolean => {
  let pris = false;
  act(() => {
    hote().onStartShouldSetResponderCapture(doigts([avant[0]], [avant[0]]));
    const e = doigts(avant, ici);
    pris = hote().onMoveShouldSetResponderCapture(e) === true || hote().onMoveShouldSetResponder(e) === true;
  });
  return pris;
};
/** Le milieu du lit, à l'écran. */
const milieuDuLit = (): Px => {
  const n = meuble()!;
  const [x, y] = /translate\(([-\d.e]+), ([-\d.e]+)\)/.exec(n.props.transform)!.slice(1).map(Number);
  return aLEcran(n, { x, y });
};

describe('hors édition, un appui ouvre', () => {
  it.each([
    ['une porte', () => baie(PORTE), { edition: true, baie: PORTE, meuble: null }],
    ['une fenêtre', () => baie(FENETRE), { edition: true, baie: FENETRE, meuble: null }],
  ] as const)('%s : en Édition, choisie, en un geste, sans recadrer', (_, cible, attendu) => {
    monter();
    expect(ouverts()).toEqual(LECTURE);
    const marges = plan().marges;
    toucher(cible());
    expect(ouverts()).toEqual(attendu);
    expect(bouton('Fermer la sélection')).toBeDefined();
    expect(plan().marges).toEqual(marges);
  });

  it('un meuble, touché en son milieu', () => {
    monter();
    poser(milieuDuLit());
    toucher(meuble());
    expect(ouverts()).toEqual({ edition: true, baie: null, meuble: lit() });
  });

  it('la même porte se rouvre après « Terminer »', () => {
    monter();
    toucher(baie(PORTE));
    appuyer('Terminer');
    expect(plan().editable).toBe(false);
    toucher(baie(PORTE));
    expect(ouverts()).toEqual({ edition: true, baie: PORTE, meuble: null });
  });
});

describe('la fiche fermée rend la vue d’avant', () => {
  const FERMER: [string, () => void][] = [
    ['la croix', () => appuyer('Fermer la sélection')],
    ['un appui dans le vide', () => toucher(vide())],
    ['un appui sur le sol', () => toucher(sol())],
    ['un second appui sur la porte', () => toucher(baie(PORTE))],
  ];
  it.each(FERMER)('%s', (_, fermer) => {
    monter();
    toucher(baie(PORTE));
    fermer();
    expect(ouverts()).toEqual(LECTURE);
    expect(plan().selectedRoomId ?? null).toBeNull();
  });

  it('un meuble : le vide et le sol aussi', () => {
    monter();
    for (const ailleurs of [vide, sol]) {
      toucher(meuble());
      expect(plan().editable).toBe(true);
      toucher(ailleurs());
      expect(ouverts()).toEqual(LECTURE);
    }
  });

  it('d’un élément à l’autre, la fiche change ; elle fermée, on relit', () => {
    monter();
    toucher(baie(PORTE));
    toucher(meuble());
    expect(ouverts()).toEqual({ edition: true, baie: null, meuble: lit() });
    toucher(vide());
    expect(ouverts()).toEqual(LECTURE);
  });

  it('le nom d’une pièce ouvre son menu, comme en lecture', () => {
    monter();
    const { id } = useScanStore.getState().rooms.find((r) => r.name === 'Bureau')!;
    toucher(baie(PORTE));
    toucher(nomDe(id));
    expect(ouverts()).toEqual(LECTURE);
    expect(t().findAllByType(ActionSheet).some((n) => !!n.props.data)).toBe(true);
  });
});

describe('l’Édition reste quand on y travaille', () => {
  it('ouverte par son bouton : fermer une fiche ne la quitte pas', () => {
    monter();
    appuyer('Édition');
    toucher(baie(PORTE));
    appuyer('Fermer la sélection');
    expect(ouverts()).toEqual({ ...LECTURE, edition: true });
  });

  it('un mur choisi après la porte', () => {
    monter();
    toucher(baie(PORTE));
    act(() => plan().onSelectWall(useScanStore.getState().walls[0].id));
    act(() => plan().onSelectWall(null));
    expect(plan().editable).toBe(true);
  });

  it('un outil pris dans la barre', () => {
    monter();
    toucher(meuble());
    let rangee = barre().parent;
    while (rangee && typeof rangee.props.onTouchStart !== 'function') rangee = rangee.parent;
    act(() => rangee!.props.onTouchStart());
    toucher(vide());
    expect(ouverts()).toEqual({ ...LECTURE, edition: true });
  });

  it('une porte retirée : « Annuler » reste sous la main', () => {
    monter();
    toucher(baie(PORTE));
    act(() => useScanStore.getState().removeOpening(PORTE));
    expect(plan().editable).toBe(true);
  });
});

describe('un geste raté ne choisit rien', () => {
  it('glisser sur un meuble promène le plan ; le meuble reste où il est', () => {
    monter();
    const avant = JSON.stringify(useScanStore.getState().objects);
    const p = milieuDuLit();
    poser(p);
    expect(lePlanPrend([p], [{ x: p.x + 40, y: p.y }])).toBe(true);
    expect(ouverts()).toEqual(LECTURE);
    expect(JSON.stringify(useScanStore.getState().objects)).toBe(avant);
  });

  it('pincer prend le plan, même posé sur un meuble', () => {
    monter();
    const p = milieuDuLit();
    const q = { x: p.x + 60, y: p.y + 20 };
    poser(p);
    poser(p, q);
    expect(lePlanPrend([p, q], [{ x: p.x - 8, y: p.y }, { x: q.x + 8, y: q.y }])).toBe(true);
    expect(ouverts()).toEqual(LECTURE);
  });

  it('deux doigts posés puis levés sans bouger : rien', () => {
    monter();
    const p = milieuDuLit();
    poser(p, { x: p.x + 60, y: p.y + 20 });
    toucher(meuble());
    toucher(baie(PORTE));
    expect(ouverts()).toEqual(LECTURE);
    // Le doigt suivant, seul, ouvre.
    poser(p);
    toucher(meuble());
    expect(plan().editable).toBe(true);
  });

  it('un appui à côté : l’élément que le doigt ne couvre pas ne s’ouvre pas', () => {
    monter();
    poser({ x: -500, y: -500 });
    toucher(meuble());
    toucher(baie(PORTE));
    expect(ouverts()).toEqual(LECTURE);
  });
});

describe('le reste garde ses gestes', () => {
  /** Ni porte, ni fenêtre, ni meuble ne répond. */
  const rienNOuvre = () => expect([plan().toucherOuvre, baie(PORTE), baie(FENETRE), meuble()]).toEqual([false, undefined, undefined, undefined]);

  it('en lecture, le sol ne répond pas et le nom ouvre son menu', () => {
    monter();
    expect(sol()).toBeUndefined();
    const { id } = useScanStore.getState().rooms.find((r) => r.name === 'Bureau')!;
    toucher(nomDe(id));
    expect(ouverts()).toEqual(LECTURE);
    expect(t().findAllByType(ActionSheet).some((n) => !!n.props.data)).toBe(true);
  });

  it('en mode Électricité, rien de neuf ne répond', () => {
    act(() => useUsage.setState({ modeElec: true }));
    monter();
    rienNOuvre();
  });

  it('la règle sortie garde tous les appuis', () => {
    monter();
    act(() => barre().props.onMesurer());
    rienNOuvre();
  });

  it('une note à poser aussi', () => {
    monter();
    act(() => barre().props.onNote());
    rienNOuvre();
  });

  it('la page de fin de scan se regarde', () => {
    act(() =>
      useFinDuScan.getState().montrer({ genre: 'neuf', niveau: 0, incomplet: false, plan: null, nom: useScanStore.getState().scanName }),
    );
    monter();
    rienNOuvre();
    expect(plan().onSelectOpening).toBeUndefined();
  });
});
