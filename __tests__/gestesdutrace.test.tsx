/**
 * TOUS LES GESTES DU TRACÉ, AU DOIGT, SUR L'ÉCRAN ENTIER — relevé du patron :
 * « "Dessiner" fait des erreurs si on glisse le doigt et qu'on lâche ».
 *
 * Mesuré au banc navigateur avant de corriger :
 *   — tirer un mur de A à B ne posait qu'UN point, 64 points au-dessus de B
 *     (le réticule se levait du doigt) ; tiré du dernier coin, un mur droit
 *     partait donc de travers, et refermer en glissant ne refermait pas ;
 *   — un appui répété sur un coin faisait un mur de cinq centimètres ;
 *   — « Annuler » (la colonne de droite) restait éteint tant qu'on traçait,
 *     et après « pièce fermée » il emportait la pièce ET les coins ;
 *   — un pan de moins de vingt centimètres disparaissait à la pose : un trou ;
 *   — parti du bord gauche, un trait faisait sortir du plan.
 *
 * LA RÈGLE, UNE SEULE : ce que le trait montre au moment de lâcher est ce qui
 * se pose. Un appui pose un coin ; un glissé tire un mur, d'où part le doigt
 * jusqu'où il arrive.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import { Rect, Text as SvgText } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { placeDeLaLoupe } from '../src/components/CalqueTrace';
import { RetourGlisse } from '../src/components/RetourGlisse';
import { ActionSheet } from '../src/components/Sheet';
import type { Pt } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const st = () => useScanStore.getState();
type Px = [number, number];
let arbre: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => arbre.unmount()));

const boutons = (nom: string) =>
  arbre.root.findAll((n) => n.props?.accessibilityLabel === nom && typeof n.props.onPress === 'function');
const presser = (nom: string) => act(() => boutons(nom)[0].props.onPress());
const mettreEnPage = () =>
  act(() => {
    for (const n of arbre.root.findAllByType(View))
      if (typeof n.props.onLayout === 'function')
        n.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: n.props.testID === 'carte-du-trace' ? 200 : 844 } } });
  });
/** L'écran du plan, l'outil en main ; `piece` : sur un séjour de 5 × 4 déjà là. */
const ouvrir = (piece = false) => {
  act(() => {
    useAccountStore.setState({ plansUtilises: 0, pro: true, bonusEssais: 0 });
    st().reset();
    st().commencerAuClavier();
    if (piece) st().poserLeTrace([{ x: 0, z: 0 }, { x: 5, z: 0 }, { x: 5, z: 4 }, { x: 0, z: 4 }], { ferme: true });
    useScanStore.setState({ traceEnCours: { coins: [], accroches: [], aimant: true, epaisseur: 0.14 } });
    arbre = TestRenderer.create(<ResultScreen />);
  });
  mettreEnPage();
};
const zone = () => arbre.root.findAllByType(Rect).find((n) => n.props.accessibilityLabel === 'Tracer un mur')!;
const cadre = () =>
  arbre.root.findAllByType(View).find((n) => typeof n.props.onTouchStart === 'function' && typeof n.props.onLayout === 'function')!;
const calque = () => arbre.root.find((n) => typeof n.props?.versCadre === 'function' && !!n.props?.mapping);
const px = (p: Pt): Px => {
  const q = calque().props.mapping.toPx(p);
  return [q.x, q.y];
};
const evt = ([x, y]: Px, doigts = 1) => ({
  nativeEvent: { pageX: x, pageY: y, locationX: x, locationY: y, touches: Array.from({ length: doigts }, (_, i) => ({ identifier: i, pageX: x, pageY: y })) },
});
const poserLeDoigt = (p: Px) => {
  act(() => zone().props.onPressIn(evt(p)));
  act(() => cadre().props.onTouchStart(evt(p)));
};
/** Comme sur l'iPhone : l'évènement d'un glissé est VIDÉ sitôt traité (voir `placeDuDoigt`). */
const glisserVers = (p: Px, doigts = 1) =>
  act(() => {
    const e: { nativeEvent: ReturnType<typeof evt>['nativeEvent'] | null } = evt(p, doigts);
    zone().props.onResponderMove(e);
    e.nativeEvent = null;
  });
