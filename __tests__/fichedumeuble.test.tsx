/**
 * UN MEUBLE TOUCHÉ OUVRE SA FICHE, comme une porte — accord du patron. Les
 * cinq ronds muets posés sur le plan ont disparu ; ce qu'ils faisaient tient
 * dans la fiche, avec ses mots, et tous les gestes du doigt restent.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Path } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor, GroupeDragHandle, ObjectDragHandle, RotateHandle, SideHandle } from '../src/components/FloorplanEditor';
import { ObjectBar } from '../src/components/ObjectBar';
import { SelectionMeublesBar } from '../src/components/SelectionMeublesBar';
import { StripBar, type StripAction } from '../src/components/StripBar';
import { estVerrouille } from '../src/geometry/alignement';
import { ResultScreen } from '../src/screens/ResultScreen';
import { finirLeGeste, mettreEnVol } from '../src/store/geste';
import { useScanStore } from '../src/store/scanStore';
import { leveePourLaFiche } from '../src/ui/leveePourLaFiche';
import { ICONE_MESURES } from '../src/ui/iconesOuvertures';
import { SOLAIRES } from '../src/ui/solaires';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const st = () => useScanStore.getState();
let t: TestRenderer.ReactTestRenderer;
beforeEach(() => {
  act(() => st().ouvrirExemple());
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of t.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 800 } } });
  });
});
afterEach(() => {
  act(() => t.unmount());
  mettreEnVol(null);
  finirLeGeste();
});

const de = (modele: string) => st().objects.find((o) => o.modele === modele)!.id;
const plan = () => t.root.findByType(FloorplanEditor);
const toucher = (id: string | null) => act(() => plan().props.onSelectObject(id));
const fiche = () => t.root.findAllByType(StripBar)[0]?.props as React.ComponentProps<typeof StripBar> | undefined;
const mots = () => fiche()!.actions.map((a) => a.mot?.replace('\n', ' '));
const action = (mot: string): StripAction => fiche()!.actions.find((a) => a.mot?.replace('\n', ' ') === mot)!;
const faire = (mot: string) => act(() => action(mot).onPress());
const bouton = (nom: string) => t.root.findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function');
const cap = (id: string) => {
  const m = st().objects.find((o) => o.id === id)!.transform;
  return Math.atan2(m[2], m[0]);
};

describe('La fiche', () => {
  it('au toucher, sans passer par « Édition » : son nom, ses mesures, cinq gestes nommés', () => {
    toucher(de('tableRepas'));
    const o = st().objects.find((x) => x.modele === 'tableRepas')!;
    expect(fiche()!.strong).toBe('Table à manger');
    expect(fiche()!.note).toBe(`${o.width.toFixed(2)} × ${o.depth.toFixed(2)} m`.replace(/\./g, ','));
    expect(mots()).toEqual(['Tourner', 'Dupliquer', 'Choisir plusieurs', 'Mesures', 'Retirer']);
    expect(plan().props.editable).toBe(true);
  });

  it('plus un rond sur le plan : une seule corbeille, une seule règle, dans la fiche', () => {
    toucher(de('tableRepas'));
    for (const nom of ['Retirer le meuble', 'Dupliquer le meuble', 'Choisir plusieurs meubles', 'Mesures du meuble', 'Tourner le meuble']) {
      expect([nom, plan().findAll((n) => n.props.accessibilityLabel === nom).length]).toEqual([nom, 0]);
      expect([nom, bouton(nom).length > 0]).toEqual([nom, true]);
    }
    expect(plan().findAllByType(RotateHandle)).toHaveLength(0);
    // Et il se glisse toujours au doigt.
    expect(plan().findAllByType(ObjectDragHandle)).toHaveLength(1);
  });

  it('« Tourner », « Dupliquer », « Retirer »', () => {
    const id = de('tableRepas');
    toucher(id);
    const avant = cap(id);
    faire('Tourner');
    expect(Math.abs(Math.sin(cap(id) - avant))).toBeCloseTo(1, 3);
    const combien = st().objects.length;
    faire('Dupliquer');
    expect(st().objects).toHaveLength(combien + 1);
    // La copie est tenue à son tour : sa fiche, et « Retirer » la reprend, elle.
    faire('Retirer');
    expect(st().objects).toHaveLength(combien);
    expect(st().objects.some((o) => o.id === id)).toBe(true);
    expect(fiche()).toBeUndefined();
  });

  it('« Choisir plusieurs » : lui d’abord, puis ceux qu’on touche, et tous se glissent ensemble', () => {
    toucher(de('tableRepas'));
    faire('Choisir plusieurs');
    // La table vient avec ses chaises ; une chaise touchée s'en retire.
    const avec = [...t.root.findByType(SelectionMeublesBar).props.ids];
    expect(avec[0]).toBe(de('tableRepas'));
    toucher(de('chaise'));
    expect(t.root.findByType(SelectionMeublesBar).props.ids).toEqual(avec.filter((id) => id !== de('chaise')));
    toucher(de('chaise'));
    expect(t.root.findByType(SelectionMeublesBar).props.ids).toEqual([...avec.filter((id) => id !== de('chaise')), de('chaise')]);
    expect(plan().findAllByType(GroupeDragHandle)).toHaveLength(1);
  });

  it('la croix, ou un second appui sur le meuble, la ferme', () => {
    toucher(de('tableRepas'));
    act(() => fiche()!.onFermer!());
    expect(fiche()).toBeUndefined();
    toucher(de('tableRepas'));
    act(() => plan().findByType(ObjectDragHandle).props.onTap());
    expect(fiche()).toBeUndefined();
  });

  it('table choisie, un appui sur une de ses chaises choisit la chaise', () => {
    /*
      Vu au banc : la table prend le doigt dix points autour d'elle, et ses
      chaises sont là. L'appui la relâchait sans rien choisir, et le glissé
      suivant emmenait le plan au lieu de la chaise.
    */
    const ou = (id: string) => st().objects.find((o) => o.id === id)!.transform;
    const table = de('tableRepas');
    const appuyer = (m: number[]) => {
      const poignee = plan().findByType(ObjectDragHandle);
      const { center, half, mapping } = poignee.props;
      const q = mapping.toPx({ x: m[12], z: m[14] });
      const ev = { nativeEvent: { touches: [], locationX: q.x - center.x + half.x, locationY: q.y - center.y + half.y }, touchHistory: { touchBank: [], numberActiveTouches: 0, indexOfSingleActiveTouch: -1, mostRecentTimeStamp: 0 } };
      const h = poignee.findAllByType(View)[0].props;
      act(() => {
        h.onResponderGrant(ev);
        h.onResponderRelease(ev);
      });
    };
    toucher(table);
    appuyer(ou(de('chaise')));
    expect(plan().props.selectedObjectId).toBe(de('chaise'));
    // Un tapis dessous, même passé avant elle dans la liste, ne la cache pas.
    act(() => useScanStore.setState((s) => ({ objects: [{ ...s.objects.find((o) => o.id === table)!, id: 'tapis', width: 3, depth: 3, baseWidth: 3, baseDepth: 3 }, ...s.objects] })));
    toucher(table);
    appuyer(ou(de('chaise')));
    expect(plan().props.selectedObjectId).toBe(de('chaise'));
    toucher(table);
    appuyer(ou(table));
    expect(fiche()).toBeUndefined();
  });

  it('verrouillé : « Libérer » prend la place de « Tourner », et il ne se glisse plus', () => {
    const id = de('tableRepas');
    act(() => st().verrouillerMeuble(id, true));
    toucher(id);
    expect(mots()).toEqual(['Libérer', 'Dupliquer', 'Choisir plusieurs', 'Mesures', 'Retirer']);
    expect(plan().findAllByType(ObjectDragHandle)).toHaveLength(0);
    faire('Libérer');
    expect(estVerrouille(st().objects.find((o) => o.id === id))).toBe(false);
    expect(mots()[0]).toBe('Tourner');
  });

  it('un meuble qui dépasse de la pièce le dit dans sa fiche, dès le doigt', () => {
    const o = st().objects.find((x) => x.modele === 'tableRepas')!;
    toucher(o.id);
    const dit = () => t.root.findByType(StripBar).findAll((n) => /^Dépasse de/.test(String(n.props.accessibilityLabel ?? ''))).length > 0;
    expect(dit()).toBe(false);
    act(() => mettreEnVol({ ...o, width: o.width + 20 }));
    expect(dit()).toBe(true);
  });

  it('la place d’une alerte vue en route reste jusqu’au lâcher : la fiche ne saute pas sous le doigt', () => {
    const o = st().objects.find((x) => x.modele === 'tableRepas')!;
    toucher(o.id);
    const place = () => !!fiche()!.illustration;
    expect(place()).toBe(false);
    act(() => mettreEnVol({ ...o, width: o.width + 20 }));
    act(() => mettreEnVol({ ...o }));
    expect(place()).toBe(true);
    expect(t.root.findAll((n) => /^Dépasse de/.test(String(n.props.accessibilityLabel ?? '')))).toHaveLength(0);
    act(() => mettreEnVol(null));
    expect(place()).toBe(false);
  });
});

