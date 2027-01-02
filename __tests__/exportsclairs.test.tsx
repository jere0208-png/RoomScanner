/**
 * DES DOCUMENTS QUI SE LISENT SEULS — relevés sur les documents ouverts de cinq plans :
 *
 *   — au DXF et au tableur, les meubles sortaient sans nom ;
 *   — « menuiseries » s'écrivait au PDF, un mot de métier (vote 61) ;
 *   — une porte double passée à galandage gardait « double » sur 83 cm ;
 *   — sur les murs de face, « Réfrigér… », et rien du tout sur un meuble étroit ;
 *   — le nom d'un WC s'écrivait sur sa cloison ;
 *   — la « Chambre » de l'étage devenait « Chambre 2 », le nom d'une autre.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan } from 'react-native-room-scan';
import { buildDxf } from '../src/export/dxf';
import * as pdf from '../src/export/pdf';
import type { MaterialList } from '../src/geometry/nfc15100';
import type { WallSeg } from '../src/geometry/floorplan';
import { nomSurLeMur, typeDeMenuiserie } from '../src/geometry/menuiseries';
import { nomDuMeuble } from '../src/geometry/furniture';
import { nomDuModele } from '../src/geometry/modelesOuvertures';
import { ResultScreen } from '../src/screens/ResultScreen';
import { ExportSheet } from '../src/screens/result/ExportSheet';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  jest.restoreAllMocks();
});

const etat = () => useScanStore.getState();
const t3 = () => {
  act(() => etat().ouvrirLogement('t3'));
  const s = etat();
  return { walls: s.walls, openings: s.openings, rooms: s.rooms, objects: s.objects, fixtures: s.fixtures, ceiling: s.ceiling };
};
type Plan = ReturnType<typeof t3>;

/** Le même T3 un étage plus haut, avec les mêmes noms de pièces. */
const surDeuxNiveaux = (bas: Plan): Plan => {
  const e = (id: string) => `haut-${id}`;
  return {
    walls: [...bas.walls, ...bas.walls.map((w) => ({ ...w, id: e(w.id), niveau: 1 }))],
    openings: [...bas.openings, ...bas.openings.map((o) => ({ ...o, id: e(o.id), niveau: 1, ...(o.parentId ? { parentId: e(o.parentId) } : {}) }))],
    rooms: [...bas.rooms, ...bas.rooms.map((r) => ({ ...r, id: e(r.id), wallIds: r.wallIds?.map(e), niveau: 1 }))],
    objects: bas.objects,
    fixtures: [
      ...bas.fixtures,
      ...bas.fixtures.filter((f) => f.kind !== 'tableau').map((f) => ({ ...f, id: e(f.id), wallId: e(f.wallId), commands: f.commands?.map(e) })),
    ],
    ceiling: [...bas.ceiling, ...bas.ceiling.map((c) => ({ ...c, id: e(c.id), roomId: c.roomId ? e(c.roomId) : c.roomId, commands: c.commands?.map(e) }))],
  } as Plan;
};

/** Le document, tel que l'écran du plan l'envoie. */
async function envoi(plan: Plan, document: 'onCsv' | 'onDxf' | 'onMaterial', elec: boolean) {
  const texte = jest.spyOn(RoomScan, 'shareText').mockResolvedValue(undefined as never);
  const materiel = jest.spyOn(pdf, 'buildMaterialPdf');
  jest.spyOn(RoomScan, 'sharePDF').mockResolvedValue(undefined as never);
  act(() => {
    useUsage.setState({ modeElec: elec });
    useAccountStore.setState({ exportOuvert: () => true });
    useScanStore.setState({ screen: 'result', scanName: 'Maison', ...plan, photos: [], north: 0, niveauCourant: 0 } as never);
    arbre = TestRenderer.create(<ResultScreen />);
  });
  act(() => jest.advanceTimersByTime(500));
  act(() => arbre!.root.findByType(ExportSheet).props[document]());
  await act(async () => arbre!.root.findByType(ExportSheet).props.onDismiss());
  return {
    texte: String(texte.mock.calls[texte.mock.calls.length - 1]?.[0] ?? ''),
    liste: materiel.mock.calls[0]?.[1] as MaterialList,
    mots: materiel.mock.results[0] ? feuilles(materiel.mock.results[0].value as Uint8Array).flat().map((m) => m.mot) : [],
  };
}
const rubrique = (csv: string, titre: string) =>
  csv.replace(/^\uFEFF/, '').trimEnd().split('\r\n\r\n').find((b) => b.startsWith(titre))?.split('\r\n') ?? [];
