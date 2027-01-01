/**
 * « ANNULER » RESTE DANS « DÉCORER » TANT QU'IL Y A UN GESTE À DÉFAIRE — on peignait
 * un mur, on posait un objet, « Terminer » : au retour, la flèche avait disparu, et
 * avec elle le moyen de reprendre l'objet comme la peinture. Chaque détour (un mur,
 * les lampes, les idées) remettait le compte à zéro, ou à un.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { DecorSheet } from '../src/components/DecorSheet';
import { EclairageSheet } from '../src/components/EclairageSheet';
import { IdeesMeublesSheet } from '../src/components/IdeesMeublesSheet';
import { Iso3DView } from '../src/components/Iso3DView';
import { objetNeuf } from '../src/components/mur/articles';
import { facesDeLaPiece } from '../src/components/mur/useMurEn3D';
import { catalogItem } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';

// La vue native sait tenir un objet : sans cela, « Décorer » ne mène à aucun mur.
Object.assign(jest.requireMock('react-native-room-scan'), { saitTenir: () => true, tenirUnObjet() {}, bougerUnObjet() {}, lacherUnObjet() {}, estomperDesObjets() {} });

const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as WallSeg;
const MURS = [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('o', 0, 4, 0, 0)];
let t: TestRenderer.ReactTestRenderer;
beforeEach(() => {
  jest.useFakeTimers();
  act(() => {
    st().reset();
    useScanStore.setState({ screen: 'result', scanName: 'T2', walls: MURS, openings: [], objects: [], rooms: [{ id: 'r', name: 'Salon', wallIds: MURS.map((w) => w.id), floor: null }] as never, gesteDOuverture: 'decorer' });
    // Un geste du plan, d'avant « Décorer » : il n'est pas à lui.
    st().setRoomName('r', 'Séjour');
  });
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  attendre(1000);
});
afterEach(() => { act(() => t.unmount()); jest.useRealTimers(); });

const attendre = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
const decor = () => t.root.findByType(DecorSheet);
const boutons = (nom: string) => decor().findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function');
const toucher = (nom: string) => act(() => boutons(nom)[0].props.onPress());
const ANNULER = 'Annuler le dernier changement';
const offert = () => decor().props.visible && boutons(ANNULER).length > 0;
const etat = () => [st().rooms[0].peinture ?? '-', st().objects.length, st().ceiling.length, st().rooms[0].name].join(' ');

/** Du mur touché dans « Décorer » jusqu'à « Terminer », en y faisant `faire`. */
const surUnMur = (faire: () => void) => {
  const f = facesDeLaPiece('r')[0];
  act(() => decor().props.onMur({ piece: 'r', ...f, ici: { x: 2, y: 1.4 } }));
  attendre(2500);
  const couche = () => t.root.findAllByType(Iso3DView).map((v) => v.props.surCouche).find(Boolean);
  expect(couche()).toBeTruthy();
  act(faire);
  const vue = { cle: 'c', orbite: [], layout: { w: 390, h: 800 }, scene: {}, posee: true } as never;
  act(() => couche()(vue).props.onFinir());
  attendre(2500);
  expect(decor().props.visible).toBe(true);
};
const accrocher = (cle: string, x: number) => () => {
  const i = catalogItem(cle)!;
  st().mettreTousAuMur([objetNeuf(i, 'r', facesDeLaPiece('r')[0].face, { x, y: 1.2, w: i.w, h: i.h, d: i.d }, 0)], []);
};
/** Défait tout ce qui s'offre, et rend ce qu'on a vu après chaque appui. */
const toutDefaire = () => {
  const vus: string[] = [];
  while (offert() && vus.length < 20) { toucher(ANNULER); vus.push(etat()); }
  return vus;
};

it('peindre, poser un objet, Terminer : l’objet, puis la peinture, puis plus rien', () => {
  expect(offert()).toBe(false);
  toucher('Murs : Vert sauge');
  expect(offert()).toBe(true);
  surUnMur(accrocher('miroirRond', 2));
  expect(etat()).toBe('sauge 1 0 Séjour');
  expect(toutDefaire()).toEqual(['sauge 0 0 Séjour', '- 0 0 Séjour']);
  // Le nom donné sur le plan, avant d'entrer, n'est pas à défaire ici.
  expect(st().canUndo).toBe(true);
});

it('deux objets, une autre teinte, un second mur : tout se défait, le dernier d’abord', () => {
  toucher('Murs : Vert sauge');
  surUnMur(() => { accrocher('miroirRond', 1)(); accrocher('horloge', 3)(); });
  toucher('Murs : Terracotta');
  surUnMur(accrocher('affiche', 4));
  expect(toutDefaire()).toEqual(['terracotta 2 0 Séjour', 'sauge 2 0 Séjour', 'sauge 1 0 Séjour', 'sauge 0 0 Séjour', '- 0 0 Séjour']);
});

it('rien posé, ou repris sur place : seule la peinture reste à défaire ; sans elle, rien', () => {
  surUnMur(() => {});
  expect(offert()).toBe(false);
  surUnMur(() => { accrocher('miroirRond', 2)(); st().undo(); });
  expect(offert()).toBe(false);
  toucher('Murs : Vert sauge');
  surUnMur(() => { accrocher('miroirRond', 2)(); st().undo(); });
  expect(toutDefaire()).toEqual(['- 0 0 Séjour']);
});

it('les lampes et les meubles non plus ne font pas oublier la peinture', () => {
  toucher('Murs : Vert sauge');
  act(() => decor().props.onEclairer('r'));
  attendre(1000);
  act(() => t.root.findByType(EclairageSheet).props.onPoser({ retirer: [], fixtures: [], ceiling: [{ id: 'l', kind: 'dcl', at: { x: 2, z: 2 }, roomId: 'r' }] } as never, 'r'));
  attendre(1000);
  act(() => decor().props.onIdees('r'));
  attendre(1000);
  act(() => t.root.findByType(IdeesMeublesSheet).props.onClose());
  attendre(1000);
  const vus = toutDefaire();
  expect(vus[vus.length - 1]).toBe('- 0 0 Séjour');
});

it('fermé puis rouvert, on repart de zéro : ce qu’on a gardé en fermant ne s’y défait plus', () => {
  toucher('Murs : Vert sauge');
  act(() => decor().props.onClose());
  attendre(1000);
  act(() => { useScanStore.setState({ gesteDOuverture: 'decorer' }); });
  act(() => t.unmount());
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  attendre(1000);
  expect(decor().props.visible).toBe(true);
  expect(offert()).toBe(false);
});
