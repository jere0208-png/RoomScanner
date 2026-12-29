/**
 * L'ÉCRAN D'EXPORT PDF, ÉPURÉ — revue des « découvreurs ».
 *
 *   — Un second éditeur de calques (Cotes, Meubles, Surfaces, « Recadrer »,
 *     « + Un autre angle ») encombrait l'écran : replié, puis RETIRÉ avec
 *     l'accord du patron. Les feuilles, ce qu'elles contiennent, le bouton.
 *   — Le métré détaillé, feuille technique, n'est plus coché d'office pour
 *     le particulier (il l'est pour l'électricien).
 *   — « Ce qu'il faut acheter » renvoyait aux réglages de « Travaux », un
 *     écran qui s'appelle « Liste d'achats » : un seul nom.
 *   — « Déflouter et télécharger » → « Débloquer le PDF ».
 *   — Les interrupteurs : le `Switch` d'iOS, réglé comme dans le profil.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Switch, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ExportScreen } from '../src/screens/ExportScreen';
import { Iso3DView } from '../src/components/Iso3DView';
import { useAccountStore } from '../src/store/accountStore';
import { useReglagesExport } from '../src/store/reglagesExport';
import { useScanStore } from '../src/store/scanStore';
import * as pdf from '../src/export/pdf';
import { useUsage } from '../src/store/usage';
import { light } from '../src/theme';
import {
  SNAPSHOT_FIXTURES,
  SNAPSHOT_OBJECTS,
  SNAPSHOT_OPENINGS,
  SNAPSHOT_ROOMS,
  SNAPSHOT_WALLS,
} from '../src/export/snapshotFixture';

beforeAll(() => jest.useFakeTimers());
afterAll(() => {
  jest.useRealTimers();
  useUsage.setState({ charge: true, modeElec: true, choisi: true });
});

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  act(() => useReglagesExport.setState({ choix: {} }));
  act(() => useAccountStore.setState({ pro: false } as never));
});

function monter(modeElec: boolean, choix: Record<string, boolean> = {}) {
  useUsage.setState({ charge: true, modeElec, choisi: true });
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    useReglagesExport.setState({ choix });
    useScanStore.setState({
      screen: 'export',
      scanName: 'Chantier test',
      walls: SNAPSHOT_WALLS,
      openings: SNAPSHOT_OPENINGS,
      objects: SNAPSHOT_OBJECTS,
      rooms: SNAPSHOT_ROOMS.map((r, i) => ({ id: r.id, name: `Pièce ${i + 1}`, floor: null })),
      fixtures: SNAPSHOT_FIXTURES,
      ceiling: [],
      photos: [],
      north: 0,
    });
    t = TestRenderer.create(<ExportScreen />);
  });
  act(() => jest.advanceTimersByTime(400));
  arbre = t;
  return t;
}

const bouton = (t: TestRenderer.ReactTestRenderer, label: string) =>
  t.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function', { deep: false })[0];
const textes = (t: TestRenderer.ReactTestRenderer) =>
  t.root
    .findAllByType(Text)
    .map((n) => (Array.isArray(n.props.children) ? n.props.children.join('') : String(n.props.children ?? '')))
    .join(' | ');
const interrupteur = (t: TestRenderer.ReactTestRenderer, label: string) =>
  t.root.findAllByType(Switch).find((s) => s.props.accessibilityLabel === label);

describe('les réglages fins des vues, retirés', () => {
  const REGLAGES_FINS = ['Cotes', 'Meubles', 'Surfaces', 'Remettre les cadrages à zéro', 'Ajouter une perspective', 'Cotes sur la 3D'];

  it('à l’ouverture : les feuilles et le bouton, pas l’éditeur', () => {
    const t = monter(false);
    for (const l of REGLAGES_FINS) expect({ [l]: bouton(t, l) }).toEqual({ [l]: undefined });
    expect(t.root.findAllByType(Iso3DView)).toHaveLength(0);
    expect(t.root.findAll((n) => n.props.accessibilityLabel === 'Aperçu du plan')).toHaveLength(0);
    // Les feuilles, elles, sont toutes là, avec leur interrupteur.
    for (const l of ['Page de garde', 'Métré', 'Liste d’achats', 'Vues 3D', 'Murs de face']) {
      expect({ [l]: !!interrupteur(t, l) }).toEqual({ [l]: true });
    }
    expect(bouton(t, 'Débloquer le PDF')).toBeDefined();
  });

  /** Ce que l'écran remet au PDF : ses données, puis ses options. */
  const remis = (elec: boolean, plan: object = {}, choix: Record<string, boolean> = {}) => {
    const spy = jest.spyOn(pdf, 'sommaireDuDossier');
    act(() => useScanStore.setState(plan as never));
    const t = monter(elec, choix);
    const [donnees, , options] = spy.mock.calls[spy.mock.calls.length - 1] as unknown as [
      { objects: unknown[] },
      unknown,
      { measures2D: boolean; ceiling?: unknown[]; views: unknown[] },
    ];
    spy.mockRestore();
    // Démonté tout de suite : laissé ouvert, l'écran bâtirait son PDF après le banc.
    act(() => t.unmount());
    arbre = null;
    return { donnees, options };
  };

  it('un ancien « Cotes » ou « Plafond » décoché ne prive plus le dossier : sa case n’existe plus', () => {
    const anciens = { 'elec.cotes2D': false, 'grandPublic.cotes2D': false, 'elec.plafond': false };
    expect(remis(false, {}, anciens).options.measures2D).toBe(true);
    const elec = remis(true, {}, anciens).options;
    expect(elec.measures2D).toBe(true);
    expect(elec.ceiling).toBeDefined();
    expect(elec.views).toHaveLength(1);
  });

  it('les meubles éteints sur le plan ne reviennent pas au dossier', () => {
    expect(remis(false, { showFurniture: true }).donnees.objects.length).toBeGreaterThan(0);
    expect(remis(false, { showFurniture: false }).donnees.objects).toHaveLength(0);
    useScanStore.setState({ showFurniture: true });
  });
});

