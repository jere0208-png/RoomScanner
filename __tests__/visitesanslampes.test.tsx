/**
 * LA VISITE SANS BOUTON DE LUMIÈRE — le contrat d'aujourd'hui. Depuis le 31/12/2026 (« allume-les par défaut lors de la
 * visite »), les luminaires éclairent dès l'entrée (voir `lumieresvisite`) : ce qui reste interdit est ici.
 *
 * Relevé du patron : « Le système de lumière est mal fait et nuit au
 * développement de l'app. Supprime la possibilité d'éclairer la pièce en
 * appuyant sur le bouton lors de la visite uniquement, rends l'éclairage
 * qu'on avait de base d'une pièce avant aujourd'hui. Enlève les "tout
 * allumer", et autres boutons liés à la lumière lors de la visite. »
 *
 * Ce banc tient :
 *   — dans la visite, ni pastille de température, ni « Tout allumer », ni
 *     interrupteur à toucher, ni propriété de lampe passée à la vue native ;
 *   — côté natif, le jour fixe d'avant (620 / 420 / 200 en visite, la
 *     maquette a le sien, avec son ciel et ses ombres), plus de température ;
 *   — et ce qui reste : le ciel derrière les baies, le vrai verre, les
 *     diffuseurs des luminaires.
 */
