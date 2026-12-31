/**
 * « REFAIRE LE SCAN » NE PERD RIEN — demande du patron (30/12/2026) : « la
 * possibilité de refaire un scan ou alors de continuer avec celui-ci ».
 *
 * L'ancien relevé reste jusqu'à ce que le nouveau soit fini ET écrit sur le
 * disque ; quitter ramène à la page, avec lui. Un étage ou une pièce ajoutée
 * se refait seul : « Refaire le scan » y promettrait de tout jeter.
 *
 * Joué par les vrais boutons de l'écran, sur le vrai magasin.
 */
const mockDisque = new Map<string, string>();
let mockDisquePlein = false;
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    if (mockDisquePlein) throw new Error('disque plein');
    mockDisque.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockDisque.delete(k);
  }),
}));

import React from 'react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan, type SurfaceData } from 'react-native-room-scan';
import { demarrerComplement, demarrerEtage, useRoomScan } from '../src/native/useRoomScan';
import { niveauDe } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';
import { useAlerte } from '../src/ui/alerte';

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
const largeur = () => {
  const xs = st().walls.flatMap((w) => [w.a.x, w.b.x]);
  return Math.round(Math.max(...xs) - Math.min(...xs));
};

let cmd: ReturnType<typeof useRoomScan>;
const Porteur = () => {
  cmd = useRoomScan();
  return null;
};
let arbres: TestRenderer.ReactTestRenderer[] = [];
const monter = async (el: React.ReactElement) => {
  let t!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    t = TestRenderer.create(el);
  });
  arbres.push(t);
  return t;
};
/** Le disque finit d'écrire, les différés passent. */
const souffler = () => act(async () => { await jest.advanceTimersByTimeAsync(3000); });
const finir = async (surfaces: SurfaceData[]) => {
  (RoomScan.stop as jest.Mock).mockResolvedValueOnce({ surfaces, objects: [], modelPath: '', passages: 1 });
  await act(async () => {
    await cmd.stop();
  });
  await souffler();
};
/** Touche un bouton de la page de fin, par son nom. */
const toucher = async (mot: string) => {
  const page = await monter(<ResultScreen />);
  const [b] = page.root.findAll((x) => x.props.accessibilityLabel === mot && typeof x.props.onPress === 'function');
  if (!b) throw new Error(`pas de bouton « ${mot} » à la fin du scan`);
  await act(async () => {
    b.props.onPress();
    await jest.advanceTimersByTimeAsync(0);
  });
  act(() => page.unmount());
};
const neuf = async (surfaces: SurfaceData[]) => {
  await act(async () => { await cmd.start(); });
  await finir(surfaces);
};

