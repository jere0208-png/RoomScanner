/**
 * « AJOUTER UNE PIÈCE » DIT LAQUELLE MANQUE.
 *
 * Le scan sait quelle porte donne sur une pièce aperçue et jamais relevée
 * (`versNonReleve`) ; seul le diagnostic du plan le disait.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { RoomScan } from 'react-native-room-scan';
import TestRenderer, { act } from 'react-test-renderer';
import { ActionSheet } from '../src/components/Sheet';
import { SNAPSHOT_OPENINGS, SNAPSHOT_ROOMS, SNAPSHOT_WALLS } from '../src/export/snapshotFixture';
import { portesAScanner } from '../src/geometry/diagnosticPlan';
import { roomParts, type WallSeg } from '../src/geometry/floorplan';
import { deLaPiece } from '../src/geometry/passage';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';

const PARTS = roomParts(SNAPSHOT_WALLS, SNAPSHOT_ROOMS);
/** La pièce de gauche (la porte d'entrée y donne), puis celle de droite (la baie du nord). */
const GAUCHE = PARTS.find((p) => p.labelAt.x < 4)!.roomId;
const DROITE = SNAPSHOT_ROOMS.find((r) => r.id !== GAUCHE)!.id;
const nommees = (g: string, d = 'Chambre') => [{ id: GAUCHE, name: g }, { id: DROITE, name: d }];
const marquees = (...ids: string[]): WallSeg[] => SNAPSHOT_OPENINGS.map((o) => (ids.includes(o.id) ? { ...o, versNonReleve: true } : o));

describe('le nom de ce qui reste à scanner', () => {
  it('une porte : par la pièce d’où l’on y entre', () => {
    expect(portesAScanner(marquees('porte'), nommees('Couloir'), PARTS)).toBe('la porte du couloir');
    expect(portesAScanner(marquees('baie'), nommees('Couloir'), PARTS)).toBe('le passage de la chambre');
  });

  it('une pièce sans nom se dit par sa surface, celle du plan', () => {
    const aire = Math.round(PARTS.find((p) => p.roomId === GAUCHE)!.surface!.area);
    expect(portesAScanner(marquees('porte'), nommees(''), PARTS)).toBe(`la porte de la pièce de ${aire} m²`);
  });

  it('deux portes : une seule ligne', () => {
    const noms = portesAScanner(marquees('porte', 'baie'), nommees('Couloir'), PARTS);
    expect(['les portes du couloir et de la chambre', 'les portes de la chambre et du couloir']).toContain(noms);
  });

  it('rien à dire : aucune porte marquée, un placard, ou la pièce relevée depuis', () => {
    expect(portesAScanner(SNAPSHOT_OPENINGS, nommees('Couloir'), PARTS)).toBeNull();
    expect(portesAScanner(marquees('porte').map((o) => ({ ...o, placard: true })), nommees('Couloir'), PARTS)).toBeNull();
    // « passage » est dans le refend : une pièce relevée de chaque côté.
    expect(portesAScanner(marquees('passage'), nommees('Couloir'), PARTS)).toBeNull();
  });

  it('les noms se lisent bien', () => {
    expect(['WC', 'Balcon', 'Entrée', 'Pièce 2'].map(deLaPiece)).toEqual(['du WC', 'du balcon', 'de l’entrée', 'de la pièce 2']);
  });
});

describe('la feuille « Ajouter une pièce »', () => {
  let t: TestRenderer.ReactTestRenderer;
  beforeAll(() => jest.useFakeTimers());
  afterEach(() => {
    act(() => t.unmount());
  });
  afterAll(() => jest.useRealTimers());

  type Action = { label: string; onPress: () => void };
  const actions = (openings: WallSeg[]) => {
    act(() => {
      useScanStore.getState().reset();
      useScanStore.setState({
        screen: 'result', scanName: 'Appartement', walls: SNAPSHOT_WALLS, openings, objects: [], fixtures: [], ceiling: [], photos: [],
        rooms: SNAPSHOT_ROOMS.map((r) => ({ ...r, floor: null, name: r.id === GAUCHE ? 'Couloir' : 'Chambre' })),
      } as never);
      t = TestRenderer.create(<ResultScreen />);
    });
    const feuille = () => t.root.findAllByType(ActionSheet).map((n) => n.props.data).find(Boolean) as { actions: Action[] };
    act(() => t.root.findAll((n) => n.props.accessibilityLabel === 'Options du plan' && typeof n.props.onPress === 'function')[0].props.onPress());
    act(() => feuille().actions.find((a) => a.label === 'Ajouter une pièce')!.onPress());
    return feuille().actions;
  };

  it('la ligne est en tête, et lance le même scan que « Scanner une autre pièce »', async () => {
    const start = RoomScan.start as unknown as jest.Mock;
    start.mockClear();
    const l = actions(marquees('porte'));
    expect(l.map((a) => a.label)).toEqual([
      'Derrière la porte du couloir · à scanner',
      'Scanner une autre pièce',
      'Choisir une pièce toute faite',
    ]);
    expect(l[0].onPress).toBe(l[1].onPress);
    await act(async () => {
      l[0].onPress();
      for (let i = 0; i < 30; i++) await Promise.resolve();
    });
    expect(start).toHaveBeenCalledTimes(1);
    expect(useScanStore.getState().complementEnCours).toBe(true);
  });

  it('sans pièce aperçue, la feuille est celle d’avant', () => {
    expect(actions(SNAPSHOT_OPENINGS).map((a) => a.label)).toEqual(['Scanner une autre pièce', 'Choisir une pièce toute faite']);
  });
});
