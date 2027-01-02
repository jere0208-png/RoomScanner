/**
 * UN DIAGNOSTIC NE CONTIENT QUE LE SCAN DE SON PLAN — trouvé par le juge du
 * scan (02/01/2027) : il emportait le dernier scan de l'iPhone, même fait pour
 * un autre logement. Les trois envois (courriel, filmé, panne automatique), par
 * les vraies fins de scan et la vraie page.
 */
const mockDisque = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => { mockDisque.set(k, v); }),
  removeItem: jest.fn(async (k: string) => { mockDisque.delete(k); }),
}));

import React from 'react';
import { NativeModules } from 'react-native';
import { RoomScan, type ScanResult, type SurfaceData } from 'react-native-room-scan';
import TestRenderer, { act } from 'react-test-renderer';
import { instantané } from '../src/diagnostic/envoi';
import { useRoomScan } from '../src/native/useRoomScan';
import { DiagnosticPlanScreen } from '../src/screens/DiagnosticPlanScreen';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';
import { usePannes } from '../src/ui/journalPannes';
import { garderLesHauts } from '../src/ui/relevesBruts';

const { raconter } = require('../tools/diagnostics/raccord.js') as { raconter: (j: unknown) => string[] };
const st = () => useScanStore.getState();
const SANS = 'Sans mesures de scan';

const surface = (id: string, type: string, ax: number, az: number, bx: number, bz: number): SurfaceData => {
  const L = Math.hypot(bx - ax, bz - az);
  const [x, z] = [(bx - ax) / L, (bz - az) / L];
  return { id, type, length: L, height: 2.5, confidence: 'high', category: type,
    transform: [x, 0, z, 0, 0, 1, 0, 0, -z, 0, x, 0, (ax + bx) / 2, 1.25, (az + bz) / 2, 1] } as SurfaceData;
};
let numero = 0;
/** Une pièce de quatre murs, et un scan qu'on reconnaît à ses secondes. */
const releve = (secondes: number, murs = true): ScanResult => {
  const n = ++numero;
  const id = (k: number) => `${String(n).padStart(8, '0')}-0000-4000-8000-${String(k).padStart(12, '0')}`;
  return {
    modelPath: '', passages: 1, objects: [], energie: { secondes }, mesures: { secondes, reprises: {} },
    surfaces: murs ? [surface(id(0), 'wall', 0, 0, 5, 0), surface(id(1), 'wall', 5, 0, 5, 4), surface(id(2), 'wall', 5, 4, 0, 4), surface(id(3), 'wall', 0, 4, 0, 0)] : [],
  } as unknown as ScanResult;
};

/** « Terminer », pour de vrai ; les hauts de murs du scan se gardent avec lui. */
async function terminer(r: ScanResult, quoi: 'neuf' | 'piece' | 'etage' = 'neuf', pendant?: () => void): Promise<string | null> {
  let commandes!: ReturnType<typeof useRoomScan>;
  const Sonde = () => ((commandes = useRoomScan()), null);
  (RoomScan.stop as jest.Mock).mockImplementationOnce(async () => { pendant?.(); return r; });
  let arbre!: TestRenderer.ReactTestRenderer;
  act(() => {
    if (quoi === 'neuf') st().reset();
    st().beginScan();
    useScanStore.setState({ screen: 'scan', scanning: true, complementEnCours: quoi === 'piece', etageEnCours: quoi === 'etage' ? 1 : null } as never);
    arbre = TestRenderer.create(<Sonde />);
  });
  await act(async () => { await commandes.stop(); });
  act(() => arbre.unmount());
  await garderLesHauts([{ id: `w${r.energie!.secondes}`, points: 'AAAA' }] as never, usePannes.getState().dernierScan!.quand);
  return st().currentSaveId;
}

