/**
 * « UN MUR EST TROP LONG » : ON TOUCHE SON CHIFFRE — deux lecteurs neufs sur
 * deux (31/12), et aucun n'a touché le mur. Le chemin existait, mais la cible
 * avait la taille du chiffre, dix points de haut : au navigateur, un doigt posé
 * à huit points de lui n'ouvrait rien dix fois sur dix-huit.
 *
 * La tolérance ne vole l'appui de personne : elle est sous tout le reste.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import { G, Line, Rect } from 'react-native-svg';
import TestRenderer, { act, type ReactTestInstance } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { useScanStore } from '../src/store/scanStore';

let t: TestRenderer.ReactTestRenderer;
beforeEach(() => act(() => useScanStore.getState().ouvrirExemple()));
afterEach(() => act(() => t.unmount()));

const cle = (n: ReactTestInstance) => String((n as unknown as { _fiber: { key: unknown } })._fiber.key);
const monter = (props: Record<string, unknown> = {}) => {
  act(() => {
    t = TestRenderer.create(<FloorplanEditor showMeasures showFixtures={false} editable selectedWallId={null} onSelectWall={() => {}} onSelectObject={() => {}} onSelectOpening={() => {}} onEditRoomName={() => {}} {...props} />);
  });
  const hote = t.root.findAllByType(View).find((n) => typeof n.props.onLayout === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')!;
  act(() => hote.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 700 } } }));
};
const cibles = (debut: string) => t.root.findAll((n) => typeof n.type !== 'string' && cle(n).startsWith(debut));

/** Un mur rangé en plusieurs traits a une cote par pièce, `mur@pièce` : c'est de cette pièce-là qu'on le prend. */
const memeMurQue = (pris: string | undefined, cote: string) => {
  const [id, piece] = cote.split('@');
  expect(pris?.split('@').slice(0, piece ? 2 : 1)).toEqual(piece ? [id, piece] : [id]);
};

it('autour de chaque cote, douze points de plus choisissent encore son mur', () => {
  const choisis: string[] = [];
  monter({ onSelectWall: (...mur: (string | null)[]) => choisis.push(mur.slice(0, 2).join('@')) });
  const autour = cibles('autour-cote-');
  expect(autour.length).toBeGreaterThan(3);
  expect(autour.map((n) => cle(n).slice(12)).sort()).toEqual(cibles('doigt-cote-').map((n) => cle(n).slice(11)).sort());
  for (const n of autour) {
    const id = cle(n).slice(12);
    const large = n.findByType(Rect).props;
    const juste = cibles('doigt-cote-').find((n) => cle(n) === `doigt-cote-${id}`)!.findByType(Rect).props;
    // À l'ouverture, l'encre vaut 1 : une unité de la feuille est un point d'écran.
    expect([large.width - juste.width, large.height - juste.height]).toEqual([expect.closeTo(24), expect.closeTo(24)]);
    act(() => n.props.onPress());
    memeMurQue(choisis.pop(), id);
  }
});

it('elle est sous tout ce qui se touche : arcs, murs, meubles, noms et cotes', () => {
  monter();
  const ordre = t.root.findAll((n) => typeof n.type !== 'string').map(cle);
  const rangs = (debut: string) => ordre.flatMap((k, i) => (k.startsWith(debut) ? [i] : []));
  for (const devant of ['doigt-arc-', 'halo-', 'prise-', 'doigt-nom-', 'doigt-cote-']) {
    expect(rangs(devant).length).toBeGreaterThan(0);
    expect(Math.min(...rangs(devant))).toBeGreaterThan(Math.max(...rangs('autour-cote-')));
  }
});

it('le mur choisi n’en a pas : toucher à côté de lui le lâche', () => {
  const id = useScanStore.getState().walls[0].id;
  monter({ selectedWallId: id });
  expect(cibles('autour-cote-').length).toBeGreaterThan(0);
  expect(cibles('autour-cote-').filter((n) => cle(n) === `autour-cote-${id}`)).toHaveLength(0);
});

