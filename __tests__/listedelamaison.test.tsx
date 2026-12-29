/**
 * UNE MAISON, UN SEUL TABLEAU — testeur « documents » du tour 1 : tableau posé
 * au rez-de-chaussée, « Liste du matériel » demandée depuis l'étage. Elle
 * commandait un second coffret, trois différentiels et des peignes de plus,
 * et réclamait « Posez le tableau sur le plan ». Le devis, lui, comptait juste.
 *
 * La liste (PDF et CSV) passe maintenant par la même fonction que le devis :
 * tous les niveaux, un seul tableau, et la même liste d'où qu'on la demande.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan } from 'react-native-room-scan';
import { appartementExemple } from '../src/data/exemple';
import * as pdf from '../src/export/pdf';
import type { BuyRow } from '../src/geometry/conduits';
import { chiffrerLePlan } from '../src/geometry/devisplan';
import type { MaterialList } from '../src/geometry/nfc15100';
import { ResultScreen } from '../src/screens/ResultScreen';
import { ExportSheet } from '../src/screens/result/ExportSheet';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

const rdc = appartementExemple();
const e = (id: string) => `haut-${id}`;
/** Le même logement un étage plus haut, sans tableau : celui d'en bas le dessert. */
const haut = {
  walls: rdc.walls.map((w) => ({ ...w, id: e(w.id), niveau: 1 })),
  openings: rdc.openings.map((o) => ({ ...o, id: e(o.id), niveau: 1 })),
  rooms: rdc.rooms.map((r) => ({ ...r, id: e(r.id), name: `${r.name} haut`, wallIds: r.wallIds?.map(e), niveau: 1 })),
  objects: rdc.objects.map((o) => ({ ...o, id: e(o.id!), niveau: 1 })),
  fixtures: rdc.fixtures
    .filter((f) => f.kind !== 'tableau')
    .map((f) => ({ ...f, id: e(f.id), wallId: e(f.wallId), commands: f.commands?.map(e) })),
  ceiling: rdc.ceiling.map((x) => ({
    ...x,
    id: e(x.id),
    roomId: x.roomId ? e(x.roomId) : x.roomId,
    commands: x.commands?.map(e),
  })),
};
const maison = {
  walls: [...rdc.walls, ...haut.walls],
  openings: [...rdc.openings, ...haut.openings],
  rooms: [...rdc.rooms, ...haut.rooms],
  objects: [...rdc.objects, ...haut.objects],
  fixtures: [...rdc.fixtures, ...haut.fixtures],
  ceiling: [...rdc.ceiling, ...haut.ceiling],
};
type Plan = typeof maison;

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  jest.restoreAllMocks();
});

/** Les deux documents, tels que l'écran les fabrique depuis ce niveau. */
async function documents(plan: Plan, niveauCourant: number) {
  const materiel = jest.spyOn(pdf, 'buildMaterialPdf');
  const texte = jest.spyOn(RoomScan, 'shareText').mockResolvedValue(undefined as never);
  jest.spyOn(RoomScan, 'sharePDF').mockResolvedValue(undefined as never);
  act(() => {
    useUsage.setState({ modeElec: true });
    useAccountStore.setState({ exportOuvert: () => true });
    useScanStore.setState({ screen: 'result', scanName: 'Maison', ...plan, photos: [], north: 0, niveauCourant } as never);
    arbre = TestRenderer.create(<ResultScreen />);
  });
  act(() => jest.advanceTimersByTime(500));
  // Le partage part quand la feuille est vraiment fermée : c'est elle qui l'annonce.
  for (const document of ['onMaterial', 'onCsv']) {
    act(() => arbre!.root.findByType(ExportSheet).props[document]());
    await act(async () => arbre!.root.findByType(ExportSheet).props.onDismiss());
  }
  const [, liste, tirage] = materiel.mock.calls[0] as unknown as [string, MaterialList, { buy: BuyRow[] }];
  // Le DERNIER envoi : le doublet du module natif garde la trace des précédents.
  const csv = String(texte.mock.calls[texte.mock.calls.length - 1][0]);
  act(() => arbre!.unmount());
  arbre = null;
  jest.restoreAllMocks();
  return { liste, buy: tirage.buy, csv };
}

const devis = (p: Plan) => chiffrerLePlan(p.walls, p.rooms, p.fixtures, p.ceiling, 'dooxie', undefined, p.openings);
/** Une rubrique du CSV : ses lignes, sans son titre ni son en-tête. */
const rubrique = (csv: string, titre: string) =>
  csv
    .replace(/^\uFEFF/, '')
    .trimEnd()
    .split('\r\n\r\n')
    .find((b) => b.startsWith(titre))
    ?.split('\r\n')
    .slice(2) ?? [];

