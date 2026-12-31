/**
 * LES EXPORTS, VUS PAR CELUI QUI LES REÇOIT — quatre logements ouverts page
 * par page (l'exemple, un studio, une maison à étage, trente pièces). Un banc
 * par défaut relevé :
 *
 *   — la page de garde à trente pièces : noms et surfaces l'un sur l'autre ;
 *   — le cartouche : un titre sur deux lignes collé à « FEUILLE », coupé
 *     entre la pièce et son numéro ;
 *   — la légende : une cote d'appareil annoncée sur un plan qui n'en porte pas ;
 *   — « 0 passage libre » ;
 *   — les gaines à trente circuits : un plan minuscule, un tableau coupé ;
 *   — les élévations : un sigle écrit sur le symbole voisin ;
 *   — la liste du matériel : la mention finale seule sur sa feuille ;
 *   — le DXF : des noms d'appareils superposés ;
 *   — sans le mode Électricité, l'appareillage partait au DXF et en 3D ;
 *   — l'image d'une maison portait l'autre étage en gris.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan } from 'react-native-room-scan';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { resumeDuDossier } from '../src/components/ApercuDuDossier';
import { buildDxf } from '../src/export/dxf';
import { buildMaterialPdf, buildScanPdf, sommaireDuDossier } from '../src/export/pdf';
import type { Fixture } from '../src/geometry/electrical';
import type { WallSeg } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

const mur = (id: string, ax: number, az: number, bx: number, bz: number, o: Partial<WallSeg> = {}): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, ...o,
});
/** `n` pièces sur `cols` colonnes, 3 × 3 m, cloisons partagées. */
const grille = (n: number, cols: number) => {
  const walls = new Map<string, WallSeg>();
  const rooms = Array.from({ length: n }, (_, i) => {
    const [c, l] = [i % cols, Math.floor(i / cols)];
    const x = c * 3;
    const z = l * 3;
    const ids = [`h${c}-${l}`, `v${c + 1}-${l}`, `h${c}-${l + 1}`, `v${c}-${l}`];
    walls.set(ids[0], mur(ids[0], x, z, x + 3, z));
    walls.set(ids[1], mur(ids[1], x + 3, z, x + 3, z + 3));
    walls.set(ids[2], mur(ids[2], x, z + 3, x + 3, z + 3));
    walls.set(ids[3], mur(ids[3], x, z, x, z + 3));
    return { id: `r${i}`, name: `Chambre ${i + 1}`, wallIds: ids };
  });
  return { walls: [...walls.values()], rooms, roomNames: Object.fromEntries(rooms.map((r) => [r.id, r.name])) };
};

const latin1 = (o: Uint8Array) => Buffer.from(o).toString('latin1');
/** Chaque feuille : ses mots, leur corps et leur place. */
interface Mot { mot: string; corps: number; x: number; y: number }
const feuilles = (o: Uint8Array): Mot[][] =>
  latin1(o)
    .split('stream\n')
    .filter((_, i) => i % 2 === 1)
    .map((f) =>
      [...f.matchAll(/BT \/F\d ([\d.]+) Tf [\d. ]+ rg ([-\d.]+) [-\d.]+ [-\d.]+ [-\d.]+ ([-\d.]+) ([-\d.]+) Tm \(((?:[^()\\]|\\.)*)\) Tj/g)].map(
        (m) => ({ corps: +m[1], x: +m[3], y: +m[4], mot: m[5] }),
      ),
    );
const pdf = (scan: object, opts: object = {}, vues = false) =>
  feuilles(buildScanPdf({ name: 'Essai', openings: [], objects: [], fixtures: [], ...scan } as never, vues, { metre: false, ...opts } as never));
const feuilleDe = (p: Mot[][], mot: string) => p.find((f) => f.some((m) => m.mot.includes(mot)))!;

describe('la page de garde', () => {
  it.each([12, 30])('%i pièces : aucune étiquette sur une autre', (n) => {
    const garde = pdf({ ...grille(n, 6), particulier: true }, { garde: true }, true)[0];
    // Les étiquettes de la vue : un nom, une surface, à gauche ou à droite.
    const etiquettes = garde.filter((m) => /^Chambre \d+$|^\d+,\d\d m\xb2$/.test(m.mot) && m.corps < 10);
    expect(etiquettes.length).toBeGreaterThan(12);
    const larg = (m: Mot) => m.mot.length * m.corps * 0.45;
    for (const a of etiquettes) {
      for (const b of etiquettes) {
        if (a === b || a.x >= b.x + larg(b) || b.x >= a.x + larg(a)) continue;
        expect(Math.abs(a.y - b.y)).toBeGreaterThanOrEqual(Math.min(a.corps, b.corps) * 0.95);
      }
    }
  });
});

