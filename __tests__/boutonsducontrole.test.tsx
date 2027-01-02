/**
 * LES BOUTONS DU CONTRÔLE, SUR L'ÉCRAN — inventaire du 02/01/2027, lot 1.
 *
 * Un mur oublié par le scan, un bout de mur isolé, un meuble devant une porte
 * et un détecteur de fumée en salle d'eau : l'app le disait (ou pas), et
 * laissait chercher. Chaque carte porte son bouton, la feuille dit ce qui
 * vient d'être fait, et « Annuler » le reprend.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { DiagnosticSheet, type Constat } from '../src/components/DiagnosticSheet';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { appartementExemple } from '../src/data/exemple';
import { View } from 'react-native';
import { roomParts, type WallSeg } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useUsage } from '../src/store/usage';
import { useScanStore, type ScanState } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const st = () => useScanStore.getState();
const ouvrir = (p: Partial<ScanState>) => {
  act(() => {
    st().reset();
    useUsage.setState({ modeElec: true });
    useScanStore.setState({ screen: 'result', scanName: 'Essai', ...(JSON.parse(JSON.stringify(p)) as object) } as never);
  });
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  // Sans taille, le plan ne dessine rien par-dessus.
  act(() => t.root.findAllByType(View).forEach((n) => n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 393, height: 700 } } })));
  return t;
};
/** La feuille du contrôle, ouverte par le bouton du plan. */
const feuille = (t: TestRenderer.ReactTestRenderer) => {
  const bouton = t.root.findAll((n) => typeof n.props.onPress === 'function' && /contrôle|à corriger|corriger/i.test(n.props.accessibilityLabel ?? ''))[0];
  act(() => bouton.props.onPress());
  // Les boutons se cherchent une fois la feuille ouverte.
  act(() => jest.advanceTimersByTime(300));
  return t.root.findByType(DiagnosticSheet).props as { visible: boolean; issues: Constat[]; onFix: (c: Constat) => void; fait?: string | null; onAnnuler: () => void };
};
const ex = appartementExemple();

describe('le mur que le scan n’a pas vu', () => {
  const sans = () => ({ ...ex, walls: ex.walls.filter((w: WallSeg) => w.id !== 'nord#1'), openings: [], fixtures: [], ceiling: [] });
  const fermees = () => roomParts(st().walls, st().rooms).filter((p) => p.surface?.exact).length;

  test('le trait orange reste sur le plan, un appui ferme la pièce, « Annuler » la rouvre', () => {
    const t = ouvrir(sans());
    const avant = fermees();
    const fermer = t.root.findAll((n) => n.props.accessibilityLabel === 'Fermer la pièce' && typeof n.props.onPress === 'function');
    expect(fermer.length).toBeGreaterThan(0);
    const murs = st().walls.length;
    act(() => fermer[0].props.onPress());
    expect(fermees()).toBe(avant + 1);
    // Son mur neuf est choisi : sa longueur est sous la main.
    const choisi = t.root.findAllByType(FloorplanEditor)[0].props.selectedWallId as string;
    expect(ex.walls.some((w: WallSeg) => w.id === choisi)).toBe(false);
    expect(t.root.findAll((n) => n.props.accessibilityLabel === 'Fermer la pièce' && typeof n.props.onPress === 'function')).toHaveLength(0);
    act(() => st().undo());
    expect(st().walls).toHaveLength(murs);
    act(() => t.unmount());
  });

  test('le contrôle le dit une seule fois, avec son bouton', () => {
    const t = ouvrir(sans());
    const cartes = feuille(t).issues.filter((i) => /manque un mur|contour/i.test(i.message));
    expect(cartes.map((i) => [i.message, i.fix?.type === 'reparer' && i.fix.label])).toEqual([['Il manque un mur', 'Fermer la pièce']]);
    act(() => t.unmount());
  });
});

test('mur isolé, meuble devant une porte, détecteur en salle d’eau : un bouton, puis « Annuler » dans la feuille', () => {
  const sdb = ex.rooms.find((r) => /eau/i.test(r.name ?? ''))!;
  const at = roomParts(ex.walls, ex.rooms).find((p) => p.roomId === sdb.id)!.labelAt!;
  const porte = ex.openings.find((o) => o.id === 'porte-chambre') ?? ex.openings.find((o) => o.type === 'door')!;
  const m = { x: (porte.a.x + porte.b.x) / 2, z: (porte.a.z + porte.b.z) / 2 };
  const L = Math.hypot(porte.b.x - porte.a.x, porte.b.z - porte.a.z);
  const n = { x: -(porte.b.z - porte.a.z) / L, z: (porte.b.x - porte.a.x) / L };
  const plante = ex.objects.find((o) => o.category === 'plante')!;
  const t = ouvrir({
    ...ex,
    walls: [...ex.walls, { ...ex.walls[0], id: 'epi', a: { x: 2.2, z: 1.9 }, b: { x: 2.65, z: 1.9 } }],
    objects: ex.objects.map((o) => (o.id === plante.id ? { ...o, transform: o.transform.map((v, k) => (k === 12 ? m.x + n.x * 0.4 : k === 14 ? m.z + n.z * 0.4 : v)) } : o)),
    ceiling: ex.ceiling.map((c) => (c.kind === 'daaf' ? { ...c, roomId: sdb.id, at } : c)),
  });
  let f = feuille(t);
  for (const [quoi, mot] of [[/ne touche aucun autre/, /^(Retirer ce bout de mur|Rattacher)$/], [/(son ouverture|gêne le passage)$/, /^Décaler$/], [/fumée mal placé/, /^Déplacer$/]] as const) {
    const c = f.issues.find((i) => quoi.test(i.message))!;
    expect(c.message).toMatch(quoi);
    const fix = c.fix as { label: string };
    expect(`${c.message} : ${fix?.label}`).toMatch(new RegExp(mot.source.replace(/^\^/, ' : ')));
    const avant = JSON.stringify([st().walls, st().objects, st().ceiling]);
    act(() => f.onFix(c));
    act(() => jest.advanceTimersByTime(300));
    f = t.root.findByType(DiagnosticSheet).props as typeof f;
    expect(f.visible).toBe(true);
    expect(f.fait).toBeTruthy();
    expect(f.issues.some((i) => quoi.test(i.message))).toBe(false);
    act(() => f.onAnnuler());
    act(() => jest.advanceTimersByTime(300));
    expect(JSON.stringify([st().walls, st().objects, st().ceiling])).toBe(avant);
    f = t.root.findByType(DiagnosticSheet).props as typeof f;
    expect(f.fait).toBeNull();
    expect(f.issues.some((i) => quoi.test(i.message))).toBe(true);
  }
  act(() => t.unmount());
});