/** Ce que le support reçoit du plan `id` : le dossier joint, le courrier, et la note de la page. */
async function courriel(id: string): Promise<{ scan: number | null; hauts: string | null; dossier: string; dit: boolean[] }> {
  const composeMailTexte = jest.fn(async (..._: string[]) => 'cancelled');
  (NativeModules as Record<string, unknown>).RoomScanSupport = { composeMailTexte };
  const avant = { screen: st().screen, diagnosticId: st().diagnosticId };
  let arbre!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    st().ouvrirDiagnostic(id);
    arbre = TestRenderer.create(<DiagnosticPlanScreen />);
  });
  const page = JSON.stringify(arbre.toJSON());
  const bouton = arbre.root.findAll((n) => n.props.accessibilityLabel === 'Envoyer le diagnostic' && typeof n.props.onPress === 'function', { deep: false })[0]!;
  await act(async () => { await bouton.props.onPress(); });
  act(() => { arbre.unmount(); useScanStore.setState(avant); });
  delete (NativeModules as Record<string, unknown>).RoomScanSupport;
  const [, , corps, , dossier] = composeMailTexte.mock.calls[0]!;
  const j = JSON.parse(dossier!);
  return { scan: j.journal.dernierScan?.secondes ?? null, hauts: j.hautsDesMurs?.hauts[0].id ?? null, dossier: dossier!, dit: [page.includes(SANS), corps!.includes(SANS), !!j.journal.sansScan] };
}
const filme = async () => ((await instantané()).dernierScan as { secondes: number } | null)?.secondes ?? null;
const panne = async () => ((await instantané(true)).dernierScan as { secondes: number } | null)?.secondes ?? null;
/** Les trois envois, le plan ouvert. */
async function partout(id: string, secondes: number | null): Promise<void> {
  act(() => st().openSave(id));
  expect([await filme(), await panne()]).toEqual([secondes, secondes]);
  const c = await courriel(id);
  expect([c.scan, c.hauts]).toEqual([secondes, secondes === null ? null : `w${secondes}`]);
  // Absent, il le dit : à l'écran, dans le courrier, dans le dossier. Présent, il n'en dit rien.
  expect(c.dit).toEqual(Array(3).fill(secondes === null));
}
/** L'app fermée, rouverte : la mémoire est vide, le disque reste. */
const relancer = () => act(() => { usePannes.setState({ charge: false, incidents: [], dernierScan: null, filDuScan: null }); });

beforeEach(() => {
  mockDisque.clear();
  act(() => {
    useAccountStore.setState({ peutCreerPlan: () => true, admin: true } as never);
    useScanStore.setState({ saves: [], brouillon: null } as never);
    st().reset();
  });
  relancer();
});

