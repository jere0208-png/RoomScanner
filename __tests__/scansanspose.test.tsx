/**
 * LE SCAN NE POSE PLUS D'APPAREIL.
 *
 * Demande du patron : « Supprime la possibilité d'ajouter des éléments élec
 * lors d'un scan. On essaye d'alléger l'application pour la rendre aussi plus
 * ludique. » On scanne, puis l'électricité se pose sur le plan : au doigt, ou
 * d'un appui aux normes.
 *
 * Trois choses à tenir :
 *   1. l'écran de scan est le même avec ou sans le mode Électricité : ni
 *      pastille « Poser », ni rail, ni viseur, ni appel natif de visée ;
 *   2. un relevé sans la moindre pose arrive au plan par les trois chemins
 *      (scan neuf, étage, passage de plus), et propose toujours
 *      l'électricité aux normes ;
 *   3. ce qui a été posé jadis au viseur ne se perd pas : un plan enregistré
 *      s'ouvre à l'identique, et un relevé interrompu qui gardait des poses
 *      sans mur s'ouvre en disant lesquelles.
 */
const mockMagasin = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockMagasin.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    mockMagasin.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockMagasin.delete(k);
  }),
  multiGet: jest.fn(async (cles: string[]) => cles.map((k) => [k, mockMagasin.get(k) ?? null])),
}));

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan, scanEvents, type SurfaceData } from 'react-native-room-scan';
import { ScanScreen } from '../src/screens/ScanScreen';
import { ChoixScan } from '../src/components/ChoixScan';
import { demarrerComplement, demarrerEtage, useRoomScan } from '../src/native/useRoomScan';
import { useScanStore } from '../src/store/scanStore';
import { useAccountStore } from '../src/store/accountStore';
import { useBilanStore } from '../src/store/bilanStore';
import { useUsage } from '../src/store/usage';
import { useAlerte } from '../src/ui/alerte';
import { useAstuce } from '../src/ui/astuce';
import { niveauDe } from '../src/geometry/floorplan';

const BROUILLON = 'roomscanner.brouillon.v1';
const st = () => useScanStore.getState();
const surface = (id: string, cx: number, cz: number, length: number, alongZ = false): SurfaceData => ({
  id,
  type: 'wall',
  length,
  height: 2.5,
  transform: alongZ
    ? [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, cx, 1.25, cz, 1]
    : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, cx, 1.25, cz, 1],
});
const boite = (p: string, x: number, z: number, w: number, h: number) => [
  surface(`${p}n`, x + w / 2, z, w),
  surface(`${p}s`, x + w / 2, z + h, w),
  surface(`${p}w`, x, z + h / 2, h, true),
  surface(`${p}e`, x + w, z + h / 2, h, true),
];
/** Ce que rend le natif d'aujourd'hui : aucune liste de poses, pas même vide. */
const rendra = (surfaces: SurfaceData[], passages?: number) =>
  (RoomScan.stop as jest.Mock).mockResolvedValueOnce({ surfaces, objects: [], modelPath: '', ...(passages ? { passages } : {}) });

/** Les anciennes commandes du viseur : posées sur le doublet, pour surprendre qui les appellerait. */
const VISEE = ['poserAuViseur', 'configurerPose', 'choisirAuViseur', 'retirerDerniereAncre'];
const natif = RoomScan as unknown as Record<string, jest.Mock>;

let cmd: ReturnType<typeof useRoomScan>;
function Porteur() {
  cmd = useRoomScan();
  return null;
}
let arbre: TestRenderer.ReactTestRenderer | null = null;

beforeEach(() => {
  mockMagasin.clear();
  for (const f of VISEE) natif[f] = jest.fn(async () => false);
  useAccountStore.setState({ plansUtilises: 0, pro: true, bonusEssais: 0 });
  useAlerte.setState({ courante: null, file: [] });
  useAstuce.setState({ courante: null, file: [] });
  useBilanStore.getState().fermer();
  act(() => {
    st().reset();
    useUsage.setState({ charge: true, modeElec: true, choisi: true });
  });
  useScanStore.setState({ saves: [], currentSaveId: null, supported: true });
  act(() => {
    TestRenderer.create(<Porteur />);
  });
});
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

const scanner = (modeElec: boolean, plus = {}) => {
  act(() => {
    useUsage.setState({ modeElec });
    useScanStore.setState({ screen: 'scan', scanning: true, paused: false, processing: false, error: null, ...plus } as never);
  });
  act(() => arbre?.unmount());
  act(() => {
    arbre = TestRenderer.create(<ScanScreen />);
  });
  return arbre!;
};
const touches = (t: TestRenderer.ReactTestRenderer) => [
  ...new Set(
    t.root
      .findAll((n) => typeof n.props?.onPress === 'function')
      .map((n) => String(n.props.accessibilityLabel ?? '')),
  ),
];
const textes = (t: TestRenderer.ReactTestRenderer) =>
  t.root.findAllByType(Text).map((n) => ([] as unknown[]).concat(n.props.children).join(''));

