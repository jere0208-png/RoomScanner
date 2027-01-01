/**
 * TOUCHER LE CHIFFRE D'UNE COTE OUVRE SON MUR, HORS ÉDITION — choix n° 20,
 * tranché.
 *
 * On lit « 3,42 », on le touche : rien ne se passait. Le chiffre choisit son
 * mur et ouvre son bandeau, comme une porte (voir `toucherouvre`) ; fermé, on
 * relit. Le chiffre seul, sans marge : un plan qu'on lit ne change pas d'écran
 * pour un doigt à côté. Les noms, les meubles et les portes passent avant.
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
function monterLEcran() {
  act(() => {
    arbre = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of t().findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 520 } } });
  });
}
const monter = monterLEcran;
const bouton = (nom: string) =>
  t().findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function', { deep: false })[0];
const appuyer = (nom: string) => {
  expect([nom, !!bouton(nom)]).toEqual([nom, true]);
  act(() => bouton(nom).props.onPress());
  act(() => jest.advanceTimersByTime(500));
};

const PORTE = 'porte-chambre';
const FENETRE = 'fenetre-chambre';
/** Ce qui répond au doigt sur le plan ; rien si l'élément ne se touche pas. */
const baie = (id: string): Noeud | undefined =>
  t().findAll((n) => n.type === (G as unknown) && n.props.testID === `baie-${id}` && typeof n.props.onPress === 'function')[0];
const meuble = (): Noeud | undefined =>
  t().findAll((n) => n.type === (Rect as unknown) && /^Meuble Lit/.test(n.props.accessibilityLabel ?? '') && typeof n.props.onPress === 'function')[0];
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

const cibles = () =>
  t().findAll((n) => n.type === (G as unknown) && /^Mur de [\d,]+ mètres$/.test(n.props.accessibilityLabel ?? '') && typeof n.props.onPress === 'function');
/** Les cibles larges, celles de la tolérance : muettes pour VoiceOver. */
const marges = () => {
  const larges = cibles().map((n) => n.parent).filter((n) => n && n.props.accessible === false);
  return larges.length;
};
const chiffres = () => cibles().filter((n) => n.props.accessible !== false && n.parent?.props.accessible !== false);
const mur = () => plan().selectedWallId ?? null;
/** Le centre du chiffre, à l'écran. */
const place = (n: Noeud): Px => {
  const r = n.findByType(Rect);
  return aLEcran(r, { x: r.props.x + r.props.width / 2, y: r.props.y + r.props.height / 2 });
};
const LU = { edition: false, mur: null };
const etat = () => ({ edition: plan().editable, mur: mur() });

describe.each([
  ['au grand public', false],
  ['en mode Électricité', true],
])('%s', (_mode, modeElec) => {
  beforeEach(() => act(() => useUsage.setState({ modeElec })));
  const monter = () => {
    monterLEcran();
    // L'électricien allume ses cotes au menu « Afficher ».
    if (modeElec) act(() => barre().props.setShowMeasures(true));
  };

  it('le chiffre ouvre le bandeau de SON mur, sans recadrer', () => {
    monter();
    expect(etat()).toEqual(LU);
    expect(chiffres().length).toBeGreaterThan(3);
    const marge = plan().marges;
    const n = chiffres()[0];
    const dit = n.props.accessibilityLabel;
    poser(place(n));
    toucher(n);
    expect(plan().editable).toBe(true);
    const { a, b } = useScanStore.getState().walls.find((w) => w.id === mur())!;
    const dite = Number(/[\d,]+/.exec(dit)![0].replace(',', '.'));
    // La cote se lit au nu : l'axe fait au plus deux épaisseurs de mur de plus.
    expect(Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - dite)).toBeLessThan(0.5);
    expect(bouton('Fermer la sélection')).toBeDefined();
    expect(plan().marges).toEqual(marge);
  });

  it.each([
    ['la croix', () => appuyer('Fermer la sélection')],
    ['un appui dans le vide', () => toucher(vide())],
  ] as [string, () => void][])('fermé par %s, on relit', (_, fermer) => {
    monter();
    toucher(chiffres()[0]);
    fermer();
    expect(etat()).toEqual(LU);
  });

  it('d’un chiffre à l’autre, puis à une porte : fermée, on relit encore', () => {
    monter();
    toucher(chiffres()[0]);
    const premier = mur();
    toucher(chiffres()[0]);
    expect(mur()).not.toBe(premier);
    act(() => plan().onSelectOpening!(PORTE));
    expect(ouverts()).toEqual({ edition: true, baie: PORTE, meuble: null });
    appuyer('Fermer la sélection');
    expect(etat()).toEqual(LU);
  });
});

