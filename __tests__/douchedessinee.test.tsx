/**
 * LA DOUCHE EST DESSINÉE, L'APP LA CONNAÎT — testeurs « documents » et
 * « électricien » du tour 1. « Vérifier les volumes : l'appareil sanitaire que
 * l'app ne connaît pas » s'écrivait devant une douche posée sur le plan, dès
 * qu'aucune prise n'était trop près d'elle : l'absence de défaut se lisait
 * comme une absence de relevé. Et quand une prise était bien en volume 2,
 * l'écran l'interdisait, la liste PDF disait les deux phrases à la fois, et le
 * CSV seulement la mauvaise.
 *
 * Une seule réponse, aux trois endroits.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan } from 'react-native-room-scan';
import { DiagnosticSheet } from '../src/components/DiagnosticSheet';
import { appartementExemple } from '../src/data/exemple';
import * as pdf from '../src/export/pdf';
import { avecEauRelevee, checkElectrical, type MaterialList, type RoomInput } from '../src/geometry/nfc15100';
import { ResultScreen } from '../src/screens/ResultScreen';
import { ExportSheet } from '../src/screens/result/ExportSheet';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
afterEach(() => jest.restoreAllMocks());

const ex = appartementExemple();
const VERIFIER = 'Salle d’eau : vérifier les volumes';
const INTERDIT = 'Prise 16 A en volume 2 : interdit';

/** Les trois lectures du même plan : l'écran, la liste PDF, le CSV. */
async function lectures(plan: Partial<typeof ex>) {
  const materiel = jest.spyOn(pdf, 'buildMaterialPdf');
  const texte = jest.spyOn(RoomScan, 'shareText').mockResolvedValue(undefined as never);
  jest.spyOn(RoomScan, 'sharePDF').mockResolvedValue(undefined as never);
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    useUsage.setState({ modeElec: true });
    useAccountStore.setState({ exportOuvert: () => true });
    useScanStore.setState({ screen: 'result', scanName: 'T2', ...ex, photos: [], north: 0, niveauCourant: 0, ...plan } as never);
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => jest.advanceTimersByTime(500));
  const ecran = (t.root.findByType(DiagnosticSheet).props.issues as { message: string }[]).map((i) => i.message);
  for (const document of ['onMaterial', 'onCsv']) {
    act(() => t.root.findByType(ExportSheet).props[document]());
    await act(async () => t.root.findByType(ExportSheet).props.onDismiss());
  }
  const liste = (materiel.mock.calls[0][1] as MaterialList).issues.map((i) => i.message);
  // Le DERNIER envoi : le doublet du module natif garde la trace des précédents.
  const csv = String(texte.mock.calls[texte.mock.calls.length - 1][0]);
  act(() => t.unmount());
  const fois = (mot: string) => [
    ecran.filter((m) => m === mot).length,
    liste.filter((m) => m === mot).length,
    csv.split(mot).length - 1,
  ];
  return { fois };
}

it('une douche dessinée, aucune prise trop près : personne ne dit qu’on ne la connaît pas', async () => {
  const { fois } = await lectures({});
  expect(fois(VERIFIER)).toEqual([0, 0, 0]);
  expect(fois(INTERDIT)).toEqual([0, 0, 0]);
});

it('une prise à 39 cm de la douche : interdite à l’écran, dans la liste et au CSV, une fois chacun', async () => {
  const fixtures = ex.fixtures.map((f) => (f.id === 'exemple-prise-miroir' ? { ...f, along: 1.7, height: 1.1 } : f));
  const { fois } = await lectures({ fixtures });
  expect(fois(INTERDIT)).toEqual([1, 1, 1]);
  expect(fois(VERIFIER)).toEqual([0, 0, 0]);
});

it('sans douche ni baignoire sur le plan, la vérification reste demandée partout', async () => {
  const objects = ex.objects.filter((o) => !/shower|bathtub/i.test(o.category ?? ''));
  const { fois } = await lectures({ objects });
  expect(fois(VERIFIER)).toEqual([1, 1, 1]);
});

describe('deux salles d’eau, une seule avec sa douche', () => {
  const carre = (x: number) => [
    { x, z: 0 },
    { x: x + 2, z: 0 },
    { x: x + 2, z: 2 },
    { x, z: 2 },
  ];
  const pieces: RoomInput[] = [
    { id: 'a', name: 'Salle d’eau', area: 4, wallIds: ['ma'], outline: carre(0) },
    { id: 'b', name: 'Salle de bains', area: 4, wallIds: ['mb'], outline: carre(3) },
  ];
  const douche = { category: 'shower', transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0.5, 1, 0.5, 1] };
  const prise = (id: string, wallId: string) => ({ id, kind: 'prise' as const, wallId, along: 1, height: 1.1, side: 1 as const });
  const demandes = (volumes?: Parameters<typeof checkElectrical>[4]) =>
    checkElectrical(
      avecEauRelevee(pieces, [douche]),
      [prise('pa', 'ma'), prise('pb', 'mb')],
      new Map([['ma', ['a']], ['mb', ['b']]]),
      undefined,
      volumes,
    )
      .filter((i) => /vérifier les volumes/.test(i.message))
      .map((i) => i.message);

  it('seule la pièce sans douche reste à vérifier', () => {
    expect(demandes()).toEqual(['Salle de bains : vérifier les volumes']);
  });

  it('même quand l’autre a une prise en défaut', () => {
    // Le défaut de l'une faisait taire la question pour les deux.
    expect(demandes(new Map([['pa', { volume: 2, allowed: false, regle: '' }]]))).toEqual([
      'Salle de bains : vérifier les volumes',
    ]);
  });
});