/** Le doigt suit `chemin`, puis se lève. */
const doigt = (...chemin: Px[]) => {
  poserLeDoigt(chemin[0]);
  for (let i = 1; i < chemin.length; i++)
    for (let k = 1; k <= 5; k++)
      glisserVers([chemin[i - 1][0] + ((chemin[i][0] - chemin[i - 1][0]) * k) / 5, chemin[i - 1][1] + ((chemin[i][1] - chemin[i - 1][1]) * k) / 5]);
  act(() => zone().props.onPressOut(evt(chemin[chemin.length - 1])));
};
/** Ce qui se lit au-dessus de la loupe. */
const mention = (): string => {
  const t = zone().parent!.parent!.findAllByType(SvgText).find((n) => n.props.fontSize === 14 && n.props.textAnchor === 'middle');
  return t ? String(t.props.children) : '';
};
const coins = () => st().traceEnCours?.coins ?? [];
/** Les coins posés, à l'écran, à un point près. */
const attendre = (...ou: Px[]) => {
  expect(coins()).toHaveLength(ou.length);
  coins().forEach((c, i) => {
    const q = px(c);
    expect(Math.hypot(q[0] - ou[i][0], q[1] - ou[i][1])).toBeLessThan(1.5);
  });
};

describe('un glissé tire un mur, sous le doigt', () => {
  beforeEach(() => ouvrir());

  it('le premier : deux coins, là où le doigt s’est posé et là où il s’est levé', () => {
    doigt([80, 300], [280, 300]);
    attendre([80, 300], [280, 300]);
  });

  it('le suivant part du coin touché, même un peu à côté', () => {
    doigt([80, 300], [280, 300]);
    doigt([270, 310], [281, 480]);
    attendre([80, 300], [280, 300], [280, 480]);
  });

  it('… ou de l’autre bout du tracé : c’est lui qu’on prolonge', () => {
    doigt([80, 300], [280, 300]);
    doigt([84, 306], [80, 480]);
    attendre([280, 300], [80, 300], [80, 480]);
  });

  it('quatre glissés bout à bout font une pièce', () => {
    doigt([80, 300], [280, 303]);
    doigt([278, 304], [283, 480]);
    doigt([280, 478], [84, 482]);
    doigt([82, 480], [83, 306]);
    expect(st().rooms).toHaveLength(1);
    expect(st().walls).toHaveLength(4);
    expect(coins()).toHaveLength(0);
  });

  it('parti d’ailleurs, c’est un AUTRE mur : le précédent se pose, rien ne les relie', () => {
    doigt([80, 300], [280, 300]);
    doigt([80, 480], [280, 480]);
    expect(st().walls).toHaveLength(1);
    attendre([80, 480], [280, 480]);
  });

  it('les quatre murs d’une pièce, tirés dans le désordre, la ferment aussi', () => {
    doigt([80, 300], [280, 300]);
    doigt([80, 480], [280, 480]);
    doigt([80, 300], [80, 480]);
    doigt([280, 300], [280, 480]);
    expect(st().walls).toHaveLength(4);
    expect(st().rooms).toHaveLength(1);
  });

  it('revenir d’où l’on est parti ne pose rien', () => {
    doigt([80, 300], [280, 300]);
    doigt([280, 300], [280, 420], [283, 303]);
    attendre([80, 300], [280, 300]);
  });

  it('lâché sur la barre du bas : le mur s’arrête au bord du plan visible', () => {
    doigt([200, 300], [200, 820]);
    expect(coins()).toHaveLength(2);
    expect(px(coins()[1])[1]).toBeLessThan(700);
    expect(px(coins()[1])[1]).toBeGreaterThan(500);
  });
});

describe('un appui pose un coin', () => {
  beforeEach(() => ouvrir());

  it('un doigt qui dérape de vingt points reste un appui, et le coin tombe sous lui', () => {
    doigt([150, 300], [170, 300]);
    attendre([170, 300]);
  });

  it('retoucher le dernier coin n’ajoute pas un mur de cinq centimètres', () => {
    doigt([80, 300]);
    doigt([280, 300]);
    doigt([284, 303]);
    attendre([80, 300], [280, 300]);
  });

  it('revenir sur le coin d’avant ne double pas le mur', () => {
    doigt([80, 300]);
    doigt([280, 300]);
    doigt([82, 301]);
    attendre([80, 300], [280, 300]);
  });

  it('aimant coupé, le premier coin referme encore la pièce : la consigne le demande', () => {
    act(() => useScanStore.setState({ traceEnCours: { ...st().traceEnCours!, aimant: false } }));
    for (const p of [[80, 300], [280, 300], [280, 480], [80, 480], [84, 304]] as Px[]) doigt(p);
    expect(st().rooms).toHaveLength(1);
  });

  it('un tracé qui revient sur un de ses propres murs s’y accroche et ferme la pièce', () => {
    for (const p of [[80, 300], [200, 300], [320, 300], [320, 450], [200, 450], [200, 303]] as Px[]) doigt(p);
    expect(coins()).toHaveLength(0);
    expect(st().rooms).toHaveLength(1);
  });
});