describe('le cartouche', () => {
  const lignes = (titre: string) => {
    const g = grille(2, 2);
    const p = pdf({ ...g, niveau: titre }, {});
    return p[0];
  };
  it('un titre sur deux lignes ne touche pas « FEUILLE », ni « DOCUMENT »', () => {
    const f = lignes('Rez-de-chaussée');
    const doc = f.find((m) => m.mot === 'DOCUMENT')!;
    const feuille = f.find((m) => m.mot === 'FEUILLE')!;
    const titre = f.filter((m) => m.x === doc.x && m.y < doc.y && m.y > feuille.y);
    expect(titre).toHaveLength(2);
    for (const m of titre) {
      // Le corps monte de 0,72, descend de 0,2 : un point et demi de blanc au moins.
      expect(m.y - 0.2 * m.corps - (feuille.y + 0.72 * feuille.corps)).toBeGreaterThan(1.5);
      expect(doc.y - 0.2 * doc.corps - (m.y + 0.72 * m.corps)).toBeGreaterThan(1.2);
    }
  });
});

describe('ce que la feuille annonce est sur la feuille', () => {
  const g = grille(2, 2);
  const prise: Fixture[] = [{ id: 'p', kind: 'prise', wallId: 'h0-0', along: 1, height: 0.25, side: 1 }];
  const plan = (o: object) => pdf({ ...g, fixtures: prise, modeElec: true, ...o })[0].map((m) => m.mot).join('|');
  it('la cote d’appareil n’est en légende que si le plafond se cote', () => {
    expect(plan({})).not.toContain('Cote d\x92appareil');
    const lampe = [{ id: 'c', kind: 'dcl', at: { x: 1.5, z: 1.5 } }];
    const avec = feuilles(
      buildScanPdf({ name: 'Essai', openings: [], objects: [], fixtures: prise, modeElec: true, ...g } as never, false, { metre: false, ceiling: lampe } as never),
    )[0];
    expect(avec.map((m) => m.mot).join('|')).toContain('Cote d\x92appareil');
  });

  it('le carnet ne compte pas ce qu’il n’y a pas', () => {
    const porte = { ...mur('p1', 1, 0, 1.83, 0, { height: 2.04, yCenter: 1.02 }), type: 'door' as const };
    const mots = pdf({ ...g, openings: [porte] }, { metre: true }).flat().map((m) => m.mot).join('|');
    expect(mots).toContain('1 porte. Cotes de tableau');
    expect(mots).not.toMatch(/\b0 (porte|fen|passage)/);
  });
});

describe('les gaines de trente circuits', () => {
  const g = grille(2, 2);
  const rows = Array.from({ length: 30 }, (_, k) => ({ mark: `C${k + 1}`, label: `Circuit ${k + 1}`, breaker: 16, section: 2.5, wires: 3, points: '2 points', circuitId: `c${k}`, conduit: 20 }));
  const scan = { name: 'Essai', openings: [], objects: [], fixtures: [], modeElec: true, routes: [{ id: 'x', path: [{ x: 0.5, z: 0.5 }, { x: 2, z: 0.5 }] }], ...g };
  const opts = { metre: false, gaines: true, schemas: { rows, differentials: [], multi: [], marks: new Map([['x', 'C1']]) } };
  it('le tableau a sa feuille, entier ; le plan reprend la sienne', () => {
    const p = feuilles(buildScanPdf(scan as never, false, opts as never));
    const tirage = feuilleDe(p, 'Tirage par circuit').map((m) => m.mot);
    for (const r of rows) expect(tirage).toContain(r.label);
    const plan = feuilleDe(p, 'Plan des gaines');
    expect(plan.some((m) => m.mot === 'Tirage par circuit')).toBe(false);
    const echelle = (f: Mot[]) => Number(f.map((m) => /^1:(\d+)$/.exec(m.mot)?.[1]).find(Boolean));
    expect(echelle(plan)).toBeLessThanOrEqual(50);
  });
  it('sa légende tient dans la feuille, murs qualifiés ou non', () => {
    const walls = g.walls.map((w, i) => ({ ...w, nature: i % 2 ? ('porteur' as const) : ('cloison' as const) }));
    const plan = feuilleDe(feuilles(buildScanPdf({ ...scan, walls } as never, false, opts as never)), 'Plan des gaines');
    for (const r of rows) expect(plan.some((m) => m.mot === r.mark && m.corps === 7 && m.x < 540)).toBe(true);
  });
  it('et ce n’est toujours qu’un plan des gaines', () => {
    const dit = resumeDuDossier(sommaireDuDossier(scan as never, false, opts as never));
    expect(dit).toContain('plan des gaines');
    expect(dit).not.toContain('plans des gaines');
  });
});

