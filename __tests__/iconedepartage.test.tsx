/**
 * UNE SEULE ICÔNE DE PARTAGE — choix du patron, 31/12/2026. L'accueil montrait
 * la boîte à flèche d'Apple, le plan et la page Pro trois points reliés : deux
 * dessins pour le même geste. C'est la boîte à flèche, partout.
 */
import React from 'react';
import { Path } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { IconeAccueil } from '../src/components/IconeAccueil';
import { SOLAIRES } from '../src/ui/solaires';

/** Les points d'un tracé rendus en polygones, arcs coupés droit : assez pour dire « dedans ». */
const polygones = (d: string): [number, number][][] => {
  const jetons = d.match(/[a-zA-Z]|-?\d*\.?\d+/g)!;
  const formes: [number, number][][] = [];
  let [x, y, cmd, k] = [0, 0, '', 0];
  const lire = () => Number(jetons[k++]);
  while (k < jetons.length) {
    if (/[a-zA-Z]/.test(jetons[k])) cmd = jetons[k++];
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    if (C === 'Z') continue;
    if (C === 'M') formes.push([]);
    if (C === 'H') x = lire() + (rel ? x : 0);
    else if (C === 'V') y = lire() + (rel ? y : 0);
    else {
      // Un arc « 0 0 1.9.9 » : rayon, rayon, angle, deux drapeaux, puis le point.
      if (C === 'A') k += 5;
      const [dx, dy] = [lire(), lire()];
      [x, y] = [dx + (rel ? x : 0), dy + (rel ? y : 0)];
    }
    formes[formes.length - 1].push([x, y]);
  }
  return formes;
};
const dedans = (d: string, px: number, py: number) =>
  polygones(d).reduce((n, f) => {
    let c = false;
    for (let i = 0, j = f.length - 1; i < f.length; j = i++) {
      const [[xi, yi], [xj, yj]] = [f[i], f[j]];
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c;
    }
    return n !== c;
  }, false);

it('le tracé plein suit le trait de l’accueil : la flèche monte, sort d’une boîte ouverte', () => {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => { t = TestRenderer.create(<IconeAccueil quoi="envoyer" couleur="#000000" />); });
  // Le trait de l'accueil : flèche au milieu, boîte de 5 à 19, ouverte en haut.
  expect(t.root.findByType(Path).props.d).toBe('M12 15V3.5M7.8 7.4 12 3.3l4.2 4.1M5 12v6a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 18v-6');
  for (const [x, y] of [[12, 14], [12, 8], [12, 4], [9.5, 5.7], [14.5, 5.7], [5, 13], [5, 17], [19, 13], [19, 17], [12, 20.5]])
    expect([x, y, dedans(SOLAIRES.partage, x, y)]).toEqual([x, y, true]);
  for (const [x, y] of [[8.5, 12], [15.5, 12], [12, 17.5], [5, 9], [19, 9], [17, 5]])
    expect([x, y, dedans(SOLAIRES.partage, x, y)]).toEqual([x, y, false]);
  act(() => t.unmount());
});
