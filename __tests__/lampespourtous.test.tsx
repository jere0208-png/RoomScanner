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
import { StyleSheet, Text, View } from 'react-native';
import { Circle } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { CeilingLayer } from '../src/components/CeilingLayer';
import { DecorSheet } from '../src/components/DecorSheet';
import { EclairageSheet } from '../src/components/EclairageSheet';
import { FixtureLayer } from '../src/components/FixtureLayer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { Iso3DView } from '../src/components/Iso3DView';
import { LampeBar } from '../src/components/LampeBar';
import { LAMPE, LampesLayer as CoucheDesLampes } from '../src/components/LampesLayer';
import { LuminaireDuPlan } from '../src/components/LuminaireSheet';
import { interrupteurAPoser, lirePieceAEclairer, poseDeLaProposition } from '../src/geometry/pieceAEclairer';
import { estEquipe } from '../src/geometry/origineDesLampes';
import { proposerEclairage } from '../src/geometry/propositionsLumiere';
import { lampesDeLaPiece, lesAppliques, lesLampes } from '../src/geometry/lampes';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { useAstuce } from '../src/ui/astuce';
import { installer } from '../tools/placement-elec/installer';
import { planDuBanc } from '../tools/eclairage/logements';
import { aLEcran } from '../tools/epreuves/feuille';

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

