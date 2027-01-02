/**
 * FACE AU MUR, TOUT SE LIT — refusé par le superviseur design (2/01/2027) : dans
 * la cuisine d'exemple, deux prises triples agrandies se recouvraient et
 * cachaient la crédence, et la porte-fenêtre ne laissait que « pé 2 » de
 * « Canapé 2 places ». Ici : chaque mur de chaque logement prêt, à trois
 * largeurs d'iPhone, avec et sans le mode Électricité.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));

import React from 'react';
import { View } from 'react-native';
import { Rect, Text as SvgText } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { AppareilDeFace, empriseDeFace } from '../src/components/AppareilDeFace';
import { WallElevation } from '../src/components/WallElevation';
import { appartementExemple, type PlanPret } from '../src/data/exemple';
import { logementPret } from '../src/data/logements';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { light } from '../src/theme';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

interface Boite { x0: number; x1: number; y0: number; y1: number }
const touche = (a: Boite, b: Boite, jeu = 0) => a.x0 < b.x1 - jeu && a.x1 > b.x0 + jeu && a.y0 < b.y1 - jeu && a.y1 > b.y0 + jeu;
/** Un bord de `s` passe dans `b`. */
const barre = (s: Boite, b: Boite) => touche(s, b) && !(s.x0 <= b.x0 && s.x1 >= b.x1 && s.y0 <= b.y0 && s.y1 >= b.y1);
const rect = (p: Record<string, any>): Boite => ({ x0: p.x, x1: p.x + p.width, y0: p.y, y1: p.y + p.height });

const regarder = (p: PlanPret, wallId: string, width: number, modeElec: boolean) => {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    useUsage.setState({ modeElec });
    useScanStore.setState({ ...p, photos: [], showFurniture: true, themePref: 'clair', niveauCourant: 0 } as never);
    t = TestRenderer.create(<WallElevation wallId={wallId} selectedId={null} onSelect={() => {}} onClose={() => {}} />);
  });
  act(() => t.root.findAllByType(View).find((n) => typeof n.props.onLayout === 'function')!.props.onLayout({ nativeEvent: { layout: { width, height: 330 } } }));
  const plaques = t.root.findAllByType(AppareilDeFace).map((n) => {
    const { w, h } = empriseDeFace(n.props.pose);
    const { cx, cy, k, pose } = n.props;
    return { pose, k, w, h, x0: cx - (w * k) / 200, x1: cx + (w * k) / 200, y0: cy - (h * k) / 200, y1: cy + (h * k) / 200 };
  });
  const textes = t.root.findAllByType(SvgText).map((n) => ({ ...n.props, mot: [n.props.children].flat().join('') }) as Record<string, any> & { mot: string });
  const ecrit = (x: (typeof textes)[number], signe: number, monte: number): Boite => {
    const l = (x.mot.length * signe) / 2;
    return { x0: x.x - l, x1: x.x + l, y0: x.y - monte, y1: x.y + 1.5 };
  };
  const noms = textes.filter((x) => x.fontSize === 8.5).map((x) => ({ mot: x.mot, ...ecrit(x, 4.6, 6) }));
  const baies = t.root.findAllByType(Rect).filter((n) => n.props.fill === light.blueSoft).map((n) => rect(n.props));
  const fonds = t.root.findAllByType(Rect).filter((n) => n.props.testID === 'fond-du-nom').map((n) => rect(n.props));
  const nomsDesBaies = textes.filter((x) => x.fontSize === 10 && x.fill === light.blue).map((x) => ({ mot: x.mot, ...ecrit(x, 5.2, 7) }));
  const credence = t.root.findAll((n) => n.props.testID === 'credence-de-face').flatMap((n) => n.findAllByType(Rect)).map((n) => rect(n.props));
  act(() => t.unmount());
  return { plaques, noms, baies, nomsDesBaies, credence, fonds };
};

const LOGEMENTS = [['exemple', appartementExemple()], ...(['studio', 't2', 't3'] as const).map((c) => [c, logementPret(c)] as const)] as [string, PlanPret][];

describe.each([['à la maison', false], ['en mode Électricité', true]] as const)('%s', (_, modeElec) => {
  it.each(LOGEMENTS)('%s : ni appareil sur un appareil, ni nom barré ou caché', (_nom, p) => {
    const fautes: string[] = [];
    for (const w of p.walls) for (const largeur of [320, 393, 430]) {
      const { plaques, noms, baies, nomsDesBaies, fonds } = regarder(p, w.id, largeur, modeElec);
      const ici = `${w.id} ${largeur}`;
      plaques.forEach((a, i) => plaques.slice(i + 1).forEach((b) => {
        // Deux plaques qui se mordent déjà au mur se mordent aussi à l'écran.
        const auMur = Math.abs(a.pose.x - b.pose.x) * 200 < a.w + b.w && Math.abs(a.pose.y - b.pose.y) * 200 < a.h + b.h;
        if (!auMur && touche(a, b, 0.01)) fautes.push(`${ici} : deux appareils l’un sur l’autre`);
      }));
      noms.forEach((n, i) => {
        if (plaques.some((a) => touche(a, n))) fautes.push(`${ici} : « ${n.mot} » sous un appareil`);
        if (baies.some((b) => barre(b, n)) && !fonds.some((q) => q.x0 <= n.x0 && q.x1 >= n.x1 && q.y0 <= n.y0 && q.y1 >= n.y1)) fautes.push(`${ici} : « ${n.mot} » coupé par une baie`);
        if (nomsDesBaies.some((b) => touche(b, n))) fautes.push(`${ici} : « ${n.mot} » sur le nom d’une baie`);
        if (noms.some((m, k) => k > i && touche(m, n))) fautes.push(`${ici} : « ${n.mot} » sur un autre nom`);
      });
      for (const n of nomsDesBaies) if (plaques.some((a) => touche(a, n))) fautes.push(`${ici} : « ${n.mot} » sous un appareil`);
    }
    expect(fautes).toEqual([]);
  });
});

it('la cuisine d’exemple : la crédence se voit autour des prises, et le canapé dit son nom entier', () => {
  const p = appartementExemple();
  const murs = p.walls.map((w) => regarder(p, w.id, 393, false)).filter((v) => v.credence.length > 0);
  expect(murs.length).toBeGreaterThan(0);
  for (const { plaques, credence } of murs) {
    const haute = Math.max(...credence.map((q) => q.y1 - q.y0));
    for (const a of plaques) expect(a.y1 - a.y0).toBeLessThan(haute / 2);
  }
  expect(murs.some((v) => /Canapé 2 places 80/.test(v.noms.map((n) => n.mot).join(' ')))).toBe(true);
});

it('en mode Électricité, un appareil seul garde la taille du doigt', () => {
  const p = appartementExemple();
  const seuls = p.walls.flatMap((w) => regarder(p, w.id, 393, true).plaques).filter((a) => a.pose.genre === 'plaque');
  expect(Math.max(...seuls.map((a) => a.y1 - a.y0))).toBeGreaterThanOrEqual(31.9);
});