beforeEach(async () => {
  jest.useFakeTimers();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockDisque.clear();
  mockDisquePlein = false;
  (RoomScan.isSupported as jest.Mock).mockResolvedValue(true);
  useAlerte.setState({ courante: null, file: [] });
  useAccountStore.setState({ pro: false, plansUtilises: 0, bonusEssais: 0 } as never);
  act(() => {
    st().reset();
    useScanStore.setState({ saves: [], supported: true } as never);
  });
  await monter(<Porteur />);
});
afterEach(() => {
  act(() => arbres.forEach((a) => a.unmount()));
  arbres = [];
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('un logement', () => {
  it('l’ancien plan reste ouvert et rangé pendant tout le nouveau scan, puis lui cède la place', async () => {
    await neuf(boite(0, 0, 4, 3));
    const ancien = st().currentSaveId!;
    expect(ancien).toBeTruthy();
    await toucher('Refaire le scan');
    expect(st().screen).toBe('scan');
    expect(largeur()).toBe(4);
    expect(st().saves.map((x) => x.id)).toEqual([ancien]);

    await finir(boite(0, 0, 6, 3));
    expect(largeur()).toBe(6);
    expect(st().screen).toBe('result');
    // Un seul plan en bibliothèque : le nouveau.
    expect(st().saves).toHaveLength(1);
    expect(st().saves[0].id).not.toBe(ancien);
    expect(st().currentSaveId).toBe(st().saves[0].id);
  });

  it('il ne consomme pas un second essai gratuit', async () => {
    await neuf(boite(0, 0, 4, 3));
    const avant = useAccountStore.getState().plansUtilises;
    expect(avant).toBe(1);
    await toucher('Refaire le scan');
    await finir(boite(0, 0, 6, 3));
    expect(useAccountStore.getState().plansUtilises).toBe(avant);
  });

  it('quitter le nouveau scan ramène à la page, avec l’ancien plan', async () => {
    await neuf(boite(0, 0, 4, 3));
    const ancien = st().currentSaveId;
    await toucher('Refaire le scan');
    await act(async () => { cmd.cancel(); });
    expect(st().screen).toBe('result');
    expect(largeur()).toBe(4);
    expect(st().currentSaveId).toBe(ancien);
    // Toujours la page de fin : on peut recommencer.
    await toucher('Refaire le scan');
    expect(st().screen).toBe('scan');
  });

  it('un nouveau scan sans un mur laisse l’ancien, et le dit', async () => {
    await neuf(boite(0, 0, 4, 3));
    const ancien = st().currentSaveId;
    await toucher('Refaire le scan');
    await finir([]);
    expect(st().screen).toBe('result');
    expect(largeur()).toBe(4);
    expect(st().saves.map((x) => x.id)).toEqual([ancien]);
    expect(useAlerte.getState().courante?.message?.replace(/\u00a0/g, ' ')).toMatch(/votre plan d’avant est gardé/);
  });

  it('tant que le nouveau n’est pas écrit sur le disque, l’ancien y reste', async () => {
    await neuf(boite(0, 0, 4, 3));
    const ancien = st().currentSaveId!;
    await toucher('Refaire le scan');
    mockDisquePlein = true;
    await finir(boite(0, 0, 6, 3));
    expect(st().saves.map((x) => x.id)).toContain(ancien);
  });
});

it('le scan refuse de démarrer : l’iPhone reprend ses passages, le plan ne bouge pas', async () => {
  await neuf(boite(0, 0, 4, 3));
  const abandon = jest.fn();
  Object.assign(RoomScan, { abandon });
  (RoomScan.start as jest.Mock).mockRejectedValueOnce(new Error('RoomPlan'));
  await toucher('Refaire le scan');
  delete (RoomScan as { abandon?: unknown }).abandon;
  expect(abandon).toHaveBeenCalledTimes(1);
  expect(st().screen).toBe('result');
  expect(largeur()).toBe(4);
});

describe('un étage ajouté', () => {
  it('« Refaire cet étage » refait ce niveau, le rez-de-chaussée ne bouge pas', async () => {
    await neuf(boite(0, 0, 4, 3));
    const rdc = JSON.stringify(st().walls);
    await act(async () => { await demarrerEtage(1); });
    await finir(boite(0, 0, 5, 3));
    await toucher('Refaire cet étage');
    // Pendant le scan, l'étage qu'on refait est encore là.
    expect(st().walls.some((w) => niveauDe(w) === 1)).toBe(true);
    await finir(boite(0, 0, 7, 3));
    const de = (niv: number) => st().walls.filter((w) => niveauDe(w) === niv);
    expect(JSON.stringify(de(0))).toBe(rdc);
    expect(de(1)).toHaveLength(4);
    expect(Math.max(...de(1).map((w) => Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z)))).toBeCloseTo(7, 1);
  });

  it('refait à vide, l’étage d’avant revient', async () => {
    await neuf(boite(0, 0, 4, 3));
    await act(async () => { await demarrerEtage(1); });
    await finir(boite(0, 0, 5, 3));
    const avant = JSON.stringify(st().walls);
    await toucher('Refaire cet étage');
    await finir([]);
    expect(JSON.stringify(st().walls)).toBe(avant);
  });
});

describe('une pièce ajoutée à un plan déjà enregistré', () => {
  it('« Refaire cette pièce » refait ce passage, et garde le plan et son nom', async () => {
    await neuf(boite(0, 0, 4, 3));
    act(() => { st().renameCurrent('Chantier témoin'); st().commitCurrent(); });
    await souffler();
    const plan = st().currentSaveId;
    const salon = st().walls.map((w) => w.id);
    // Un plan rouvert n'a plus ses passages : la pièce vient à côté.
    await act(async () => { await demarrerComplement(); });
    await finir(boite(0, 0, 2, 2));
    expect(st().rooms).toHaveLength(2);
    await toucher('Refaire cette pièce');
    await finir(boite(0, 0, 3, 2));
    expect(st().rooms).toHaveLength(2);
    expect(st().walls.map((w) => w.id)).toEqual(expect.arrayContaining(salon));
    expect(st().currentSaveId).toBe(plan);
    expect(st().scanName).toBe('Chantier témoin');
    expect(st().saves).toHaveLength(1);
  });
});

it('le natif met de côté les passages qu’on refait, et les rend si l’on quitte ou si rien n’est vu', () => {
  const swift = readFileSync(join(__dirname, '../modules/react-native-room-scan/ios/RoomScanManager.swift'), 'utf8');
  const corps = (nom: string) => {
    const i = swift.indexOf(`func ${nom}`);
    expect(i).toBeGreaterThan(0);
    return swift.slice(i, swift.indexOf('\n  func ', i + 10));
  };
  expect(corps('mettreDeCote')).toMatch(/deCote = /);
  expect(corps('abandonner')).toMatch(/if let avant = deCote \{\s*releves = avant/);
  // Sans quoi la pièce, gardée au plan, disparaîtrait au passage suivant.
  expect(swift).toMatch(/if walls\.isEmpty, let avant = deCote \{[^}]*releves = avant/);
});
