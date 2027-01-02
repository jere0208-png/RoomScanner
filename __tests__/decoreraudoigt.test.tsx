/**
 * DÉCORER AU DOIGT — un mur touché se peint seul, le soir allume les lampes du plan,
 * le doigt gardé sur la pièce montre celle d'avant. Rien d'autre ne s'écrit.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}), removeItem: jest.fn(async () => {}) }));
import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { DecorSheet, MUR_A_PEINDRE } from '../src/components/DecorSheet';
import { Iso3DView } from '../src/components/Iso3DView';
import { facesDeLaPiece, type MurTouche } from '../src/components/mur/useMurEn3D';
import type { WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as WallSeg;
/* Le mur du nord est en deux morceaux, comme après un refend retiré. */
const MURS = [mur('n1', 0, 0, 2, 0), mur('n2', 2, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('o', 0, 4, 0, 0)];
const LAMPE = { id: 'l', kind: 'dcl', at: { x: 2, z: 2 }, roomId: 'r' };

let arbre: ReactTestRenderer;
const onMur = jest.fn();
const onEclairer = jest.fn();
let touche: MurTouche | null = null;
const feuille = (plus: Partial<React.ComponentProps<typeof DecorSheet>> = {}) => (
  <DecorSheet visible onClose={jest.fn()} pieceInitiale="r" chercherMur={() => touche} onMur={onMur} onEclairer={onEclairer} {...plus} />
);
const nomme = (nom: string): ReactTestInstance[] => arbre.root.findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function');
const appuyer = (nom: string) => act(() => nomme(nom)[0].props.onPress());
const textes = () => arbre.root.findAllByType(Text).map((t) => [t.props.children].flat(9).join('')).join(' | ');
const vue = () => arbre.root.findByType(Iso3DView).props;
const toucher = () => act(() => { vue().onAppui(100, 100, {}); });
const cadre = () => arbre.root.findAll((n) => n.props.testID === 'cadre-photo-decor' && n.props.onTouchStart)[0].props;
const evt = (x: number, y: number, n = 1) => ({ nativeEvent: { pageX: x, pageY: y, touches: Array(n).fill({}) } });
const face = (id: string) => {
  const f = facesDeLaPiece('r').find((x) => x.face.murs.includes(id))!;
  return { piece: 'r', ...f, ici: { x: 1, y: 1 } };
};

beforeEach(() => {
  jest.useFakeTimers();
  onMur.mockClear();
  onEclairer.mockClear();
  touche = null;
  st().reset();
  useScanStore.setState({ screen: 'result', walls: MURS, openings: [], objects: [], ceiling: [], fixtures: [], rooms: [{ id: 'r', name: 'Salon', wallIds: MURS.map((w) => w.id), floor: null }, { id: 'q', name: 'Bureau', wallIds: [], floor: null }] as never });
  act(() => { arbre = TestRenderer.create(feuille()); });
});
afterEach(() => {
  act(() => arbre.unmount());
  jest.useRealTimers();
});

it('un mur touché se peint seul, tous ses morceaux, en un seul « Annuler »', () => {
  expect(textes()).toContain(MUR_A_PEINDRE);
  touche = face('n1');
  toucher();
  expect(onMur).not.toHaveBeenCalled();
  expect(vue().surCouche).toBeTruthy();
  appuyer('Ce mur : Terracotta');
  expect(st().rooms[0]).toMatchObject({ accents: { n1: 'terracotta', n2: 'terracotta' } });
  expect(st().rooms[0].peinture).toBeUndefined();
  appuyer('Ce mur : Comme la pièce');
  expect(st().rooms[0].accents).toBeUndefined();
  act(() => st().undo());
  expect(st().rooms[0].accents).toEqual({ n1: 'terracotta', n2: 'terracotta' });
  act(() => st().undo());
  expect(st().rooms[0].accents).toBeUndefined();
});

it('on revient à la pièce en retouchant le mur, à côté, ou par « Cette pièce »', () => {
  for (const sortir of [() => toucher(), () => { touche = null; toucher(); }, () => appuyer('Cette pièce')]) {
    touche = face('e');
    toucher();
    expect(nomme('Ce mur : Terracotta').length).toBeGreaterThan(0);
    sortir();
    expect(nomme('Ce mur : Terracotta')).toHaveLength(0);
  }
  appuyer('Murs : Vert sauge');
  expect(st().rooms[0].peinture).toBe('sauge');
});

it('sans viser : « Un mur » prend le premier, puis le suivant, et fait le tour', () => {
  const vus: string[] = [];
  appuyer('Un mur');
  for (let i = 0; i < 4; i++) {
    const nom = arbre.root.findAll((n) => typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith('Ce mur, ') && n.props.onPress)[0];
    vus.push(nom.props.accessibilityLabel);
    act(() => nom.props.onPress());
    act(() => { jest.advanceTimersByTime(600); });
    const pris = facesDeLaPiece('r')[(i + 1) % 4].face;
    const t = (vue().value.theta * Math.PI) / 180;
    expect(pris.nx * Math.sin(t) + pris.nz * Math.cos(t)).toBeGreaterThan(0.9);
  }
  // Et chacun se voit : la pièce tourne jusqu'à l'avoir en face.
  expect(vus.sort()).toEqual(['Ce mur, 4,00 m', 'Ce mur, 4,00 m', 'Ce mur, 5,00 m', 'Ce mur, 5,00 m']);
});

it('la couleur de la pièce, touchée encore, reprend les murs peints à part', () => {
  appuyer('Murs : Vert sauge');
  touche = face('o');
  toucher();
  appuyer('Ce mur : Terracotta');
  appuyer('Cette pièce');
  appuyer('Murs : Vert sauge');
  expect(st().rooms[0].accents).toBeUndefined();
  expect(st().rooms[0].peinture).toBe('sauge');
});

it('un objet se pose sur le mur choisi ; sur les autres onglets, un appui y mène tout droit', () => {
  touche = face('s');
  toucher();
  appuyer('Poser un objet sur ce mur');
  expect(onMur).toHaveBeenLastCalledWith(touche);
  appuyer('Sol');
  toucher();
  expect(onMur).toHaveBeenCalledTimes(2);
});

it('le doigt gardé montre la pièce de l’ouverture, sans rien écrire ; levé, la nouvelle revient', () => {
  const depart = st().rooms;
  // Rien de changé : rien à montrer.
  act(() => cadre().onTouchStart(evt(10, 10)));
  act(() => { jest.advanceTimersByTime(600); });
  expect(vue().avant).toBeNull();
  act(() => cadre().onTouchEnd(evt(10, 10)));
  appuyer('Murs : Vert sauge');
  appuyer('Murs : Terracotta');
  const apres = st().rooms;
  touche = face('n1');
  act(() => cadre().onTouchStart(evt(10, 10)));
  act(() => { jest.advanceTimersByTime(300); });
  expect(vue().avant).toBeNull();
  act(() => { jest.advanceTimersByTime(100); });
  expect(vue().avant.rooms).toBe(depart);
  // Le lever : ni mur choisi, ni changement.
  act(() => cadre().onTouchEnd(evt(10, 10)));
  toucher();
  expect(vue().avant).toBeNull();
  expect(nomme('Ce mur : Terracotta')).toHaveLength(0);
  expect(st().rooms).toBe(apres);
});

it('tourner la pièce, ou deux doigts, ne montrent pas l’avant', () => {
  appuyer('Murs : Vert sauge');
  act(() => cadre().onTouchStart(evt(10, 10)));
  act(() => cadre().onTouchMove(evt(40, 12)));
  act(() => { jest.advanceTimersByTime(900); });
  expect(vue().avant).toBeNull();
  act(() => cadre().onTouchStart(evt(10, 10)));
  act(() => cadre().onTouchStart(evt(90, 10, 2)));
  act(() => { jest.advanceTimersByTime(900); });
  expect(vue().avant).toBeNull();
});

it('« Avant », le bouton : gardé, il montre ; VoiceOver le bascule ; et un détour n’en change pas le départ', () => {
  expect(nomme('Avant')).toHaveLength(0);
  const depart = st().rooms;
  appuyer('Murs : Vert sauge');
  act(() => nomme('Avant')[0].props.onPressIn());
  expect(vue().avant.rooms).toBe(depart);
  act(() => { nomme('Avant')[0].props.onPressOut(); nomme('Avant')[0].props.onPress(); });
  expect(vue().avant).toBeNull();
  appuyer('Avant');
  expect(vue().avant.rooms).toBe(depart);
  appuyer('Avant');
  expect(vue().avant).toBeNull();
  act(() => arbre.update(feuille({ visible: false })));
  act(() => arbre.update(feuille({ reprise: true })));
  appuyer('Avant');
  expect(vue().avant.rooms).toBe(depart);
  // Rouverte à neuf : le départ est celui d'aujourd'hui.
  act(() => arbre.update(feuille({ visible: false })));
  act(() => arbre.update(feuille()));
  expect(nomme('Avant')).toHaveLength(0);
});

it('le soir allume les lampes du plan ; sans lampe, il mène aux idées, puis s’allume au retour', () => {
  appuyer('Voir la pièce le soir');
  expect(onEclairer).toHaveBeenCalledWith('r');
  expect(vue().soir).toBe(false);
  act(() => arbre.update(feuille({ visible: false })));
  act(() => useScanStore.setState({ ceiling: [LAMPE] as never }));
  act(() => arbre.update(feuille({ reprise: true })));
  expect(vue().soir).toBe(true);
  appuyer('Voir la pièce le soir');
  expect(vue().soir).toBe(false);
  appuyer('Voir la pièce le soir');
  expect(vue().soir).toBe(true);
  expect(onEclairer).toHaveBeenCalledTimes(1);
});

it('hors de « Murs », toucher une porte ou ce qui est accroché cherche leur mur', () => {
  const chercherMur = jest.fn(() => touche);
  act(() => arbre.update(feuille({ chercherMur })));
  toucher();
  expect(chercherMur).toHaveBeenLastCalledWith(100, 100, {}, false);
  act(() => arbre.root.findAll((n) => /^Meubles/.test(String(n.props.accessibilityLabel)) && typeof n.props.onPress === 'function')[0].props.onPress());
  touche = face('e');
  toucher();
  expect(chercherMur).toHaveBeenLastCalledWith(100, 100, {}, true);
  expect(onMur).toHaveBeenCalledWith(touche);
});
