/**
 * UN NOM SE LIT ENTIER — superviseur design, 02/01/2027 : face au mur,
 * « Étagère sur éque… » et « Étagère à crémail… ». Chaque carte du tiroir, à
 * trois largeurs d'iPhone et jusqu'au texte doublé : son nom tient en deux
 * lignes, aucun mot ne se casse, et la rangée a la hauteur qu'il lui faut.
 */
jest.mock('react-native-room-scan', () => ({ scanEvents: { addListener: () => ({ remove() {} }) }, RoomScan: {}, RoomScanVisite: null, saitTenir: () => false, estomperDesObjets: () => {} }));
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}), removeItem: jest.fn(async () => {}) }));
let mockEcran = { width: 393, height: 852, fontScale: 1, scale: 3 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: () => mockEcran }));

import React from 'react';
import { FlatList, StyleSheet } from 'react-native';
import renderer, { act, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { PoserAuMur, type AppuiSurLeMur } from '../src/components/mur/PoserAuMur';
import { faceDePose } from '../src/geometry/poserAuMur';
import { cameraOrbite } from '../src/geometry/maquette3d';
import { vueDuMur } from '../src/geometry/vueDuMur';
import { appartementExemple } from '../src/data/exemple';
import { useScanStore } from '../src/store/scanStore';
import { sansMotSeul } from '../src/ui/mots';
import { largeurDuMot } from '../src/ui/feuilleDuPlan';

/** Les lignes d'un texte dans `large`, et le mot qui n'y tient pas ; l'iPhone coupe aussi après un trait d'union. */
function lignes(t: string, corps: number, large: number): { n: number; casse: string | null } {
  let n = 1;
  let x = 0;
  let casse: string | null = null;
  for (const mot of t.match(/[^\s-]+-?|\s+/g) ?? []) {
    const l = largeurDuMot(mot) * corps;
    if (/^\s/.test(mot)) { x += l; continue; }
    if (l > large) casse = mot;
    if (x + l > large && x > 0) { n++; x = 0; }
    x += l;
  }
  return { n, casse };
}
const texte = (n: ReactTestInstance) => [n.props.children].flat().join('');

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe.each([375, 393, 402, 430, 440])('face au mur, à %i points', (width) => {
  it.each([1, 1.2, 1.5, 2])('texte × %s', (fontScale) => {
    mockEcran = { width, height: 852, fontScale, scale: 3 };
    const ex = appartementExemple();
    const sejour = ex.rooms.find((r) => /Séjour/.test(r.name))!;
    const murs = ex.walls.filter((w) => sejour.wallIds!.includes(w.id));
    useScanStore.setState({ screen: 'result', ...ex } as never);
    const layout = { w: width, h: 852 };
    const vers = { x: 2.5, z: 2 };
    const face = murs.map((m) => faceDePose(murs, m.id, vers)).find(Boolean)!;
    const v = vueDuMur(face, layout, { haut: 127, bas: 290 });
    const orbite = cameraOrbite(v.vue, v.cadre.centre, v.cadre.rayon, layout, 2.5);
    let r!: ReactTestRenderer;
    act(() => {
      r = renderer.create(
        <PoserAuMur
          vue={{ cle: 'c', orbite, layout, scene: { meubles: [], appareils: [], rooms: [] } as never, posee: true, decaler: () => {}, rendre: () => {} }}
          ouvert={{ mur: murs.find((m) => faceDePose(murs, m.id, vers))!.id, vers, piece: sejour.id, cadre: v.cadre, entier: true, pied: v.pied, pres: false, enFace: [] }}
          relais={{ current: null } as React.MutableRefObject<AppuiSurLeMur | null>}
          onHors={() => {}}
          onFinir={() => {}}
          onCadrer={() => {}}
        />,
      );
    });
    const liste = r.root.findAllByType(FlatList).find((l) => l.props.data.some((x: { articles?: unknown }) => x.articles))!;
    const rangees = (liste.props.data as { h: number; articles?: { label: string }[] }[]).filter((l) => l.articles);
    const noms = rangees.flatMap((l) => l.articles!.map((a) => a.label));
    expect(noms).toContain('Étagère à crémaillère');
    const unique = Math.min(...rangees.map((l) => l.h));
    for (const [i, rang] of rangees.entries()) {
      let rendu!: ReactTestRenderer;
      act(() => { rendu = renderer.create(liste.props.renderItem({ item: rang, index: i })); });
      for (const a of rang.articles!) {
        const mot = rendu.root.findAll((n) => typeof n.type !== 'string' && n.props.numberOfLines !== undefined && texte(n) === a.label)[0];
        let carte = mot.parent!;
        while (typeof StyleSheet.flatten(carte.props.style)?.width !== 'number') carte = carte.parent!;
        const s = StyleSheet.flatten(carte.props.style);
        const corps = StyleSheet.flatten(mot.props.style).fontSize * Math.min(fontScale, mot.props.maxFontSizeMultiplier);
        const { n, casse } = lignes(a.label, corps, s.width - 2 * (s.paddingHorizontal + s.borderWidth));
        expect([a.label, casse, n <= mot.props.numberOfLines]).toEqual([a.label, null, true]);
        if (n > 1) expect([a.label, rang.h > unique]).toEqual([a.label, true]);
      }
      act(() => rendu.unmount());
    }
    act(() => r.unmount());
  });
});

it('le dernier mot d’un message ne passe pas seul à la ligne', () => {
  expect(sansMotSeul('Faites glisser la flèche pour tourner ce mur.')).toBe('Faites glisser la flèche pour tourner ce\u00A0mur.');
  // Court ou long, le reste ne change pas : ni deux mots liés en un bloc qui déborde, ni un texte de trois mots.
  expect(sansMotSeul('Plan enregistré')).toBe('Plan enregistré');
  expect(sansMotSeul('Retirez la climatisation extraordinairement')).toBe('Retirez la climatisation extraordinairement');
});
