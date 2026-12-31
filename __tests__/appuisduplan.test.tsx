/**
 * UN MUR, UNE PORTE, UN MEUBLE PASSENT TOUJOURS AVANT UN MOT.
 *
 * Relevé du 30/12/2026 : en Édition, toucher un mur près de « Pièce 5 » ne
 * faisait rien. Chaque nom avait reçu son papier au-dessus du plan, et sur
 * l'iPhone un `Svg` garde tout appui tombé dans son CADRE, lettres ou pas. Le
 * contrôle des gestes ne jugeait que des images, jamais ce que le doigt atteint.
 *
 * Ici : aucun mot ne prend le doigt, sa cible est à son rang dans la toile, et
 * pas plus large que ses lettres. La géométrie, point par point, se vérifie au
 * navigateur : `controle-gestes.js --appuis`.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import TestRenderer, { act, type ReactTestInstance } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { useScanStore } from '../src/store/scanStore';

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});
function monter(editable: boolean, l: number, props: Record<string, unknown> = {}) {
  act(() => useScanStore.getState().ouvrirExemple());
  act(() => {
    arbre = TestRenderer.create(
      <FloorplanEditor showMeasures showFixtures={false} editable={editable} selectedWallId={null} onSelectWall={() => {}} onSelectObject={() => {}} onSelectOpening={() => {}} onEditRoomName={() => {}} {...props} />,
    );
  });
  const hote = arbre!.root.findAllByType(View).find((n) => typeof n.props.onLayout === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')!.props;
  act(() => hote.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: l, height: 700 } } }));
  return arbre!.root;
}
/** Les papiers des mots : tout `Svg` posé dans la couche des mots. */
const papiers = (r: ReactTestInstance) => r.find((n) => n.type === View && n.props.testID === 'mots-du-plan').findAllByType(Svg);
const sourd = (n: ReactTestInstance) => {
  for (let a: ReactTestInstance | null = n; a; a = a.parent) if (a.props.pointerEvents === 'none') return true;
  return false;
};
/** Le rang de chaque cible dans la toile, du dessous vers le dessus. Les halos de tolérance, invisibles, n'y sont pas. */
function rangs(r: ReactTestInstance) {
  const noms: number[] = [], cotes: number[] = [], elements: number[] = [];
  r.findAll((n) => typeof n.props.onPress === 'function' || /^prise-|^pier-hit-/.test(String((n as unknown as { _fiber: { key: unknown } })._fiber.key))).forEach((n, i) => {
    const cle = String((n as unknown as { _fiber: { key: unknown } })._fiber.key);
    if (/^doigt-nom-/.test(cle)) noms.push(i);
    else if (/^doigt-cote-/.test(cle)) cotes.push(i);
    else if (/^prise-/.test(cle) || /^baie-/.test(String(n.props.testID ?? '')) || (n.props.wall && n.props.sansCorps)) elements.push(i);
  });
  return { noms, cotes, elements };
}

describe.each([375, 390])('sur un écran de %d points', (l) => {
  it.each([true, false])('aucun mot ne prend le doigt (édition : %s)', (editable) => {
    const p = papiers(monter(editable, l));
    expect(p.length).toBeGreaterThan(5);
    expect(p.filter((s) => !sourd(s))).toHaveLength(0);
  });

  it('en Édition, la cible d’un nom et d’une cote est sous les meubles, les murs et les baies', () => {
    const { noms, cotes, elements } = rangs(monter(true, l));
    expect([noms.length, cotes.length > 3, elements.length > 30]).toEqual([5, true, true]);
    expect(Math.max(...noms, ...cotes)).toBeLessThan(Math.min(...elements));
  });

  it.each([true, false])('un nom se touche sur ses lettres, et là seulement (édition : %s)', (editable) => {
    const touches: string[] = [];
    const r = monter(editable, l, { onEditRoomName: (id: string) => touches.push(id) });
    const cibles = r.findAll((n) => /^doigt-nom-/.test(String(n.props.testID ?? '')) && typeof n.props.onPress === 'function' && n.type !== Rect, { deep: false });
    expect(cibles).toHaveLength(5);
    for (const g of cibles) {
      const lignes = g.findAllByType(Rect);
      const ecrit = lignes.map((x) => ({ l: x.props.width as number, h: x.props.height as number }));
      const id = g.props.testID.slice('doigt-nom-'.length);
      act(() => g.props.onPress());
      expect(touches.pop()).toBe(id);
      // Pas plus large que le plus long nom d'une pièce, ni plus haut que sa ligne.
      for (const { l: large, h } of ecrit) expect([large < 100, h <= 13]).toEqual([true, true]);
    }
  });
});

it('l’arc d’une porte la choisit, mais après les noms, les meubles et les murs', () => {
  const choisies: (string | null)[] = [];
  const onSelectOpening = (id: string | null) => choisies.push(id);
  const r = monter(true, 390, { onSelectOpening });
  const rang = (test: RegExp) =>
    r.findAll((n) => typeof n.type !== 'string').flatMap((n, i) => (test.test(String((n as unknown as { _fiber: { key: unknown } })._fiber.key)) ? [i] : []));
  const arcs = r.findAll((n) => /^doigt-arc-/.test(String(n.props.testID ?? '')) && typeof n.props.onPress === 'function', { deep: false });
  const portes = useScanStore.getState().openings.filter((o) => o.type === 'door');
  expect(arcs).toHaveLength(portes.length);
  for (const a of arcs) act(() => a.props.onPress());
  expect([...choisies].sort()).toEqual(portes.map((o) => o.id).sort());
  const dernier = Math.max(...rang(/^doigt-arc-/));
  for (const devant of [/^halo-/, /^prise-/, /^doigt-nom-/, /^doigt-cote-/]) expect(Math.min(...rang(devant))).toBeGreaterThan(dernier);
  // Hors édition, on lit : rien à choisir.
  act(() => arbre!.unmount());
  expect(monter(false, 390).findAll((n) => /^doigt-arc-/.test(String(n.props.testID ?? '')))).toHaveLength(0);
});
