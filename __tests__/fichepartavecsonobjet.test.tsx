/**
 * AUCUNE FICHE NE SURVIT À CE QU'ELLE DÉCRIT — décision du patron, 31/12 :
 * « si on supprime le mur, la fiche doit disparaître car elle ne sert plus à la
 * modification de celui-ci s'il n'existe plus ».
 *
 * La carte partait bien, mais ce qui était choisi restait en mémoire : « Annuler »
 * rouvrait la fiche toute seule, et pour une note, un spot ou une cote, les outils
 * du bas restaient cachés sous une fiche qui n'était plus là : un trou.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Path, Polygon } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { CeilingBar } from '../src/components/CeilingBar';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { ObjectBar } from '../src/components/ObjectBar';
import { RoomBar } from '../src/components/RoomBar';
import { ActionSheet, PromptSheet } from '../src/components/Sheet';
import { OuvertureSheet } from '../src/components/MurNeufSheet';
import { StripBar, type StripAction } from '../src/components/StripBar';
import type { WallSeg } from '../src/geometry/floorplan';
import { recalculerLesPieces } from '../src/native/useRoomScan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { ElecSheet } from '../src/screens/result/ElecSheet';
import { LaserSheet } from '../src/screens/result/LaserSheet';
import { RoomNameSheet } from '../src/screens/result/RoomNameSheet';
import { Toolbar2D } from '../src/screens/result/ResultToolbar';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { light } from '../src/theme';
import { useAstuce } from '../src/ui/astuce';
import { SOLAIRES } from '../src/ui/solaires';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let t: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => t.unmount()));

const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number, type = 'wall'): WallSeg =>
  ({ id, type, a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as WallSeg;
const meuble = (id: string, x: number, z: number, category = 'bed') => ({
  id, category, width: 0.8, depth: 0.6, height: 0.5, roomId: x > 4 ? 'b' : 'a',
  transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0.25, z, 1],
});
const spot = (id: string, x: number, row?: string) => ({ id, kind: 'spot', roomId: 'b', at: { x, z: 1.5 }, ...(row ? { row } : {}) });

/** Deux pièces qui se touchent : `a` à gauche, `b` à droite. */
const PLAN = {
  screen: 'result', scanName: 'Studio', photos: [], fixtures: [],
  walls: [
    mur('n', 0, 0, 4, 0), mur('c', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('o', 0, 3, 0, 0),
    mur('n2', 4, 0, 8, 0), mur('e2', 8, 0, 8, 3), mur('s2', 8, 3, 4, 3),
  ],
  openings: [mur('porte', 1, 0, 1.9, 0, 'door'), mur('fenetre', 8, 1, 8, 2, 'window')],
  objects: [meuble('lit', 6, 1.5), meuble('coffre', 2, 1.5, 'caisson')],
  rooms: [
    { id: 'a', name: 'Salon', floor: null, wallIds: ['n', 'c', 's', 'o'] },
    { id: 'b', name: 'Chambre', floor: null, wallIds: ['c', 'n2', 'e2', 's2'] },
  ],
  notes: [{ id: 'mot', at: { x: 6, z: 2 }, text: 'Colonne' }],
  mesures: [{ id: 'cote', a: { x: 5, z: 1 }, b: { x: 7, z: 1 } }],
  ceiling: [spot('seul', 5), spot('l1', 6, 'ligne'), spot('l2', 7, 'ligne')],
};
const editeur = () => t.root.findByType(FloorplanEditor);
const bouton = (nom: string) =>
  t.root.findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function');
const monter = (plan: object = {}, edition = true) => {
  act(() => {
    useUsage.setState({ modeElec: false });
    st().reset();
    useScanStore.setState({ ...PLAN, ...plan } as never);
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => jest.advanceTimersByTime(300));
  act(() =>
    editeur().findAllByType(View).find((n) => typeof n.props.onLayout === 'function')!
      .props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 640 } } }),
  );
  if (edition) act(() => bouton('Édition').pop()!.props.onPress());
  act(() => jest.advanceTimersByTime(600));
};