describe('ce qui est coché d’office', () => {
  it('le particulier : pas le métré détaillé, mais sa liste d’achats', () => {
    const t = monter(false);
    expect(interrupteur(t, 'Métré')!.props.value).toBe(false);
    expect(interrupteur(t, 'Liste d’achats')!.props.value).toBe(true);
    // Le métré reste à un geste.
    act(() => interrupteur(t, 'Métré')!.props.onValueChange(true));
    expect(interrupteur(t, 'Métré')!.props.value).toBe(true);
  });

  it('l’électricien : le métré, d’office', () => {
    const t = monter(true);
    expect(interrupteur(t, 'Métré')!.props.value).toBe(true);
  });
});

describe('les mots', () => {
  it('« Liste d’achats », et rien qui renvoie ailleurs', () => {
    const t = monter(false);
    const lu = textes(t);
    expect(lu).toContain('Liste d’achats');
    expect(lu).not.toMatch(/Ce qu’il faut acheter/);
    expect(lu).not.toMatch(/« Travaux »/);
    expect(lu).not.toMatch(/aux réglages de/);
    // Une carte sans interrupteur n'avait rien à régler.
    expect(lu).not.toMatch(/Toujours inclus/);
  });

  it('« Débloquer le PDF », jamais « Déflouter »', () => {
    const t = monter(false);
    expect(textes(t)).not.toMatch(/flout/i);
    expect(t.root.findAll((n) => /Déflouter/.test(String(n.props.accessibilityLabel ?? '')))).toHaveLength(0);
    expect(textes(t)).toMatch(/Débloquer le PDF/);
  });
});

describe('les interrupteurs', () => {
  it('le Switch d’iOS, réglé comme dans le profil et la liste d’achats', () => {
    const t = monter(false);
    const tous = t.root.findAllByType(Switch);
    expect(tous.length).toBeGreaterThan(3);
    for (const s of tous) expect(s.props.trackColor).toEqual({ true: light.blue, false: light.line });
    const profil = readFileSync(join(__dirname, '..', 'src', 'screens', 'ProfilScreen.tsx'), 'utf8');
    expect(profil).toContain('trackColor={{ true: c.blue, false: c.line }}');
  });
});
