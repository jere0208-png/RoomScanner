/**
 * LE TABLEAU PLEIN S'AGRANDIT SEUL — liste des impasses, lot 3 (02/01/2027) :
 * tout plein, la palette disparaissait sans un mot ; ailleurs, « ajoutez une
 * rangée ». Aux vrais boutons, du coffret d'une rangée à deux coffrets ; puis
 * des tableaux au hasard, graine écrite.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { ExistantSheet } from '../src/screens/result/ExistantSheet';
import { implanter, largeurDe, placeAuTableau, type DepartExistant } from '../src/geometry/existant';
import { useScanStore } from '../src/store/scanStore';
import { hasard } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
const impl = () => implanter(st().existant!);
let arbre: TestRenderer.ReactTestRenderer | null = null;
beforeEach(() => {
  jest.useFakeTimers();
  act(() => st().reset());
});
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  jest.useRealTimers();
});

const Feuille = () => (
  <ExistantSheet
    visible
    existant={useScanStore((s) => s.existant)}
    onClose={() => {}}
    onAjouter={(d, coffret) => st().ajouterDepart(d, coffret)}
    onModifier={(id, c) => st().modifierDepart(id, c)}
    onRetirer={(id) => st().retirerDepart(id)}
    onDecrire={(t) => st().decrireTableau(t)}
    onDeplacer={(id, v, coffret) => st().deplacerDepart(id, v, coffret)}
    onLargeur={(n) => st().elargirLeTableau(n)}
    onAnnuler={() => st().undo()}
    surLePlan={null}
  />
);
const monter = () => {
  act(() => {
    arbre = TestRenderer.create(<Feuille />);
  });
  act(() => arbre!.root.findByProps({ testID: 'tableau-vivant' }).props.onLayout({ nativeEvent: { layout: { width: 343, height: 300 } } }));
};
const boutons = (debut: string) =>
  arbre!.root.findAll((n) => typeof n.props.onPress === 'function' && typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith(debut), { deep: false });
const appuyer = (debut: string) => {
  expect([debut, boutons(debut).length > 0]).toEqual([debut, true]);
  act(() => boutons(debut)[0].props.onPress());
  act(() => void jest.advanceTimersByTime(2000));
};
const ecrit = () => JSON.stringify(arbre!.toJSON());

describe('aux boutons de la feuille', () => {
  it('une rangée, treize disjoncteurs : le quatorzième ouvre la deuxième, le dit, et « Annuler » rend tout', () => {
    st().decrireTableau({ rangees: 1, parRangee: 13 });
    monter();
    for (let i = 0; i < 13; i++) appuyer('Disjoncteur 16 ampères');
    expect([impl().rangees, impl().libres]).toEqual([1, [0]]);
    const avant = st().existant;
    appuyer('Disjoncteur 16 ampères');
    expect([impl().rangees, st().existant!.departs.length, st().existant!.departs[13]?.rangee]).toEqual([2, 14, 1]);
    expect(ecrit()).toContain('Rangée 2 ajoutée, faute de place.');
    appuyer('Annuler');
    expect(st().existant).toEqual(avant);
    // Et l'on peut reprendre aussitôt.
    appuyer('Disjoncteur 16 ampères');
    expect(impl().rangees).toBe(2);
  });

  it('quatre rangées pleines : 18 modules par rangée, puis un second coffret', () => {
    st().decrireTableau({ rangees: 4, parRangee: 13 });
    monter();
    for (let i = 0; i < 52; i++) appuyer('Disjoncteur 16 ampères');
    expect(impl().libres).toEqual([0, 0, 0, 0]);
    appuyer('Disjoncteur 16 ampères');
    expect([impl().rangees, impl().parRangee]).toEqual([4, 18]);
    expect(ecrit()).toMatch(/Coffret plus large/);
    for (let i = 53; i < 72; i++) appuyer('Disjoncteur 16 ampères');
    expect(impl().libres).toEqual([0, 0, 0, 0]);
    appuyer('Disjoncteur 16 ampères');
    expect([impl().rangees, impl().parRangee, st().existant!.departs.length]).toEqual([5, 18, 73]);
    expect(ecrit()).toMatch(/Second coffret ajouté/);
  });
});

const poser = (m: Omit<DepartExistant, 'id'>): boolean => {
  const avant = impl();
  const place = placeAuTableau(avant, largeurDe(m), 0);
  if (!place) {
    expect(avant.rangees).toBe(8);
    return false;
  }
  act(() => void jest.advanceTimersByTime(1000));
  st().ajouterDepart({ ...m, rangee: place.rangee }, { rangees: place.rangees, parRangee: place.parRangee });
  expect(impl().modules.length).toBe(avant.modules.length + 1);
  return true;
};

it('au hasard (200 tableaux, graine 1 à 200) : rien ne déborde, rien ne se perd, un seul « Annuler »', () => {
  const MODELES = [
    { organe: 'disjoncteur', calibre: 16 },
    { organe: 'differentiel', calibre: 40 },
    { organe: 'agcp', calibre: 45 },
    { organe: 'parafoudre', calibre: null },
    { organe: 'contacteur', calibre: 25 },
  ] as const;
  for (let g = 1; g <= 200; g++) {
    const h = hasard(g);
    st().reset();
    st().decrireTableau({ rangees: 1 + Math.floor(h() * 4), parRangee: h() < 0.5 ? 13 : 18 });
    let n = 0;
    for (let i = 0; i < 12; i++) {
      // Plein d'un coup, puis un organe au hasard.
      const m = MODELES[Math.floor(h() * MODELES.length)];
      const combien = Math.floor(h() * 14);
      for (let k = 0; k < combien; k++) if (poser({ organe: 'disjoncteur', calibre: 16 })) n++;
      const avant = st().existant;
      if (!poser(m)) continue;
      const apres = st().existant;
      act(() => void jest.advanceTimersByTime(1000));
      st().undo();
      expect([g, st().existant]).toEqual([g, avant]);
      st().redo();
      expect([g, st().existant]).toEqual([g, apres]);
      n++;
    }
    const t = impl();
    expect([g, t.modules.length, t.rangees <= 8, t.libres.every((l) => l >= 0)]).toEqual([g, n, true, true]);
  }
});
