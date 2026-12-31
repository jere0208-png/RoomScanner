/**
 * LES LAMPES POUR TOUT LE MONDE — décision du patron.
 *
 * « Décorer » a une tuile « Lampes » ; après la pose on y revient, et la pièce
 * est éclairée. Sur le plan, une petite lampe claire se touche et se règle. Le
 * reste de l'électricité attend son mode, et rien ne se perd entre les deux.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Text, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { CeilingLayer } from '../src/components/CeilingLayer';
import { DecorSheet } from '../src/components/DecorSheet';
import { EclairageSheet } from '../src/components/EclairageSheet';
import { FixtureLayer } from '../src/components/FixtureLayer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { Iso3DView } from '../src/components/Iso3DView';
import { LampeBar } from '../src/components/LampeBar';
import { LampesLayer as CoucheDesLampes } from '../src/components/LampesLayer';
import { LuminaireDuPlan } from '../src/components/LuminaireSheet';
import { lampesDeLaPiece, lesAppliques, lesLampes } from '../src/geometry/lampes';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

/** Sous `React.memo`, l'arbre porte le composant du dedans. */
const LampesLayer = (CoucheDesLampes as unknown as { type: React.ComponentType<React.ComponentProps<typeof CoucheDesLampes>> }).type;

let t: TestRenderer.ReactTestRenderer;
const st = () => useScanStore.getState();
const mode = (modeElec: boolean) => act(() => useUsage.setState({ charge: true, modeElec, choisi: true }));
const attendre = () => act(() => jest.advanceTimersByTime(1000));
const bureau = () => st().rooms.find((r) => r.name === 'Bureau')!.id;

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  mode(false);
  act(() => {
    st().reset();
    st().ouvrirExemple();
  });
});
afterEach(() => act(() => t.unmount()));

const monter = (geste?: 'decorer') => {
  act(() => {
    if (geste) useScanStore.setState({ gesteDOuverture: geste } as never);
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of t.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 520 } } });
  });
  attendre();
};
const decor = () => t.root.findByType(DecorSheet);
const idees = () => t.root.findByType(EclairageSheet);
const toucher = (ou: TestRenderer.ReactTestInstance, nom: string | RegExp) => {
  const b = ou.findAll((n) => typeof n.props.onPress === 'function' && (typeof nom === 'string' ? String(n.props.accessibilityLabel).split(' · ')[0] === nom : nom.test(String(n.props.accessibilityLabel))))[0];
  expect([String(nom), !!b]).toEqual([String(nom), true]);
  act(() => b.props.onPress());
};
const mots = (ou: TestRenderer.ReactTestInstance) => ou.findAllByType(Text).map((n) => [n.props.children].flat().join('')).join(' | ');
/** Du logement à la pose : « Décorer », Bureau, « Lampes », la conseillée. */
const poserDansLeBureau = () => {
  monter('decorer');
  toucher(decor(), 'Bureau');
  toucher(decor(), 'Lampes');
  attendre();
  expect(decor().props.visible).toBe(false);
  expect(idees().props.roomId).toBe(bureau());
  toucher(idees(), /^(Poser ces|Remplacer les) lampes$/);
  attendre();
};
const electricite = () => ({ fixtures: st().fixtures, ceiling: st().ceiling });

describe('la tuile « Lampes »', () => {
  it('mène aux idées de la pièce choisie, pose, et revient dans « Décorer » sur cette pièce', () => {
    poserDansLeBureau();
    expect(st().ceiling.some((c) => c.id.startsWith('ecl-') && c.roomId === bureau())).toBe(true);
    expect(idees().props.roomId).toBeNull();
    expect(decor().props.visible).toBe(true);
    expect(decor().props.pieceInitiale).toBe(bureau());
  });

  it('un seul « Annuler », dans « Décorer », rend le plan d’avant', () => {
    const avant = electricite();
    poserDansLeBureau();
    expect(electricite()).not.toEqual(avant);
    toucher(decor(), /^Annuler/);
    expect(electricite()).toEqual(avant);
  });

  it('refermée sans rien poser, elle rend « Décorer » et ne change rien', () => {
    const avant = electricite();
    monter('decorer');
    toucher(decor(), 'Bureau');
    toucher(decor(), 'Lampes');
    attendre();
    act(() => idees().props.onClose());
    attendre();
    expect(decor().props.visible).toBe(true);
    expect(electricite()).toEqual(avant);
  });

  it('l’aperçu de « Décorer » montre les lampes de la pièce', () => {
    poserDansLeBureau();
    expect(lampesDeLaPiece(st(), bureau())).toBeGreaterThan(0);
    expect(decor().findAllByType(Iso3DView).length).toBeGreaterThan(0);
  });
});