describe('deux doigts, c’est le plan qui bouge', () => {
  it('un second doigt posé en route, même immobile : rien ne se pose', () => {
    ouvrir();
    poserLeDoigt([80, 300]);
    glisserVers([200, 300]);
    act(() => cadre().props.onTouchStart(evt([150, 500], 2)));
    act(() => zone().props.onPressOut(evt([200, 300])));
    expect(coins()).toHaveLength(0);
    // Le geste d'après est neuf.
    doigt([80, 300], [280, 300]);
    expect(coins()).toHaveLength(2);
  });
});

describe('sur un plan existant', () => {
  beforeEach(() => ouvrir(true));

  it('une cloison se tire de mur à mur, d’aplomb, et divise la pièce', () => {
    const a = px({ x: 2, z: -0.07 });
    const b = px({ x: 2, z: 4.07 });
    doigt(a, [b[0] + 4, b[1] - 3]);
    expect(st().rooms).toHaveLength(2);
    const cloison = st().walls.find((w) => Math.abs(w.a.x - 2) < 0.1 && Math.abs(w.b.x - 2) < 0.1)!;
    expect(Math.abs(cloison.a.x - cloison.b.x)).toBeLessThan(1e-6);
  });

  /*
    Il ne posait rien. Il règle maintenant le départ : le doigt glisse sur le
    mur, « à 1,20 m de l'angle » suit, et le coin reste où il se lève.
  */
  it('glisser le long d’un mur existant ne le double pas : il y règle un départ', () => {
    const n = st().walls.length;
    doigt(px({ x: 1, z: -0.07 }), px({ x: 3, z: -0.07 }));
    expect(st().walls).toHaveLength(n);
    expect(coins()).toHaveLength(1);
    expect(coins()[0].z).toBeCloseTo(-0.07, 6);
    expect(Math.abs(coins()[0].x - 3)).toBeLessThan(0.06);
  });

  it('la place du départ se lit dès la pose, au nu, et ronde ; la cloison y tombe', () => {
    act(() => useScanStore.setState({ traceEnCours: { ...st().traceEnCours!, epaisseur: 0.07 } }));
    poserLeDoigt(px({ x: 1.0, z: -0.07 }));
    // Le doigt longe le mur jusque vers 1,20 m, puis s'en va.
    glisserVers(px({ x: 1.12, z: -0.07 }));
    glisserVers(px({ x: 1.23, z: -0.07 }));
    // Le doigt tremble : ce qui se lit reste ce qui partira.
    for (let i = 1; i <= 6; i++) glisserVers([px({ x: 1.23, z: -0.07 })[0] + i * 0.5, px({ x: 0, z: -0.07 })[1] + 4 + (i % 2)]);
    const lu = mention();
    expect(lu).toMatch(/^à 1,[123][05] m de l’angle$/);
    const voulu = Number(lu.match(/1,\d\d/)![0].replace(',', '.'));
    const [x, y] = px({ x: 1.23, z: -0.07 });
    for (const dy of [20, 60, 140, 200]) glisserVers([x + 5, y + dy]);
    const bas = px({ x: 1.25, z: 4.05 });
    glisserVers(bas);
    expect(mention()).toMatch(/^\d,\d\d m · sur le mur$/);
    act(() => zone().props.onPressOut(evt(bas)));
    expect(st().rooms).toHaveLength(2);
    // Du nu de l'angle (x = 0) au nu de la cloison.
    const cloison = st().walls.find((w) => Math.abs(w.a.x - w.b.x) < 1e-6 && w.a.x > 0.5 && w.a.x < 4)!;
    expect(cloison.a.x - 0.035).toBeCloseTo(voulu, 6);
  });

  it('partie juste dehors, la cloison s’arrête à la façade et coupe la pièce', () => {
    const h = px({ x: 2, z: -0.07 });
    const b = px({ x: 2, z: 4.07 });
    doigt([h[0], h[1] - 24], b);
    expect(st().rooms).toHaveLength(2);
    presser('Annuler');
    // Un mur qui traverse pour de bon part de plus loin : il traverse.
    doigt([h[0], h[1] - 60], [b[0], b[1] + 2]);
    expect(Math.min(...st().walls.flatMap((w) => [w.a.z, w.b.z]))).toBeLessThan(-0.6);
  });

  it('un message encore affiché s’efface quand le doigt se pose : il cachait la loupe', () => {
    act(() => useAstuce.getState().poser({ texte: 'Nouvelle pièce : 8,0 m².', famille: 'trace' }));
    poserLeDoigt([200, 300]);
    expect(useAstuce.getState().courante).toBeNull();
    // Et celui qui attendait derrière ne prend pas sa place sous le doigt.
    expect(useAstuce.getState().retenue).toBe(true);
    act(() => zone().props.onPressOut(evt([200, 300])));
    expect(useAstuce.getState().retenue).toBe(false);
  });
});

