/**
 * LA COULEUR CHOISIE SE VOIT, OU NE SE PROPOSE PAS — testeur 3D du tour 5 :
 * « Décorer » proposait seize couleurs à la commode, aux casiers, au meuble à
 * chaussures, au caisson, aux étagères, au portemanteau, au lit bébé ; on en
 * touchait une, la pastille changeait, et le meuble restait blanc dans la
 * pièce. Au WC, à la baignoire, à la télévision aussi, et là c'est normal :
 * ce sont les couleurs qui n'avaient rien à faire là.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { CATALOG_ITEMS, catalogItem } from '../src/geometry/catalogue';
import { laTeinteSeVoit, modeleDe, type ModeleLocal } from '../src/geometry/modeles3d';
import { DecorSheet } from '../src/components/DecorSheet';
import { useScanStore } from '../src/store/scanStore';

const CHOISIE = '#1F3A5F';
const pose = (key: string, color?: string) => {
  const it = catalogItem(key)!;
  return { id: key, category: it.category, modele: key, width: it.w, depth: it.d, height: it.h, cx: 0, cz: 0, yaw: 0, yb: it.base ?? 0, color };
};
const triangles = (m: ModeleLocal, couleur?: string) =>
  m.groupes.filter((g) => !couleur || g.couleur === couleur).reduce((s, g) => s + g.i.length / 3, 0);

describe('la couleur choisie habille le meuble', () => {
  it.each(['commode', 'casiers2', 'casiers4', 'meubleChaussures', 'caisson', 'etagereFlottante', 'etagereBureau', 'portemanteau', 'litBebe', 'miroir', 'portant'])(
    '%s',
    (modele) => {
      const key = modele;
      const nu = modeleDe(pose(key));
      const teint = modeleDe(pose(key, CHOISIE));
      expect(triangles(nu, CHOISIE)).toBe(0);
      expect(triangles(teint, CHOISIE)).toBeGreaterThan(0);
      // Une couleur ne coûte ni un triangle ni un appel de dessin de plus.
      expect(triangles(teint)).toBe(triangles(nu));
      expect(teint.groupes.length).toBeLessThanOrEqual(nu.groupes.length + (/^etagere/.test(modele) ? 1 : 0));
    },
  );

  it('la commode, les casiers et le caisson ne gardent aucune façade blanche', () => {
    for (const key of ['commode', 'casiers4', 'caisson', 'meubleChaussures', 'litBebe']) {
      const blanches = modeleDe(pose(key, CHOISIE)).groupes.filter((g) => g.mat === 'laque' && g.couleur !== CHOISIE);
      // Le voile sombre des joints, derrière les façades, n'est pas une façade.
      expect([key, blanches.map((g) => g.couleur).filter((c) => parseInt(c.slice(1, 3), 16) > 0xc0)]).toEqual([key, []]);
    }
  });
});

let arbre!: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => arbre?.unmount()));

describe('qui ne prend pas de couleur ne s’en voit pas proposer', () => {
  it('`laTeinteSeVoit` se lit sur le modèle lui-même', () => {
    const non = CATALOG_ITEMS.filter((it) => !laTeinteSeVoit({ id: it.key, category: it.category, modele: it.key, width: it.w, depth: it.d, height: it.h })).map((it) => it.key);
    expect(non.sort()).toEqual(
      ['baignoire', 'cadresPhotos', 'douche', 'doucheItalienne', 'ecran', 'grandeToile', 'hotte', 'lampeBureau', 'lavabo', 'litMetal', 'microOndes', 'miroirLed', 'plante', 'planteHaute', 'tv', 'tvBras', 'tvPied', 'wc', 'wcSuspendu',
       'baignoireAngle', 'baignoireDouche', 'baignoireIlot', 'cheminee', 'doucheAngle', 'etendoir', 'panierLinge', 'paroiDouche'].sort(),
    );
  });

  it('« Décorer » : le WC le dit, la commode garde son nuancier', () => {
    const st = useScanStore.getState();
    act(() => {
      st.reset();
      st.commencerAuClavier();
      st.addRoomRect({ x: 0, z: 0 }, { x: 4, z: 4 }, 'Pièce');
      st.addObject(catalogItem('wc')!, 1, 1);
      st.addObject(catalogItem('commode')!, 3, 3);
    });
    act(() => {
      arbre = TestRenderer.create(<DecorSheet visible onClose={jest.fn()} />);
    });
    const boutons = () => arbre.root.findAll((n) => typeof n.props.onPress === 'function' && typeof n.props.accessibilityLabel === 'string', { deep: false });
    const appuyer = (nom: RegExp) => {
      const b = boutons().find((n) => nom.test(n.props.accessibilityLabel))!;
      expect([String(nom), !!b]).toEqual([String(nom), true]);
      act(() => b.props.onPress());
    };
    const couleurs = (nom: string) => boutons().filter((n) => n.props.accessibilityLabel.startsWith(`${nom} : `)).length;
    const textes = () => arbre.root.findAllByType(Text).map((n) => [].concat(n.props.children ?? []).join('')).join(' | ');
    appuyer(/^Meubles$/);
    appuyer(/^WC$/);
    expect(couleurs('WC')).toBe(0);
    expect(textes()).toMatch(/garde sa couleur/);
    appuyer(/^Commode$/);
    expect(couleurs('Commode')).toBeGreaterThan(5);
    expect(textes()).not.toMatch(/garde sa couleur/);
  });
});