describe('sur le plan, hors du mode Électricité', () => {
  it('toutes les lampes, et rien d’autre : ni symbole, ni prise, ni mot d’électricien', () => {
    // Un plan d'électricien chargé, rouvert par un particulier.
    expect(st().fixtures.length).toBeGreaterThan(5);
    monter();
    const vues = t.root.findAll((n) => typeof n.type === 'string' && /^lampe-/.test(String(n.props.testID))).map((n) => n.props.testID.slice(6));
    expect(new Set(vues)).toEqual(new Set([...lesLampes(st().ceiling), ...lesAppliques(st().fixtures)].map((x) => x.id)));
    expect(t.root.findAllByType(CeilingLayer).flatMap((n) => n.props.ceiling ?? [])).toEqual([]);
    expect(t.root.findAllByType(FixtureLayer).flatMap((n) => n.props.fixtures ?? [])).toEqual([]);
    expect(mots(t.root.findByType(FloorplanEditor))).not.toMatch(/DCL|VMC|Relier/);
  });

  const prendre = () => {
    const l = lesLampes(st().ceiling).find((x) => !x.row && !x.trace)!;
    act(() => (t.root.findByType(LampesLayer).props.onChoisir as (id: string) => void)(l.id));
    return l;
  };

  it('toucher une lampe : modèle, centrer, retirer, et rien d’autre', () => {
    monter();
    prendre();
    const barre = t.root.findByType(LampeBar);
    const noms = new Set(barre.findAll((n) => typeof n.props.onPress === 'function' && !!n.props.accessibilityLabel).map((n) => n.props.accessibilityLabel));
    for (const n of ['Modèle', 'Centrer', 'Retirer']) expect(noms).toContain(n);
    expect([...noms].join(' ') + mots(barre)).not.toMatch(/Relier|DCL|VMC|[Cc]ircuit|[Ii]nterrupteur|norme/);
  });

  it('« Retirer » la retire et ferme sa barre ; un « Annuler » la rend', () => {
    monter();
    const l = prendre();
    toucher(t.root.findByType(LampeBar), 'Retirer');
    expect(st().ceiling.some((c) => c.id === l.id)).toBe(false);
    act(() => st().undo());
    expect(st().ceiling.some((c) => c.id === l.id)).toBe(true);
  });

  it('« Modèle » ouvre le choix du luminaire de cette lampe', () => {
    monter();
    const l = prendre();
    toucher(t.root.findByType(LampeBar), 'Modèle');
    expect(t.root.findByType(LuminaireDuPlan).props.id).toBe(l.id);
  });
});

describe('d’un mode à l’autre, rien ne se perd', () => {
  it('posées par un particulier : complètes, commande comprise, une fois l’Électricité allumée', () => {
    poserDansLeBureau();
    const posees = electricite();
    const lampes = posees.ceiling.filter((c) => c.id.startsWith('ecl-') && c.roomId === bureau());
    const commandes = new Set(posees.fixtures.map((f) => f.id));
    for (const l of lampes) expect([l.id, (l.commands ?? []).some((i) => commandes.has(i))]).toEqual([l.id, true]);
    act(() => t.unmount());
    mode(true);
    monter();
    expect(electricite()).toEqual(posees);
    expect(t.root.findAllByType(LampesLayer)).toHaveLength(0);
    const symboles = t.root.findAllByType(CeilingLayer).flatMap((n) => (n.props.ceiling ?? []) as { id: string }[]).map((c) => c.id);
    for (const l of lampes) expect(symboles).toContain(l.id);
  });

  it('un plan d’électricien lu par un particulier, puis rendu : identique', () => {
    mode(true);
    monter();
    const avant = electricite();
    mode(false);
    attendre();
    expect(t.root.findAllByType(LampesLayer)).toHaveLength(1);
    mode(true);
    attendre();
    expect(electricite()).toEqual(avant);
    expect(t.root.findAllByType(LampesLayer)).toHaveLength(0);
  });
});