jest.mock('react-native-room-scan', () => ({
  RoomScan: { isSupported: jest.fn(async () => true), viewModel: jest.fn(async () => false) },
  scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  laserEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  RoomScanView: 'RoomScanView',
  RoomScanCanvas: 'RoomScanCanvas',
  RoomScanVisite: 'RoomScanVisite',
  poserCameraDeVisite: jest.fn(() => true),
  poserOrbiteDeMaquette: jest.fn(() => true),
  poserLeveeDeMaquette: jest.fn(() => true),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { Exploration } from '../src/components/Exploration';
import type { CeilingFixture } from '../src/geometry/ceiling';
import type { Fixture } from '../src/geometry/electrical';
import { detectRooms, type WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

const lire = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');
const swift = lire('modules/react-native-room-scan/ios/RoomScanVisite.swift');

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25,
});
const MURS = [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('w', 0, 3, 0, 0)];
const ROOMS = detectRooms(MURS).map((r, i) => ({ id: `room-${i + 1}`, name: 'Séjour', wallIds: r.wallIds }));

describe('dans la visite : plus aucun bouton de lumière', () => {
  beforeAll(() => jest.useFakeTimers());
  afterAll(() => jest.useRealTimers());

  it('hors du mode Électricité, les lampes éclairent la visite comme dans le mode ; la prise reste cachée', () => {
    const visite = (modeElec: boolean, plus: object) => {
      act(() => {
        useUsage.setState({ modeElec, choisi: true, charge: true } as never);
        useScanStore.setState({ walls: MURS, openings: [], objects: [], rooms: ROOMS as never, niveauCourant: 0, fixtures: [], ceiling: [], ...plus } as never);
      });
      let t!: TestRenderer.ReactTestRenderer;
      act(() => { t = TestRenderer.create(<Exploration visible onClose={() => {}} />); });
      act(() => { jest.advanceTimersByTime(50); });
      const vue = t.root.findAll((n) => Array.isArray(n.props.foyers))[0].props;
      const vu = JSON.stringify([vue.foyers, vue.meubles]);
      act(() => t.unmount());
      return { foyers: vue.foyers.length as number, vu };
    };
    const ceiling: CeilingFixture[] = [{ id: 'd', kind: 'dcl', roomId: 'room-1', at: { x: 2, z: 1.5 } }];
    const applique: Fixture = { id: 'ap', kind: 'applique', wallId: 'n', along: 1, height: 1.9, side: 1 };
    const prise: Fixture = { id: 'p', kind: 'prise', wallId: 'n', along: 3, height: 0.3, side: 1 };
    const lampes = visite(false, { ceiling, fixtures: [applique] });
    expect(visite(false, {}).foyers).toBe(0);
    expect(lampes.foyers).toBeGreaterThan(0);
    expect(lampes.foyers).toBe(visite(true, { ceiling, fixtures: [applique] }).foyers);
    expect(visite(false, { ceiling, fixtures: [applique, prise] }).vu).toBe(lampes.vu);
  });

  it('ni pastille, ni « Tout allumer », ni question — même en mode Électricité, avec des lampes', () => {
    const fixtures: Fixture[] = [
      { id: 'i', kind: 'inter', wallId: 'n', along: 3, height: 1.1, side: 1 },
      { id: 'ap', kind: 'applique', wallId: 'n', along: 1, height: 1.9, side: 1 },
    ];
    const ceiling: CeilingFixture[] = [{ id: 'd', kind: 'dcl', roomId: 'room-1', at: { x: 2, z: 1.5 } }];
    act(() => {
      useUsage.setState({ modeElec: true, choisi: true, charge: true } as never);
      useScanStore.setState({
        walls: MURS,
        openings: [],
        objects: [],
        rooms: ROOMS as never,
        fixtures,
        ceiling,
        niveauCourant: 0,
      } as never);
    });
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      t = TestRenderer.create(<Exploration visible onClose={() => {}} />);
    });
    act(() => {
      jest.advanceTimersByTime(50);
    });
    // Les commandes arrivent avec l'image.
    act(() => t.root.findAll((n) => n.type === ('RoomScanVisite' as never))[0].props.onPremiereImage());

    expect(t.root.findAll((n) => n.props?.testID === 'temperature-lampes')).toHaveLength(0);
    expect(t.root.findAll((n) => n.props?.testID === 'tout-allumer')).toHaveLength(0);
    const textes = t.root.findAllByType(Text).map((n) => [].concat(n.props.children).join('')).join(' | ');
    expect(textes).not.toMatch(/Tout allumer|Tout éteindre|interrupteur|\bK\b/);
    expect(textes).toContain('Pouce gauche : marcher · droit : regarder');

    const vue = t.root.findAll((n) => n.type === ('RoomScanVisite' as never))[0];
    expect(vue).toBeDefined();
    expect(vue.props).not.toHaveProperty('temperature');
    expect(vue.props).not.toHaveProperty('piecesDuMaillage');
    expect(vue.props).not.toHaveProperty('piecesDesSols');
    // Allumés sans rien toucher : la vue reçoit leurs foyers, et leurs diffuseurs (code 105).
    expect((vue.props.foyers as number[]).length).toBeGreaterThanOrEqual(2 * 12);
    expect((vue.props.foyers as number[]).length % 12).toBe(0);
    const flux = vue.props.meubles as number[];
    const codes: number[] = [];
    for (let k = 0; k < flux.length; k += 8 + flux[k + 6] * 8 + flux[k + 7]) codes.push(flux[k]);
    expect(codes.some((c) => c >= 100 && c % 100 === 5)).toBe(true);

    // Un appui bref sur l'écran ne fait plus rien d'autre que marcher et regarder.
    const zone = t.root.findAll(
      (n) => n.props?.accessibilityLabel === 'Marcher et regarder' && typeof n.props?.onResponderGrant === 'function',
    )[0];
    const touche = { identifier: 1, pageX: 300, pageY: 300 };
    expect(() =>
      act(() => {
        zone.props.onResponderGrant({ nativeEvent: { touches: [touche], changedTouches: [touche] } });
        zone.props.onResponderRelease({ nativeEvent: { touches: [], changedTouches: [touche] } });
        jest.advanceTimersByTime(20);
      }),
    ).not.toThrow();
    act(() => t.unmount());
  });

  it('le code de la visite ne connaît plus ni interrupteur, ni température, ni lampe envoyée', () => {
    const expl = lire('src/components/Exploration.tsx');
    expect(expl).not.toMatch(/interrupteurSousLeDoigt|lampesDeLInterrupteur|lampesPourLeNatif|poserLampesDeVisite/);
    expect(expl).not.toMatch(/temperature|Temperature|allumees|tout-allumer/);
    expect(existsSync(join(__dirname, '..', 'src/store/temperatureLampes.ts'))).toBe(false);
    expect(lire('modules/react-native-room-scan/src/index.ts')).not.toMatch(/poserLampesDeVisite|temperature\?|piecesDuMaillage/);
  });
});

