/**
 * « REFAIRE LE SCAN » NE PERD RIEN — demande du patron (30/12/2026) : « la
 * possibilité de refaire un scan ou alors de continuer avec celui-ci ».
 *
 * L'ancien relevé reste jusqu'à « Continuer avec ce plan » : un scan complet,
 * refait en dix secondes, donnait deux murs, et le bon plan était supprimé.
 * Quitter ramène à la page, avec lui. Un étage ou une pièce ajoutée se refait
 * seul : « Refaire le scan » y promettrait de tout jeter.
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
import { cleDuDernierRetour, horsCorbeille } from '../src/store/scanStore';
import { libelleDuGeste } from '../src/store/libelleDuGeste';
import { useFinDuScan } from '../src/store/finDuScan';
import { useAstuce } from '../src/ui/astuce';
import { AstuceHote } from '../src/components/AstuceHote';
import { ScanScreen } from '../src/screens/ScanScreen';
import { HomeScreen } from '../src/screens/HomeScreen';
import { ouvrirUnPlan } from '../src/ui/ouvrirUnPlan';
import { Text } from 'react-native';
import { rangerLeTravail } from '../src/ui/miseDeCote';
import { useUsage } from '../src/store/usage';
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
const finir = async (surfaces: SurfaceData[], passages = 1) => {
  (RoomScan.stop as jest.Mock).mockResolvedValueOnce({ surfaces, objects: [], modelPath: '', passages });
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
/** Les deux boutons de la page, de haut en bas. */
const deuxBoutons = async () => {
  const page = await monter(<ResultScreen />);
  const lus = page.root
    .findAll((x) => typeof x.type === 'string' && x.props.accessibilityRole === 'button' && /^(Continuer|Refaire|Garder) /.test(x.props.accessibilityLabel ?? ''))
    .map((x) => x.props.accessibilityLabel);
  act(() => page.unmount());
  return lus;
};
const complet = (l = 4) => boite(0, 0, l, 3);
/** Deux murs d'équerre : un scan de dix secondes. */
const rate = (l = 4) => complet(l).slice(0, 2);
/** Un séjour et une chambre. */
const deux = () => [...boite(0, 0, 4, 3), ...boite(4, 0, 3, 3)];
const plat = (x: unknown): string => (Array.isArray(x) ? x.map(plat).join('') : typeof x === 'string' || typeof x === 'number' ? String(x) : '');
const lire = async (el: React.ReactElement) => {
  const t = await monter(el);
  const l = t.root.findAllByType(Text).map((x) => plat(x.props.children)).filter(Boolean);
  act(() => t.unmount());
  return l;
};
/** Le message du plan, et son geste. */
const message = () => {
  const a = useAstuce.getState().courante;
  return a ? [a.texte, a.action?.label].filter(Boolean) : [];
};
const annuler = () => act(() => { useAstuce.getState().courante!.action!.faire(); useAstuce.getState().fermer(); });
/** L'app se ferme et se rouvre : ce que dit le disque. */
const auRetour = async () => {
  await souffler();
  const brut = [...mockDisque.entries()];
  const plans = brut.filter(([k, v]) => k.includes('/scan/') || /"walls"/.test(v)).map(([k, v]) => ({ k, v: JSON.parse(v) }));
  return plans;
};
/** Le mur le plus long d'un niveau, au mètre. */
const auNiveau = (l: { a: { x: number; z: number }; b: { x: number; z: number }; niveau?: number }[], n: number) =>
  Math.round(Math.max(0, ...l.filter((w) => niveauDe(w as never) === n).map((w) => Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z))));
/** Le plan reste à l'écran le temps que l'enregistrement tout seul passe. */
const regarder = async () => {
  const page = await monter(<ResultScreen />);
  await act(async () => { await jest.advanceTimersByTimeAsync(20000); });
  act(() => page.unmount());
};
/** Touche un bouton de l'accueil. */
const surLAccueil = async (mot: string) => {
  const page = await monter(<HomeScreen />);
  const [b] = page.root.findAll((x) => x.props.accessibilityLabel === mot && typeof x.props.onPress === 'function');
  if (!b) throw new Error(`pas de bouton « ${mot} » à l'accueil`);
  await act(async () => {
    b.props.onPress();
    await jest.advanceTimersByTimeAsync(0);
  });
  act(() => page.unmount());
};
/** L'app est fermée d'un coup, puis rouverte : il ne reste que le disque. */
const fermerPuisRouvrir = async () => {
  await souffler();
  const disque = [...mockDisque];
  act(() => {
    useFinDuScan.setState({ fin: null });
    st().reset();
    useScanStore.setState({ saves: [], brouillon: null, choixGarde: null, passagesNatifs: null } as never);
    useAstuce.setState({ courante: null, file: [] });
  });
  await souffler();
  mockDisque.clear();
  for (const [k, v] of disque) mockDisque.set(k, v);
  iphone.plan = [];
  iphone.cote.clear();
  await act(async () => {
    await st().loadSaves();
    await jest.advanceTimersByTimeAsync(1000);
  });
};
/** L'iPhone, en doublure : les passages du plan, et ceux qui attendent de côté. */
let iphone: { plan: string[]; cote: Map<number, string[]> };
const neuf = async (surfaces: SurfaceData[]) => {
  await act(async () => { await cmd.start(); });
  await finir(surfaces);
};