describe('Le mot et le dessin', () => {
  it('« Choisir plusieurs » tient sur deux lignes, et se dit d’un trait', () => {
    toucher(de('tableRepas'));
    const mot = t.root.findByType(StripBar).findAllByType(Text).find((n) => n.props.children === 'Choisir\nplusieurs')!;
    expect(mot.props.numberOfLines).toBe(2);
    expect(bouton('Choisir plusieurs meubles')[0].props.accessibilityLargeContentTitle).toBe('Choisir plusieurs');
  });

  it('la cote fléchée pour les mesures, pas le cadre d’une photo', () => {
    toucher(de('tableRepas'));
    expect(action('Mesures').icone).toBe(ICONE_MESURES);
  });

  it('l’icône est celle du meuble touché : son dessin sur le plan, pas un fauteuil', () => {
    const dessins = ['tableRepas', 'chaise', 'lit140', 'canape2'].map((m) => {
      toucher(de(m));
      return t.root.findByType(StripBar).findAllByType(Path)[0].props.d as string;
    });
    expect(new Set(dessins).size).toBe(dessins.length);
    expect(dessins).not.toContain(SOLAIRES.meubles);
  });
});

describe('« Mesures »', () => {
  it('ouvre les réglages fins, avec les poignées : étirer, et tourner au doigt', () => {
    toucher(de('tableRepas'));
    faire('Mesures');
    expect(fiche()).toBeUndefined();
    expect(t.root.findAllByType(ObjectBar)).toHaveLength(1);
    expect(plan().findAllByType(SideHandle)).toHaveLength(4);
    expect(plan().findAllByType(RotateHandle)).toHaveLength(1);
    expect(plan().findAll((n) => n.props.accessibilityLabel === 'Retirer le meuble')).toHaveLength(0);
  });

  it('sa croix ramène à la fiche, et un autre meuble ouvre la sienne', () => {
    toucher(de('tableRepas'));
    faire('Mesures');
    act(() => bouton('Fermer les mesures')[0].props.onPress());
    expect(fiche()!.strong).toBe('Table à manger');
    faire('Mesures');
    toucher(de('chaise'));
    expect(fiche()!.strong).toBe('Chaise');
  });
});