describe('côté natif : le jour d’avant, fixe', () => {
  const triplet = (nom: string) => {
    const m = swift.match(new RegExp(`static let ${nom}: \\(ambiance: CGFloat, jour: CGFloat, contre: CGFloat\\) = \\((\\d+), (\\d+), (\\d+)\\)`));
    return m ? [1, 2, 3].map((k) => Number(m[k])) : null;
  };

  it('en visite 620 / 420 / 200, en maquette 560 / 340, le ciel en plus', () => {
    expect(triplet('JOUR_VISITE')).toEqual([620, 420, 200]);
    expect(triplet('JOUR_MAQUETTE')).toEqual([480, 420, 0]);
    // Les ombres sont à la maquette : la visite garde sa lumière égale.
    expect(swift).toContain('jour.castsShadow = maquette');
    expect(swift).toContain('for n in ciel { n.isHidden = !maquette }');
    expect(swift).toContain('let j = maquette ? Self.JOUR_MAQUETTE : Self.JOUR_VISITE');
    // La vue part du jour de la visite.
    expect(swift).toContain('ambiante.intensity = RoomScanVisite.JOUR_VISITE.ambiance');
    expect(swift).toContain('jour.intensity = RoomScanVisite.JOUR_VISITE.jour');
    expect(swift).toContain('contre.intensity = RoomScanVisite.JOUR_VISITE.contre');
  });

  it('plus de température, plus de lampes, plus de pièces : rien ne fait varier le jour', () => {
    expect(swift).not.toMatch(/@objc var temperature|teinteDeKelvin|teinteDesLampes/);
    expect(swift).not.toMatch(/poserLampes|lampesPosees|lampeAllumee|appliquerLampes|sansLampes/);
    expect(swift).not.toMatch(/piecesDuMaillage|piecesDesSols|piecesEclairees|CLARTE_PIECE_ALLUMEE/);
    const m = lire('modules/react-native-room-scan/ios/RoomScan.m');
    expect(m).not.toMatch(/RCT_EXPORT_VIEW_PROPERTY\((temperature|piecesDuMaillage|piecesDesSols)/);
    expect(m).not.toMatch(/RCT_EXTERN_METHOD\(lampes:/);
  });

  it('les luminaires passent par l’image du jour, pas par des lampes à calculer à chaque image', () => {
    expect(lire('modules/react-native-room-scan/ios/RoomScan.m')).toContain('RCT_EXPORT_VIEW_PROPERTY(foyers, NSArray)');
    expect(swift).toContain('baies: c.baies, foyers: c.foyers,');
    expect(swift).not.toMatch(/diffuseurEteint|type = \.(omni|spot|area)/);
    expect(swift).toContain('m.shaderModifiers = [.fragment: Self.nuanceurDiffuseur]');
  });

  it('le ciel derrière les baies et le vrai verre demeurent', () => {
    expect(swift).toContain('static func imageDuCiel(_ fond: UIColor) -> UIImage');
    expect(swift).toMatch(/scene\.background\.contents = maquette \? nil : Self\.imageDuCiel/);
    expect(swift).toContain('static let nuanceurVerre = """');
    expect(swift).toContain('m.shaderModifiers = [.fragment: Self.leSoir(Self.nuanceurVerre, soir)]');
  });
});

describe('le parcours de captures', () => {
  it('la visite se photographie à son seul éclairage, une fois par vue', () => {
    const flow = lire('.maestro/06_visite_rendus.yaml');
    expect(flow).not.toContain('tout-allumer');
    expect(flow).toContain('takeScreenshot: ${THEME}-60-visite\n');
    // Le séjour, la salle d'eau, la chambre : des vues différentes, jamais deux éclairages.
    const photos = [...flow.matchAll(/takeScreenshot: (\S+)/g)].map((m) => m[1]);
    expect(new Set(photos).size).toBe(photos.length);
    expect(photos.filter((p) => !p.includes('-visite'))).toEqual([]);
    expect(flow.replace(/#.*/g, '')).not.toMatch(/allum|éteindre|lampe/i);
  });
});
