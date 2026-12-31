/**
 * TOUT EST PRÊT AVANT L'APPUI, ET LE DOIGT NE LE SENT PAS — demande du patron
 * (31/12/2026) : « après un scan […] que tout soit préchargé et fluide ».
 */
jest.mock('react-native-room-scan', () => ({
  RoomScan: { isSupported: jest.fn(async () => true), viewModel: jest.fn(async () => false) },
  scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  laserEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  RoomScanView: 'RoomScanView',
  RoomScanCanvas: 'RoomScanCanvas',
  RoomScanVisite: 'RoomScanVisite',
  RoomScanVisitePorte: 'RoomScanVisitePorte',
  poserCameraDeVisite: jest.fn(() => true),
  poserOrbiteDeMaquette: jest.fn(() => true),
  poserLeveeDeMaquette: jest.fn(() => true),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { AppState } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { poserCameraDeVisite } from 'react-native-room-scan';
import { Echauffement, REPOS_AVANT_ECHAUFFEMENT, refroidir } from '../src/components/Echauffement';
import { Exploration } from '../src/components/Exploration';
import { ResultScreen } from '../src/screens/ResultScreen';
import { appartementExemple } from '../src/data/exemple';
import { auRepos, type ParEtapes } from '../src/geometry/parEtapes';
import { useCalculDavance, type Quand } from '../src/ui/calculDavance';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

type Arbre = TestRenderer.ReactTestRenderer;
let arbre: Arbre | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  jest.restoreAllMocks();
});

const poserLExemple = () =>
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({ screen: 'result', scanName: 'T2', ...appartementExemple() });
  });
const monter = (el: React.ReactElement): Arbre => {
  act(() => {
    arbre = TestRenderer.create(el);
  });
  return arbre!;
};
/** Le temps passe, tranches comprises : chaque tranche attend la précédente. */
const passer = async (ms: number) => {
  for (let i = 0; i < ms; i += 50) {
    await act(async () => {
      jest.advanceTimersByTime(50);
    });
  }
};
const mettreEnPage = (t: Arbre) =>
  act(() => {
    for (const n of t.root.findAll((x) => typeof x.type === 'string' && typeof x.props.onLayout === 'function'))
      n.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 600 } } });
  });
const tous = (t: Arbre, type: string) => t.root.findAll((n) => (n.type as unknown) === type);
const reserves = (t: Arbre) => tous(t, 'RoomScanVisite').filter((n) => n.props.enReserve);
const maquettes = (t: Arbre) => tous(t, 'RoomScanVisite').filter((n) => n.props.orientes);
const rien = () => {};

describe('la visite', () => {
  it('préparée derrière le plan, elle s’ouvre par la porte : rien n’est renvoyé', async () => {
    poserLExemple();
    const t = monter(<Exploration visible={false} preparer onClose={rien} />);
    await passer(6000);
    const [avant] = reserves(t);
    expect(avant.props.meubles.length).toBeGreaterThan(1000);
    const envoi = { ...avant.props };
    (poserCameraDeVisite as jest.Mock).mockClear();
    act(() => t.update(<Exploration visible preparer onClose={rien} />));
    // La même vue, les mêmes tableaux, et une seule : la porte l'emprunte.
    expect(tous(t, 'RoomScanVisite')).toHaveLength(1);
    for (const cle of Object.keys(envoi)) expect(reserves(t)[0].props[cle]).toBe(envoi[cle]);
    expect(tous(t, 'RoomScanVisitePorte').map((p) => p.props.cle)).toEqual([envoi.cle]);
    // Et c'est à elle qu'on dit où l'on entre.
    expect((poserCameraDeVisite as jest.Mock).mock.calls[0][0]).toBe(envoi.cle);
  });

  it('ouverte avant d’être prête, elle prend son propre chemin', () => {
    poserLExemple();
    // Un doigt n'a pas quitté le plan : rien n'a pu se préparer.
    const t = monter(<Exploration visible={false} preparer occupe={() => true} onClose={rien} />);
    act(() => t.update(<Exploration visible preparer occupe={() => true} onClose={rien} />));
    expect(tous(t, 'RoomScanVisitePorte')).toHaveLength(0);
    expect(tous(t, 'RoomScanVisite')).toHaveLength(1);
    expect(reserves(t)).toHaveLength(0);
  });

  it('un luminaire déplacé refait la lumière : jamais celle d’avant', async () => {
    poserLExemple();
    act(() => useUsage.setState({ modeElec: true, choisi: true, charge: true } as never));
    const t = monter(<Exploration visible={false} preparer onClose={rien} />);
    await passer(6000);
    const avant = reserves(t)[0].props.foyers as number[];
    expect(avant.length).toBeGreaterThanOrEqual(12);
    const deplacer = (dx: number) =>
      act(() => {
        const ceiling = useScanStore.getState().ceiling.map((c) => ({ ...c, at: { x: c.at.x + dx, z: c.at.z } }));
        useScanStore.setState({ ceiling });
      });
    const ecart = (apres: number[]) => Math.max(...apres.filter((_, i) => i % 12 === 0).map((x, i) => x - avant[i * 12]));
    deplacer(0.2);
    await passer(6000);
    expect(ecart(reserves(t)[0].props.foyers)).toBeCloseTo(0.2, 5);
    // Déplacé puis « Visiter » aussitôt : rien de périmé ne se montre.
    act(() => t.update(<Exploration visible={false} preparer occupe={() => true} onClose={rien} />));
    deplacer(0.1);
    act(() => t.update(<Exploration visible preparer occupe={() => true} onClose={rien} />));
    const vues = tous(t, 'RoomScanVisite');
    expect(vues).toHaveLength(1);
    expect(ecart(vues[0].props.foyers)).toBeCloseTo(0.3, 5);
  });

  it('un nom de plan ne refait rien', async () => {
    poserLExemple();
    const t = monter(<Exploration visible={false} preparer onClose={rien} />);
    await passer(6000);
    const avant = reserves(t)[0].props.meubles;
    act(() => useScanStore.setState({ scanName: 'Autre nom' }));
    await passer(1000);
    expect(reserves(t)[0].props.meubles).toBe(avant);
  });

  it('fermée et sans demande, elle ne calcule rien', async () => {
    poserLExemple();
    const t = monter(<Exploration visible={false} onClose={rien} />);
    await passer(3000);
    expect(tous(t, 'RoomScanVisite')).toHaveLength(0);
  });
});