/** Chaque texte du DXF : son calque, son mot, et sa place (chasse de 0,7, comme les logiciels). */
const textesDuDxf = (dxf: string) =>
  dxf.split(/\n *0\r?\n/).filter((e) => /^TEXT\r?\n/.test(e)).map((e) => {
    const l = e.split(/\r?\n/);
    const v = (code: string) => l[l.findIndex((x, i) => i % 2 === 1 && x.trim() === code) + 1];
    const [x, y, h] = [+(v('11') ?? v('10')), +(v('21') ?? v('20')), +v('40')];
    const r = ((+v('50') || 0) * Math.PI) / 180;
    const demi = (v('1').length * h * 0.7) / 2;
    const coins = [[-demi, 0], [demi, 0], [-demi, h], [demi, h]].map(([u, w]) => [x + Math.cos(r) * u - Math.sin(r) * w, y + Math.sin(r) * u + Math.cos(r) * w]);
    const [xs, ys] = [0, 1].map((k) => coins.map((c) => c[k]));
    return { calque: v('8'), mot: v('1'), x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  });

describe('les meubles portent leur nom', () => {
  it.each([false, true])('au tableur, pièce par pièce (électricité : %s)', async (elec) => {
    const { texte } = await envoi(t3(), 'onCsv', elec);
    const [, entete, ...lignes] = rubrique(texte, 'MEUBLES');
    expect(entete).toBe('Pièce;Meuble;Largeur (m);Profondeur (m);Hauteur (m);Hauteur du dessous (m)');
    expect(lignes).toHaveLength(etat().objects.length);
    const cases = lignes.map((l) => l.split(';'));
    for (const c of cases) {
      expect(c).toHaveLength(6);
      expect(c[1]).toMatch(/^\p{Lu}\p{L}/u);
      expect(c[1]).not.toMatch(/_|storage|sofa|\bbed\b|table\d/);
      for (const n of c.slice(2)) expect(n).toMatch(/^\d+(,\d+)?$/);
    }
    // Les pièces se suivent, sans se mélanger.
    const pieces = cases.map((c) => c[0]);
    expect(pieces.filter((p, i) => p !== pieces[i - 1])).toHaveLength(new Set(pieces).size);
    expect(pieces).not.toContain('');
    expect(texte).not.toContain('€');
  });

  it('et un plan sans meuble n’a pas de rubrique vide', async () => {
    const { texte } = await envoi({ ...t3(), objects: [] }, 'onCsv', false);
    expect(texte).toContain('MÉTRÉ PAR PIÈCE');
    expect(texte).not.toContain('MEUBLES');
  });

  it('et, avec l’électricité mais sans appareil, aucune rubrique n’est vide', async () => {
    const { texte } = await envoi({ ...t3(), objects: [], fixtures: [], ceiling: [] }, 'onCsv', true);
    for (const b of texte.trimEnd().split('\r\n\r\n').slice(1)) expect([b.split('\r\n')[0], b.split('\r\n').length > 2]).toEqual([b.split('\r\n')[0], true]);
  });

  it.each([
    ['t3', false],
    ['t3', true],
    ['studio', false],
    ['studio', true],
  ] as const)('au DXF, sur leur calque (%s, électricité : %s)', async (cle, elec) => {
    act(() => etat().ouvrirLogement(cle));
    const { texte } = await envoi({ ...etat() } as Plan, 'onDxf', elec);
    const ecrits = textesDuDxf(texte).filter((t) => t.calque === 'ECHOPLAN-MEUBLES-NOMS').map((t) => t.mot).join(' ').replace(/- /g, '-');
    const noms = etat().objects.map((o) => nomDuMeuble(o));
    expect(noms.length).toBeGreaterThan(20);
    // Un petit meuble barré par une cote se tait (le tableur le nomme) : un seul, au plus.
    expect(noms.filter((n) => !ecrits.includes(n.normalize('NFD').replace(/\p{M}/gu, ''))).length).toBeLessThanOrEqual(1);
    expect(ecrits).not.toMatch(/storage|_/);
  });

  it('au DXF, le nom reste dans son meuble, et ne se pose sur aucun autre mot', () => {
    const o = (id: string, nom: string, x: number, width: number, depth: number) => ({
      id, nom, width, depth, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0.4, 0, 1],
    });
    const meubles = [o('a', 'Lit deux places', 0, 1.4, 1.9), o('b', 'Lave-linge', 3, 0.4, 0.6), o('c', 'Plante', 5, 0.1, 0.1), o('d', 'Coussin', 0, 0.6, 0.5)];
    const ecrits = textesDuDxf(buildDxf({ walls: [], openings: [], rooms: [], fixtures: [], ceiling: [], objects: meubles } as never))
      .filter((t) => t.calque === 'ECHOPLAN-MEUBLES-NOMS');
    expect(ecrits.map((t) => t.mot).join(' ').replace(/- /g, '-')).toBe('Lit deux places Lave-linge Coussin');
    for (const t of ecrits) {
      const m = /Lit|places/.test(t.mot) ? meubles[0] : /^(Lave|linge)/.test(t.mot) ? meubles[1] : meubles[3];
      expect(t.x0).toBeGreaterThan((m.transform[12] - m.width / 2) * 1000);
      expect(t.x1).toBeLessThan((m.transform[12] + m.width / 2) * 1000);
      expect([t.mot, ecrits.filter((u) => u !== t && u.x0 < t.x1 && u.x1 > t.x0 && u.y0 < t.y1 && u.y1 > t.y0).map((u) => u.mot)]).toEqual([t.mot, []]);
    }
  });

  it('au DXF, les deux cotes d’un WC ne s’écrivent pas l’une sur l’autre', async () => {
    const { texte } = await envoi(t3(), 'onDxf', false);
    const mots = textesDuDxf(texte);
    const [a, b] = ['1,06 m', '1,16 m'].map((m) => mots.find((t) => t.mot === m)!);
    expect(a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0).toBe(false);
  });
});