it('en Édition déjà ouverte, le chiffre choisit son mur et l’Édition reste', () => {
  monter();
  appuyer('Édition');
  toucher(chiffres()[0]);
  expect(mur()).not.toBeNull();
  appuyer('Fermer la sélection');
  expect(etat()).toEqual({ edition: true, mur: null });
});

it('le mur retiré : « Annuler » reste sous la main', () => {
  monter();
  toucher(chiffres()[0]);
  act(() => useScanStore.getState().removeWall(mur()!));
  expect(plan().editable).toBe(true);
});

describe('un geste raté ne choisit rien', () => {
  it('un glissé commencé sur un chiffre promène le plan', () => {
    monter();
    const p = place(chiffres()[0]);
    poser(p);
    expect(lePlanPrend([p], [{ x: p.x + 40, y: p.y }])).toBe(true);
    expect(etat()).toEqual(LU);
  });

  it('un pincement commencé sur un chiffre prend le plan', () => {
    monter();
    const p = place(chiffres()[0]);
    const q = { x: p.x + 60, y: p.y + 20 };
    poser(p);
    poser(p, q);
    expect(lePlanPrend([p, q], [{ x: p.x - 8, y: p.y }, { x: q.x + 8, y: q.y }])).toBe(true);
    expect(etat()).toEqual(LU);
  });

  it('deux doigts posés puis levés sans bouger : rien ; le suivant, seul, ouvre', () => {
    monter();
    const n = chiffres()[0];
    const p = place(n);
    poser(p, { x: p.x + 60, y: p.y + 20 });
    toucher(n);
    expect(etat()).toEqual(LU);
    poser(p);
    toucher(chiffres()[0]);
    expect(plan().editable).toBe(true);
  });
});

it('hors édition, aucune marge autour du chiffre ; en Édition, elle est là', () => {
  monter();
  expect(marges()).toBe(0);
  appuyer('Édition');
  expect(marges()).toBeGreaterThan(0);
});

it('sous les noms, les meubles et les portes', () => {
  monter();
  // L'ordre du dessin : ce qui vient après est au-dessus, et prend l'appui.
  const tout = t().findAll((n) => typeof n.type !== 'string');
  const rang = (n: Noeud | undefined) => tout.indexOf(n!);
  const cote = Math.max(...chiffres().map(rang));
  expect(cote).toBeGreaterThan(0);
  const { id } = useScanStore.getState().rooms.find((r) => r.name === 'Bureau')!;
  for (const dessus of [nomDe(id), baie(PORTE), baie(FENETRE), meuble()]) expect(rang(dessus)).toBeGreaterThan(cote);
});

it('le chiffre dans la tolérance d’une porte : la porte garde son appui', () => {
  monter();
  const o = useScanStore.getState().openings.find((x) => x.id === PORTE)!;
  expect(o).toBeDefined();
  for (const n of chiffres()) {
    poser(place(n));
    toucher(baie(PORTE));
    // Jamais un mur par l'appui d'une porte.
    expect(mur()).toBeNull();
    act(() => plan().onSelectOpening!(null));
  }
});

it.each([
  ['la règle sortie', () => act(() => barre().props.onMesurer())],
  ['une note à poser', () => act(() => barre().props.onNote())],
] as [string, () => void][])('%s garde tous les appuis', (_, armer) => {
  monter();
  armer();
  expect(chiffres()).toEqual([]);
});