describe('« Annuler » et « Refaire » suivent les gestes du tracé', () => {
  beforeEach(() => ouvrir());

  it('un geste, un retour : le mur tiré part en entier, et revient', () => {
    doigt([80, 300], [280, 300]);
    doigt([280, 300], [280, 480]);
    presser('Annuler');
    attendre([80, 300], [280, 300]);
    presser('Annuler');
    expect(coins()).toHaveLength(0);
    presser('Rétablir');
    presser('Rétablir');
    attendre([80, 300], [280, 300], [280, 480]);
  });

  it('la pièce fermée se rouvre avec ses coins, au lieu de disparaître', () => {
    for (const p of [[80, 300], [280, 300], [280, 480], [80, 480], [80, 300]] as Px[]) doigt(p);
    expect(st().rooms).toHaveLength(1);
    presser('Annuler');
    expect(st().walls).toHaveLength(0);
    attendre([80, 300], [280, 300], [280, 480], [80, 480]);
    presser('Rétablir');
    expect(st().rooms).toHaveLength(1);
    expect(coins()).toHaveLength(0);
  });

  it('un mur qui en a posé un autre : « Annuler » rend le premier au tracé', () => {
    doigt([80, 300], [280, 300]);
    doigt([80, 480], [280, 480]);
    presser('Annuler');
    expect(st().walls).toHaveLength(0);
    attendre([80, 300], [280, 300]);
  });
});

describe('l’écran ne se dérobe pas', () => {
  it('fermer une pièce ne déplace pas le plan sous le doigt', () => {
    ouvrir();
    const avant = px({ x: 0, z: 0 });
    for (const p of [[60, 200], [160, 200], [160, 300], [60, 300], [60, 200]] as Px[]) doigt(p);
    mettreEnPage();
    const apres = px({ x: 0, z: 0 });
    expect(Math.hypot(apres[0] - avant[0], apres[1] - avant[1])).toBeLessThan(0.5);
  });

  it('un trait parti du bord gauche n’est pas un retour', () => {
    ouvrir();
    const pan = arbre.root.findAllByType(RetourGlisse)[0].findAllByType(View)[0];
    const banque = [{ touchActive: true, startPageX: 10, startPageY: 300, currentPageX: 60, currentPageY: 300, startTimeStamp: 1, currentTimeStamp: 2, previousPageX: 40, previousPageY: 300, previousTimeStamp: 1 }];
    const e = { nativeEvent: { touches: [{}] }, touchHistory: { touchBank: banque, numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: 2 } };
    expect(pan.props.onMoveShouldSetResponderCapture(e)).toBe(false);
    // L'outil rangé, le bord redevient un retour.
    act(() => useScanStore.setState({ traceEnCours: null }));
    const apres = arbre.root.findAllByType(RetourGlisse)[0].findAllByType(View)[0];
    const e2 = { ...e, touchHistory: { ...e.touchHistory, mostRecentTimeStamp: 3, touchBank: [{ ...banque[0], currentTimeStamp: 3 }] } };
    expect((apres.props.onMoveShouldSetResponderCapture ?? (() => false))(e2)).toBe(true);
  });

  it('✓ range l’outil d’abord : on reste en édition, une porte se pose dans la foulée', () => {
    ouvrir(true);
    presser('Terminer');
    expect(st().traceEnCours).toBeNull();
    expect(boutons('Terminer').length).toBeGreaterThan(0);
  });
});