/** Chaque feuille : ses mots, leur corps, leur place, leur sens. */
interface Mot { mot: string; corps: number; x: number; y: number; debout: boolean }
const feuilles = (o: Uint8Array): Mot[][] =>
  Buffer.from(o).toString('latin1').split('stream\n').filter((_, i) => i % 2 === 1).map((f) =>
    [...f.matchAll(/BT \/F\d ([\d.]+) Tf [\d. ]+ rg ([-\d.]+) [-\d.]+ [-\d.]+ [-\d.]+ ([-\d.]+) ([-\d.]+) Tm \(((?:[^()\\]|\\.)*)\) Tj/g)].map(
      (m) => ({ corps: +m[1], debout: Math.abs(+m[2]) < 0.5, x: +m[3], y: +m[4], mot: m[5] }),
    ),
  );
const dossier = (p: Partial<Plan> & { walls: WallSeg[] }, opts: object = {}) => {
  const scan = { name: 'Essai', openings: [], objects: [], fixtures: [], rooms: [], ...p };
  return feuilles(
    pdf.buildScanPdf(
      { ...scan, roomNames: Object.fromEntries((scan.rooms as { id: string; name: string }[]).map((r) => [r.id, r.name])) } as never,
      false,
      { metre: true, elevations: true, toutesElevations: true, showObjects: true, ...opts } as never,
    ),
  );
};
const dit = (f: Mot[]) => f.map((m) => m.mot).join('|');

describe('le dossier PDF', () => {
  it('dit « portes et fenêtres », jamais « menuiseries »', () => {
    const tout = dossier(t3()).map(dit).join('|');
    expect(tout).toContain('Portes et fen');
    expect(tout).not.toMatch(/menuiserie/i);
  });

  it('écrit en entier le nom d’un meuble sur son mur', () => {
    const faces = dossier(t3()).filter((f) => dit(f).includes('vation'));
    expect(faces.length).toBeGreaterThan(5);
    const tout = faces.map(dit).join('|');
    expect(tout).not.toMatch(/\p{L}…|\x85/u);
    expect(tout).toMatch(/R.frig.rateur/);
  });

  it('coupe en deux lignes le nom d’une baie plus étroite que lui', () => {
    const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
      id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25,
    });
    const f = (id: string, x: number): WallSeg => ({
      ...mur(id, x, 0, x + 0.65, 0), type: 'window', height: 1.2, yCenter: 1.5, modele: 'un', parentId: 'n',
    } as never);
    const ouvertures = [f('a', 1), f('b', 1.7)];
    const nom = typeDeMenuiserie(ouvertures[0], 0);
    expect(nom.length).toBeGreaterThan(12);
    const walls = [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('o', 0, 3, 0, 0)];
    const face = dossier({ walls, openings: ouvertures, rooms: [{ id: 'r', name: 'Salon', wallIds: ['n', 'e', 's', 'o'] }] as never })
      .find((p) => dit(p).includes('vation') && p.some((m) => m.corps === 7 && /^Fen/.test(m.mot)))!;
    expect(face.filter((m) => m.corps === 7 && /^Fen/.test(m.mot)).every((m) => m.mot.length < nom.length)).toBe(true);
  });

  it('pose le nom du WC entre ses murs, même quand sa lampe prend le milieu', () => {
    const p = t3();
    const plan = dossier(p, { elevations: false, ceiling: p.ceiling, measures2D: true }).find((f) => f.some((m) => m.mot === 'WC') && dit(f).includes('1,16'))!;
    const nom = plan.find((m) => m.mot === 'WC')!;
    // Debout entre la cuvette et la cloison : couché, il passait sur les deux murs.
    expect({ debout: nom.debout, petit: nom.corps < 8 }).toEqual({ debout: true, petit: true });
  });
});