const monter = (geste?: 'decorer', [width, height] = [390, 520]) => {
  act(() => {
    if (geste) useScanStore.setState({ gesteDOuverture: geste } as never);
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of t.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width, height } } });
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
  toucher(idees(), /^Mettre ces lampes$/);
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
    // « Vous pourrez annuler » : le mot est écrit, pas seulement une flèche.
    expect(mots(decor())).toMatch(/\bAnnuler\b/);
    // Et le bouton s'élargit pour lui : resté rond, le mot passait sous « Partager ».
    expect(StyleSheet.flatten(decor().findAll((n) => n.props.accessibilityLabel === 'Annuler le dernier changement' && !!n.props.style)[0].props.style).width).toBe('auto');
    toucher(decor(), /^Annuler/);
    expect(electricite()).toEqual(avant);
  });

  it('ouverte d’ailleurs que « Décorer » : le message qui suit la pose porte « Annuler », et il rend tout', () => {
    const avant = electricite();
    monter();
    act(() => useAstuce.setState({ courante: null, file: [] }));
    const r = lirePieceAEclairer({ ...(idees().props.plan as object) } as never, bureau())!;
    act(() => idees().props.onPoser(poseDeLaProposition(idees().props.plan, bureau(), proposerEclairage(r)[0]), bureau()));
    expect(electricite()).not.toEqual(avant);
    const mot = useAstuce.getState().courante!;
    expect([mot.texte, mot.action?.label]).toEqual(['Éclairage posé.', 'Annuler']);
    act(() => mot.action!.faire());
    expect(electricite()).toEqual(avant);
  });

  it('en mode Électricité, une idée à deux groupes refait la commande ; « Annuler » la rend, elle aussi', () => {
    mode(true);
    const commandes = () => st().fixtures.filter((f) => /^(inter|va|pouss|bouton)/.test(f.kind));
    const refaites: string[] = [];
    // Équipé par « Normes auto » : ses commandes se refont ; celles posées à la main, jamais.
    act(() => {
      const { fixtures, ceiling } = installer({ ...st(), fixtures: [], ceiling: [] } as never);
      useScanStore.setState({ fixtures, ceiling });
    });
    monter();
    for (const r of st().rooms) {
      const plan = idees().props.plan;
      const piece = lirePieceAEclairer(plan, r.id);
      for (const idee of piece ? proposerEclairage(piece) : []) {
        const avant = electricite();
        const mures = commandes();
        act(() => idees().props.onPoser(poseDeLaProposition(plan, r.id, idee), r.id));
        if (JSON.stringify(commandes()) !== JSON.stringify(mures)) refaites.push(`${r.name} ${idee.nom}`);
        act(() => st().undo());
        // Tout revient d'un seul coup : lampes, commandes, liens, plaques.
        expect(electricite()).toEqual(avant);
      }
    }
    expect(refaites.length).toBeGreaterThan(0);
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

  it.each([[393, 852], [375, 667], [390, 520]])('en Édition, aucune cote ne s’écrit sur une lampe, à %d × %d', (w, h) => {
    monter(undefined, [w, h]);
    act(() => (t.root.findByType(LampesLayer).props.onChoisir as (id: string) => void)(lesLampes(st().ceiling)[0].id));
    attendre();
    const plaques = t.root.findAll((n) => n.props.testID === 'plaque-de-cote' && typeof n.type === 'string');
    expect(plaques.length).toBeGreaterThan(3);
    const boites = plaques.map((n) => {
      const [x, y, w, h] = [n.props.x, n.props.y, n.props.width, n.props.height].map(Number);
      const c = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([a, b]) => aLEcran(n, { x: a, y: b }));
      return { x0: Math.min(...c.map((q) => q.x)), x1: Math.max(...c.map((q) => q.x)), y0: Math.min(...c.map((q) => q.y)), y1: Math.max(...c.map((q) => q.y)) };
    });
    const ronds = t.root.findByType(LampesLayer).findAllByType(Circle).filter((n) => n.props.fill === LAMPE);
    expect(ronds.length).toBeGreaterThan(3);
    const couvertes = ronds.map((n) => ({ q: aLEcran(n, { x: n.props.cx, y: n.props.cy }), r: n.props.r }))
      .filter(({ q, r }) => boites.some((b) => Math.hypot(Math.max(b.x0 - q.x, 0, q.x - b.x1), Math.max(b.y0 - q.y, 0, q.y - b.y1)) < r * 0.95));
    expect(couvertes).toEqual([]);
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

it('en 3D, tout le logement : la lueur d’une lampe ne traverse pas les murs', () => {
  monter();
  toucher(t.root, '3D');
  attendre();
  const vue = t.root.findByType(Iso3DView);
  act(() => { for (const n of vue.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 520 } } }); });
  const marques = (quoi: RegExp) => vue.findAll((n) => typeof n.type === 'string' && quoi.test(String(n.props.testID)));
  // La flaque au sol s'arrête aux murs ; le faisceau, dessiné par-dessus, non.
  expect(marques(/^flaque-/).length).toBeGreaterThan(3);
  expect(marques(/^faisceau-/).length).toBe(0);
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

describe('les lampes d’un particulier ne font pas de lui un électricien', () => {
  /** Un logement sans rien d'électrique, sa chambre éclairée par une idée. */
  const eclairerLaChambre = () => {
    act(() => useScanStore.setState({ fixtures: [], ceiling: [] }));
    const id = st().rooms.find((r) => r.name === 'Chambre')!.id;
    monter('decorer');
    toucher(decor(), 'Chambre');
    toucher(decor(), 'Lampes');
    attendre();
    toucher(idees(), /^Mettre ces lampes$/);
    attendre();
    expect(st().ceiling.length + st().fixtures.length).toBeGreaterThan(1);
    expect(estEquipe(st())).toBe(false);
    return id;
  };

  it('dupliquer la pièce', () => {
    const id = eclairerLaChambre();
    const avant = st().ceiling.length;
    act(() => { st().duplicateRoom(id); });
    expect(st().ceiling.length).toBe(avant * 2);
    expect(estEquipe(st())).toBe(false);
    expect(new Set([...st().ceiling, ...st().fixtures].map((x) => x.id)).size).toBe(st().ceiling.length + st().fixtures.length);
  });

  it('copier son équipement dans une autre pièce', () => {
    const id = eclairerLaChambre();
    let copies = 0;
    act(() => { copies = st().copierEquipement(id, bureau()).copies; });
    expect(copies).toBeGreaterThan(0);
    expect(estEquipe(st())).toBe(false);
  });

  it('déplacer, centrer, changer de modèle', () => {
    eclairerLaChambre();
    const c = lesLampes(st().ceiling)[0];
    act(() => { st().moveCeiling(c.id, { x: c.at.x + 0.1, z: c.at.z }); });
    act(() => { st().reglerLuminaires({ [c.id]: { modele: 'dome', descente: 0.5 } }); });
    expect(estEquipe(st())).toBe(false);
  });
});

describe('aucune place à l’entrée pour l’interrupteur', () => {
  // Le canapé remplit la pièce jusqu'à la porte.
  const plan = () => planDuBanc({ nom: 'Banc', pieces: [] } as never, { nom: 'Pièce', forme: [2, 1.2], portes: [[0.6, 0, 1.43, 0]], fenetres: [[0, 0.1, 0, 1.1], [2, 0.1, 2, 1.1]], meubles: [['canape3', 1, 0.7, 180]] });

  it('la pose le sait, et le dit en une phrase', () => {
    const idee = proposerEclairage(lirePieceAEclairer(plan(), 'piece')!)[0];
    const pose = poseDeLaProposition(plan(), 'piece', idee);
    expect(pose.sansInterrupteur).toEqual(['piece']);
    expect(interrupteurAPoser(pose, 'piece', plan().rooms)).toBe('Interrupteur à poser à l’extérieur de la pièce.');
    expect(interrupteurAPoser({ ...pose, sansInterrupteur: ['a', 'b'] }, 'a', [])).toBe('Interrupteur à poser à l’extérieur de 2 pièces.');
    expect(interrupteurAPoser({ ...pose, sansInterrupteur: undefined }, 'piece', [])).toBeNull();
    monter();
  });

  it.each([[true, 'Éclairage posé. Interrupteur à poser à l’extérieur de la pièce.'], [false, 'Éclairage posé.']])('mode Électricité %s : « %s »', (elec, mot) => {
    mode(elec);
    monter();
    act(() => useAstuce.setState({ courante: null, file: [] }));
    act(() => t.root.findAllByType(DecorSheet)[0].props.onEclairer(bureau()));
    attendre();
    act(() => t.root.findByType(EclairageSheet).props.onPoser({ retirer: [], ceiling: [{ id: 'ecl-pl-1', kind: 'dcl', roomId: bureau(), at: { x: 0, z: 0 } }], fixtures: [], sansInterrupteur: [bureau()] }, bureau()));
    attendre();
    // Depuis « Décorer », cela se dit en sortant.
    act(() => decor().props.onClose());
    const dits = [useAstuce.getState().courante, ...useAstuce.getState().file].map((a) => a?.texte ?? '');
    expect(dits.some((x) => mot.endsWith(x) && /Interrupteur/.test(x))).toBe(elec);
  });
});
