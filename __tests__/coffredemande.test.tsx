/**
 * UN COFFRE RECONNU EST UNE QUESTION — verdict du contre-expert, 30/12/2026.
 *
 * Rien au plan, dans une cote ou au dossier sans « Oui » ; trois questions au
 * plus par relevé ; « Non » ne se redemande jamais, même scan après scan.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Text } from 'react-native';
import type { SurfaceData } from 'react-native-room-scan';
import TestRenderer, { act } from 'react-test-renderer';
import { AstuceHote } from '../src/components/AstuceHote';
import { avecCoffresDuLidar, coffresADemander, questionDuCoffre, QUESTIONS_MAX, type ProfilDessus } from '../src/geometry/coffreLidar';
import type { WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';
import { demanderLesCoffres, rangerLesQuestions } from '../src/ui/questionsDuPlan';

const st = () => useScanStore.getState();
/** Un identifiant de RoomPlan : le plan reconnaît à sa forme ce qui vient du relevé. */
const idDe = (court: string) => {
  const hex = [...court].map((x) => x.charCodeAt(0).toString(16)).join('').padEnd(12, '0').slice(0, 12);
  return `00000000-0000-4000-8000-${hex}`;
};
const profil = (avance: number, bas = -0.02): ProfilDessus => {
  const ecarts = Array.from({ length: 50 }, (_, i) => {
    const v = -0.1 + (i + 0.5) * 0.02;
    return v < Math.max(0, bas) ? -12 : v < Math.max(0, bas) + 0.24 ? avance : 0;
  });
  return { pas: 0.02, depuis: -0.1, oriente: true, ecarts, nombres: ecarts.map(() => 12) };
};
const surface = (id: string, type: string, [ax, az, bx, bz]: number[], h = 2.5, yc = 0): SurfaceData => {
  const L = Math.hypot(bx - ax, bz - az);
  const [ux, uz] = [(bx - ax) / L, (bz - az) / L];
  return { id: idDe(id), type, length: L, height: h, confidence: 'high', category: type,
    transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, yc, (az + bz) / 2, 1] } as unknown as SurfaceData;
};
const LOGEMENT = () => [
  ...[[0, 0, 8, 0], [8, 0, 8, 3], [8, 3, 0, 3], [0, 3, 0, 0]].map((m, i) => surface(`m${i}`, 'wall', m)),
  ...[0, 1, 2, 3].map((i) => surface(`f${i}`, 'window', [0.5 + 1.9 * i, 0, 1.7 + 1.9 * i, 0], 1.2, 0.2)),
];
const releve = (dessus: Record<string, ProfilDessus>, passages = 1) => ({ modelPath: '', passages, surfaces: LOGEMENT(), objects: [],
  dessus: Object.fromEntries(Object.entries(dessus).map(([k, v]) => [idDe(k), v])) });
const QUATRE = { f0: profil(9), f1: profil(14), f2: profil(18), f3: profil(12) };
const baie = (id: string) => st().openings.find((o) => o.id === idDe(id))!;
const vider = () => act(() => useAstuce.setState({ courante: null, file: [], ancreHaute: null }));

beforeEach(() => {
  act(() => {
    st().reset();
    useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  });
  vider();
});

it('rien n’est posé sans « Oui » : trois questions, les plus avancées', () => {
  st().finalize(releve(QUATRE) as never);
  expect(st().openings).toHaveLength(4);
  expect(st().openings.some((o) => o.coffre || o.coffreSaillie)).toBe(false);
  expect(coffresADemander(st().openings).map((o) => o.id).sort()).toEqual(['f1', 'f2', 'f3'].map(idDe));
  expect(QUESTIONS_MAX).toBe(3);
});

it('« Oui » pose ce qui a été mesuré, et se défait', () => {
  st().finalize(releve({ f1: profil(14) }) as never);
  const avant = baie('f1');
  st().repondreCoffre(idDe('f1'), true);
  expect(baie('f1')).toMatchObject({ coffre: 0.24, coffreSaillie: 0.14, height: avant.height });
  expect(coffresADemander(st().openings)).toEqual([]);
  st().undo();
  expect(baie('f1').coffre).toBeUndefined();
});