describe('chaque diagnostic, avec le scan de son plan ou sans scan', () => {
  it('deux logements scannés : le premier part sans le scan du second, avant et après relance', async () => {
    const a = (await terminer(releve(11)))!;
    await partout(a, 11);
    const b = (await terminer(releve(22)))!;
    expect(b).not.toBe(a);
    await partout(a, null);
    await partout(b, 22);
    relancer();
    await partout(b, 22);
    relancer();
    await partout(a, null);
  });

  it('renommé, il garde son scan ; dupliqué, la copie aussi ; la copie d’un autre, non', async () => {
    const a = (await terminer(releve(11)))!;
    const b = (await terminer(releve(22)))!;
    act(() => st().renameSave(b, 'Chez Untel'));
    await partout(b, 22);
    let [deA, deB] = ['', ''];
    act(() => { deA = st().duplicateSave(a)!; deB = st().duplicateSave(b)!; });
    await partout(deB, 22);
    await partout(deA, null);
    relancer();
    await partout(deB, 22);
  });

  it('une pièce, puis un étage, ajoutés à un plan d’avant : ce sont ses scans', async () => {
    const a = (await terminer(releve(11)))!;
    const b = (await terminer(releve(22)))!;
    act(() => st().openSave(a));
    await terminer(releve(33), 'piece');
    expect(st().currentSaveId).toBe(a);
    expect([await filme(), await panne()]).toEqual([33, 33]);
    // Pas encore enregistrée : une copie du plan n'a pas cette pièce, donc pas ce scan.
    let [sans, avec] = ['', ''];
    act(() => { sans = st().duplicateSave(a)!; st().commitCurrent(); avec = st().duplicateSave(a)!; });
    for (const [id, s] of [[a, 33], [b, null], [sans, null], [avec, 33]] as const) await partout(id, s);
    act(() => st().openSave(b));
    await terminer(releve(44), 'etage');
    act(() => st().commitCurrent());
    for (const [id, s] of [[a, null], [avec, null], [b, 44]] as const) await partout(id, s);
  });

  it('« Enregistrer sous » avant d’enregistrer la pièce : son scan part avec la copie, pas avec le plan de départ', async () => {
    const a = (await terminer(releve(11)))!;
    await terminer(releve(33), 'piece');
    expect(st().dirty).toBe(true);
    act(() => st().saveAsCopy('Avec la chambre'));
    const copie = st().currentSaveId!;
    await partout(a, null);
    relancer();
    await partout(copie, 33);
    await partout(a, null);
    // La pièce enregistrée, ou gardée à côté du plan : il l'a toujours, lui aussi.
    for (const garder of [() => st().commitCurrent(), () => { st().mettreDeCote(); st().openSave(a); }]) {
      act(() => st().openSave(a));
      await terminer(releve(44), 'piece');
      act(() => { garder(); st().saveAsCopy('Variante'); });
      await partout(st().currentSaveId!, 44);
      await partout(a, 44);
    }
  });

  it('la pièce enregistrée, puis une cote corrigée : copié ou dupliqué, le plan de départ garde son scan', async () => {
    const corriger = () => act(() => { st().setWallLength(st().walls[0].id, 5.2); });
    const a = (await terminer(releve(11)))!;
    await terminer(releve(33), 'piece');
    act(() => st().commitCurrent());
    corriger();
    expect(st().dirty).toBe(true);
    // L'app fermée entre-temps : le disque le sait aussi.
    relancer();
    await act(async () => { await usePannes.getState().charger(); });
    let double = '';
    act(() => { double = st().duplicateSave(a)!; st().saveAsCopy('Variante'); });
    for (const id of [st().currentSaveId!, double, a]) await partout(id, 33);
    // Un plan gardé douze heures, jamais enregistré : en partant, la pièce s'y écrit aussi.
    act(() => { useScanStore.setState({ saves: st().saves.map((x) => (x.id === a ? { ...x, supprimeLe: Date.now() + 1e6 } : x)) }); st().openSave(a); });
    await terminer(releve(55), 'piece');
    act(() => { st().mettreDeCote(); st().openSave(a); });
    corriger();
    act(() => st().saveAsCopy('Variante'));
    await partout(a, 55);
    // Renommé n'est pas enregistré : la pièce n'y est toujours pas.
    act(() => st().openSave(a));
    await terminer(releve(44), 'piece');
    act(() => { st().renameCurrent('Chez Untel'); st().saveAsCopy('Variante'); });
    await partout(st().currentSaveId!, 44);
    await partout(a, null);
  });

  it('un plan dessiné, jamais enregistré, reçoit une pièce : le scan le suit quand il s’enregistre', async () => {
    const a = (await terminer(releve(11)))!;
    act(() => { st().reset(); st().ouvrirExemple(); });
    expect(st().currentSaveId).toBeNull();
    expect([await filme(), await panne()]).toEqual([null, null]);
    await terminer(releve(33), 'piece');
    expect(st().currentSaveId).toBeNull();
    expect([await filme(), await panne()]).toEqual([33, 33]);
    relancer();
    expect(await filme()).toBe(33);
    act(() => st().commitCurrent());
    const c = st().currentSaveId!;
    await partout(a, null);
    await partout(c, 33);
    act(() => st().saveAsCopy('Variante'));
    expect(st().currentSaveId).not.toBe(c);
    await partout(st().currentSaveId!, 33);
  });

  it('abandonné ou vide, un scan n’est à aucun plan ; sans un mur, la pièce ratée reste à son plan', async () => {
    const a = (await terminer(releve(11)))!;
    await terminer(releve(22), 'neuf', () => st().reset());
    await partout(a, null);
    await terminer(releve(23, false));
    expect([await filme(), await panne()]).toEqual([null, null]);
    await partout(a, null);
    await terminer(releve(24, false), 'piece');
    await partout(a, 24);
  });

  it('un scan d’avant cette version : seul le plan né avec lui le garde', async () => {
    const a = (await terminer(releve(11)))!;
    const b = (await terminer(releve(22)))!;
    const t = usePannes.getState().dernierScan!.quand;
    act(() => useScanStore.setState({ saves: st().saves.map((x) => ({ ...x, createdAt: x.id === b ? t + 400 : t - 60_000, updatedAt: t + 90_000 })) }));
    mockDisque.delete('roomscanner.scan-du-plan.v1');
    relancer();
    await partout(b, 22);
    await partout(a, null);
    // Un fil illisible ne dit pas de qui est le scan : il ne part avec aucun.
    mockDisque.set('roomscanner.scan-du-plan.v1', '{');
    relancer();
    await partout(b, null);
  });

  it('rien de nouveau ne part, et l’outil dit qu’il n’y a pas de scan', async () => {
    const a = (await terminer(releve(11)))!;
    const c = await courriel(a);
    const j = JSON.parse(c.dossier);
    expect(Object.keys(j).sort()).toEqual(['commentaire', 'contexte', 'diagnostic', 'envoye', 'format', 'hautsDesMurs', 'journal', 'plan', 'remarques', 'version']);
    expect(Object.keys(j.journal).sort()).toEqual(['dernierScan', 'incidents']);
    expect(Object.keys(j.journal.dernierScan).sort()).toEqual(['attentePlan', 'mesures', 'quand', 'reliefs', 'secondes']);
    // Son numéro n'est qu'à sa place, dans le plan : le fil ne part pas.
    expect(c.dossier.split(a)).toHaveLength(2);
    expect(JSON.stringify(await instantané())).not.toContain(a);
    await terminer(releve(22));
    expect(raconter(JSON.parse((await courriel(a)).dossier))).toEqual([expect.stringContaining(SANS)]);
  });
});