describe('la liste du matériel d’une maison à deux niveaux', () => {
  it('commande UN tableau, avec les protections, les conduits et le fil du devis', async () => {
    const d = devis(maison);
    const { liste, buy } = await documents(maison, 1);
    const qte = (debut: string) =>
      liste.board.filter((r) => r.label.startsWith(debut)).reduce((s, r) => s + r.quantity, 0);
    const auDevis = (motif: RegExp) => {
      const l = d.lignes.filter((x) => motif.test(x.libelle));
      expect(l.length).toBeGreaterThan(0);
      return l.reduce((s, x) => s + x.quantite, 0);
    };
    expect(qte('Coffret de répartition')).toBe(1);
    expect(qte('Coffret de répartition')).toBe(auDevis(/^Coffret.*rangées/));
    expect(qte('Disjoncteur')).toBe(auDevis(/^Disjoncteur \d+ A/));
    expect(qte('Interrupteur différentiel')).toBe(auDevis(/^Interrupteur différentiel/));
    expect(qte('Peigne')).toBe(auDevis(/^Peigne/));
    // Conduits et conducteurs : article par article, au même code.
    const duTirage = buy.filter((r) => /^(icta|fil)-/.test(r.code ?? ''));
    expect(duTirage.length).toBeGreaterThan(4);
    for (const r of duTirage) {
      expect([r.code, r.quantity]).toEqual([r.code, d.lignes.find((l) => l.code === r.code)?.quantite]);
    }
  });

  it('dit la même chose depuis les deux niveaux, sans réclamer le tableau posé en bas', async () => {
    const bas = await documents(maison, 0);
    const etage = await documents(maison, 1);
    expect(etage.liste).toEqual(bas.liste);
    expect(etage.buy).toEqual(bas.buy);
    expect(etage.liste.issues.filter((i) => /tableau électrique/.test(i.message))).toEqual([]);
    expect(JSON.stringify(etage.buy)).not.toMatch(/Posez le tableau/);
  });

  it('ne perd aucun appareil de l’étage, et chaque pièce dit son niveau', async () => {
    const { liste } = await documents(maison, 0);
    const portes = new Set(liste.circuits.flatMap((x) => x.fixtureIds));
    const seul = await documents(rdc as unknown as Plan, 0);
    for (const id of seul.liste.circuits.flatMap((x) => x.fixtureIds)) {
      expect([id, portes.has(id), portes.has(e(id))]).toEqual([id, true, true]);
    }
    expect(liste.rooms.map((r) => r.niveau)).toEqual([
      ...rdc.rooms.map(() => 'Rez-de-chaussée'),
      ...haut.rooms.map(() => '1er étage'),
    ]);
  });

  it('au CSV, circuits, tableau et bordereau sont ceux de la maison, et leur titre le dit', async () => {
    const { csv, liste, buy } = await documents(maison, 1);
    expect(csv).toContain('CIRCUITS — TOUTE LA MAISON');
    for (const x of liste.circuits) expect(rubrique(csv, 'CIRCUITS').some((l) => l.includes(x.label))).toBe(true);
    // Les circuits, puis leur total.
    expect(rubrique(csv, 'CIRCUITS')).toHaveLength(liste.circuits.length + 1);
    expect(csv).toContain('INTERRUPTEURS DIFFÉRENTIELS — TOUTE LA MAISON');
    expect(rubrique(csv, 'TABLEAU — TOUTE LA MAISON').join()).toContain('Coffret de répartition');
    expect(rubrique(csv, 'TABLEAU — TOUTE LA MAISON')).toHaveLength(liste.board.length);
    expect(rubrique(csv, 'BORDEREAU — TOUTE LA MAISON')).toHaveLength(buy.length);
  });

  it('au CSV, un circuit trop long se nomme comme dans la liste des circuits', async () => {
    // Le tableau à trente mètres du logement : des circuits dépassent la limite.
    const loin = { ...maison, walls: maison.walls.map((w) => ({ ...w })) };
    for (const w of loin.walls) {
      w.a = { x: w.a.x * 6, z: w.a.z * 6 };
      w.b = { x: w.b.x * 6, z: w.b.z * 6 };
    }
    loin.fixtures = maison.fixtures.map((f) => ({ ...f, along: f.along * 6 }));
    loin.ceiling = maison.ceiling.map((x) => ({ ...x, at: { x: x.at.x * 6, z: x.at.z * 6 } }));
    loin.openings = [];
    const { csv, liste } = await documents(loin, 1);
    const chutes = liste.issues.filter((i) => i.code === 'chute');
    expect(chutes.length).toBeGreaterThan(0);
    for (const c of chutes) expect(csv).toContain(c.message);
    expect(csv.split('chute de tension estimée').length - 1).toBe(chutes.length);
  });
});

describe('un logement d’un seul niveau', () => {
  it('garde sa liste et ses titres', async () => {
    const { liste, csv, buy } = await documents(rdc as unknown as Plan, 0);
    const d = devis(rdc as unknown as Plan);
    expect(csv).not.toContain('TOUTE LA MAISON');
    expect(liste.rooms.every((r) => r.niveau === undefined)).toBe(true);
    expect(liste.board.find((r) => r.label.startsWith('Coffret de répartition'))?.quantity).toBe(1);
    expect(buy.find((r) => r.code === 'icta-20')?.quantity).toBe(
      d.lignes.find((l) => l.code === 'icta-20')?.quantite,
    );
  });
});