describe('l’écran de scan', () => {
  it('en mode Électricité, on n’y touche que le scan : la croix, la torche, la pause, « Terminer »', () => {
    const t = scanner(true);
    expect(touches(t).sort()).toEqual(['Allumer la torche', 'Arrêter le scan', 'Mettre en pause', 'Terminer']);
    expect(textes(t)).not.toContain('Poser');
  });

  it('et les deux modes montrent le même écran, bandeaux compris', () => {
    const vue = (modeElec: boolean) => {
      const t = scanner(modeElec, { wallCount: 4, mursDouteux: 2, murDouteux: { cote: 'gauche', distance: 2, longueur: 3.2 } });
      const b = t.root.findAll((n) => n.props.testID === 'bandeaux')[0];
      return { touches: touches(t), textes: textes(t), place: StyleSheet.flatten(b.props.style) };
    };
    const simple = vue(false);
    expect(vue(true)).toEqual(simple);
    // Le conseil a repris toute la largeur : plus de colonne à contourner.
    expect(simple.place.right).toBe(simple.place.left);
    expect(simple.textes.join(' ')).toMatch(/à revoir/);
  });

  it('n’appelle aucune visée du natif, de l’ouverture à la sortie, pause comprise', () => {
    const ecoute = scanEvents.addListener as jest.Mock;
    ecoute.mockClear();
    const t = scanner(true);
    act(() => useScanStore.setState({ paused: true }));
    act(() => useScanStore.setState({ paused: false }));
    act(() => t.unmount());
    arbre = null;
    for (const f of VISEE) expect([f, natif[f].mock.calls.length]).toEqual([f, 0]);
    const ecoutes = ecoute.mock.calls.map((c) => c[0]);
    expect(ecoutes).toEqual(expect.arrayContaining(['onScanUpdate', 'onTorche', 'onEnergie']));
    expect(ecoutes).not.toContain('onVisee');
  });
});