describe('La fiche ne cache pas le meuble', () => {
  /** L'écran fait 800, l'en-tête finit à 100, la fiche commence à 650. */
  const levee = (haut: number, bas: number) => leveePourLaFiche({ haut, bas, cadre: 800 }, 650, 100);

  it('au-dessus d’elle, le plan ne bouge pas', () => expect(levee(300, 500)).toBe(0));
  it('dessous, il monte juste assez, avec un peu d’air', () => expect(levee(600, 700)).toBe(-62));
  it('mais jamais jusqu’à passer le meuble sous l’en-tête', () => expect(levee(130, 790)).toBe(-18));
  it('plus grand que la place : il ne bouge pas', () => expect(levee(90, 790)).toBe(0));
  it('hors de l’écran, on ne court pas après', () => expect(levee(810, 900)).toBe(0));

  const hauteur = () => {
    const v = t.root.findAll((n) => n.props.testID === 'plan-qui-monte' && typeof n.type === 'string')[0];
    const { transform } = StyleSheet.flatten(v.props.style) as { transform: { translateY: number }[] };
    return transform[0].translateY;
  };
  const ficheHaute = (h: number) => {
    act(() => {
      for (const n of t.root.findAll((x) => x.props.testID === 'bulle-du-menu' && typeof x.props.onLayout === 'function').slice(0, 1)) n.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 320, height: h } } });
    });
    act(() => {
      jest.advanceTimersByTime(1000);
    });
  };

  it('à l’écran : il monte à l’ouverture, et redescend quand elle se ferme', () => {
    toucher(de('tableRepas'));
    expect(hauteur()).toBeCloseTo(0, 5);
    // Une fiche qui prendrait presque tout l'écran : où qu'il soit, le meuble est dessous.
    ficheHaute(520);
    expect(hauteur()).toBeLessThan(-5);
    toucher(null);
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(hauteur()).toBeCloseTo(0, 5);
  });

  it('sous le doigt, le plan ne bouge pas : il attend le lâcher', () => {
    const id = de('tableRepas');
    toucher(id);
    act(() => mettreEnVol(st().objects.find((o) => o.id === id)!));
    ficheHaute(520);
    expect(hauteur()).toBeCloseTo(0, 5);
  });
});

it('sous « Mesures », la croix reste sur la ligne du nom : en très grand texte, elle tombait seule dessous', () => {
  toucher(de('tableRepas'));
  faire('Mesures');
  const croix = bouton('Fermer les mesures')[0];
  let ligne = croix.parent!;
  while (StyleSheet.flatten(ligne.props.style)?.flexDirection !== 'row') ligne = ligne.parent!;
  expect(StyleSheet.flatten(ligne.props.style).flexWrap).not.toBe('wrap');
  // Ses gestes gardent la leur.
  expect(ligne.findAll((n) => n.props.accessibilityLabel === 'Placer au centimètre')).toEqual([]);
});

it('sous « Mesures », « Réfrigérateur » ne se coupe pas en deux', () => {
  const lignes = (modele: string, nom: string) => {
    toucher(de(modele));
    faire('Mesures');
    const titre = t.root.findAll((n) => n.props.children === nom && n.props.minimumFontScale !== undefined)[0];
    return [titre.props.numberOfLines, titre.props.adjustsFontSizeToFit];
  };
  expect(lignes('frigo', 'Réfrigérateur')).toEqual([1, true]);
  expect(lignes('tableRepas', 'Table à manger')).toEqual([2, true]);
});
