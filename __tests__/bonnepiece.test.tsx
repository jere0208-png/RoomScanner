/**
 * LA BONNE PIÈCE, ET SANS DÉTOUR — essais du tour 2 (3D et plan en lecture).
 *
 *  — « Pièce isolée » se rangeait par son RANG : une pièce retirée, et le
 *    Bureau isolé devenait l'Entrée ; à l'étage, le menu comptait les pièces
 *    d'en bas et montrait la mauvaise ;
 *  — décorer la chambre puis « Visiter » ouvrait la visite au séjour ;
 *  — un onglet de « Décorer » s'ouvrait défilé là où l'on avait laissé l'autre ;
 *  — en lecture, un nom posé sur un meuble ne répondait pas au doigt.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { ScrollView, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { DecorSheet } from '../src/components/DecorSheet';
import { ActionSheet, PromptSheet, type ActionData } from '../src/components/Sheet';
import { hauteurDeLaPiece, roomParts } from '../src/geometry/floorplan';
import { Exploration } from '../src/components/Exploration';
import { FixtureLayer } from '../src/components/FixtureLayer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { Iso3DView } from '../src/components/Iso3DView';
import { ResultScreen } from '../src/screens/ResultScreen';
import { Toolbar3D } from '../src/screens/result/ResultToolbar';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});
beforeEach(() => {
  act(() => {
    useUsage.setState({ modeElec: false });
    useScanStore.getState().reset();
    useScanStore.getState().ouvrirExemple();
  });
});

const t = () => arbre!.root;
const bouton = (nom: string) =>
  t().findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function', { deep: false })[0];
const appuyer = (nom: string) => {
  expect([nom, !!bouton(nom)]).toEqual([nom, true]);
  act(() => bouton(nom).props.onPress());
};
const attendre = () => {
  for (let k = 0; k < 10; k++) act(() => jest.advanceTimersByTime(200));
};
const idDe = (nom: string) => useScanStore.getState().rooms.find((r) => r.name === nom)!.id;
/** L'écran du plan, passé en 3D. */
const enVolume = () => {
  act(() => {
    arbre = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of t().findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { width: 390, height: 520 } } });
  });
  appuyer('3D');
  attendre();
};
const maquette = () => t().findAllByType(Iso3DView)[0].props.focusRoomId;
const barre = () => t().findByType(Toolbar3D).props;

describe('« Pièce isolée » suit sa pièce', () => {
  it('une autre pièce retirée : elle reste ; elle-même retirée : tout le logement', () => {
    enVolume();
    const bureau = idDe('Bureau');
    act(() => barre().setPieceIsolee(bureau));
    expect(maquette()).toBe(bureau);
    act(() => useScanStore.getState().removeRoom(useScanStore.getState().rooms[0].id));
    expect(maquette()).toBe(bureau);
    act(() => useScanStore.getState().removeRoom(bureau));
    expect(maquette()).toBeNull();
  });

  it('à l’étage, le menu ne propose que ses pièces', () => {
    const st = useScanStore.getState();
    const haut = <T extends { id: string }>(o: T) => ({ ...o, id: `h-${o.id}`, niveau: 1 });
    act(() =>
      useScanStore.setState({
        walls: [...st.walls, ...st.walls.map(haut)],
        rooms: [...st.rooms, ...st.rooms.map((r) => ({ ...haut(r), name: `${r.name} du haut`, wallIds: r.wallIds?.map((w) => `h-${w}`) }))],
      } as never),
    );
    enVolume();
    act(() => useScanStore.getState().allerAuNiveau(1));
    expect(barre().pieces).toHaveLength(st.rooms.length);
    for (const p of barre().pieces) expect(p.id).toMatch(/^h-/);
    act(() => barre().setPieceIsolee(`h-${idDe('Bureau')}`));
    expect(maquette()).toBe(`h-${idDe('Bureau')}`);
    // Redescendu : cette pièce n'est pas ici, tout le logement revient.
    act(() => useScanStore.getState().allerAuNiveau(0));
    expect(maquette()).toBeNull();
  });
});

it('la chambre décorée, « Visiter » s’y ouvre — une fois', () => {
  enVolume();
  const visite = () => t().findByType(Exploration).props;
  const chambre = idDe('Chambre');
  appuyer('Décorer');
  const feuille = t().findByType(DecorSheet);
  act(() => feuille.findAll((n) => n.props.accessibilityLabel === 'Chambre' && !!n.props.onPress)[0].props.onPress());
  // Regardée sans rien changer : l'entrée habituelle.
  expect(visite().pieceInitiale).toBeNull();
  act(() => feuille.findAll((n) => n.props.accessibilityLabel === 'Murs : Vert sauge' && !!n.props.onPress)[0].props.onPress());
  expect(visite().pieceInitiale).toBe(chambre);
  act(() => visite().onClose());
  expect(visite().pieceInitiale).toBeNull();
});

