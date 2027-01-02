/**
 * UN TRONÇON SE COTE DANS LA PIÈCE OÙ S'ÉCRIT SON CHIFFRE — constat du banc
 * navigateur : dans l'Entrée de l'appartement d'exemple, « 0,40 » du coin à la
 * porte de la salle d'eau. Au mètre ruban, posé dans l'Entrée, 0,33.
 *
 * Le mur entier suivait déjà cette règle (`longueurDuCote`) ; ses tronçons se
 * comptaient encore sur la plus longue des deux faces. La chaîne de l'Entrée
 * faisait 0,40 + 0,73 + 0,67 = 1,80 sous une pièce de 1,73.
 *
 * L'attendu se mesure ICI, sur le contour au nu de la pièce : aucune fonction
 * de cote de l'app n'y sert.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import { Text as SvgText } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { aLEcran } from '../tools/epreuves/feuille';
import { FloorplanEditor, type VuePlan } from '../src/components/FloorplanEditor';
import { pointOnSeg, roomParts, wallRuns, type Pt } from '../src/geometry/floorplan';
import { pointInPolygon as insidePoly } from '../src/geometry/appearance';
import { murEntier } from '../src/geometry/murEntier';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

function monter(vue: VuePlan) {
  act(() => {
    arbre = TestRenderer.create(
      <FloorplanEditor
        showMeasures
        editable
        selectedWallId={null}
        onSelectWall={() => {}}
        vueInitiale={vue}
        // Le calque du tracé, pour lire le cadrage du plan sans le recalculer.
        traceMurs={{ coins: [], aimant: false }}
      />,
    );
  });
  const t = arbre!;
  act(() =>
    t.root
      .findAllByType(View)
      .find((n) => typeof n.props.onLayout === 'function')!
      .props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 2400, height: 2400 } } }),
  );
  const mapping = t.root.find((n) => typeof n.props?.versCadre === 'function' && !!n.props?.mapping).props.mapping as {
    toMeters: (p: { x: number; y: number }) => Pt;
  };
  const chiffres = t.root
    .findAllByType(SvgText)
    .map((n) => ({ texte: [n.props.children].flat().join(''), n }))
    .filter(({ texte }) => /^\d+,\d\d$/.test(texte))
    .map(({ texte, n }) => ({
      v: Number(texte.replace(',', '.')),
      p: mapping.toMeters(aLEcran(n, { x: Number(n.props.x), y: Number(n.props.y) - 3.4 })),
    }));
  return chiffres;
}

/** Ce que le mètre lit du tronçon, posé dans cette pièce : le plein, borné à son contour au nu. */
function auMetre(w: { a: Pt; b: Pt }, t0: number, t1: number, nu: Pt[]): number {
  const L = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
  const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
  const s = nu
    .filter((p) => Math.abs((p.x - w.a.x) * u.z - (p.z - w.a.z) * u.x) < 0.25)
    .map((p) => (p.x - w.a.x) * u.x + (p.z - w.a.z) * u.z);
  return Math.min(t1 * L, Math.max(...s)) - Math.max(t0 * L, Math.min(...s));
}

it('chaque chiffre d’un refend est la mesure de la pièce où on le lit', () => {
  act(() => st().ouvrirExemple());
  const parts = roomParts(st().walls, st().rooms);
  const chiffres = monter({ zoom: 3, ox: 0, oy: 0, rot: 0 });
  let lus = 0;
  let differents = 0;
  const fautes: string[] = [];
  for (const w of st().walls) {
    const siennes = parts.filter((p) => p.surface?.nu && p.walls.some((x) => x.id === w.id));
    if (siennes.length < 2) continue;
    const L = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
    const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
    for (const r of wallRuns(w, st().openings)) {
      // Le chiffre de ce tronçon : le plus près de son milieu, en face de lui.
      const m = { x: w.a.x + u.x * L * ((r.t0 + r.t1) / 2), z: w.a.z + u.z * L * ((r.t0 + r.t1) / 2) };
      const pres = chiffres
        .map((c) => ({ c, d: Math.hypot(c.p.x - m.x, c.p.z - m.z) }))
        .filter(({ d }) => d < 0.35)
        .sort((a, b) => a.d - b.d)[0]?.c;
      if (!pres) continue;
      const ici = siennes.find((p) => insidePoly(pres.p, p.surface!.nu!));
      if (!ici) continue;
      lus++;
      const mesures = siennes.map((p) => auMetre(w, r.t0, r.t1, p.surface!.nu!));
      if (Math.abs(mesures[0] - mesures[1]) > 0.02) differents++;
      // Une cloison qui arrive derrière ne coupe pas le pan : il va jusqu'à l'angle de cette pièce-ci.
      const entier = murEntier(st().walls, parts, w.id, ici.roomId)!.mur;
      const ou = pointOnSeg(m, entier.a, entier.b).t;
      const pan = wallRuns(entier, st().openings).find((q) => q.t0 <= ou && ou <= q.t1)!;
      const attendu = auMetre(entier, pan.t0, pan.t1, ici.surface!.nu!);
      if (Math.abs(pres.v - attendu) > 0.0051) fautes.push(`${w.id} ${pres.v} au lieu de ${attendu.toFixed(2)}`);
    }
  }
  // La sonde voit de quoi juger : des refends lus, dont les deux faces diffèrent.
  expect(lus).toBeGreaterThan(6);
  expect(differents).toBeGreaterThan(0);
  expect(fautes).toEqual([]);
});
