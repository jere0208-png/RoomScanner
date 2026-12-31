/**
 * CE QU'ON PINCE SE REDESSINE AU REPOS — le tableau électrique (×4) et les
 * feuilles du dossier (×3) s'agrandissaient depuis leur image de départ. Au
 * repos, la fenêtre qu'on regarde, et elle seule, se redessine à la finesse de
 * l'écran ; pendant le geste, rien. Sans abonnement, aucune part nette.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ScrollView, StyleSheet } from 'react-native';
import { Svg } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { ApercuDuDossier, ZOOM_MAX } from '../src/components/ApercuDuDossier';
import { TableauFiniSheet } from '../src/components/TableauFiniSheet';
import type { FeuilleDuDossier } from '../src/export/pdf';
import type { TableauExistant } from '../src/geometry/existant';
import { cadrageDeLaFenetre, fenetreVue, placeDeLaFenetre, REPOS_DU_ZOOM } from '../src/ui/fenetreAuRepos';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});
const monter = (e: React.ReactElement) => {
  act(() => {
    arbre = TestRenderer.create(e);
  });
  return arbre!.root;
};
const vu = (zoomScale: number, x: number, y: number, width = 378, height = 500) => ({
  nativeEvent: { zoomScale, contentOffset: { x, y }, layoutMeasurement: { width, height } },
});

it('la fenêtre tombe au point près sur ce qu’on voit, et ne dépasse jamais l’écran', () => {
  const marge = { x: 20, y: 16 };
  for (const [z, x, y] of [[1.2, 0, 0], [2, 300, 250], [3.3, 40, 900], [4, 900, 1400]]) {
    const f = fenetreVue(vu(z, x, y).nativeEvent, 360, 480, marge)!;
    expect(f.larg).toBeLessThanOrEqual(378);
    expect(f.haut).toBeLessThanOrEqual(500);
    expect(Number.isInteger(f.larg) && Number.isInteger(f.haut)).toBe(true);
    const p = placeDeLaFenetre(f, marge) as { left: number; top: number; width: number; height: number };
    // Réduite autour de son milieu, elle couvre (x, y, w, h) du dessin.
    expect(p.left + p.width / 2 - p.width / z / 2).toBeCloseTo(marge.x + f.x, 6);
    expect(p.top + p.height / 2 - p.height / z / 2).toBeCloseTo(marge.y + f.y, 6);
    expect(f.w).toBeCloseTo(f.larg / z, 6);
    expect(JSON.stringify(p)).not.toContain('"scale"');
  }
  expect(fenetreVue(vu(1, 0, 0).nativeEvent, 360, 480)).toBeNull();
  expect(cadrageDeLaFenetre({ x: 10, y: 20, w: 30, h: 40, zoom: 2, larg: 60, haut: 80 }, 2)).toBe('5 10 15 20');
});

const TABLEAU: TableauExistant = {
  rangees: 2,
  parRangee: 13,
  departs: [
    { id: 'ig', organe: 'interrupteur', calibre: 63 },
    { id: 'q1', organe: 'disjoncteur', calibre: 16, usage: 'Éclairage', piece: 'Séjour' },
  ],
};
it('le tableau : rien pendant le geste, la fenêtre au repos, et plus rien revenu à la taille d’origine', () => {
  const r = monter(<TableauFiniSheet visible tableau={TABLEAU} projete={false} onClose={() => {}} />);
  const defile = () => r.findAllByType(ScrollView).find((s) => s.props.testID === 'dessin-du-tableau')!;
  const nettes = () => r.findAll((n) => n.props.testID === 'fenetre-nette' && typeof n.type === 'string');
  for (let i = 0; i < 20; i++) {
    act(() => {
      defile().props.onScroll(vu(1 + i * 0.15, i * 10, i * 8));
      jest.advanceTimersByTime(32);
    });
    expect(nettes()).toHaveLength(0);
  }
  act(() => jest.advanceTimersByTime(REPOS_DU_ZOOM));
  expect(nettes()).toHaveLength(1);
  expect((StyleSheet.flatten(nettes()[0].props.style) as { backgroundColor?: string }).backgroundColor).toBeTruthy();
  const svg = nettes()[0].findAllByType(Svg)[0].props;
  expect(svg.width).toBeLessThanOrEqual(378);
  expect(Number(svg.viewBox.split(' ')[2])).toBeGreaterThan(0);
  act(() => {
    defile().props.onScrollEndDrag(vu(1, 0, 0));
    jest.advanceTimersByTime(REPOS_DU_ZOOM);
  });
  expect(nettes()).toHaveLength(0);
});

const SOMMAIRE: FeuilleDuDossier[] = [1, 2].map((n) => ({ genre: 'elevation', titre: `Mur ${n}` }) as FeuilleDuDossier);
const ouvrirEtPincer = async (net: boolean, zone: jest.Mock) => {
  const r = monter(<ApercuDuDossier sommaire={SOMMAIRE} images={['a', 'b']} zone={zone} enCours={false} net={net} onDebloquer={() => {}} />);
  act(() => r.findAll((n) => /^Feuille 2/.test(String(n.props.accessibilityLabel)) && typeof n.props.onPress === 'function')[0].props.onPress());
  const zooms = r.findAllByType(ScrollView).filter((s) => s.props.maximumZoomScale === ZOOM_MAX);
  await act(async () => {
    zooms[zooms.length - 1].props.onScroll(vu(3, 300, 200));
    jest.advanceTimersByTime(REPOS_DU_ZOOM);
  });
  return r;
};
it('une feuille du dossier : l’abonné reçoit la part qu’il regarde, dans la bonne feuille', async () => {
  const zone = jest.fn(async () => 'part');
  const r = await ouvrirEtPincer(true, zone);
  expect(zone).toHaveBeenCalledTimes(1);
  const [rang, part, largeur] = zone.mock.calls[0] as unknown as [number, { x: number; y: number; w: number; h: number }, number];
  expect(rang).toBe(1);
  expect(part.x).toBeGreaterThan(0);
  expect(part.x + part.w).toBeLessThanOrEqual(1);
  expect(part.y + part.h).toBeLessThanOrEqual(1);
  expect(largeur).toBeGreaterThan(300);
  expect(r.findAll((n) => n.props.testID === 'fenetre-nette' && typeof n.type === 'string')[0].props.source).toEqual({ uri: 'data:image/jpeg;base64,part' });
});
it('sans abonnement, aucune part nette n’est demandée, ni gardée par le natif', async () => {
  const zone = jest.fn(async () => 'part');
  await ouvrirEtPincer(false, zone);
  expect(zone).not.toHaveBeenCalled();
  const natif = readFileSync(join(__dirname, '..', 'modules/react-native-room-scan/ios/RoomScanApercu.swift'), 'utf8');
  expect(natif).toContain('let net = rayon == 0 && filigrane.isEmpty');
  expect(natif.match(/dossierNet = document/g)).toHaveLength(1);
  expect(natif).toMatch(/if net \{ [^}]*\{ RoomScanExport\.dossierNet = document \} \}/);
});