it('un onglet de « Décorer » s’ouvre en haut', () => {
  act(() => {
    arbre = TestRenderer.create(<DecorSheet visible onClose={jest.fn()} />);
  });
  const defile = jest.fn();
  // La liste de la feuille : la seule qui défile de haut en bas.
  const liste = t().findAllByType(ScrollView).find((n) => !n.props.horizontal)!;
  (liste.instance as unknown as { scrollTo: unknown }).scrollTo = defile;
  appuyer('Meubles');
  expect(defile).toHaveBeenCalledWith({ y: 0, animated: false });
  defile.mockClear();
  appuyer('Meubles');
  expect(defile).not.toHaveBeenCalled();
});

describe('un nom posé sur un meuble', () => {
  /** Une chambre que son lit remplit : le nom ne trouve pas de place libre. */
  const plan = (props: { editable: boolean } & Record<string, unknown>) => {
    const mur = (id: string, ax: number, az: number, bx: number, bz: number) => ({
      id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r1',
    });
    act(() => {
      useScanStore.setState({
        walls: [mur('n', 0, 0, 3, 0), mur('e', 3, 0, 3, 3), mur('s', 3, 3, 0, 3), mur('w', 0, 3, 0, 0)],
        openings: [], fixtures: [], ceiling: [], photos: [],
        objects: [{ id: 'lit', category: 'bed', width: 2.8, depth: 2.8, height: 0.5, confidence: 'high', roomId: 'r1', transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1.5, 0.25, 1.5, 1] }],
        rooms: [{ id: 'r1', name: 'Chambre', floor: null }],
        showFurniture: true, showSurfaces: true,
      } as never);
      arbre = TestRenderer.create(<FloorplanEditor showMeasures={false} selectedWallId={null} onSelectWall={() => {}} {...props} />);
    });
    act(() => t().findAllByType(View)[0].props.onLayout?.({ nativeEvent: { layout: { width: 390, height: 560 } } }));
    // Du dessous vers le dessus : la cible du nom, le lit, la couche des appareils.
    return t().findAll((n) => n.props.testID === 'doigt-nom-r1' || /^Meuble Lit/.test(n.props.accessibilityLabel ?? '') || n.type === FixtureLayer)
      .map((n) => (n.type === FixtureLayer ? 'appareils' : n.props.testID ? 'nom' : 'lit')).filter((x, i, l) => x !== l[i - 1]);
  };
  const nom = () => t().findAll((n) => n.props.testID === 'doigt-nom-r1' && typeof n.props.onPress === 'function')[0].props;

  it('en lecture, il ouvre le menu de la pièce', () => {
    const ouvrir = jest.fn();
    plan({ editable: false, onEditRoomName: ouvrir });
    act(() => nom().onPress());
    expect(ouvrir).toHaveBeenCalledWith('r1');
  });

  it('en édition le meuble garde le doigt ; sur le plan électrique, l’appareil', () => {
    expect(plan({ editable: true, onSelectObject: jest.fn() })).toEqual(['nom', 'lit', 'appareils']);
    act(() => {
      arbre!.unmount();
      useUsage.setState({ modeElec: true });
    });
    expect(plan({ editable: false, onEditRoomName: jest.fn() })).toEqual(['nom', 'appareils']);
  });
});

describe('le menu d’une pièce règle CETTE pièce (contrôle du 30/12)', () => {
  /** L'action du menu ouvert, par son libellé. */
  const action = (label: string) =>
    t()
      .findAllByType(ActionSheet)
      .flatMap((n) => (n.props.data as ActionData | null)?.actions ?? [])
      .find((a) => a.label === label);
  const toucherLeNom = (id: string) => act(() => t().findByType(FloorplanEditor).props.onEditRoomName(id));
  const saisie = () => (t().findAllByType(PromptSheet).map((n) => n.props.data).find(Boolean) ?? null) as { onSubmit: (v: string) => void } | null;
  const hauteur = (id: string) => {
    const { walls, rooms } = useScanStore.getState();
    return hauteurDeLaPiece(roomParts(walls, rooms).find((p) => p.roomId === id)!);
  };

  it('« Hauteur sous plafond » : au premier appui, puis après avoir choisi une autre pièce', () => {
    act(() => {
      arbre = TestRenderer.create(<ResultScreen />);
    });
    const [chambre, bureau] = [idDe('Chambre'), idDe('Bureau')];
    toucherLeNom(chambre);
    act(() => action('Hauteur sous plafond')!.onPress!());
    expect(saisie()).not.toBeNull();
    const avant = hauteur(chambre);
    toucherLeNom(bureau);
    act(() => action('Hauteur sous plafond')!.onPress!());
    act(() => saisie()!.onSubmit('2,20'));
    expect(hauteur(bureau)).toBeCloseTo(2.2, 6);
    expect(hauteur(chambre)).toBe(avant);
  });
});