describe('la torche suit la pause', () => {
  it('s’éteint en pause, et se rallume à la reprise si elle était allumée', () => {
    const t = scanner(false);
    const bouton = (label: string) =>
      t.root.find((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');
    act(() => bouton('Allumer la torche').props.onPress());
    (RoomScan.setTorch as jest.Mock).mockClear();
    act(() => useScanStore.setState({ paused: true }));
    expect(RoomScan.setTorch).toHaveBeenLastCalledWith(false);
    expect(() => bouton('Allumer la torche')).not.toThrow();
    act(() => useScanStore.setState({ paused: false }));
    expect(RoomScan.setTorch).toHaveBeenLastCalledWith(true);
    expect(() => bouton('Éteindre la torche')).not.toThrow();
  });
});

describe('un relevé sans poses arrive au plan', () => {
  const passage = async (lancer: () => Promise<void>) => {
    await act(async () => {
      await lancer();
    });
    await act(async () => {
      await cmd.stop();
    });
  };

  it('scan neuf, étage, puis pièce de plus : les murs sont là, sans appareil', async () => {
    rendra(boite('a', 0, 0, 4, 3));
    await passage(() => cmd.begin());
    expect(st().screen).toBe('result');
    expect(st().rooms).toHaveLength(1);
    expect(st().fixtures).toEqual([]);
    expect(st().ceiling).toEqual([]);
    // Ce que le scan a trouvé : l'écran suivant propose encore l'électricité.
    expect(st().arrivage).toEqual({ meubles: 0 });

    rendra([...boite('a', 0, 0, 4, 3), ...boite('b', 4, 0, 4, 3)], 2);
    await passage(() => demarrerComplement());
    expect(st().rooms).toHaveLength(2);

    rendra(boite('e', 0, 0, 4, 3));
    await passage(() => demarrerEtage(1));
    expect(st().walls.some((w) => niveauDe(w) === 1)).toBe(true);
    expect(st().fixtures).toEqual([]);
    expect(st().arrivage).toEqual({ meubles: 0 });
  });

  it('un passage sans mur le dit, et ne parle plus de poses à garder', async () => {
    rendra(boite('a', 0, 0, 4, 3));
    await passage(() => cmd.begin());
    rendra([], 2);
    await passage(() => demarrerComplement());
    const a = useAlerte.getState().courante!;
    expect(a.titre).toBe('Aucune pièce ajoutée');
    expect(a.message).not.toMatch(/pose/i);
    expect(a.actions).toBeUndefined();
    expect(st().walls.length).toBeGreaterThan(0);
  });

  it('la fin du scan propose toujours l’électricité aux normes, cochée en mode Électricité', () => {
    const onValider = jest.fn();
    act(() => {
      arbre = TestRenderer.create(<ChoixScan visible meubles={2} elec onValider={onValider} onClose={() => {}} />);
    });
    const ligne = arbre!.root.findAll((n) => n.props.accessibilityLabel === 'Électricité proposée aux normes')[0];
    expect(ligne.props.accessibilityState).toEqual({ checked: true });
  });
});

describe('ce qui a été posé jadis pendant un scan', () => {
  /*
    UN PLAN D'AVANT, TEL QU'IL EST SUR LE DISQUE : les identifiants que
    donnait la pose au viseur (nature, date en base 36, rang), une cote
    aimantée, un point de plafond centré.
  */
  const PRISE = { id: 'prise-mf0k2a1-0', kind: 'prise', wallId: 'an', along: 1.5, height: 0.25, side: 1 };
  const APPLIQUE = { id: 'applique-mf0k2a1-1', kind: 'applique', wallId: 'as', along: 2.2, height: 1.9, side: -1 };
  const POINT = { id: 'dcl-mf0k2a1-2', kind: 'dcl', roomId: 'room-1', at: { x: 2, z: 1.5 } };

  const planDAvant = async () => {
    rendra(boite('a', 0, 0, 4, 3));
    await act(async () => {
      await cmd.begin();
    });
    await act(async () => {
      await cmd.stop();
    });
    const s = st();
    return {
      id: 'plan-d-avant',
      name: 'Chantier d’avant',
      createdAt: 1,
      updatedAt: 1,
      modelPath: null,
      rooms: s.rooms,
      walls: s.walls,
      openings: [],
      objects: [],
      photos: [],
      fixtures: [PRISE, APPLIQUE],
      ceiling: [POINT],
    };
  };

  it('un plan enregistré s’ouvre à l’identique : mêmes appareils, mêmes murs, mêmes cotes', async () => {
    const plan = await planDAvant();
    act(() => st().reset());
    useScanStore.setState({ saves: [JSON.parse(JSON.stringify(plan))] as never });
    act(() => st().openSave('plan-d-avant'));
    expect(st().fixtures).toEqual([PRISE, APPLIQUE]);
    expect(st().ceiling).toEqual([POINT]);
    expect(st().walls).toEqual(plan.walls);
    expect(st().dirty).toBe(false);
    expect(useAlerte.getState().courante).toBeNull();
  });

  it('un relevé interrompu qui gardait des poses sans mur : tout s’ouvre, et l’on dit lesquelles replacer', async () => {
    const plan = await planDAvant();
    act(() => st().reset());
    const attente = (kind: string) => ({ kind, x: 6, y: 0.3, z: 0.05, session: 'mf0k2a1-abcde', niveau: 0, le: 1 });
    mockMagasin.set(
      BROUILLON,
      JSON.stringify({ ...plan, at: 1, posesEnAttente: [attente('prise'), attente('prise'), attente('dcl')] }),
    );
    await act(async () => {
      await st().loadSaves();
    });
    act(() => st().reprendreBrouillon());
    // Rien de ce qui était au plan ne manque…
    expect(st().walls).toEqual(plan.walls);
    expect(st().fixtures).toEqual([PRISE, APPLIQUE]);
    expect(st().ceiling).toEqual([POINT]);
    // … et ce qui n'y était pas encore se nomme : l'iPhone a perdu son repère,
    // personne d'autre ne sait plus ce que c'était.
    const a = useAlerte.getState().courante!;
    expect(a.titre).toBe('3 appareils à replacer');
    expect(a.message).toMatch(/Prise 16 A\s×\s2, Point lumineux DCL/);
    expect(a.message).toMatch(/sur le plan/);
  });

  it('des poses en attente illisibles n’empêchent pas d’ouvrir le relevé', async () => {
    const plan = await planDAvant();
    for (const abime of ['non', [null, 3, {}], []]) {
      act(() => st().reset());
      useAlerte.setState({ courante: null, file: [] });
      mockMagasin.set(BROUILLON, JSON.stringify({ ...plan, at: 1, posesEnAttente: abime }));
      await act(async () => {
        await st().loadSaves();
      });
      act(() => st().reprendreBrouillon());
      expect(st().fixtures).toEqual([PRISE, APPLIQUE]);
    }
    expect(useAlerte.getState().courante).toBeNull();
  });
});
