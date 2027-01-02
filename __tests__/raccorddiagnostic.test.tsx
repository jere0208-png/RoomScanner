/**
 * LE PREMIER VRAI SCAN À DEUX PIÈCES ne se fera qu'une fois : son diagnostic
 * doit dire seul ce que l'iPhone a vécu, ce que chaque règle a décidé, et si
 * une correction a bougé. Les vraies fins de scan, le vrai dossier, le vrai
 * outil (`tools/diagnostics/raccord.js`).
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
}));

import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import React from 'react';
import { RoomScan, type ScanResult, type SurfaceData } from 'react-native-room-scan';
import TestRenderer, { act } from 'react-test-renderer';
import { instantané } from '../src/diagnostic/envoi';
import { segLength } from '../src/geometry/floorplan';
import { useRoomScan } from '../src/native/useRoomScan';
import { useScanStore } from '../src/store/scanStore';
import { usePannes } from '../src/ui/journalPannes';

const { raconter } = require('../tools/diagnostics/raccord.js') as { raconter: (j: unknown) => string[] };
const st = () => useScanStore.getState();

const surface = (id: string, type: string, ax: number, az: number, bx: number, bz: number, h = 2.5): SurfaceData => {
  const L = Math.hypot(bx - ax, bz - az);
  const [x, z] = [(bx - ax) / L, (bz - az) / L];
  return { id, type, length: L, height: h, confidence: 'high', category: type,
    transform: [x, 0, z, 0, 0, 1, 0, 0, -z, 0, x, 0, (ax + bx) / 2, h / 2, (az + bz) / 2, 1] } as SurfaceData;
};
const id = (scan: number, k: number) => `0000000${scan}-0000-4000-8000-${String(k).padStart(12, '0')}`;
/** Une pièce, et sa porte dans le mur de gauche ou de droite. */
const piece = (scan: number, x0: number, x1: number, porte: [x: number, z: number], dz = 0) => [
  surface(id(scan, 0), 'wall', x0, dz, x1, dz), surface(id(scan, 1), 'wall', x1, dz, x1, 4 + dz),
  surface(id(scan, 2), 'wall', x1, 4 + dz, x0, 4 + dz), surface(id(scan, 3), 'wall', x0, 4 + dz, x0, dz),
  surface(id(scan, 9), 'door', porte[0], porte[1] - 0.4 + dz, porte[0], porte[1] + 0.4 + dz, 2.04),
];
const SEJOUR = piece(0, 0, 5, [5, 2]);
const CHEMIN = [1, 1, 2, 2];
const marche = (z: number) => Array.from({ length: 21 }, (_, i) => [4 + i * 0.15, z]).flat();
const GUET = { saut: 7, tour: 1, trou: 0.4, duree: 62, faits: [{ a: 3.2, quoi: 'relief', vaut: 0 }, { a: 3.6, quoi: 'trou', vaut: 4, cm: 7, deg: 1 }, { a: 20.4, quoi: 'trou', vaut: 2, cm: 1, deg: 0 }] };
const mesures = (origine: object, reprises: object = {}) => ({
  secondes: 62, suiviLimite: 1, relief: { relances: 1 },
  reprises: { interrompu: false, reunion: 'refusee', erreur: 'invalidRoomLocation', ensemble: true, mondes: 1, reconnus: 100, passages: [{ coupe: false, commun: 4, travers: 0, memes: 1, contraires: 0, porte: [0, 10] }], ...reprises, raccord: { issue: 'retrouve', attente: 1.8, points: 5200, origine } },
});
const releve = (scans: SurfaceData[][], plus: object = {}) => ({
  modelPath: '', passages: scans.length, objects: [], surfaces: scans.flat(), energie: { secondes: 62 }, ...(scans.length > 1 ? { lots: scans.map((l) => l.map((s) => s.id)) } : {}), ...plus,
}) as unknown as ScanResult;