/** Les fiches à l'écran, tous genres confondus. */
const fiches = () => [StripBar, RoomBar, CeilingBar, ObjectBar].flatMap((G) => t.root.findAllByType(G as never)).length;
/** Les outils du bas se touchent : la place de la fiche leur est rendue. */
const outils = () =>
  t.root
    .findAll((n) => typeof n.props.onTouchStart === 'function' && n.findAllByType(Toolbar2D).length > 0)
    .pop()!.props.pointerEvents === 'box-none';
const CHOIX = [
  'selectedWallId', 'selectedOpeningId', 'selectedObjectId', 'selectedRoomId',
  'selectedCeilingId', 'selectedCeilingRow', 'selectedNoteId', 'selectedMesureId',
] as const;
const tenus = () => CHOIX.map((k) => editeur().props[k]).filter((x) => x !== null && x !== undefined);
const plusRien = () => expect([fiches(), tenus(), outils()]).toEqual([0, [], true]);

const plan = (nom: string, ...x: unknown[]) => () => act(() => editeur().props[nom](...x));
const auMagasin = (nom: string, ...x: unknown[]) => () => act(() => (st() as never as Record<string, (...y: unknown[]) => void>)[nom](...x));
const avecSesCotes = (id: string) => () => {
  plan('onSelectObject', id)();
  act(() => bouton('Mesures du meuble').pop()!.props.onPress());
};
const leRetour = () => {
  // Un bout de maçonnerie : le mur touché est entier, « Une partie » s'y demande.
  act(() => editeur().findAllByType(Polygon).filter((p) => p.props.accessibilityLabel === 'Mur')[0].props.onPress());
  act(() => bouton('Une partie du mur').pop()!.props.onPress());
};

describe.each([
  ['un mur', plan('onSelectWall', 'n'), auMagasin('removeWall', 'n')],
  ['une porte', plan('onSelectOpening', 'porte'), auMagasin('removeOpening', 'porte')],
  ['une fenêtre', plan('onSelectOpening', 'fenetre'), auMagasin('removeOpening', 'fenetre')],
  ['la porte d’un mur retiré', plan('onSelectOpening', 'porte'), auMagasin('removeWall', 'n')],
  ['un retour, avec son mur', leRetour, auMagasin('removeWall', 'n')],
  ['un meuble', plan('onSelectObject', 'lit'), auMagasin('removeObject', 'lit')],
  ['un meuble et ses mesures', avecSesCotes('lit'), auMagasin('removeObject', 'lit')],
  ['le meuble d’une pièce retirée', avecSesCotes('lit'), auMagasin('removeRoom', 'b')],
  ['un caisson', avecSesCotes('coffre'), auMagasin('removeObject', 'coffre')],
  ['un luminaire', plan('onSelectCeiling', 'seul'), auMagasin('removeCeiling', 'seul')],
  ['le luminaire d’une pièce retirée', plan('onSelectCeiling', 'seul'), auMagasin('removeRoom', 'b')],
  ['une ligne de spots', plan('onSelectCeiling', 'l1'), auMagasin('removeCeilingRow', 'ligne')],
  ['une pièce', plan('onSelectRoom', 'b'), auMagasin('removeRoom', 'b')],
  ['une note', plan('onSelectNote', 'mot'), auMagasin('removeNote', 'mot')],
  ['la note d’une pièce retirée', plan('onSelectNote', 'mot'), auMagasin('removeRoom', 'b')],
  ['une cote', plan('onSelectMesure', 'cote'), auMagasin('removeMesure', 'cote')],
] as [string, () => void, () => void][])('%s', (_nom, choisir, retirer) => {
  it('sa fiche part avec, sans trou ; « Annuler » puis « Refaire » ne la rouvrent pas', () => {
    monter();
    choisir();
    // Sinon l'épreuve ne prouve rien.
    expect(fiches()).toBe(1);
    expect(outils()).toBe(false);
    retirer();
    plusRien();
    auMagasin('undo')();
    plusRien();
    auMagasin('redo')();
    plusRien();
  });
});

