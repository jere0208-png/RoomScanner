/**
 * LA PAGE DE FIN DE SCAN — demande du patron (30/12/2026) : « cette page de fin
 * de scan ne me convient pas, elle n'apporte pas des informations très utiles,
 * je ne vois pas trop l'intérêt d'une notation, on devrait avoir une page très
 * professionnelle présentant le plan avec la possibilité de refaire un scan ou
 * alors de continuer avec celui-ci ». Puis : rien entre elle et le plan.
 *
 * Lue sur l'écran, après un vrai passage par la fin du scan.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { AccessibilityInfo, Animated, Text, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan, type SurfaceData } from 'react-native-room-scan';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { useRoomScan } from '../src/native/useRoomScan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useAlerte } from '../src/ui/alerte';
import { usePannes } from '../src/ui/journalPannes';

const st = () => useScanStore.getState();
let n = 0;
const mur = (ax: number, az: number, bx: number, bz: number): SurfaceData => {
  const l = Math.hypot(bx - ax, bz - az);
  const [ux, uz] = [(bx - ax) / l, (bz - az) / l];
  return {
    id: `${String(++n).padStart(8, '0')}-0000-4000-8000-000000000000`,
    type: 'wall', category: 'wall', length: l, height: 2.5, confidence: 'high',
    transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, 0, (az + bz) / 2, 1],
  } as SurfaceData;
};
const boite = (x: number, z: number, l: number, p: number) => [
  mur(x, z, x + l, z), mur(x + l, z, x + l, z + p), mur(x + l, z + p, x, z + p), mur(x, z + p, x, z),
];

let cmd: ReturnType<typeof useRoomScan>;
const Porteur = () => {
  cmd = useRoomScan();
  return null;
};
let arbres: TestRenderer.ReactTestRenderer[] = [];
const monter = async (el: React.ReactElement) => {
  let t!: TestRenderer.ReactTestRenderer;
  await act(async () => { t = TestRenderer.create(el); });
  arbres.push(t);
  return t;
};
/** Scanne, termine, et rend l'écran qui s'ouvre. */
const apresLeScan = async (surfaces: SurfaceData[], reste: object = {}) => {
  await monter(<Porteur />);
  await act(async () => { await cmd.start(); });
  (RoomScan.stop as jest.Mock).mockResolvedValueOnce({ surfaces, objects: [], modelPath: '', passages: 1, ...reste });
  await act(async () => { await cmd.stop(); });
  const t = await monter(<ResultScreen />);
  // La carte prend sa taille : le plan se dessine.
  for (const e of editeur(t)) {
    act(() => e.findAllByType(View)[0].props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 358, height: 496 } } }));
  }
  return t;
};
const plat = (x: unknown): string => (Array.isArray(x) ? x.map(plat).join('') : typeof x === 'string' || typeof x === 'number' ? String(x) : '');
const lus = (t: TestRenderer.ReactTestRenderer) => t.root.findAllByType(Text).map((x) => plat(x.props.children).replace(/\u00a0/g, ' '));
const bouton = (t: TestRenderer.ReactTestRenderer, mot: string) =>
  t.root.findAll((x) => x.props.accessibilityLabel === mot && typeof x.props.onPress === 'function')[0];
const deuxBoutons = (t: TestRenderer.ReactTestRenderer) =>
  lus(t).filter((x) => ['Continuer avec ce plan', 'Refaire le scan', 'Dessiner le plan'].includes(x));
const tirets = (t: TestRenderer.ReactTestRenderer) =>
  t.root.findAll((x) => x.props.testID === 'cote-manquant' && typeof x.type === 'string');
