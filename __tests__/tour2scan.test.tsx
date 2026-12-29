/**
 * TOUR 2 — CE QUE LE SCAN, SON BILAN ET LE TRACÉ DISAIENT DE FAUX.
 *
 * Chaque essai rejoue un défaut vu au banc : la deuxième pièce ouverte « en
 * pause », le WC compté ouvert, les murs comptés par morceaux, le plan resté
 * au nom de sa première pièce, la fenêtre de trop après « Terminer », et le
 * coin posé par un pincement.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { AccessibilityInfo, Text } from 'react-native';
import { Rect } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { bilanDuReleve } from '../src/geometry/bilan';
import type { WallSeg } from '../src/geometry/floorplan';
import { BilanDuReleveCarte } from '../src/components/BilanDuReleve';
import { CalqueTrace } from '../src/components/CalqueTrace';
import { demarrerComplement } from '../src/native/useRoomScan';
import { useAccountStore } from '../src/store/accountStore';
import { defaultName, useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();

const contour = (roomId: string, x: number, l: number, p: number): WallSeg[] =>
  ([[x, 0, x + l, 0], [x + l, 0, x + l, p], [x + l, p, x, p], [x, p, x, 0]] as const).map(([ax, az, bx, bz], i) => ({
    id: `${roomId}-${i}`,
    type: 'wall',
    a: { x: ax, z: az },
    b: { x: bx, z: bz },
    height: 2.5,
    yCenter: 1.25,
    roomId,
    confidence: 'high',
  })) as WallSeg[];

describe('le bilan', () => {
  it('un WC de moins d’1 m² est une pièce refermée', () => {
    const murs = [...contour('wc', 0, 0.8, 1.2)];
    const porte = { id: 'p', type: 'door', wallId: 'wc-0', a: { x: 0.05, z: 0 }, b: { x: 0.75, z: 0 }, height: 2.04, yCenter: 1.02, roomId: 'wc' };
    const b = bilanDuReleve({ rooms: [{ id: 'wc' }], walls: murs, openings: [porte as unknown as WallSeg], objects: [] })!;
    const contourFerme = b.criteres.find((c) => /contour|ferm/i.test(`${c.cle} ${c.libelle}`))!;
    expect(contourFerme.points).toBe(contourFerme.sur);
  });

  it('un mur coupé en morceaux reste un mur', () => {
    const murs = contour('a', 0, 4, 3);
    const [m, ...reste] = murs;
    const coupe = [
      { ...m, id: `${m.id}#1`, b: { x: 2, z: 0 } },
      { ...m, id: `${m.id}#2`, a: { x: 2, z: 0 } },
      ...reste,
    ] as WallSeg[];
    expect(bilanDuReleve({ rooms: [{ id: 'a' }], walls: coupe, openings: [], objects: [] })!.murs).toBe(4);
  });

  it('avec « Réduire les animations », les chiffres sont là d’emblée, sans point décimal', async () => {
    const lire = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const bilan = bilanDuReleve({ rooms: [{ id: 'a' }], walls: contour('a', 0, 4.1, 3.05), openings: [], objects: [] })!;
    let t!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      t = TestRenderer.create(
        <BilanDuReleveCarte bilan={bilan} onFermer={() => {}} onVoir3D={() => {}} onRealiteAugmentee={() => {}} />,
      );
    });
    const lus = t.root.findAllByType(Text).map((n) => [n.props.children].flat().join(''));
    expect(lus).toContain(String(bilan.surfaceAuDixieme).replace('.', ','));
    expect(lus.filter((x) => /^\d+\.\d+$/.test(x))).toEqual([]);
    act(() => t.unmount());
    lire.mockRestore();
  });
});

describe('scanner une autre pièce', () => {
  it('ne s’ouvre pas « Scan en pause » parce que le précédent l’était', async () => {
    st().reset();
    useAccountStore.setState({ pro: true });
    useScanStore.setState({ screen: 'result', supported: true, paused: true } as never);
    await demarrerComplement();
    expect(st().scanning).toBe(true);
    expect(st().paused).toBe(false);
    st().reset();
  });

  it('le nom donné par l’app suit les pièces, celui de l’utilisateur ne bouge pas', () => {
    const releve = (boites: [string, number][], passages?: number) =>
      ({
        ...(passages ? { passages } : {}),
        objects: [],
        surfaces: boites.flatMap(([p, x]) =>
          contour(p, x, 4, 3).map((w) => {
            const L = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
            const ux = (w.b.x - w.a.x) / L;
            const uz = (w.b.z - w.a.z) / L;
            return {
              id: w.id,
              type: 'wall',
              length: L,
              height: 2.5,
              confidence: 'high',
              transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (w.a.x + w.b.x) / 2, 1.25, (w.a.z + w.b.z) / 2, 1],
            };
          }),
        ),
      }) as never;
    const jouer = (nom?: string) => {
      st().reset();
      useScanStore.setState({ saves: [] });
      st().finalize(releve([['a', 0]]));
      st().commitCurrent();
      if (nom) useScanStore.setState({ scanName: nom });
      st().finalizeMerge(releve([['a', 0], ['b', 4]], 2));
      expect(st().rooms.length).toBeGreaterThan(1);
      return st().scanName;
    };
    const cree = () => new Date(st().saves[0].createdAt);
    const nom = jouer();
    expect(nom).toBe(defaultName(cree(), st().rooms));
    expect(jouer('Chez Mamie')).toBe('Chez Mamie');
  });
});

describe('pincer pendant le tracé', () => {
  it('zoome sans poser de coin ; un appui normal en pose un', () => {
    const onCoin = jest.fn();
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      t = TestRenderer.create(
        <CalqueTrace
          largeur={390}
          hauteur={520}
          mapping={{ scale: 50, toPx: (p) => ({ x: p.x * 50, y: p.z * 50 }), toMeters: (p) => ({ x: p.x / 50, z: p.y / 50 }) }}
          walls={[]}
          coins={[]}
          aimant
          cadre={0}
          versCadre={(e) => ({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })}
          onCoin={onCoin}
          couleurs={{ trait: '#000', accroche: '#000', texte: '#000', fond: '#fff' }}
        />,
      );
    });
    const zone = () => t.root.findAllByType(Rect).find((n) => n.props.accessibilityLabel === 'Tracer un mur')!;
    const e = { nativeEvent: { pageX: 100, pageY: 100 } };
    act(() => zone().props.onPressIn(e));
    // La bibliothèque de dessin appelle cet attribut quand il existe, et sinon `onPressOut`.
    act(() => (zone().props.onResponderTerminate ?? zone().props.onPressOut)(e));
    expect(onCoin).not.toHaveBeenCalled();
    act(() => zone().props.onPressIn(e));
    act(() => zone().props.onPressOut(e));
    expect(onCoin).toHaveBeenCalledTimes(1);
    act(() => t.unmount());
  });
});