describe('une élévation', () => {
  it('le sigle d’une prise réseau ne s’écrit pas sur la prise d’à côté', () => {
    const g = grille(1, 1);
    const f = (id: string, kind: Fixture['kind'], along: number): Fixture => ({ id, kind, wallId: 'h0-0', along, height: 0.25, side: 1 });
    const tableau: Fixture = { id: 't', kind: 'tableau', wallId: 'v0-0', along: 1.5, height: 1.35, side: 1 };
    const sigleEt = (autres: Fixture[]) => {
      const p = pdf({ ...g, fixtures: [tableau, f('rj', 'rj45', 1.5), ...autres], modeElec: true }, { elevations: true });
      const face = p.find((x) => x.some((m) => /l\xe9vation \x97 Mur/.test(m.mot)) && x.some((m) => m.corps === 6.5 && m.mot === 'RJ'))!;
      const sigle = face.find((m) => m.corps === 6.5 && m.mot === 'RJ')!;
      // La pastille « 25 » de la colonne de gauche est à la hauteur des appareils.
      const rang = face.filter((m) => m.mot === '25' && m.corps === 7).sort((u, v) => u.x - v.x)[0];
      return Math.abs(sigle.y - rang.y);
    };
    // Seule : à côté de son symbole. Entre deux prises : au-dessus ou dessous.
    expect(sigleEt([])).toBeLessThan(2);
    expect(sigleEt([f('p1', 'prise', 1.35), f('p2', 'prise', 1.65)])).toBeGreaterThan(8);
  });
});

describe('la liste du matériel', () => {
  const circuit = (i: number) => ({ id: `c${i}`, label: `Circuit ${i}`, nature: 'prises', points: 2, section: 2.5, breaker: 20, rooms: ['Séjour'], fixtureIds: [] });
  const constats = Array.from({ length: 3 }, (_, i) => ({ id: `i${i}`, severity: 'conseil', message: `Constat ${i}`, regle: `Règle ${i} : ${'un mot de la norme '.repeat(9)}`.trim() }));
  it('ne coupe aucun constat, et sa mention ne part jamais seule', () => {
    // Autant de lignes au-dessus qu'il faut pour que la fin tombe à tous les niveaux.
    for (let n = 1; n <= 45; n++) {
      const rows = Array.from({ length: n }, (_, k) => ({ label: `Appareil ${k}`, quantity: 1 }));
      const p = feuilles(
        buildMaterialPdf('Essai', { rooms: [{ room: 'Séjour', use: '', area: 20, rows }], circuits: [circuit(1)], differentials: [], board: [], issues: constats } as never),
      );
      const derniere = p[p.length - 1];
      const mots = derniere.map((m) => m.mot);
      expect(mots.some((m) => m.startsWith('Document \xe9tabli'))).toBe(true);
      // Trois constats courts : la section entière, pas son seul dernier constat.
      expect(mots).toEqual(expect.arrayContaining(['Conformit\xe9', 'Constat 0', 'Constat 2']));
      for (const c of [0, 1, 2]) {
        const f = p.find((x) => x.some((m) => m.mot === `Constat ${c}`))!;
        // Sa règle tient sur la même feuille : trois lignes, sous lui.
        const y = f.find((m) => m.mot === `Constat ${c}`)!.y;
        expect(f.filter((m) => m.corps === 8.5 && m.y < y && m.y > y - 40).length).toBeGreaterThanOrEqual(2);
      }
    }
  });
  it('la réserve d’une rangée s’écrit sous son cadre', () => {
    const o = buildMaterialPdf('Essai', {
      rooms: [], circuits: [circuit(1)], board: [], issues: [],
      differentials: [{ rating: 40, type: 'A', circuits: ['Circuit 1'], circuitIds: ['c1'] }],
    } as never);
    const f = feuilleDe(feuilles(o), 'de r\xe9serve');
    const reserve = f.find((m) => m.mot.includes('de r\xe9serve'))!;
    // Le numéro d'un module est cinq points au-dessus de son pied ; le cadre, quatre en dessous.
    const numero = f.find((m) => m.mot === '1' && m.corps === 7.5)!;
    const cadre = numero.y - 5 - 4;
    expect(cadre - (reserve.y + 0.72 * reserve.corps)).toBeGreaterThan(1.5);
  });
});

