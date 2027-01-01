/**
 * LES PORTES SONT BLANCHES — choix du patron, 31/12/2026. Une porte ajoutée au
 * doigt arrivait en chêne clair, sa vignette aussi, alors que toutes celles du
 * scan sont blanches ; et changer le modèle d'une porte blanche la teintait.
 * Le chêne reste au choix, dans la palette.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Rect, Stop } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { VignetteOuverture } from '../src/components/VignetteOuverture';
import type { WallSeg } from '../src/geometry/floorplan';
import { CATALOGUE, champsDuModele, type CleModele } from '../src/geometry/modelesOuvertures';
import { useScanStore } from '../src/store/scanStore';
import { TEINTES_PORTES } from '../src/ui/teintesPortes';

const BOIS: CleModele[] = ['porte', 'double', 'galandage', 'coulissante'];

it.each(BOIS)('« %s » se pose blanche', (cle) => {
  expect(champsDuModele(cle).teintePorte).toBeUndefined();
});
it('la porte vitrée reste noire, la porte d’entrée anthracite, le chêne au choix', () => {
  const teinte = (cle: CleModele) => CATALOGUE.find((f) => f.cle === cle)!.teinte;
  expect([teinte('vitree'), teinte('entree')]).toEqual(['#26272A', '#4A4D52']);
  expect(TEINTES_PORTES.map((t) => t.nom)).toContain('Chêne clair');
});

/** Un brun : nettement plus de rouge que de bleu, et pas clair. */
const brun = (hex: unknown) => {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex));
  if (!m) return false;
  const [r, , b] = m.slice(1).map((x) => parseInt(x, 16));
  return r - b > 30;
};
it.each(BOIS)('la vignette « %s » dessine un battant blanc', (cle) => {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => { t = TestRenderer.create(<VignetteOuverture modele={cle} largeur={92} />); });
  expect(t.root.findAllByType(Stop).map((n) => n.props.stopColor).filter(brun)).toEqual([]);
  expect(t.root.findAllByType(Rect).map((n) => n.props.stroke).filter(brun)).toEqual([]);
  act(() => t.unmount());
});

describe('changer de modèle', () => {
  const mur = { id: 'm', type: 'wall', a: { x: 0, z: 0 }, b: { x: 5, z: 0 }, height: 2.5, yCenter: 1.25 } as unknown as WallSeg;
  const porte = (teintePorte?: string) =>
    ({ id: 'p', type: 'door', a: { x: 1, z: 0 }, b: { x: 1.83, z: 0 }, height: 2.04, yCenter: 1.02, ...(teintePorte ? { teintePorte } : {}) }) as unknown as WallSeg;
  const devient = (o: WallSeg, cle: CleModele) => {
    useScanStore.getState().reset();
    useScanStore.setState({ screen: 'result', walls: [mur], openings: [o], rooms: [], objects: [] });
    useScanStore.getState().setModeleOuverture('p', cle);
    return useScanStore.getState().openings[0];
  };
  it.each(['double', 'vitree', 'galandage', 'coulissante', 'entree'] as CleModele[])('une porte blanche devenue « %s » reste blanche', (cle) => {
    expect(devient(porte(), cle).teintePorte).toBeUndefined();
  });
  it('une porte teintée garde sa teinte', () => {
    expect(devient(porte('#71503A'), 'vitree').teintePorte).toBe('#71503A');
  });
  it('une fenêtre qui devient porte vitrée prend la teinte du modèle', () => {
    expect(devient({ ...porte(), type: 'window' }, 'vitree').teintePorte).toBe('#26272A');
  });
});