it('en lecture, une cote se lit et ne se touche pas', () => {
  monter({ editable: false });
  expect(cibles('autour-cote-')).toHaveLength(0);
});

it('deux tolérances qui se recouvrent : la cote la plus proche du doigt gagne, pas la dernière peinte', () => {
  const choisis: string[] = [];
  // Sans baie : une fenêtre à treize points du doigt passe avant le mur, et c'est voulu.
  act(() => useScanStore.setState({ openings: [] }));
  monter({ onSelectWall: (...mur: (string | null)[]) => choisis.push(mur.slice(0, 2).join('@')) });
  const hote = t.root.findAll((n) => typeof n.props.onTouchStart === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')[0];
  const autour = cibles('autour-cote-');
  for (const visee of autour) {
    const r = visee.findByType(Rect).props;
    const { ancre, reduit } = visee.props;
    // Le milieu du chiffre, à trois points près : ni tout à fait dessus, ni plus près d'une autre.
    const p = { x: ancre.x + (r.x + r.width / 2) * reduit + 3, y: ancre.y + (r.y + r.height / 2) * reduit + 3 };
    act(() => hote.props.onTouchStart({ nativeEvent: { pageX: p.x, pageY: p.y, locationX: p.x, locationY: p.y, touches: [1] } }));
    // Quelle que soit la cible qui a reçu l'appui.
    for (const recue of autour) {
      act(() => recue.props.onPress());
      memeMurQue(choisis.pop(), cle(visee).slice(12));
    }
  }
});

/*
  LE COMPTE DES 18 APPUIS (31/12) : à trois points de « 2,26 m », la porte
  dessinée à dix points de là s'ouvrait à la place du mur.
*/
it('entre une cote et une baie, la plus proche du doigt gagne ; le vide de la baie reste à la baie', () => {
  const choisis: string[] = [];
  monter({ onSelectWall: (id: string | null) => choisis.push(`mur:${id}`), onSelectOpening: (id: string | null) => choisis.push(`baie:${id}`) });
  const hote = t.root.findAll((n) => typeof n.props.onTouchStart === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')[0];
  const poser = (p: { x: number; y: number }) =>
    act(() => hote.props.onTouchStart({ nativeEvent: { pageX: p.x, pageY: p.y, locationX: p.x, locationY: p.y, touches: [1] } }));
  const porte = useScanStore.getState().openings.filter((o) => o.type === 'door').sort((a, b) => Math.max(b.a.z, b.b.z) - Math.max(a.a.z, a.b.z))[0];
  const baie = t.root.findAllByType(G).find((n) => n.props.testID === `baie-${porte.id}`)!;
  const l = baie.findAllByType(Line)[0].props;
  const vide = { x: (l.x1 + l.x2) / 2, y: (l.y1 + l.y2) / 2 };
  const cotes = cibles('doigt-cote-').map((n) => {
    const r = n.findByType(Rect).props;
    const { ancre, reduit } = n.props;
    return { id: cle(n).slice(11), haut: r.height, x: ancre.x + (r.x + r.width / 2) * reduit, y: ancre.y + (r.y + r.height / 2) * reduit };
  });
  // La cote sous la porte d'entrée, son chiffre couché.
  const cote = cotes.filter((q) => q.y > vide.y).sort((a, b) => Math.hypot(a.x - vide.x, a.y - vide.y) - Math.hypot(b.x - vide.x, b.y - vide.y))[0];
  poser({ x: cote.x, y: cote.y - cote.haut / 2 - 1 });
  act(() => baie.props.onPress());
  expect(choisis).toEqual([`mur:${cote.id}`]);
  poser(vide);
  act(() => baie.props.onPress());
  expect(choisis.slice(1)).toEqual([`baie:${porte.id}`]);
});