/** « Terminer », pour de vrai. */
async function terminer(r: ScanResult, suite: boolean): Promise<void> {
  let commandes!: ReturnType<typeof useRoomScan>;
  const Sonde = () => ((commandes = useRoomScan()), null);
  (RoomScan.stop as jest.Mock).mockResolvedValueOnce(r);
  let arbre!: TestRenderer.ReactTestRenderer;
  act(() => {
    if (!suite) st().reset();
    st().beginScan();
    useScanStore.setState({ screen: 'scan', scanning: true, complementEnCours: suite } as never);
    arbre = TestRenderer.create(<Sonde />);
  });
  await act(async () => { await commandes.stop(); });
  act(() => arbre.unmount());
}
/** Le diagnostic filmé, relu comme on le recevra. */
const recu = async () => {
  const j = JSON.parse(JSON.stringify({ instant: await instantané() }));
  // DIAG=<dossier> : les diagnostics simulés, pour essayer l'outil à la main.
  if (process.env.DIAG) writeFileSync(join(process.env.DIAG, `${expect.getState().currentTestName!.split(' › ').pop()!.replace(/\W+/g, '-').slice(-40)}.json`), JSON.stringify(j));
  return j;
};
const plan = (j: any) => j.instant.dernierScan.mesures.reprises.raccord.plan;