const editeur = (t: TestRenderer.ReactTestRenderer) => t.root.findAllByType(FloorplanEditor);

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  (RoomScan.isSupported as jest.Mock).mockResolvedValue(true);
  useAlerte.setState({ courante: null, file: [] });
  act(() => {
    st().reset();
    useScanStore.setState({ saves: [], supported: true } as never);
  });
});
afterEach(() => {
  act(() => arbres.forEach((a) => a.unmount()));
  arbres = [];
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('le plan est complet', () => {
  it('« Votre plan est prêt », le plan, « Continuer » puis « Refaire »', async () => {
    const t = await apresLeScan(boite(0, 0, 4, 3));
    expect(lus(t)).toContain('Votre plan est prêt');
    expect(lus(t).find((x) => /^1 pièce · \d+,\d\d m²$/.test(x))).toBeTruthy();
    expect(editeur(t)).toHaveLength(1);
    expect(deuxBoutons(t)).toEqual(['Continuer avec ce plan', 'Refaire le scan']);
    expect(tirets(t)).toHaveLength(0);
  });

  it('ni note, ni étoiles, ni durée, ni batterie ; ces mesures restent au diagnostic', async () => {
    const energie = { secondes: 134, batterie: 4, thermique: 'frais' };
    const t = await apresLeScan(boite(0, 0, 4, 3), { energie, maillage: { ancres: 12, faces: 4000, sommets: 2100, classe: true } });
    expect(lus(t).filter((x) => /\/ ?100|Excellent|Très bon|batterie|min 14|iPhone|relief|Réalité/i.test(x))).toEqual([]);
    expect(usePannes.getState().dernierScan).toMatchObject({ ...energie, maillage: { ancres: 12 } });
  });

  it('le plafond se dit s’il a été mesuré, jamais sinon', async () => {
    const t = await apresLeScan(boite(0, 0, 4, 3));
    expect(lus(t).some((x) => /plafond/.test(x))).toBe(false);
    act(() => useScanStore.setState({
      rooms: st().rooms.map((r) => ({ ...r, releve: { plafond: { hMin: 2.49, hMax: 2.51, hMoy: 2.5, couverture: 0.95, rampant: false } } })) as never,
    }));
    expect(lus(t).some((x) => / · plafond à 2,50 m$/.test(x))).toBe(true);
  });

  it('« Continuer » mène droit au plan : le même, déjà dessiné, sans rien entre les deux', async () => {
    const t = await apresLeScan(boite(0, 0, 4, 3));
    const avant = editeur(t)[0].instance ?? editeur(t)[0].props.walls;
    expect(bouton(t, 'Options du plan')).toBeUndefined();
    await act(async () => { bouton(t, 'Continuer avec ce plan').props.onPress(); });
    expect(lus(t)).not.toContain('Votre plan est prêt');
    expect(bouton(t, 'Options du plan')).toBeTruthy();
    expect(editeur(t)).toHaveLength(1);
    expect(editeur(t)[0].instance ?? editeur(t)[0].props.walls).toBe(avant);
    expect(useAlerte.getState().courante).toBeNull();
  });

  it('« Continuer » ne redessine le plan qu’une fois : quand son nouveau cadre est connu', async () => {
    const t = await apresLeScan(boite(0, 0, 4, 3));
    const dansLaCarte = editeur(t)[0].props.marges;
    await act(async () => { bouton(t, 'Continuer avec ce plan').props.onPress(); });
    expect(editeur(t)[0].props.marges).toBe(dansLaCarte);
    // Le cadre arrive ; et s'il n'arrivait pas, le plan ne resterait pas figé.
    act(() => { jest.advanceTimersByTime(250); });
    expect(editeur(t)[0].props.marges).not.toEqual(dansLaCarte);
    expect(editeur(t)[0].props.onSelectRoom).toBeDefined();
  });

  it('le plan se regarde : toucher un mur ou une pièce n’ouvre rien', async () => {
    const t = await apresLeScan(boite(0, 0, 4, 3));
    act(() => editeur(t)[0].props.onSelectWall?.(st().walls[0].id));
    expect(editeur(t)[0].props.onSelectRoom).toBeUndefined();
    expect(editeur(t)[0].props.onSelectObject).toBeUndefined();
    expect(editeur(t)[0].props.selectedWallId ?? null).toBeNull();
  });

  it('« Réduire les animations » : le plan prend l’écran sans fondu', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const t = await apresLeScan(boite(0, 0, 4, 3));
    const fondu = jest.spyOn(Animated, 'timing');
    await act(async () => { bouton(t, 'Continuer avec ce plan').props.onPress(); });
    expect(fondu.mock.calls.filter(([, c]) => c.duration === 220)).toEqual([]);
    expect(bouton(t, 'Options du plan')).toBeTruthy();
  });

  it('VoiceOver lit la page quand elle s’ouvre, et sait ce que « Refaire » garde', async () => {
    const dire = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {});
    const t = await apresLeScan(boite(0, 0, 4, 3));
    act(() => { jest.advanceTimersByTime(2000); });
    expect(dire.mock.calls.some(([x]) => String(x).startsWith('Votre plan est prêt'))).toBe(true);
    expect(bouton(t, 'Refaire le scan').props.accessibilityHint).toBe('Ce plan reste jusqu’à la fin du nouveau scan');
  });
});

describe('il manque des murs', () => {
  it('les côtés pas vus sont en tirets, et « Refaire » passe devant', async () => {
    const t = await apresLeScan([mur(0, 0, 4, 0), mur(0, 3, 0, 0)]);
    expect(lus(t)).toEqual(expect.arrayContaining(['Il manque des murs', 'Les traits orange n’ont pas été vus.']));
    expect(tirets(t)).toHaveLength(2);
    // L'orange ne porte pas seul le sens : ce sont des tirets.
    expect(tirets(t).every((x) => /\d/.test(plat(x.props.strokeDasharray)))).toBe(true);
    expect(deuxBoutons(t)).toEqual(['Refaire le scan', 'Continuer avec ce plan']);
  });

  it('un seul côté : la phrase s’accorde, et aucune surface n’est inventée', async () => {
    const t = await apresLeScan(boite(0, 0, 4, 3).slice(0, 3));
    expect(lus(t)).toEqual(expect.arrayContaining(['Il manque un mur', 'Le trait orange n’a pas été vu.']));
    expect(tirets(t)).toHaveLength(1);
    expect(lus(t).filter((x) => /m²/.test(x))).toEqual([]);
  });

  it('les tirets s’en vont avec la page : le plan ne les garde pas', async () => {
    const t = await apresLeScan([mur(0, 0, 4, 0), mur(0, 3, 0, 0)]);
    await act(async () => { bouton(t, 'Continuer avec ce plan').props.onPress(); });
    act(() => { jest.advanceTimersByTime(250); });
    expect(tirets(t)).toHaveLength(0);
    expect(st().walls).toHaveLength(2);
  });

  it('aucun mur du tout : on le dit, et l’on peut refaire ou dessiner', async () => {
    const t = await apresLeScan([]);
    expect(lus(t)).toEqual(expect.arrayContaining(['Aucun mur n’a été vu', 'Balayez lentement, du sol au plafond.']));
    expect(deuxBoutons(t)).toEqual(['Refaire le scan', 'Dessiner le plan']);
  });
});