it('la baie cadrée sous un tablier ne remonte qu’avec « Oui »', () => {
  st().finalize(releve({ f1: profil(20, 0.2) }) as never);
  const avant = baie('f1');
  expect(avant.height).toBeCloseTo(1.2, 2);
  expect(avant.coffrePropose!.remonte).toBeCloseTo(0.2, 2);
  st().repondreCoffre(idDe('f1'), true);
  expect(baie('f1').height).toBeCloseTo(1.4, 2);
  expect(baie('f1').yCenter - baie('f1').height / 2).toBeCloseTo(avant.yCenter - avant.height / 2, 6);
});

it('« Non » et « Oui » tiennent, scan après scan', () => {
  const D = { f1: profil(14), f2: profil(18) };
  st().finalize(releve(D) as never);
  st().repondreCoffre(idDe('f1'), false);
  st().repondreCoffre(idDe('f2'), true);
  for (const passages of [2, 3, 4]) {
    st().finalizeMerge(releve(D, passages) as never);
    expect(coffresADemander(st().openings)).toEqual([]);
    expect(baie('f1').coffre).toBeUndefined();
    expect(baie('f2')).toMatchObject({ coffre: 0.24, coffreSaillie: 0.18 });
  }
});

it('un coffre retiré à la main ne se redemande pas non plus', () => {
  st().finalize(releve({ f1: profil(14) }) as never);
  st().toggleCoffre(idDe('f1'));
  st().toggleCoffre(idDe('f1'));
  expect(baie('f1').coffre).toBeUndefined();
  expect(coffresADemander(st().openings)).toEqual([]);
});

describe('la bulle', () => {
  const o = (id: string, type: WallSeg['type'] = 'window'): WallSeg => ({
    id, type, a: { x: 0, z: 0 }, b: { x: 1.2, z: 0 }, height: 1.2, yCenter: 1.5, coffrePropose: { hauteur: 0.24, saillie: 0.14, remonte: 0 },
  });

  it('une question à la fois, « Oui » et « Non » répondent, chacune désigne sa baie', () => {
    const dit: string[] = [];
    act(() => demanderLesCoffres([o('q1'), o('q2')], (id, oui) => dit.push(`${id} ${oui}`)));
    let arbre!: TestRenderer.ReactTestRenderer;
    act(() => { arbre = TestRenderer.create(<AstuceHote />); });
    const bouton = (nom: string) => arbre.root.findAll((b) => b.props.accessibilityLabel === nom && !!b.props.onPress)[0];
    const textes = () => arbre.root.findAllByType(Text).map((t) => t.props.children);
    expect(textes()).toContain('Coffre de volet au-dessus de cette fenêtre ?');
    expect(useAstuce.getState().courante?.cible).toBe('q1');
    act(() => bouton('Oui').props.onPress());
    expect(useAstuce.getState().courante?.cible).toBe('q2');
    act(() => bouton('Non').props.onPress());
    expect(dit).toEqual(['q1 true', 'q2 false']);
    expect(useAstuce.getState().courante).toBeNull();
    act(() => arbre.unmount());
  });

  it('quitter le plan range les questions ; celle qu’on n’a pas vue revient', () => {
    const baies = [o('r1'), o('r2')];
    act(() => demanderLesCoffres(baies, () => {}));
    act(rangerLesQuestions);
    expect(useAstuce.getState().courante).toBeNull();
    act(() => demanderLesCoffres(baies, () => {}));
    expect(useAstuce.getState().courante?.cible).toBe('r2');
    expect(useAstuce.getState().file).toEqual([]);
  });

  it('tient en une ligne et demie à 375 points', () => {
    // 245 points à côté de l'icône et de la croix, 7 par caractère (voir `boutonDessous`).
    for (const t of ['window', 'door', 'opening'] as const) expect((questionDuCoffre(o('x', t)).length * 7) / 245).toBeLessThanOrEqual(1.5);
  });
});

it('sans relief lu, la liste revient intacte', () => {
  const l: WallSeg[] = [{ id: 'f', type: 'window', a: { x: 0, z: 0 }, b: { x: 1, z: 0 }, height: 1, yCenter: 1 }];
  expect(avecCoffresDuLidar(l, undefined)).toBe(l);
  expect(avecCoffresDuLidar(l, {})[0]).toBe(l[0]);
});
