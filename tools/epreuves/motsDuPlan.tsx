import React from 'react';
import { View } from 'react-native';
import TestRenderer, { act, type ReactTestInstance } from 'react-test-renderer';
import { CadreDesMotsContext, CoteEcrite, EtiquetteDuPlan } from '../../src/components/EtiquetteDuPlan';
import { FloorplanEditor } from '../../src/components/FloorplanEditor';
import { useScanStore } from '../../src/store/scanStore';
import { doigtsSurLePlan } from './doigts';

type Vue = React.ComponentProps<typeof FloorplanEditor>;
/** Le plan de l'exemple (ou `plan`), monté pour lire ce qui est écrit dessus. `L` : la largeur du téléphone. */
export function monterLePlan(props: Partial<Vue> & { editable: boolean }, L = 390, H = 700, plan?: Partial<ReturnType<typeof useScanStore.getState>>) {
  act(() => {
    useScanStore.getState().ouvrirExemple();
    if (plan) useScanStore.setState(plan);
  });
  let arbre!: TestRenderer.ReactTestRenderer;
  const vue = (de: typeof props) => <FloorplanEditor showMeasures showFixtures={false} selectedWallId={null} onSelectWall={() => {}} {...de} />;
  act(() => {
    arbre = TestRenderer.create(vue(props));
  });
  const r = arbre.root;
  const hote = () => r.findAllByType(View).find((n) => typeof n.props.onLayout === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')!.props;
  act(() => hote().onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: L, height: H } } }));
  return {
    r,
    doigts: doigtsSurLePlan(hote, { x: L / 2, y: H / 2 }),
    changer: (de: Partial<Vue>) => act(() => arbre.update(vue({ ...props, ...de }))),
    demonter: () => act(() => arbre.unmount()),
  };
}
interface Fibre {
  type: unknown;
  return: Fibre | null;
  memoizedProps: { value: { toMeters: (p: { x: number; y: number }) => { x: number; z: number } } };
}
/** La feuille d'un mot : son contexte, que l'arbre d'épreuve ne montre pas. */
export const cadreDuMot = (n: ReactTestInstance) => {
  let f: Fibre | null = (n as unknown as { _fiber: Fibre })._fiber;
  while (f && f.type !== CadreDesMotsContext && f.type !== CadreDesMotsContext.Provider) f = f.return;
  if (!f) throw new Error('un mot hors de sa couche');
  return f.memoizedProps.value;
};
const enMetres = (n: ReactTestInstance, p: { x: number; y: number }) => {
  const q = cadreDuMot(n).toMeters(p);
  return `${q.x.toFixed(3)} ; ${q.z.toFixed(3)}`;
};
/** Chaque nom : ses mots, et le point du plan où il est accroché. */
export const noms = (r: ReactTestInstance) =>
  r.findAll((n) => n.type === (EtiquetteDuPlan as unknown) && /m²|Nommer/.test(n.props.mots)).map((n) => `${n.props.mots.replace(/\n/g, ' / ')} @ ${enMetres(n, n.props.ancre)}`);
/** Les cotes écrites, telles que l'app les pose. */
export const cotesEcrites = (r: ReactTestInstance) => r.findAll((n) => n.type === (CoteEcrite as unknown as { type: unknown }).type);
/** Chaque cote : son chiffre, et le point du mur où elle est accrochée. */
export const cotes = (r: ReactTestInstance) =>
  cotesEcrites(r).map((n) => `${n.props.texte} @ ${enMetres(n, n.props.place.attache ?? n.props.place.pied ?? n.props.place)}`);
