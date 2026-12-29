/**
 * LE CATALOGUE DIT VRAI — photos vérifiées À L'ŒIL, une par une.
 *
 * Relevé du patron : « l'interrupteur affiche une image d'interrupteur
 * volet roulant.. pareil pour le double, triple.. le va-et-vient affiche un
 * bouton poussoir lumineux… "TV + prise" affiche que la TV.. on doit voir
 * les deux images avec un + au centre. Cherche bien les images, vérifies et
 * pose les. Trouve d'autres éléments à incorporer et rends-les
 * fonctionnels. »
 *
 * CE QUE LA VÉRIFICATION A MONTRÉ, image par image : `meca-inter.png`
 * montrait une commande à quatre directions — un inter de VOLET ROULANT ;
 * `meca-va.png` et `meca-poussoir.png` montraient tous deux un poussoir à
 * voyant ; aucun fichier du jeu ne montrait un interrupteur SIMPLE.
 *
 * CE QUI EN EST FAIT :
 *   — l'interrupteur simple est né par RETOUCHE : le poussoir à voyant,
 *     débarrassé de ses trois points (greffe d'un morceau propre du
 *     basculeur) — photoréaliste, et sans question de source ;
 *   — le va-et-vient RENVOIE à l'interrupteur simple : les deux produits
 *     ont la même face, c'est le câblage qui change — pas la photo ;
 *   — la photo de volet roulant cesse de mentir : elle devient celle d'un
 *     NOUVEL élément, l'inter volet roulant (`volet`), fonctionnel de bout
 *     en bout — catalogue, plan, liste du matériel ;
 *   — les COMBOS montrent leurs deux visages : « TV + prise » = la photo de
 *     la TV, un « + », la photo de la prise.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Image, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ElecSheet } from '../src/screens/result/ElecSheet';
import { photoDe } from '../src/ui/produits';
import { FIXTURES, FIXTURE_FAMILIES } from '../src/geometry/electrical';
import { buyingList } from '../src/geometry/conduits';

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

describe('les photos disent ce qu’elles montrent', () => {
  it('le va-et-vient a la face de l’interrupteur simple — même photo', () => {
    expect(photoDe('meca-va')).toBe(photoDe('meca-inter'));
  });

  it('le volet roulant a la sienne, distincte de l’interrupteur', () => {
    expect(photoDe('meca-volet')).toBeTruthy();
    expect(photoDe('meca-volet')).not.toBe(photoDe('meca-inter'));
  });
});

describe('l’inter volet roulant est fonctionnel de bout en bout', () => {
  it('a sa fiche, sa famille, et sa ligne dans la liste du matériel', () => {
    expect(FIXTURES.volet).toBeTruthy();
    expect(FIXTURES.volet.family).toBe('Commandes');
    const commandes = FIXTURE_FAMILIES.find((f) => f.name === 'Commandes');
    expect(commandes?.kinds).toContain('volet');
    const liste = buyingList([], [{ id: 'v', kind: 'volet', wallId: 'w', along: 1, height: 1.1, side: 1 }], []);
    expect(liste.find((l) => l.code === 'meca-volet')?.quantity).toBe(1);
  });
});

describe('les combos montrent leurs deux visages', () => {
  const monterCatalogue = () => {
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      t = TestRenderer.create(
        <ElecSheet
          visible
          vue="catalogue"
          wallId={null}
          focusX={undefined}
          selectedId={null}
          onSelect={() => {}}
          onChoose={() => {}}
          onClose={() => {}}
        />,
      );
    });
    arbre = t;
    return t;
  };

  it('« TV + prise » : la TV, un plus, la prise', () => {
    const t = monterCatalogue();
    const tuile = t.root
      .findAll((n) => n.props?.accessibilityLabel === FIXTURES.tvPrise.label)
      .pop()!;
    expect(tuile).toBeTruthy();
    expect(tuile.findAllByType(Image).length).toBeGreaterThanOrEqual(2);
    const mots = tuile
      .findAllByType(Text)
      .map((n) => String(n.props.children))
      .join('');
    expect(mots).toContain('+');
  });

  it('« RJ45 + prise » pareil', () => {
    const t = monterCatalogue();
    const tuile = t.root
      .findAll((n) => n.props?.accessibilityLabel === FIXTURES.rjPrise.label)
      .pop()!;
    expect(tuile.findAllByType(Image).length).toBeGreaterThanOrEqual(2);
  });
});