describe('l’écran du plan', () => {
  it('prépare la maquette, puis la visite une fois la maquette dessinée', async () => {
    poserLExemple();
    const t = monter(<ResultScreen />);
    await passer(2000);
    mettreEnPage(t);
    await passer(2000);
    expect(maquettes(t)).toHaveLength(1);
    expect(reserves(t)).toHaveLength(0);
    act(() => maquettes(t)[0].props.onPremiereImage());
    await passer(6000);
    expect(reserves(t)).toHaveLength(1);
  });

  it('la mémoire manque : tout s’en va, et rien ne se prépare plus', async () => {
    const dits: Record<string, () => void> = {};
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((quoi: string, f: () => void) => {
      if (quoi === 'memoryWarning') dits[quoi] = f;
      return { remove: rien };
    }) as never);
    poserLExemple();
    const t = monter(<ResultScreen />);
    await passer(2000);
    mettreEnPage(t);
    await passer(2000);
    act(() => maquettes(t)[0].props.onPremiereImage());
    await passer(6000);
    act(() => dits.memoryWarning());
    expect(tous(t, 'RoomScanVisite')).toHaveLength(0);
    await passer(6000);
    expect(tous(t, 'RoomScanVisite')).toHaveLength(0);
  });
});

describe('la carte graphique apprend nos matières', () => {
  const temoins = (t: Arbre) => tous(t, 'RoomScanVisite').filter((n) => String(n.props.cle).startsWith('temoin'));
  const aLAccueil = (etat: object) =>
    act(() => {
      useScanStore.getState().reset();
      useScanStore.setState({ screen: 'home', processing: false, scanning: false, ...etat } as never);
    });
  beforeEach(refroidir);

  it('à l’accueil, au repos : la maquette, puis la visite, puis plus rien, une fois par lancement', async () => {
    aLAccueil({});
    const t = monter(<Echauffement />);
    await passer(REPOS_AVANT_ECHAUFFEMENT - 100);
    expect(temoins(t)).toHaveLength(0);
    await passer(4000);
    expect(temoins(t)[0].props.orbite.every(Number.isFinite)).toBe(true);
    act(() => temoins(t)[0].props.onPremiereImage());
    expect(temoins(t)[0].props.baies.length).toBeGreaterThan(1);
    act(() => temoins(t)[0].props.onPremiereImage());
    expect(temoins(t)).toHaveLength(0);
    act(() => t.unmount());
    const t2 = monter(<Echauffement />);
    await passer(8000);
    expect(temoins(t2)).toHaveLength(0);
  });

  it('pendant l’assemblage, tout de suite ; pendant le scan et sur un plan, jamais', async () => {
    aLAccueil({ screen: 'scan', scanning: true });
    const t = monter(<Echauffement />);
    await passer(5000);
    expect(temoins(t)).toHaveLength(0);
    act(() => useScanStore.setState({ processing: true }));
    await passer(1000);
    expect(temoins(t)).toHaveLength(1);
    act(() => useScanStore.setState({ processing: false, scanning: false, screen: 'result' }));
    expect(temoins(t)).toHaveLength(0);
  });
});

describe('le calcul d’avance', () => {
  /** Chaque étape dure dix millisecondes. */
  let avance = 0;
  beforeEach(() => {
    const horloge = Date.now;
    avance = 0;
    jest.spyOn(Date, 'now').mockImplementation(() => horloge() + avance);
  });
  function* compter(jusqua: number, pas: { n: number }): ParEtapes<number> {
    for (let i = 0; i < jusqua; i++) {
      pas.n++;
      avance += 10;
      yield;
    }
    return jusqua;
  }

  it('un doigt sur l’écran : pas une étape de plus tant qu’il y est', async () => {
    const pas = { n: 0 };
    let doigt = false;
    let fin: number | null = null;
    auRepos(compter(20, pas), () => doigt, (v) => (fin = v));
    await passer(100);
    doigt = true;
    await passer(200);
    const ici = pas.n;
    await passer(2000);
    expect(pas.n).toBe(ici);
    expect(ici).toBeLessThan(20);
    doigt = false;
    await passer(3000);
    expect(fin).toBe(20);
  });

  it('l’appui arrive en route : on finit ce qui est commencé, sans rien refaire', async () => {
    const pas = { n: 0 };
    let vu: number | null = null;
    const Banc = ({ quand }: { quand: Quand }) => {
      vu = useCalculDavance('même plan', () => compter(20, pas), quand);
      return null;
    };
    const t = monter(<Banc quand="repos" />);
    await passer(150);
    expect(vu).toBeNull();
    expect(pas.n).toBeGreaterThan(0);
    act(() => t.update(<Banc quand="maintenant" />));
    expect(vu).toBe(20);
    expect(pas.n).toBe(20);
  });
});