describe('deux pièces à la suite : le diagnostic suffit', () => {
  beforeEach(async () => { await terminer(releve([SEJOUR], { trajet: CHEMIN, mesures: { secondes: 40, reprises: {} } }), false); });

  it('réunie : chaque incident, chaque règle, l’écart des murs', async () => {
    await terminer(releve([SEJOUR, piece(1, 5.1, 8.5, [5.1, 2], 0.04)], { trajet: [...CHEMIN, ...marche(2.04)], mesures: mesures(GUET) }), true);
    expect(st().rooms.filter((x) => x.aPlacer)).toHaveLength(0);
    const j = await recu();
    expect(plan(j)).toMatchObject({ issue: 'reunie', choix: 'remise', scan: 2, refus: [], rebaptises: { murs: 0, baies: 0, perdues: false }, ecarts: { murs: [[10, 0, 4]] } });
    // Les mots du natif restent, à côté des nôtres.
    expect(j.instant.dernierScan.mesures.reprises.raccord).toMatchObject({ issue: 'retrouve', origine: GUET });
    const dit = raconter(j);
    expect(dit.length).toBeLessThanOrEqual(20);
    for (const mot of ['à 3,2 s, relief relancé', 'à 3,6 s, 0,4 s sans image, décalage 7 cm et 1° au pire (après notre relance)', 'à 20,4 s, 0,2 s sans image, décalage 1 cm et 0° au pire.',
      'RÉSULTAT : réunie au plan.', 'cloison de 10 cm, 0° de travers sur', 'invalidRoomLocation', 'Rebaptisé par l’iPhone : rien.', 'Corrigé à la main : rien avant ce scan.']) expect(dit.join('\n')).toContain(mot);
    expect(dit.join('\n')).not.toMatch(/undefined|NaN|\[object/);
  });

  it('à côté : ce que la porte passée à pied et la règle du placard auraient fait', async () => {
    const calme = { saut: 2, tour: 0, trou: 0, duree: 62 };
    const livre = (k: number, m: object) => releve([SEJOUR, piece(1, 5.1, 8.5, [5.1, 2 + k])], { trajet: [...CHEMIN, ...marche(2 + k)], mesures: m });
    await terminer(livre(0.24, { ...mesures(calme), relief: { relances: 0 } }), true);
    expect(st().rooms.filter((x) => x.aPlacer)).toHaveLength(1);
    const j = await recu();
    expect(plan(j)).toMatchObject({ issue: 'aCote', pourquoi: 'regles', refus: ['porteSeule'], franchie: 'reunie' });
    const dit = raconter(j).join('\n');
    expect(dit).toContain('POSÉE À CÔTÉ : une porte seule la tirait de plus de 10 cm');
    expect(dit).toMatch(/Porte passée à pied \(éteinte\) : AURAIT RÉUNI la pièce, glissée de 2\d cm/);
    expect(dit).toContain('Règle du placard (retirée) : aurait laissé la pièce');
    expect(raconter({ dernierScan: { ...j.instant.dernierScan, mesures: { ...j.instant.dernierScan.mesures, relief: { relances: 2 } } } }).join('\n')).toContain('ne jouait pas : le scan n’était pas calme');
  });

  it('une cote corrigée à la main : il dit si elle a bougé', async () => {
    const w = st().walls.find((x) => Math.abs(x.a.z - x.b.z) < 0.1)!;
    act(() => st().setWallLength(w.id, segLength(w) + 0.03));
    await terminer(releve([SEJOUR, piece(1, 5.1, 8.5, [5.1, 2])], { trajet: [...CHEMIN, ...marche(2)], mesures: mesures(GUET) }), true);
    const j = await recu();
    expect(plan(j)).toMatchObject({ issue: 'contreLeMur', pourquoi: 'corrige', corriges: { bouge: 0 } });
    expect(plan(j).corriges.murs).toBeGreaterThan(0);
    expect(raconter(j).join('\n')).toContain('; rien n’a bougé.');
    const pire = { ...j.instant.dernierScan, mesures: { reprises: { raccord: { plan: { ...plan(j), corriges: { murs: 1, baies: 0, bouge: 31 } } } } } };
    expect(raconter({ dernierScan: pire }).join('\n')).toContain('ÇA A BOUGÉ de 31 mm');
  });

  it('l’iPhone ne l’a pas livrée avec les autres, ou a rebaptisé ses murs : on le lit', async () => {
    await terminer(releve([piece(1, 5.1, 8.5, [5.1, 2])], { mesures: mesures({ ...GUET, raison: 'saut' }, { reunion: 'origines', mondes: 2, ensemble: undefined }) }), true);
    const seule = raconter(await recu()).join('\n');
    for (const mot of ['Perdue : un saut franc', '2 origines', 'POSÉE À CÔTÉ : l’iPhone ne l’a pas livrée avec les autres']) expect(seule).toContain(mot);
  });

  it('les murs rebaptisés par l’iPhone se comptent', async () => {
    const scans = [SEJOUR, piece(1, 5.1, 8.5, [5.1, 2])];
    await terminer(releve(scans, { surfaces: scans.flat().map((s, i) => (i % 5 === 3 ? { ...s, id: `F0000000-0000-4000-8000-${String(i).padStart(12, '0')}` } : s)), scans, mesures: mesures(GUET) }), true);
    const j = await recu();
    expect(plan(j).rebaptises).toEqual({ murs: 2, baies: 0, perdues: false });
    expect(raconter(j).join('\n')).toContain('Rebaptisé par l’iPhone : 2 murs et 0 baie, tous retrouvés.');
  });

  it('rien que des nombres et des mots à nous, et une panne automatique n’en emporte rien', async () => {
    await terminer(releve([SEJOUR, piece(1, 5.1, 8.5, [5.1, 2.24])], { trajet: [...CHEMIN, ...marche(2.24)], mesures: mesures(GUET) }), true);
    const textes: string[] = [];
    const lire = (x: unknown): void => { if (typeof x === 'string') textes.push(x); else if (x && typeof x === 'object') Object.values(x).forEach(lire); };
    lire(plan(await recu()));
    expect(textes.every((t) => /^[a-zA-Z]{2,14}$/.test(t))).toBe(true);
    expect(JSON.stringify((await instantané(true)).dernierScan)).toContain('secondes');
    expect(JSON.stringify((await instantané(true)).dernierScan)).not.toContain('raccord');
    // Un autre scan n'hérite pas de cette ligne.
    usePannes.getState().noterScan({ secondes: 12 });
    usePannes.getState().noterLeRaccord({} as never, { issue: 'reunie' });
    expect(usePannes.getState().dernierScan?.mesures).toBeUndefined();
  });

  it('un vieux diagnostic, ou un scan seul : l’outil le dit, sans tomber', () => {
    expect(raconter({})).toHaveLength(1);
    expect(raconter({ journal: { dernierScan: { secondes: 9, mesures: { reprises: {} } } } })[0]).toContain('pas celui d’une pièce ajoutée');
    const vieux = raconter({ journal: { dernierScan: { secondes: 9, mesures: { reprises: { raccord: { issue: 'retrouve', origine: { saut: 18, tour: 1, trou: 0.4, duree: 40, doute: true, faits: [{ a: 6.5, quoi: 'trou', vaut: 4 }, { a: 6.5, quoi: 'saut', vaut: 18 }] } } } } } } }).join('\n');
    expect(vieux).toContain('à 6,5 s, 0,4 s sans image, saut de 18 cm');
    expect(vieux).toContain('avant le 02/01/2027');
  });

  it('le natif écrit de combien la place a changé, et la page de qualité dit où le lire', () => {
    const swift = readFileSync(join(__dirname, '../modules/react-native-room-scan/ios/RoomScanRaccord.swift'), 'utf8');
    for (const k of ['cm', 'deg']) expect(swift).toContain(`d["${k}"]`);
    expect(readFileSync(join(__dirname, '../docs/qualite/scan.md'), 'utf8')).toContain('tools/diagnostics/raccord.js');
  });
});