it('ce qu’on vient de poser, puis d’annuler, ne laisse pas sa fiche', () => {
  monter();
  auMagasin('addNote', 'Tableau', { x: 1, z: 1 })();
  plan('onSelectNote', st().notes.find((n) => n.text === 'Tableau')!.id)();
  expect(fiches()).toBe(1);
  auMagasin('undo')();
  plusRien();
});

describe('la corbeille du mur, sur le plan', () => {
  /* MIS À JOUR — celle du meuble, qu'elle copiait, est entrée dans sa fiche. */
  it('est la corbeille commune, blanche sur rouge, sous un doigt de 46 points', () => {
    monter();
    plan('onSelectWall', 'n')();
    const b = bouton('Retirer le mur').pop()!;
    const { width, backgroundColor } = StyleSheet.flatten(b.props.style) as { width: number; backgroundColor: string };
    expect([width, b.props.hitSlop.top, backgroundColor]).toEqual([34, 6, light.danger]);
    expect(b.findAllByType(Path).map((p) => [p.props.d, p.props.fill])).toEqual([[SOLAIRES.supprimer, '#FFFFFF']]);
  });

  it.each([
    ['la corbeille du plan', () => act(() => bouton('Retirer le mur').pop()!.props.onPress())],
    ['« Retirer » de la fiche', () => action('Retirer')],
  ] as [string, () => void][])('%s : la fiche part, « Mur retiré · Annuler » reste', (_nom, retirer) => {
    monter();
    plan('onSelectWall', 'n')();
    retirer();
    plusRien();
    const dit = useAstuce.getState().courante!;
    expect([dit.texte, dit.action!.label]).toEqual(['Mur retiré, avec 1 ouverture.', 'Annuler']);
    act(() => dit.action!.faire());
    expect(st().walls.some((w) => w.id === 'n')).toBe(true);
    plusRien();
  });
});

const action = (nom: string) => {
  const a = (t.root.findAllByType(StripBar).pop()!.props.actions as StripAction[]).find((x) => (x.mot ?? x.label) === nom || x.label.startsWith(nom))!;
  act(() => a.onPress());
};
const menu = () => t.root.findAllByType(ActionSheet).map((n) => n.props.data).find((d) => !!d) ?? null;
const saisie = () => t.root.findAllByType(PromptSheet).map((n) => n.props.data).find((d) => !!d) ?? null;

it.each(['Mesures', 'Épaisseur', 'Type', 'Bouger'])('« %s » ouvert : la fenêtre part avec le mur', (nom) => {
  monter();
  plan('onSelectWall', 'n')();
  action(nom);
  expect(menu() ?? saisie()).not.toBeNull();
  auMagasin('removeWall', 'n')();
  expect([menu(), saisie()]).toEqual([null, null]);
  plusRien();
});

it('le télémètre ouvert sur un mur part avec lui', () => {
  monter();
  act(() => useUsage.setState({ modeElec: true }));
  plan('onSelectWall', 'n')();
  action('Laser');
  const laser = () => t.root.findByType(LaserSheet).props.cible;
  expect(laser()).not.toBeNull();
  auMagasin('removeWall', 'n')();
  expect(laser()).toBeNull();
});

it('le mur vu de face se ferme : plus de page « Ce mur n’existe plus »', () => {
  monter();
  plan('onSelectWall', 'n')();
  action('De face');
  expect(t.root.findByType(ElecSheet).props.visible).toBe(true);
  auMagasin('removeWall', 'n')();
  expect(t.root.findByType(ElecSheet).props.visible).toBe(false);
});