beforeEach(async () => {
  jest.useFakeTimers();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockDisque.clear();
  mockDisquePlein = false;
  iphone = { plan: [], cote: new Map() };
  Object.assign(RoomScan, {
    mettreDeCote: (j: number) => { iphone.cote.set(j, iphone.plan); iphone.plan = iphone.plan.slice(0, -1); },
    reprendreDeCote: (j: number) => { iphone.plan = iphone.cote.get(j) ?? iphone.plan; iphone.cote.delete(j); },
    garderDeCote: (jetons: number[]) => { for (const k of [...iphone.cote.keys()]) if (!jetons.includes(k)) iphone.cote.delete(k); },
  });
  useUsage.setState({ modeElec: false });
  useAstuce.setState({ courante: null, file: [] });
  useFinDuScan.getState().fermer();
  (RoomScan.isSupported as jest.Mock).mockResolvedValue(true);
  useAlerte.setState({ courante: null, file: [] });
  useAccountStore.setState({ pro: false, plansUtilises: 0, bonusEssais: 0 } as never);
  act(() => {
    st().reset();
    useScanStore.setState({ saves: [], choixGarde: null, supported: true } as never);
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
  it('l’ancien plan ne part qu’à « Continuer avec ce plan »', async () => {
    await neuf(complet());
    const ancien = st().currentSaveId!;
    await toucher('Refaire le scan');
    expect(largeur()).toBe(4);
    await finir(complet(6));
    expect(largeur()).toBe(6);
    // Le nouveau est écrit depuis longtemps : les deux sont là.
    expect(st().saves.map((x) => x.id)).toEqual([st().currentSaveId, ancien]);
    await toucher('Continuer avec ce plan');
    await souffler();
    expect(horsCorbeille(st().saves).map((x) => x.id)).toEqual([st().currentSaveId]);
    expect(st().currentSaveId).not.toBe(ancien);
    // Effacé pour de bon, il ne se retrouvait nulle part.
    expect(st().saves.find((x) => x.id === ancien)?.corbeille).toBeTruthy();
    expect(useAccountStore.getState().plansUtilises).toBe(1);
  });

  it('deux pièces refaites en une seule : le scan, la page et le plan le disent, et « Annuler » rend l’ancien', async () => {
    await neuf(deux());
    iphone.plan = ['bon'];
    const ancien = st().currentSaveId!;
    const avant = JSON.stringify([st().walls, st().rooms, st().passagesNatifs]);
    await toucher('Refaire le scan');
    expect((await lire(<ScanScreen />)).join(' | ')).toContain('Votre plan reste jusqu’à la fin');
    iphone.plan = ['moins'];
    await finir(complet());
    const page = await lire(<ResultScreen />);
    expect(page[page.indexOf('Votre plan est prêt') + 2]).toBe('Il remplace le plan d’avant.');
    expect(await deuxBoutons()).toEqual(['Continuer avec ce plan', 'Refaire le scan']);
    await toucher('Continuer avec ce plan');
    const nouveau = st().currentSaveId!;
    expect(message()).toEqual(['Plan d’avant à\u00a0la\u00a0corbeille.', 'Annuler']);
    annuler();
    await souffler();
    expect(st().currentSaveId).toBe(ancien);
    expect(JSON.stringify([st().walls, st().rooms, st().passagesNatifs])).toBe(avant);
    expect(horsCorbeille(st().saves).map((x) => x.id)).toEqual([ancien]);
    // Le nouveau n'est pas perdu non plus, et l'iPhone a repris les siens.
    expect(st().saves.find((x) => x.id === nouveau)?.corbeille).toBeTruthy();
    expect(iphone).toEqual({ plan: ['bon'], cote: new Map() });
  });

  it('le message passé, l’iPhone n’a plus rien à garder', async () => {
    await neuf(deux());
    await toucher('Refaire le scan');
    await finir(complet());
    await toucher('Continuer avec ce plan');
    expect(iphone.cote.size).toBe(1);
    act(() => useAstuce.getState().fermer());
    expect(iphone.cote.size).toBe(0);
  });

  it('refait deux fois, chaque fois « complet » : le premier plan attend à la corbeille', async () => {
    await neuf(deux());
    const bon = st().currentSaveId!;
    await toucher('Refaire le scan');
    await finir(complet(5));
    await toucher('Refaire le scan');
    await finir(complet(6));
    expect(st().saves.find((x) => x.id === bon)?.corbeille).toBeTruthy();
    expect(horsCorbeille(st().saves)).toHaveLength(2);
  });

  it('les messages du plan se taisent pendant le scan, et reviennent si l’on y revient', async () => {
    await neuf(complet());
    act(() => useAstuce.getState().poser({ texte: 'Glissez vers le haut pour l’incliner.' }));
    await toucher('Refaire le scan');
    expect(message()).toEqual([]);
    // D'où qu'il vienne, rien sur l'écran du scan.
    act(() => useAstuce.getState().poser({ texte: 'Pièce posée à côté du plan.' }));
    expect(await lire(<AstuceHote />)).toEqual([]);
    act(() => useAstuce.getState().fermer());
    await act(async () => { cmd.cancel(); });
    expect(message()).toEqual(['Glissez vers le haut pour l’incliner.']);
  });

  it('l’app se ferme entre les deux : les deux plans sont sur le disque, un seul est compté', async () => {
    await neuf(complet());
    await toucher('Refaire le scan');
    await finir(complet(6));
    const plans = (await auRetour()).filter((p) => p.v.id).map((p) => p.v.id);
    expect(new Set(plans)).toEqual(new Set(st().saves.map((x) => x.id)));
    expect(plans.length).toBeGreaterThanOrEqual(2);
    expect(useAccountStore.getState().plansUtilises).toBe(1);
  });

  it('le nouveau est moins bon : « Garder le plan d’avant » prend la place de « Continuer », et y ramène', async () => {
    await neuf(complet());
    const ancien = st().currentSaveId;
    await toucher('Refaire le scan');
    await finir(rate());
    expect(await deuxBoutons()).toEqual(['Refaire le scan', 'Garder le plan d’avant']);
    await toucher('Garder le plan d’avant');
    await souffler();
    expect(st()).toMatchObject({ currentSaveId: ancien, screen: 'result', dirty: false });
    expect(st().walls).toHaveLength(4);
    expect(st().passagesDuPlanOuvert()).toBe(true);
    expect(st().saves.map((x) => x.id)).toEqual([ancien]);
    expect(useFinDuScan.getState().fin).toBeNull();
  });

  it('les deux sont incomplets : on peut continuer avec le nouveau', async () => {
    await neuf(rate());
    await toucher('Refaire le scan');
    await finir(rate(6));
    expect(await deuxBoutons()).toEqual(['Refaire le scan', 'Continuer avec ce plan']);
  });

  it('refait plusieurs fois : c’est le dernier plan complet qui attend, jamais une pile', async () => {
    await neuf(complet(4));
    await toucher('Refaire le scan');
    await finir(complet(5));
    const bon = st().currentSaveId;
    for (const l of [6, 7]) {
      await toucher('Refaire le scan');
      await finir(rate(l));
      expect(horsCorbeille(st().saves).map((x) => x.id)).toEqual([st().currentSaveId, bon]);
      expect(iphone.cote.size).toBe(1);
    }
    await toucher('Garder le plan d’avant');
    await souffler();
    expect(largeur()).toBe(5);
    expect(horsCorbeille(st().saves).map((x) => x.id)).toEqual([bon]);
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
    await toucher('Continuer avec ce plan');
    await souffler();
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

  it('refait en moins bien : l’étage d’avant revient entier, passages de l’iPhone compris', async () => {
    await neuf(complet());
    await act(async () => { await demarrerEtage(1); });
    iphone.plan = ['étage'];
    await finir(complet(5));
    const avant = JSON.stringify([st().walls, st().rooms, st().passagesNatifs]);
    await toucher('Refaire cet étage');
    iphone.plan = ['essai'];
    await finir(rate(5));
    expect(await deuxBoutons()).toEqual(['Refaire cet étage', 'Garder le plan d’avant']);
    // L'app se ferme là : l'ancien étage est dans le plan, le nouveau dans le filet.
    const murs = (await auRetour()).map((p) => p.v.walls.filter((w: { id: string }) => niveauDe(w as never) === 1).length);
    expect(murs).toEqual(expect.arrayContaining([4, 2]));
    await toucher('Garder le plan d’avant');
    await souffler();
    expect(JSON.stringify([st().walls, st().rooms, st().passagesNatifs])).toBe(avant);
    expect(iphone).toEqual({ plan: ['étage'], cote: new Map() });
    expect(st().passagesDuPlanOuvert()).toBe(true);
    // « Annuler » retire l'étage, comme avant.
    act(() => st().undo());
    expect(st().walls.some((w) => niveauDe(w) === 1)).toBe(false);
  });

  it('la page dit que l’étage est remplacé, et « Annuler » le rend, jusque dans le plan enregistré', async () => {
    await neuf(complet());
    await act(async () => { await demarrerEtage(1); });
    iphone.plan = ['étage'];
    await finir(complet(5));
    const avant = JSON.stringify([st().walls, st().rooms]);
    await toucher('Refaire cet étage');
    expect((await lire(<ScanScreen />)).join(' | ')).toContain('Étage refait · l’ancien reste jusqu’à la fin');
    iphone.plan = ['essai'];
    await finir(complet(7));
    expect(await lire(<ResultScreen />)).toContain('Cet étage remplace celui d’avant.');
    await toucher('Continuer avec ce plan');
    expect(message()).toEqual(['Plan d’avant à\u00a0la\u00a0corbeille.', 'Annuler']);
    annuler();
    await souffler();
    expect(JSON.stringify([st().walls, st().rooms])).toBe(avant);
    expect(iphone.plan).toEqual(['étage']);
    expect(st().dirty).toBe(false);
    const [entree] = st().saves;
    expect(JSON.stringify(entree.walls.map((w) => w.id).sort())).toBe(JSON.stringify(st().walls.map((w) => w.id).sort()));
  });

  it('un autre plan s’ouvre avant qu’on ait choisi : l’ancien étage est au plan, le nouveau à côté', async () => {
    await neuf(complet());
    await act(async () => { await demarrerEtage(1); });
    await finir(complet(5));
    await toucher('Refaire cet étage');
    await finir(complet(7));
    const plan = st().currentSaveId;
    act(() => rangerLeTravail());
    const entree = st().saves.find((x) => x.id === plan)!;
    // Gardé comme une retouche du plan, il s'ouvrait à la place de l'ancien, puis l'écrasait.
    expect([auNiveau(entree.walls, 1), entree.retouche]).toEqual([5, undefined]);
    act(() => ouvrirUnPlan(plan!));
    await regarder();
    expect([auNiveau(st().walls, 1), auNiveau(st().saves[0].walls, 1)]).toEqual([5, 5]);
    act(() => { rangerLeTravail(); st().setScreen('home'); });
    await surLAccueil('Reprendre le plan en cours');
    expect([auNiveau(st().walls, 1), auNiveau(st().saves[0].walls, 1)]).toEqual([7, 5]);
    expect(await deuxBoutons()).toEqual(['Continuer avec ce plan', 'Refaire cet étage']);
  });

  it('en mode électricité, l’étage gardé reste « à enregistrer » : rien n’entre seul dans le plan remis', async () => {
    act(() => useUsage.setState({ modeElec: true }));
    await neuf(complet());
    await act(async () => { await demarrerEtage(1); });
    await finir(complet(5));
    await toucher('Refaire cet étage');
    await finir(rate(5));
    await toucher('Garder le plan d’avant');
    await souffler();
    expect(st().walls.filter((w) => niveauDe(w) === 1)).toHaveLength(4);
    expect(st().dirty).toBe(true);
    const [entree] = st().saves;
    expect(entree.walls.some((w) => niveauDe(w) === 1)).toBe(false);
    expect(entree.retouche!.plan.walls.filter((w) => niveauDe(w) === 1)).toHaveLength(4);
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
    expect(await lire(<ResultScreen />)).toContain('Cette pièce remplace celle d’avant.');
    await toucher('Continuer avec ce plan');
    expect([message(), ...useAstuce.getState().file.map((x) => x.texte)]).toContainEqual(['Plan d’avant à\u00a0la\u00a0corbeille.', 'Annuler']);
    expect(st().currentSaveId).toBe(plan);
    expect(st().scanName).toBe('Chantier témoin');
    expect(horsCorbeille(st().saves)).toHaveLength(1);
  });

  it('refaite en moins bien : la pièce d’avant revient, et la suivante se raccordera encore', async () => {
    await neuf(complet());
    iphone.plan = ['salon'];
    await act(async () => { await demarrerComplement(); });
    expect(RoomScan.startAdditional).toHaveBeenCalled();
    await finir(deux(), 2);
    iphone.plan = ['salon', 'chambre'];
    expect(st().rooms).toHaveLength(2);
    const avant = JSON.stringify([st().walls, st().rooms]);
    await toucher('Refaire cette pièce');
    // La pièce refaite se réunit au salon, pas à celle qu'on refait.
    expect(iphone.plan).toEqual(['salon']);
    await finir([...boite(0, 0, 4, 3), ...boite(4, 0, 3, 3).slice(0, 1)], 2);
    iphone.plan = ['salon', 'essai'];
    await toucher('Garder le plan d’avant');
    await souffler();
    expect(JSON.stringify([st().walls, st().rooms])).toBe(avant);
    expect(iphone.plan).toEqual(['salon', 'chambre']);
    expect(st().passagesDuPlanOuvert()).toBe(true);
  });
});

/**
 * CHAQUE RELEVÉ REFAIT RESTE SOUS LA FLÈCHE « ANNULER » — contrôle
 * « compréhension », second passage (31/12/2026) : cinq pièces refaites en
 * deux, puis en une, et « Annuler » ne rendait que les deux ; le message
 * passé, la flèche retirait l'étage entier.
 */
describe('la flèche « Annuler » rend chaque relevé, du dernier au premier', () => {
  const vu = () => JSON.stringify([st().walls, st().rooms, st().objects, st().openings, st().scanName]);
  const arriere = () => act(() => st().undo());
  const avant = () => act(() => st().redo());
  const finirSur = async (surfaces: SurfaceData[], passages: string[], combien = 1) => {
    await finir(surfaces, combien);
    iphone.plan = [...passages];
    return vu();
  };
  const cas: [string, string, () => Promise<void>, (l: number) => SurfaceData[], string][] = [
    ['un étage', 'Refaire cet étage', () => demarrerEtage(1), (l) => complet(l), 'ajout de l’étage'],
    ['un sous-sol', 'Refaire ce sous-sol', () => demarrerEtage(-1), (l) => complet(l), 'ajout du sous-sol'],
    ['une pièce réunie au plan', 'Refaire cette pièce', () => demarrerComplement(), (l) => [...complet(), ...boite(4, 0, l, 3)], 'ajout de la pièce'],
  ];

  it.each(cas)('%s refait deux fois : trois appuis, puis « Rétablir » refait le chemin', async (_, bouton, partir, releve, dernier) => {
    await neuf(complet());
    iphone.plan = ['bas'];
    const base = vu();
    const passages = bouton === 'Refaire cette pièce' ? 2 : 1;
    await act(async () => { await partir(); });
    const un = await finirSur(releve(5), ['un'], passages);
    await toucher(bouton);
    const deuxieme = await finirSur(releve(6), ['deux'], passages);
    await toucher(bouton);
    const trois = await finirSur(releve(7), ['trois'], passages);
    await toucher('Continuer avec ce plan');
    await act(async () => { await jest.advanceTimersByTimeAsync(60000); });
    const lus: unknown[] = [];
    for (let k = 0; k < 2; k++) {
      arriere();
      lus.push([vu(), iphone.plan, st().passagesDuPlanOuvert(), st().canUndo]);
    }
    expect(lus).toEqual([[deuxieme, ['deux'], true, true], [un, ['un'], true, true]]);
    arriere();
    expect([vu(), st().canUndo]).toEqual([base, false]);
    expect(libelleDuGeste(cleDuDernierRetour())).toBe(dernier);
    avant();
    expect([vu(), iphone.plan]).toEqual([un, ['un']]);
    avant();
    expect([vu(), iphone.plan, st().passagesDuPlanOuvert()]).toEqual([deuxieme, ['deux'], true]);
    avant();
    expect([vu(), iphone.plan, st().canRedo]).toEqual([trois, ['trois'], false]);
    arriere();
    expect(vu()).toBe(deuxieme);
  });

  it('le bouton du message fait le même geste que la flèche, jusque dans le plan enregistré', async () => {
    await neuf(complet());
    await act(async () => { await demarrerEtage(1); });
    const un = await finirSur(deux(), ['un']);
    await toucher('Refaire cet étage');
    const deuxieme = await finirSur(complet(6), ['deux']);
    await toucher('Refaire cet étage');
    await finirSur(complet(7), ['trois']);
    await toucher('Continuer avec ce plan');
    expect(message()).toEqual(['Plan d’avant à\u00a0la\u00a0corbeille.', 'Annuler']);
    annuler();
    expect(vu()).toBe(deuxieme);
    expect(st().canRedo).toBe(true);
    await souffler();
    expect([st().dirty, st().saves[0].walls.length]).toEqual([false, st().walls.length]);
    // Encore un : les deux pièces du premier relevé.
    arriere();
    expect(vu()).toBe(un);
    expect(iphone.plan).toEqual(['un']);
  });

  it('refait en incomplet : la flèche rend aussi l’essai incomplet, puis le bon', async () => {
    await neuf(complet());
    await act(async () => { await demarrerEtage(1); });
    const bon = await finirSur(complet(5), ['bon']);
    await toucher('Refaire cet étage');
    const essai = await finirSur(rate(5), ['essai']);
    await toucher('Refaire cet étage');
    await finirSur(complet(7), ['neuf']);
    await toucher('Continuer avec ce plan');
    arriere();
    expect([vu(), iphone.plan]).toEqual([essai, ['essai']]);
    arriere();
    expect([vu(), iphone.plan]).toEqual([bon, ['bon']]);
  });

  it('la croix pendant le deuxième « Refaire » : le premier relevé reste sous la flèche', async () => {
    await neuf(complet());
    await act(async () => { await demarrerEtage(1); });
    const un = await finirSur(deux(), ['un']);
    await toucher('Refaire cet étage');
    const deuxieme = await finirSur(complet(6), ['deux']);
    await toucher('Refaire cet étage');
    await act(async () => { cmd.cancel(); });
    expect([vu(), iphone.plan]).toEqual([deuxieme, ['deux']]);
    await toucher('Continuer avec ce plan');
    arriere();
    expect([vu(), iphone.plan]).toEqual([un, ['un']]);
  });

  it('un geste ordinaire après, un autre niveau ensuite : la flèche passe par chaque étape', async () => {
    await neuf(complet());
    await act(async () => { await demarrerEtage(1); });
    const un = await finirSur(deux(), ['un']);
    await toucher('Refaire cet étage');
    const deuxieme = await finirSur(complet(6), ['deux']);
    await toucher('Continuer avec ce plan');
    act(() => st().setRoomName(st().rooms.find((r) => r.niveau === 1)!.id, 'Atelier'));
    await act(async () => { await demarrerEtage(2); });
    await finirSur(complet(5), ['haut']);
    await toucher('Continuer avec ce plan');
    arriere();
    arriere();
    expect(vu()).toBe(deuxieme);
    arriere();
    expect([vu(), iphone.plan, st().passagesDuPlanOuvert()]).toEqual([un, ['un'], true]);
  });

  it('la mémoire reste bornée : l’iPhone ne garde que quatre relevés, et rien une fois le plan fermé', async () => {
    await neuf(complet());
    await act(async () => { await demarrerEtage(1); });
    const plans = [await finirSur(complet(4), ['4'])];
    for (const l of [5, 6, 7, 8, 9]) {
      await toucher('Refaire cet étage');
      plans.push(await finirSur(complet(l), [String(l)]));
    }
    await toucher('Continuer avec ce plan');
    expect(iphone.cote.size).toBe(4);
    for (let k = 4; k >= 0; k--) {
      arriere();
      expect(vu()).toBe(plans[k]);
      expect(iphone.cote.size).toBeLessThanOrEqual(4);
      // Oubliés par l'iPhone, la pièce suivante viendra à côté : jamais sur les murs d'un autre relevé.
      expect(st().passagesDuPlanOuvert()).toBe(k > 0);
      if (k > 0) expect(iphone.plan).toEqual([String(k + 4)]);
    }
    act(() => st().reset());
    expect(iphone.cote.size).toBe(0);
  });

  it('un geste neuf ferme « Rétablir » : l’iPhone oublie le relevé qu’on ne reverra plus', async () => {
    await neuf(complet());
    await act(async () => { await demarrerEtage(1); });
    await finirSur(complet(5), ['un']);
    await toucher('Refaire cet étage');
    await finirSur(complet(6), ['deux']);
    await toucher('Continuer avec ce plan');
    arriere();
    expect(iphone.cote.size).toBe(1);
    act(() => st().setRoomName(st().rooms.find((r) => r.niveau === 1)!.id, 'Atelier'));
    expect([st().canRedo, iphone.cote.size]).toEqual([false, 0]);
  });

  it('l’app fermée puis rouverte : le plan choisi est là, entier, et rien n’est « à enregistrer »', async () => {
    await neuf(complet());
    await act(async () => { await demarrerEtage(1); });
    await finirSur(deux(), ['un']);
    await toucher('Refaire cet étage');
    await finirSur(complet(6), ['deux']);
    await toucher('Continuer avec ce plan');
    await souffler();
    const id = st().currentSaveId!;
    const murs = JSON.stringify(st().walls);
    act(() => st().reset());
    act(() => st().openSave(id));
    expect([JSON.stringify(st().walls), st().canUndo, st().dirty]).toEqual([murs, false, false]);
  });
});

describe('l’app se ferme sur la page de fin, sans « Continuer »', () => {
  const murs = (l: { id: string }[]) => l.map((w) => w.id).sort().join();
  const partis: [string, string, () => Promise<void>, (l: number) => SurfaceData[]][] = [
    ['un étage', 'Refaire cet étage', () => demarrerEtage(1), (l) => complet(l)],
    ['un sous-sol', 'Refaire ce sous-sol', () => demarrerEtage(-1), (l) => complet(l)],
    ['une pièce réunie au plan', 'Refaire cette pièce', () => demarrerComplement(), (l) => [...complet(), ...boite(4, 0, l, 3)]],
  ];

  it.each(partis)('%s refait : « Mes plans » ouvre l’ancien, « Reprendre » rend la page, et rien ne s’écrase', async (_, bouton, partir, releve) => {
    await neuf(complet());
    await act(async () => { await partir(); });
    await finir(releve(5), 2);
    await regarder();
    const [ancien, id] = [murs(st().walls), st().currentSaveId!];
    await toucher(bouton);
    await finir(releve(7), 2);
    const nouveau = murs(st().walls);
    await fermerPuisRouvrir();
    act(() => ouvrirUnPlan(id));
    expect(useAlerte.getState().courante).toBeNull();
    await regarder();
    expect([murs(st().walls), murs(st().saves[0].walls)]).toEqual([ancien, ancien]);
    act(() => { rangerLeTravail(); st().setScreen('home'); });
    // Une deuxième fermeture n'y change rien.
    await fermerPuisRouvrir();
    await surLAccueil('Reprendre le plan en cours');
    await regarder();
    expect([murs(st().walls), murs(st().saves[0].walls), st().saves.length]).toEqual([nouveau, ancien, 1]);
    expect(await deuxBoutons()).toEqual(['Continuer avec ce plan', bouton]);
    const vue = st().niveauCourant;
    await toucher('Continuer avec ce plan');
    await souffler();
    expect(murs(st().saves.find((x) => x.id === id)!.walls)).toBe(nouveau);
    act(() => st().undo());
    expect([murs(st().walls), st().canUndo]).toEqual([ancien, true]);
    // On regarde ce qui change : l'étage, pas le rez-de-chaussée.
    expect(st().niveauCourant).toBe(vue);
    act(() => st().undo());
    expect([st().walls.length, st().canUndo]).toEqual([4, false]);
    act(() => { st().redo(); st().redo(); });
    await regarder();
    await fermerPuisRouvrir();
    expect([st().brouillon, st().choixGarde]).toEqual([null, null]);
  });

  it('refait deux fois : le plan enregistré reste le premier, et la flèche rend encore les deux', async () => {
    await neuf(complet());
    await act(async () => { await demarrerEtage(1); });
    await finir(complet(5));
    await regarder();
    await toucher('Refaire cet étage');
    await finir(complet(6));
    await toucher('Refaire cet étage');
    await finir(complet(7));
    await souffler();
    expect(auNiveau(st().saves[0].walls, 1)).toBe(5);
    await fermerPuisRouvrir();
    await surLAccueil('Reprendre le plan en cours');
    await toucher('Continuer avec ce plan');
    const lus = [auNiveau(st().walls, 1)];
    for (let k = 0; k < 3; k++) {
      act(() => st().undo());
      lus.push(auNiveau(st().walls, 1));
    }
    expect(lus).toEqual([7, 6, 5, 0]);
  });

  it('moins bon : la page rouverte propose toujours de garder l’ancien', async () => {
    await neuf(complet());
    await act(async () => { await demarrerEtage(1); });
    await finir(complet(5));
    await regarder();
    const ancien = murs(st().walls);
    await toucher('Refaire cet étage');
    await finir(rate(5));
    await fermerPuisRouvrir();
    await surLAccueil('Reprendre le plan en cours');
    await toucher('Garder le plan d’avant');
    await regarder();
    expect([murs(st().walls), murs(st().saves[0].walls), st().saves.length, st().dirty]).toEqual([ancien, ancien, 1, false]);
    await fermerPuisRouvrir();
    expect([st().brouillon, st().choixGarde]).toEqual([null, null]);
  });

  it('la page rouverte sait encore refaire l’étage, une seule fois', async () => {
    await neuf(complet());
    await act(async () => { await demarrerEtage(1); });
    await finir(complet(5));
    await regarder();
    await toucher('Refaire cet étage');
    await finir(complet(6));
    await fermerPuisRouvrir();
    await surLAccueil('Reprendre le plan en cours');
    await toucher('Refaire cet étage');
    await finir(complet(7));
    expect([st().walls.length, auNiveau(st().walls, 1), auNiveau(st().saves[0].walls, 1)]).toEqual([8, 7, 5]);
  });

  it('en mode électricité, l’étage « à enregistrer » reste l’ancien', async () => {
    act(() => useUsage.setState({ modeElec: true }));
    await neuf(complet());
    await act(async () => { await demarrerEtage(1); });
    await finir(complet(5));
    await toucher('Refaire cet étage');
    await finir(complet(7));
    const id = st().currentSaveId!;
    await fermerPuisRouvrir();
    act(() => ouvrirUnPlan(id));
    expect(auNiveau(st().walls, 1)).toBe(5);
    act(() => { rangerLeTravail(); st().setScreen('home'); });
    await surLAccueil('Reprendre le plan en cours');
    await toucher('Continuer avec ce plan');
    // Pas encore remis : le filet le tient jusqu'à ce qu'il l'enregistre.
    await fermerPuisRouvrir();
    expect(auNiveau(st().brouillon!.walls, 1)).toBe(7);
    expect(horsCorbeille(st().saves)).toHaveLength(1);
  });

  it('« Jeter le plan en cours ? » dit que le plan enregistré reste, et c’est vrai', async () => {
    await neuf(complet());
    await act(async () => { await demarrerEtage(1); });
    await finir(complet(5));
    await regarder();
    await toucher('Refaire cet étage');
    await finir(complet(7));
    await fermerPuisRouvrir();
    await surLAccueil('Jeter le plan en cours');
    const a = useAlerte.getState().courante!;
    expect(a.message).toBe('Le nouveau scan sera perdu. Votre plan enregistré, lui, reste.');
    act(() => a.actions!.find((b) => b.label === 'Jeter')!.onPress!());
    await fermerPuisRouvrir();
    expect([st().brouillon, st().choixGarde, auNiveau(st().saves[0].walls, 1)]).toEqual([null, null, 5]);
    // Des retouches d'un plan enregistré : lui aussi reste.
    useAlerte.setState({ courante: null, file: [] });
    act(() => useScanStore.setState({ brouillon: { ...st().saves[0], at: Date.now(), saveId: st().saves[0].id } as never }));
    await surLAccueil('Jeter le plan en cours');
    expect(useAlerte.getState().courante!.message).toBe('Les dernières modifications seront perdues. Votre plan enregistré, lui, reste.');
  });

  it('un autre étage refait ensuite : le relevé qui attendait va à la corbeille', async () => {
    await neuf(complet());
    await act(async () => { await demarrerEtage(1); });
    await finir(complet(5));
    await regarder();
    const id = st().currentSaveId!;
    await toucher('Refaire cet étage');
    await finir(complet(7));
    await fermerPuisRouvrir();
    act(() => ouvrirUnPlan(id));
    await act(async () => { await demarrerEtage(2); });
    await finir(complet(3));
    await toucher('Refaire cet étage');
    await finir(complet(6));
    expect(st().saves.filter((x) => x.corbeille).map((x) => auNiveau(x.walls, 1))).toEqual([7]);
    expect(auNiveau(st().choixGarde!.walls, 2)).toBe(6);
  });
});

describe('après « Continuer », l’ancien relevé attend aussi à la corbeille', () => {
  it('l’app fermée puis rouverte, il s’y retrouve ; « Annuler » l’en retire, « Rétablir » l’y remet', async () => {
    await neuf(complet());
    await act(async () => { await demarrerEtage(1); });
    await finir(complet(5));
    await regarder();
    await toucher('Refaire cet étage');
    await finir(complet(7));
    await toucher('Continuer avec ce plan');
    const jetes = () => st().saves.filter((x) => x.corbeille).map((x) => auNiveau(x.walls, 1));
    expect(jetes()).toEqual([5]);
    act(() => st().undo());
    expect(jetes()).toEqual([]);
    act(() => st().redo());
    await regarder();
    await fermerPuisRouvrir();
    expect([jetes(), horsCorbeille(st().saves).map((x) => auNiveau(x.walls, 1))]).toEqual([[5], [7]]);
    expect(useAccountStore.getState().plansUtilises).toBe(1);
    act(() => st().restaurerDeLaCorbeille(st().saves.find((x) => x.corbeille)!.id));
    expect(horsCorbeille(st().saves)).toHaveLength(2);
  });

  it.each(['le message', 'la flèche'])('une pièce posée à côté, refaite puis annulée par %s : « Annulé : pièce refaite »', async (par) => {
    await neuf(complet());
    // L'iPhone n'a plus les passages du plan : la pièce se pose à côté.
    act(() => useScanStore.setState({ passagesNatifs: null }));
    await act(async () => { await demarrerComplement(); });
    await finir(complet(3));
    await toucher('Refaire cette pièce');
    await finir(complet(5));
    await toucher('Continuer avec ce plan');
    expect(message()).toEqual(['Plan d’avant à\u00a0la\u00a0corbeille.', 'Annuler']);
    if (par === 'le message') annuler();
    else {
      const page = await monter(<ResultScreen />);
      const appuyer = (mot: string) =>
        act(async () => { page.root.findAll((x) => x.props.accessibilityLabel === mot && typeof x.props.onPress === 'function')[0].props.onPress(); });
      await appuyer('Édition');
      await appuyer('Annuler');
      act(() => page.unmount());
    }
    expect([message(), useAstuce.getState().file]).toEqual([['Annulé : pièce refaite'], []]);
  });
});

/**
 * EN MODE ÉLECTRICITÉ, L'INSTALLATION SE POSE JUSTE APRÈS « CONTINUER » — ce
 * geste-là retirait le message d'avant lui, et le retour au plan d'avant avec.
 * Un seul message pour les deux, et « Annuler » défait tout, dans l'ordre.
 */
describe('un relevé refait en mode Électricité garde son retour', () => {
  beforeEach(() => useUsage.setState({ modeElec: true }));
  const poses = () => st().fixtures.length + st().ceiling.length;
  const vu = () => JSON.stringify([st().walls, st().rooms, st().fixtures, st().ceiling]);
  const lesDeux = () => [`Plan d’avant à\u00a0la\u00a0corbeille. ${poses()} appareils posés.`, 'Annuler'];

  it('un logement : « Annuler » rend le plan d’avant, ses passages, et ne lui pose rien', async () => {
    await neuf(deux());
    iphone.plan = ['bon'];
    const ancien = st().currentSaveId!;
    const avant = vu();
    await toucher('Refaire le scan');
    iphone.plan = ['moins'];
    await finir(complet());
    await toucher('Continuer avec ce plan');
    const nouveau = st().currentSaveId!;
    expect(poses()).toBeGreaterThan(0);
    expect([message(), useAstuce.getState().file.filter((x) => x.action)]).toEqual([lesDeux(), []]);
    const page = await monter(<ResultScreen />);
    annuler();
    await souffler();
    act(() => page.unmount());
    expect([st().currentSaveId, vu(), iphone]).toEqual([ancien, avant, { plan: ['bon'], cote: new Map() }]);
    expect(st().saves.find((x) => x.id === nouveau)?.corbeille).toBeTruthy();
    expect(horsCorbeille(st().saves).map((x) => x.id)).toEqual([ancien]);
  });

  it('un étage : la pose part, puis l’étage refait ; « Rétablir » refait le chemin', async () => {
    await neuf(complet());
    await toucher('Continuer avec ce plan');
    await act(async () => { await demarrerEtage(1); });
    iphone.plan = ['étage'];
    await finir(complet(5));
    const avant = vu();
    const dejaPoses = poses();
    await toucher('Refaire cet étage');
    iphone.plan = ['essai'];
    await finir(complet(7));
    const refait = vu();
    await toucher('Continuer avec ce plan');
    const apres = vu();
    expect(poses()).toBeGreaterThan(dejaPoses);
    expect(message()).toEqual([`Plan d’avant à\u00a0la\u00a0corbeille. ${poses() - dejaPoses} appareils posés.`, 'Annuler']);
    annuler();
    expect([vu(), iphone.plan, message()]).toEqual([avant, ['étage'], ['Annulé : étage refait']]);
    act(() => st().redo());
    expect(vu()).toBe(refait);
    act(() => st().redo());
    expect(vu()).toBe(apres);
  });

  it('la flèche, elle, ne retire que la pose', async () => {
    await neuf(deux());
    await toucher('Refaire le scan');
    await finir(complet());
    const refait = vu();
    await toucher('Continuer avec ce plan');
    act(() => st().undo());
    expect(vu()).toBe(refait);
  });

  it('le message passé, l’iPhone n’a plus rien à garder', async () => {
    await neuf(deux());
    await toucher('Refaire le scan');
    await finir(complet());
    await toucher('Continuer avec ce plan');
    expect(iphone.cote.size).toBe(1);
    act(() => useAstuce.getState().fermer());
    expect(iphone.cote.size).toBe(0);
  });

  it('sans rien refaire, le message ne parle que de la pose', async () => {
    await neuf(complet());
    await toucher('Continuer avec ce plan');
    expect(message()).toEqual([`${poses()} appareils posés. Tout se déplace.`, 'Annuler']);
  });
});

it('le natif range les passages sous un numéro, les reprend et les oublie quand on le lui demande', () => {
  const ios = (f: string) => readFileSync(join(__dirname, '../modules/react-native-room-scan/ios', f), 'utf8');
  const swift = ios('RoomScanManager.swift');
  expect(swift).toMatch(/deCote\[jeton\] = ReleveDeCote\(\s*releves: Array\(releves\.prefix\(passagesLivres\)\)/);
  expect(swift).toMatch(/let avant = deCote\.removeValue\(forKey: jeton\)[^}]*\}\s*releves = avant\.releves\s*passagesLivres = avant\.releves\.count/);
  for (const nom of ['mettreDeCoteLeScan', 'reprendreDeCote']) {
    expect(ios('RoomScan.m')).toContain(`RCT_EXTERN_METHOD(${nom}:(nonnull NSNumber *)`);
    expect(ios('RoomScanModule.swift')).toMatch(new RegExp(`@objc func ${nom}\\(_ \\w+: NSNumber\\)`));
  }
  expect(ios('RoomScan.m')).toContain('RCT_EXTERN_METHOD(garderDeCote:(nonnull NSArray *)');
  expect(ios('RoomScanModule.swift')).toContain('@objc func garderDeCote(_ jetons: [NSNumber])');
  expect(swift).toContain('deCote = deCote.filter { jetons.contains($0.key) }');
});