describe('les cotes sous le nom d’une pièce', () => {
  it('se taisent pour un séjour en L, comme au métré, et restent à un rectangle', () => {
    act(() => etat().ouvrirLogement('studio'));
    const tout = dossier({ ...etat() } as never, { elevations: false }).map(dit).join('|');
    expect(tout).toContain('forme libre');
    expect(tout).not.toContain('6,10 × 5,00');
    expect(dossier(t3(), { elevations: false }).map(dit).join('|')).toContain('4,73 × 2,93 m');
  });
});

describe('une porte qui glisse', () => {
  const choisir = (premier: string, puis: string) => {
    act(() => etat().ouvrirLogement('t3'));
    const id = etat().openings.find((o) => o.type === 'door')!.id;
    act(() => void etat().choisirLaPorte(id, premier as never));
    act(() => void etat().choisirLaPorte(id, puis as never));
    return etat().openings.find((o) => o.id === id)!;
  };
  it.each([
    ['galandage', 'Porte à galandage'],
    ['coulissante', 'Porte coulissante'],
  ])('%s après « double », sur 83 cm : pas de second vantail', (cle, nom) => {
    const o = choisir('double', cle);
    const largeur = Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z);
    expect(largeur).toBeLessThan(1);
    expect([nomDuModele(o), typeDeMenuiserie(o), nomSurLeMur(o, 0)]).toEqual([nom, nom, nom]);
  });
  it('mais la double garde le sien', () => {
    expect(typeDeMenuiserie(choisir('galandage', 'double'))).toBe('Porte double');
  });
  it('un passage a le même nom sur son mur et au tableau', () => {
    const o = { id: 'p', type: 'opening', a: { x: 0, z: 0 }, b: { x: 1, z: 0 }, height: 2.1, yCenter: 1.05 } as WallSeg;
    expect(nomSurLeMur(o, 0)).toBe(typeDeMenuiserie(o));
  });
});

describe('deux niveaux aux mêmes noms de pièces', () => {
  it('chaque circuit dit l’étage de la pièce, sans emprunter le nom d’une autre', async () => {
    const plan = surDeuxNiveaux(t3());
    const { liste } = await envoi(plan, 'onMaterial', true);
    const pieces = new Set(liste.circuits.flatMap((c) => c.rooms));
    expect(pieces).toContain('Chambre (RDC)');
    expect(pieces).toContain('Chambre (R+1)');
    expect(pieces).toContain('Chambre 2 (R+1)');
    expect([...pieces].filter((n) => !/\((RDC|R\+1)\)$/.test(n))).toEqual([]);
  });
  it('à la liste du matériel, ni nom de circuit coupé, ni deux constats jumeaux', async () => {
    const { liste, mots } = await envoi(surDeuxNiveaux(t3()), 'onMaterial', true);
    expect(mots.filter((m) => /\x85|…/.test(m))).toEqual([]);
    const constats = liste.issues.map((i) => i.message);
    expect(constats.filter((m) => /quipotentielle/.test(m))).toHaveLength(2);
    expect(new Set(constats).size).toBe(constats.length);
  });
  it('un seul niveau garde ses noms nus', async () => {
    const { liste } = await envoi(t3(), 'onMaterial', true);
    expect(liste.circuits.flatMap((c) => c.rooms).filter((n) => /\(/.test(n))).toEqual([]);
  });
  it('et le tableur dit de quel niveau il parle', async () => {
    const { texte } = await envoi(surDeuxNiveaux(t3()), 'onCsv', false);
    expect(texte.split('\r\n')[0]).toContain('Rez-de-chaussée');
  });
});