it('l’appareil tenu sur son mur vu de face : lâché quand il part, la page se ferme quand c’est le mur', () => {
  const prise = { id: 'pc', kind: 'prise', wallId: 'n', along: 3, side: 1, height: 0.3 };
  monter({ fixtures: [prise] });
  const etabli = () => t.root.findByType(ElecSheet).props;
  plan('onSelectFixture', 'pc', 'n')();
  expect([etabli().visible, etabli().selectedId]).toEqual([true, 'pc']);
  auMagasin('removeFixture', 'pc')();
  expect([etabli().visible, etabli().selectedId]).toEqual([true, null]);
  auMagasin('undo')();
  expect(etabli().selectedId).toBeNull();
  plan('onSelectFixture', 'pc', 'n')();
  auMagasin('removeWall', 'n')();
  expect([etabli().visible, etabli().selectedId]).toEqual([false, null]);
});

it('les cotes d’une porte : la feuille part avec le mur, « Annuler » ne la rouvre pas', () => {
  monter();
  plan('onSelectOpening', 'porte')();
  action('Position');
  const feuille = () => t.root.findByType(OuvertureSheet).props.ouverture;
  expect(feuille()?.id).toBe('porte');
  auMagasin('removeWall', 'n')();
  expect(feuille()).toBeNull();
  auMagasin('undo')();
  expect(feuille()).toBeNull();
});

it('renommer une pièce retirée ne passe pas à la dernière qui reste', () => {
  monter();
  plan('onSelectRoom', 'b')();
  act(() => t.root.findByType(RoomBar).props.onName());
  expect(t.root.findByType(RoomNameSheet).props.visible).toBe(true);
  auMagasin('removeRoom', 'b')();
  expect(t.root.findByType(RoomNameSheet).props.visible).toBe(false);
});

it('une note qu’on déplaçait, puis retirée : le plan n’attend plus de point', () => {
  monter();
  plan('onSelectNote', 'mot')();
  action('Déplacer');
  expect(editeur().props.placing).toBe(true);
  auMagasin('removeNote', 'mot')();
  expect(editeur().props.placing).toBe(false);
  plusRien();
});

it('exception : une question ouverte dans le même geste, pour autre chose, reste', () => {
  monter();
  plan('onSelectWall', 'n')();
  act(() => {
    st().removeWall('n');
    editeur().props.onEditRoomName('b');
    // En Édition, le nom n'ouvre plus de menu : la question vient de la barre.
    t.root.findByType(Toolbar2D).props.setMenu({ title: 'Autre chose', actions: [] });
  });
  expect(tenus()).toEqual(['b']);
  expect(menu()).not.toBeNull();
});

it('« Recalculer les pièces » : la fiche d’un mur refondu dans son voisin part, celle d’un mur gardé reste', () => {
  const coupe = { walls: [mur('long', 0, 0, 3, 0), mur('court', 3, 0, 4, 0), ...PLAN.walls.slice(1)], openings: [] };
  monter(coupe);
  plan('onSelectWall', 'court')();
  expect(fiches()).toBe(1);
  act(() => recalculerLesPieces());
  expect(st().walls.some((w) => w.id === 'court')).toBe(false);
  plusRien();
  act(() => t.unmount());
  monter();
  plan('onSelectWall', 'o')();
  act(() => recalculerLesPieces());
  expect([fiches(), tenus()]).toEqual([1, ['o']]);
});

it.each([
  ['une porte', () => plan('onSelectOpening', 'porte')(), auMagasin('removeWall', 'n')],
  ['un meuble', () => plan('onSelectObject', 'lit')(), auMagasin('removeRoom', 'b')],
] as [string, () => void, () => void][])('%s ouverte au toucher, sans « Édition » : la même règle', (_nom, toucher, retirer) => {
  monter({}, false);
  toucher();
  expect(tenus()).toHaveLength(1);
  retirer();
  plusRien();
  auMagasin('undo')();
  plusRien();
});