/* --------------------------------------------------------------- le DXF */
interface Texte { mot: string; h: number; x0: number; x1: number; y0: number; y1: number }
const textesDuDxf = (dxf: string): Texte[] => {
  const l = dxf.split('\n');
  const ents: Record<string, string>[] = [];
  for (let i = 0; i + 1 < l.length; i += 2) {
    if (l[i] === '0') ents.push({ type: l[i + 1] });
    else if (ents.length) ents[ents.length - 1][l[i]] ??= l[i + 1];
  }
  return ents
    .filter((e) => e.type === 'TEXT')
    .map((e) => {
      const h = +e['40'];
      const large = e['1'].length * h * 0.7;
      const cale = +(e['72'] ?? 0);
      const x = +(cale ? e['11'] : e['10']);
      const y = +(cale ? e['21'] : e['20']);
      const a = (+(e['50'] ?? 0) * Math.PI) / 180;
      const [de, fin] = cale === 1 ? [-large / 2, large / 2] : cale === 2 ? [-large, 0] : [0, large];
      const coins = [de, fin].flatMap((s) => [0, h].map((k) => [x + Math.cos(a) * s - Math.sin(a) * k, y + Math.sin(a) * s + Math.cos(a) * k]));
      const xs = coins.map((c) => c[0]);
      const ys = coins.map((c) => c[1]);
      return { mot: e['1'], h, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    });
};
const superposes = (t: Texte[]) =>
  t.flatMap((a, i) => t.slice(i + 1).filter((b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0).map((b) => `${a.mot} / ${b.mot}`));

describe('le DXF se lit', () => {
  const tournee = (degres: number) => {
    const a = (degres * Math.PI) / 180;
    const q = (p: { x: number; z: number }) => ({ x: p.x * Math.cos(a) - p.z * Math.sin(a), z: p.x * Math.sin(a) + p.z * Math.cos(a) });
    const g = grille(2, 2);
    const poser = (wallId: string, alongs: number[]) =>
      alongs.map((along, k) => ({ id: `${wallId}${k}`, kind: 'prise' as const, wallId, along, side: 1 as const }));
    return {
      walls: g.walls.map((w) => ({ ...w, a: q(w.a), b: q(w.b) })),
      rooms: g.rooms,
      openings: [],
      // Une plaque de trois postes, un refend équipé, une façade de chaque sens.
      fixtures: [...poser('h0-0', [1, 1.071, 1.142]), ...poser('v1-0', [0.8, 1.1]), ...poser('h1-1', [1, 1.3]), ...poser('v0-0', [1, 1.2])],
      ceiling: [{ id: 'c', kind: 'dcl' as const, at: q({ x: 1.5, z: 1.5 }) }],
    };
  };
  it.each([0, 27, 90, 200])('scan tourné de %i° : aucun texte sur un autre', (degres) => {
    const dxf = buildDxf(tournee(degres) as never);
    const t = textesDuDxf(dxf);
    expect(t.length).toBeGreaterThan(14);
    expect(superposes(t)).toEqual([]);
    // Et rien ne sort de l'étendue déclarée : le dessin s'ouvre entier.
    const l = dxf.split('\n');
    const i = l.indexOf('$EXTMIN');
    const j = l.indexOf('$EXTMAX');
    for (const m of t) {
      expect(m.x0).toBeGreaterThanOrEqual(+l[i + 2]);
      expect(m.y0).toBeGreaterThanOrEqual(+l[i + 4]);
      expect(m.x1).toBeLessThanOrEqual(+l[j + 2]);
      expect(m.y1).toBeLessThanOrEqual(+l[j + 4]);
    }
  });
});

it('au DXF, le nom d’un point lumineux ne se pose pas contre le détecteur voisin', () => {
  // Une entrée étroite : les cotes prennent les deux côtés, le nom doit se décaler.
  const walls = [mur('n', 0, 0, 1.8, 0), mur('e', 1.8, 0, 1.8, 2.4), mur('s', 1.8, 2.4, 0, 2.4), mur('o', 0, 2.4, 0, 0)];
  const at = { daaf: { x: 0.9, z: 0.8 }, dcl: { x: 0.9, z: 1.2 } };
  const t = textesDuDxf(
    buildDxf({
      walls, openings: [], fixtures: [], rooms: [{ id: 'r', name: 'Entrée', wallIds: walls.map((w) => w.id) }],
      ceiling: [{ id: 'd', kind: 'daaf', at: at.daaf }, { id: 'l', kind: 'dcl', at: at.dcl }],
    } as never),
  );
  const y = (mot: string) => t.filter((m) => m.mot === mot).map((m) => (m.y0 + m.y1) / 2)[0];
  const nom = y('Point lumineux DCL');
  expect(Math.abs(nom + 1200)).toBeLessThan(Math.abs(nom + 800));
});

/* -------------------------------------------------------------- l'écran */
describe('ce que l’écran envoie', () => {
  let arbre: TestRenderer.ReactTestRenderer | null = null;
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    act(() => arbre?.unmount());
    arbre = null;
    jest.useRealTimers();
  });
  const partis = RoomScan.shareText as unknown as jest.Mock;
  const g = grille(2, 2);
  const monter = (modeElec: boolean, etage = false) => {
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      useUsage.setState({ modeElec });
      useAccountStore.setState({ exportOuvert: () => true } as never);
      useScanStore.setState({
        screen: 'result', scanName: 'Maison',
        walls: [...g.walls, ...(etage ? g.walls.map((w) => ({ ...w, id: `e${w.id}`, yCenter: 4.05, niveau: 1 })) : [])],
        rooms: [
          ...g.rooms.map((r) => ({ ...r, floor: null })),
          ...(etage ? g.rooms.map((r) => ({ ...r, id: `e${r.id}`, wallIds: r.wallIds.map((w) => `e${w}`), floor: null, niveau: 1 })) : []),
        ],
        openings: [], objects: [], photos: [], notes: [], niveauCourant: etage ? 1 : 0,
        fixtures: [
          { id: 't', kind: 'tableau', wallId: 'v0-0', along: 1.5, height: 1.35, side: 1 },
          { id: 'p', kind: 'prise', wallId: 'h0-0', along: 1, height: 0.25, side: 1 },
        ],
        ceiling: [{ id: 'c', kind: 'dcl', at: { x: 1.5, z: 1.5 } }],
      } as never);
      t = TestRenderer.create(<ResultScreen />);
    });
    act(() => {
      for (const n of t.root.findAllByType(View)) {
        if (typeof n.props.onLayout === 'function') n.props.onLayout({ nativeEvent: { layout: { width: 390, height: 520 } } });
      }
    });
    arbre = t;
    return t;
  };
  const envoyer = async (t: TestRenderer.ReactTestRenderer, quoi: 'onDxf' | 'onObj' | 'onImage') => {
    const f = t.root.findAll((n) => typeof n.props?.onDxf === 'function' && typeof n.props?.onDismiss === 'function')[0];
    act(() => {
      f.props[quoi]();
      f.props.onDismiss();
    });
    await act(async () => {
      jest.advanceTimersByTime(700);
      await Promise.resolve();
      await Promise.resolve();
    });
  };

  it.each([true, false])('mode Électricité %s : le DXF et la 3D suivent l’écran', async (elec) => {
    partis.mockClear();
    const t = monter(elec);
    await envoyer(t, 'onDxf');
    expect((partis.mock.calls[0][0] as string).includes('\nCIRCLE\n')).toBe(elec);
    await envoyer(t, 'onObj');
    expect((partis.mock.calls[1][0] as string).includes('g Appareillage')).toBe(elec);
  });

  it('l’image d’un étage ne porte pas l’autre en gris', () => {
    const t = monter(false, true);
    const editeur = () => t.root.findByType(FloorplanEditor).props;
    // À l'écran, il aide à se repérer.
    expect(editeur().filigrane?.length).toBeGreaterThan(0);
    const f = t.root.findAll((n) => typeof n.props?.onImage === 'function' && typeof n.props?.onDismiss === 'function')[0];
    act(() => {
      f.props.onImage();
      f.props.onDismiss();
    });
    expect(editeur().pleinCadre).toBe(true);
    expect(editeur().filigrane ?? []).toHaveLength(0);
  });
});