describe('prendre autre chose en plein tracé', () => {
  it('« Ajouter un mur » : le tracé se pose et l’outil se range d’abord', () => {
    ouvrir();
    doigt([80, 300], [280, 300]);
    doigt([280, 300], [280, 480]);
    presser('Options du plan');
    const menu = arbre.root.findAllByType(ActionSheet).map((n) => n.props.data).find((d) => !!d)!;
    act(() => menu.actions.find((a: { label: string }) => a.label === 'Ajouter un mur').onPress());
    expect(st().traceEnCours).toBeNull();
    // Les deux murs tracés, et pas un troisième lâché au milieu : on choisit sa place.
    expect(st().walls).toHaveLength(2);
  });

  it('exporter emporte les murs qu’on a sous les yeux', () => {
    ouvrir();
    doigt([80, 300], [280, 300]);
    presser('Exporter ou imprimer le plan');
    expect(st().walls).toHaveLength(1);
  });
});

it('le trait affiché est celui qui se pose ; revenu sur ses pas, il s’efface', () => {
  ouvrir();
  poserLeDoigt([80, 300]);
  glisserVers([280, 303]);
  const traits = () => zone().parent!.parent!.findAll((n) => n.props?.strokeDasharray === '7 6' && typeof n.props.x1 === 'number' && typeof n.type !== 'string');
  const [t] = traits();
  expect(t).toBeTruthy();
  glisserVers([81, 300]);
  expect(traits()).toHaveLength(0);
  glisserVers([280, 303]);
  const { x1, y1, x2, y2 } = traits()[0].props;
  act(() => zone().props.onPressOut(evt([286, 330])));
  // Le doigt roule en se levant : c'est ce qu'on voyait qui se pose.
  attendre([x1, y1], [x2, y2]);
});

it('la loupe reste dans le plan visible, sans couvrir ni le doigt ni le mur', () => {
  const zoneVue = { gauche: 4, droite: 386, haut: 116, bas: 650 };
  let vus = 0;
  for (let x = 20; x <= 370; x += 50)
    for (let y = 130; y <= 640; y += 34)
      for (const o of [[200, 380], [40, y], [350, y], [x, 140], [x, 620]] as Px[]) {
        const p = placeDeLaLoupe({ x, y }, { x: o[0], y: o[1] }, zoneVue);
        expect(p.x - 46).toBeGreaterThanOrEqual(zoneVue.gauche);
        expect(p.x + 46).toBeLessThanOrEqual(zoneVue.droite);
        expect(p.y - 46 - 26).toBeGreaterThanOrEqual(zoneVue.haut);
        expect(p.y + 46).toBeLessThanOrEqual(zoneVue.bas);
        expect(Math.hypot(p.x - x, p.y - y)).toBeGreaterThan(46);
        vus++;
      }
  expect(vus).toBeGreaterThan(500);
});

it('la loupe laisse voir le premier coin, celui où l’on revient', () => {
  // Le troisième mur d'un rectangle, tiré vers la gauche, sous le premier coin.
  const p = placeDeLaLoupe({ x: 80, y: 440 }, { x: 280, y: 440 }, { gauche: 0, droite: 390, haut: 116, bas: 640 }, { x: 80, y: 260 });
  expect(Math.abs(p.y - 46 - 15 - 260) > 25 || Math.abs(p.x - 80) > 86).toBe(true);
});

it('lâché sur la carte du bas, le mur s’arrête au-dessus d’elle, haute comme elle est', () => {
  ouvrir();
  doigt([80, 300], [80, 740]);
  const [, y] = px(coins()[1]);
  // Une carte de 200 (gros texte) : elle commence à 844 − 200 − son écart du bas.
  expect(y).toBeLessThan(844 - 200);
  expect(y).toBeGreaterThan(560);
});

it('un tracé repris, dessiné plus large que l’écran, se retrouve en entier', () => {
  act(() => {
    st().reset();
    st().commencerAuClavier();
    useScanStore.setState({ traceEnCours: { coins: [{ x: -9, z: -6 }, { x: 9, z: -6 }, { x: 9, z: 7 }], accroches: [null, null, null], aimant: true, epaisseur: 0.14 } });
    arbre = TestRenderer.create(<ResultScreen />);
  });
  mettreEnPage();
  for (const c of coins()) {
    const [x, y] = px(c);
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x).toBeLessThanOrEqual(390);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y).toBeLessThanOrEqual(844);
  }
});

it('un pan de quinze centimètres reste un mur : pas de trou dans le tracé', () => {
  ouvrir();
  act(() => {
    st().poserLeTrace([{ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 2, z: 0.15 }, { x: 4, z: 0.15 }], { ferme: false });
  });
  expect(st().walls).toHaveLength(3);
});
