/**
 * « LUSTRE » MÈNE À UN LUSTRE — constat du 02/01/2027 : « Choisir une lampe »
 * ouvrait les idées du séjour, six lampes d'un coup. Une seule se pose, du type
 * cherché, dans la pièce choisie, sans toucher aux autres ; ses modèles s'ouvrent.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));

import React from 'react';
import { View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { EclairageSheet } from '../src/components/EclairageSheet';
import { LuminaireDuPlan } from '../src/components/LuminaireSheet';
import { lampesCherchees } from '../src/geometry/chercherLampes';
import { facePoint, faceX, pieceDuCote, wallFace } from '../src/geometry/electrical';
import { pointInPolygon } from '../src/geometry/appearance';
import { pointOnSeg, roomParts } from '../src/geometry/floorplan';
import { poseDUneLampe } from '../src/geometry/uneLampe';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useAstuce } from '../src/ui/astuce';
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
const st = () => useScanStore.getState();
const plan = () => ({ ...st(), parts: roomParts(st().walls, st().rooms), trame: 0 }) as never as Parameters<typeof poseDUneLampe>[0];
const PLANS: [string, () => void][] = [
  ['exemple', () => st().ouvrirExemple()], ['studio', () => st().ouvrirLogement('studio')], ['t3', () => st().ouvrirLogement('t3')],
  ['dessiné', () => {
    st().commencerAuClavier();
    for (const [n, l, p] of [['Séjour', 5, 4], ['Chambre', 3.4, 3], ['Salle de bains', 2.4, 2]] as const) st().poserUnePiece(l, p, n);
  }],
];

describe.each(PLANS)('%s', (_, ouvrir) => {
  it.each(['lustre', 'plafonnier', 'spot', 'applique', 'ruban led'])('« %s » : une, dans la pièce, du bon type, et rien d’autre ne bouge', (mot) => {
    ouvrir();
    const modeles = lampesCherchees(mot);
    let posees = 0;
    for (const part of roomParts(st().walls, st().rooms).filter((p) => (p.surface?.area ?? 0) > 3)) {
      for (let fois = 0; fois < 3; fois++) {
        const avant = plan();
        const pose = poseDUneLampe(avant, part.roomId, modeles);
        if (!pose) continue;
        const contour = part.surface!.nu ?? part.surface!.pts;
        const appliques = pose.fixtures.filter((f) => f.kind === 'applique');
        const neuves = [...pose.ceiling, ...appliques];
        expect([part.roomId, pose.retirer, neuves.length, modeles.some((m) => m.id === neuves[0].luminaire?.modele)]).toEqual([part.roomId, [], 1, true]);
        for (const c of pose.ceiling) {
          if (c.trace) continue;
          expect(pointInPolygon(c.at, contour)).toBe(true);
          for (const autre of avant.ceiling) expect(Math.hypot(autre.at.x - c.at.x, autre.at.z - c.at.z)).toBeGreaterThan(0.35);
        }
        for (const f of appliques) {
          const w = avant.walls.find((x) => x.id === f.wallId)!;
          expect(pieceDuCote(w, f.side, avant.walls, avant.rooms)).toBe(part.roomId);
          const face = wallFace(w, undefined, f.side);
          const p = facePoint(face, faceX(face, f.along), 0);
          // Ni sur une porte, ni sur une fenêtre, ni sur sa voisine.
          for (const o of avant.openings) expect(pointOnSeg(p, o.a, o.b).dist).toBeGreaterThan(0.2);
        }
        posees += 1;
        st().poserEclairage(pose);
      }
    }
    expect(posees).toBeGreaterThan(0);
  });
});

it('au-dessus de la table, quand la pièce en a une sans lampe', () => {
  st().ouvrirExemple();
  useScanStore.setState({ ceiling: [] });
  const table = st().objects.find((o) => o.modele === 'tableRepas')!;
  const pose = poseDUneLampe(plan(), table.roomId!, lampesCherchees('lustre'))!;
  expect(pose.ceiling[0].at).toEqual({ x: table.transform[12], z: table.transform[14] });
});

it('depuis la recherche : posée, choisie, ses modèles ouverts ; un seul « Annuler »', () => {
  act(() => st().ouvrirExemple());
  let t!: TestRenderer.ReactTestRenderer;
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  act(() => {
    for (const n of t.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 800 } } });
  });
  const avant = st().ceiling;
  act(() => t.root.findByType(FurnitureSheet).props.onLampes(lampesCherchees('lustre')));
  act(() => { jest.advanceTimersByTime(1500); });
  const neuves = st().ceiling.filter((c) => !avant.includes(c));
  expect(neuves).toHaveLength(1);
  expect(t.root.findByType(EclairageSheet).props.roomId).toBeNull();
  expect(t.root.findByType(LuminaireDuPlan).props.id).toBe(neuves[0].id);
  expect(useAstuce.getState().courante?.texte).toMatch(/^Lampe posée/);
  act(() => st().undo());
  expect(st().ceiling).toHaveLength(avant.length);
  act(() => t.unmount());
});
