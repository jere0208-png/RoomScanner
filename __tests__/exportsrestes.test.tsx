/**
 * CE QUI MANQUAIT ENCORE AUX EXPORTS — suite de `exportsvus` :
 *
 *   — le schéma unifilaire s'arrêtait sur « 20 départs de plus », et taisait
 *     un différentiel sans départ ;
 *   — un étage sans tableau n'avait pas son plan des gaines ;
 *   — un petit logement avait deux feuilles presque vides, métré et menuiseries ;
 *   — deux murs de face sur une feuille n'avaient pas de légende ;
 *   — au DXF, une pièce étroite croisait ses cotes et son nom ;
 *   — trente pièces tenaient sur une seule A4, au 1:125 ;
 *   — la page de garde répétait la marque et son slogan sur une petite vue.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { resumeDuDossier } from '../src/components/ApercuDuDossier';
import { buildDxf } from '../src/export/dxf';
import { buildScanPdf, sommaireDuDossier } from '../src/export/pdf';
import type { WallSeg } from '../src/geometry/floorplan';

const mur = (id: string, ax: number, az: number, bx: number, bz: number, o: Partial<WallSeg> = {}): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, ...o,
});
/** `n` pièces sur `cols` colonnes, 3 × 3 m, cloisons partagées. */
const grille = (n: number, cols: number) => {
  const walls = new Map<string, WallSeg>();
  const rooms = Array.from({ length: n }, (_, i) => {
    const [c, l] = [i % cols, Math.floor(i / cols)];
    const [x, z] = [c * 3, l * 3];
    const ids = [`h${c}-${l}`, `v${c + 1}-${l}`, `h${c}-${l + 1}`, `v${c}-${l}`];
    walls.set(ids[0], mur(ids[0], x, z, x + 3, z));
    walls.set(ids[1], mur(ids[1], x + 3, z, x + 3, z + 3));
    walls.set(ids[2], mur(ids[2], x, z + 3, x + 3, z + 3));
    walls.set(ids[3], mur(ids[3], x, z, x, z + 3));
    return { id: `r${i}`, name: `Chambre ${i + 1}`, wallIds: ids };
  });
  return { walls: [...walls.values()], rooms, roomNames: Object.fromEntries(rooms.map((r) => [r.id, r.name])) };
};

/** Chaque feuille : ses mots, leur corps et leur place. */
interface Mot { mot: string; corps: number; x: number; y: number }
const feuilles = (o: Uint8Array): Mot[][] =>
  Buffer.from(o)
    .toString('latin1')
    .split('stream\n')
    .filter((_, i) => i % 2 === 1)
    .map((f) =>
      [...f.matchAll(/BT \/F\d ([\d.]+) Tf [\d. ]+ rg ([-\d.]+) [-\d.]+ [-\d.]+ [-\d.]+ ([-\d.]+) ([-\d.]+) Tm \(((?:[^()\\]|\\.)*)\) Tj/g)].map(
        (m) => ({ corps: +m[1], x: +m[3], y: +m[4], mot: m[5] }),
      ),
    );
const dit = (f: Mot[]) => f.map((m) => m.mot).join('|');

describe('le schéma unifilaire', () => {
  const rows = Array.from({ length: 30 }, (_, k) => ({
    mark: `C${k + 1}`, label: `Circuit ${k + 1}`, breaker: 16, section: 2.5, wires: 3, points: '2 points', circuitId: `c${k}`, conduit: 20,
    under: k < 14 ? 'ID1' : 'ID2',
  }));
  const differentials = [1, 2, 3].map((n) => ({ id: `d${n}`, label: `Diff ${n}`, type: 'AC', rating: 40, circuits: [], repere: `ID${n}` }));
  const scan = { name: 'Essai', openings: [], objects: [], fixtures: [], modeElec: true, ...grille(2, 2) };
  const opts = { metre: false, schemas: { rows, differentials, multi: [], marks: new Map() } };
  const pages = feuilles(buildScanPdf(scan as never, false, opts as never)).filter((f) => dit(f).includes('Schéma unifilaire'));

  it('porte tous ses départs, une seule fois, quitte à prendre une feuille de plus', () => {
    expect(pages.length).toBeGreaterThan(1);
    const mots = pages.flat().map((m) => m.mot);
    for (const r of rows) expect(mots.filter((m) => m === r.label)).toHaveLength(1);
    expect(mots.join('|')).not.toContain('de plus');
    // Rien sous le pied de la feuille : la dernière ligne reste au-dessus du cartouche.
    for (const f of pages) for (const m of f) if (/^Circuit/.test(m.mot)) expect(m.y).toBeGreaterThan(100);
  });
  it('nomme un différentiel sans départ', () => {
    const mots = pages.flat().map((m) => m.mot);
    expect(mots).toContain('ID3');
    expect(mots.join('|')).toContain('aucun départ');
  });
  it('et l’aperçu n’annonce toujours qu’un schéma', () => {
    const s = sommaireDuDossier(scan as never, false, opts as never);
    expect(s.filter((f) => f.genre === 'unifilaire')).toHaveLength(pages.length);
    expect(resumeDuDossier(s)).toBe('Plan, schéma');
  });
});

describe('les gaines d’une maison', () => {
  const bas = grille(2, 2);
  const haut = grille(1, 1);
  const monte = haut.walls.map((w) => ({ ...w, id: `e-${w.id}`, yCenter: 3.95 }));
  const etage = { walls: monte, rooms: [{ id: 'e', name: 'Mezzanine', wallIds: monte.map((w) => w.id) }], roomNames: { e: 'Mezzanine' } };
  const pose = { kind: 'plafond' as const, niveau: 2.5, depuis: 1.3, jusqua: 0.25 };
  const prise = (id: string, wallId: string, kind = 'prise') => ({ id, kind, wallId, along: 1, height: 0.25, side: 1 });
  const rows = [1, 2].map((k) => ({ mark: `C${k}`, label: `Circuit ${k}`, breaker: 16, section: 2.5, wires: 3, points: '1 point', circuitId: `c${k}`, conduit: 20, under: 'ID1' }));
  const route = (id: string) => ({ id, path: [{ x: 0.4, z: 0.4 }, { x: 2, z: 2 }], pose });
  const niveau = (g: object, fixtures: object[], id: string) => ({ openings: [], objects: [], ...g, fixtures, routes: [route(id)] });
  const scan = { name: 'Essai', openings: [], objects: [], modeElec: true, ...bas, fixtures: [prise('t', 'h0-0', 'tableau'), prise('p', 'h0-0')] };
  const opts = {
    metre: false,
    schemas: {
      rows, differentials: [{ id: 'd', label: 'Diff', type: 'AC', rating: 40, circuits: [] }], multi: [],
      marks: new Map([['p', 'C1'], ['q', 'C2']]),
      maison: { nom: 'Essai', fixtures: [], ceiling: [], roomNames: {}, deviceNames: new Map() },
    },
    niveaux: [
      { nom: 'Rez-de-chaussée', courant: true, scan: niveau(bas, scan.fixtures, 'p') },
      { nom: '1er étage', scan: niveau(etage, [prise('q', monte[0].id)], 'q') },
    ],
  };
  it('chaque niveau a la sienne, avec ses seuls circuits ; le schéma reste unique', () => {
    const s = sommaireDuDossier(scan as never, false, opts as never).map((f) => f.titre);
    expect(s.filter((t) => t.startsWith('Plan des gaines'))).toEqual(['Plan des gaines — Rez-de-chaussée', 'Plan des gaines — 1er étage']);
    expect(s.filter((t) => t.startsWith('Schéma'))).toHaveLength(1);
    const p = feuilles(buildScanPdf(scan as never, false, opts as never)).map(dit).filter((t) => t.includes('Plan des gaines \x97'));
    expect(p[1]).toContain('Gaine du circuit C2');
    expect(p[1]).not.toContain('Gaine du circuit C1');
    // D'où viennent les gaines, là où le tableau n'est pas ; et là seulement.
    expect(p[1]).toContain('Arrivée du tableau');
    expect(p[1].replace(/\|/g, ' ')).toContain('Rez-de-chaussée');
    expect(p[0]).not.toContain('Arrivée du tableau');
  });
});

/** Une baie dans le mur `mur`, à `le` mètres de son début. */
const baie = (id: string, w: WallSeg, type: 'door' | 'window' = 'window'): WallSeg => {
  const u = { x: Math.sign(w.b.x - w.a.x), z: Math.sign(w.b.z - w.a.z) };
  const a = { x: w.a.x + u.x, z: w.a.z + u.z };
  return { id, type, wallId: w.id, a, b: { x: a.x + u.x * 0.9, z: a.z + u.z * 0.9 }, height: 1.2, yCenter: 1.5 } as never;
};

describe('le métré et les menuiseries', () => {
  const dossier = (n: number, cols: number) => {
    const g = grille(n, cols);
    const openings = g.walls.filter((w) => w.id.startsWith('h')).slice(0, n).map((w, i) => baie(`b${i}`, w));
    return { name: 'Essai', objects: [], openings, ...g };
  };
  it('partagent une feuille quand le logement est petit', () => {
    const scan = dossier(4, 2);
    const s = sommaireDuDossier(scan as never, false, { metre: true });
    expect(s.map((f) => f.titre)).toEqual(['Plan coté', 'Métré, portes et fenêtres']);
    expect(resumeDuDossier(s)).toBe('Plan, métré, portes et fenêtres');
    const f = feuilles(buildScanPdf(scan as never, false, { metre: true }))[1];
    for (const mot of ['Total', 'Portes et fenêtres', 'F1', 'F4', 'Chambre 4']) expect(f.map((m) => m.mot)).toContain(mot);
    // Rien dans le cartouche, qui monte à 96 pt.
    expect(Math.min(...f.filter((m) => /^F\d$|tableau/.test(m.mot)).map((m) => m.y))).toBeGreaterThan(100);
  });
  it('et gardent la leur quand il est grand', () => {
    const s = sommaireDuDossier(dossier(16, 4) as never, false, { metre: true });
    expect(s.map((f) => f.titre)).toEqual(['Plan coté', 'Métré', 'Portes et fenêtres']);
  });
});

describe('deux murs de face sur une feuille', () => {
  it('ont une légende commune, sans doublon, au-dessus du cartouche', () => {
    const g = grille(1, 1);
    const f = (id: string, wallId: string, kind: string) => ({ id, kind, wallId, along: 1.5, height: 0.3, side: 1 });
    const scan = {
      name: 'Essai', openings: [], objects: [], modeElec: true, ...g,
      fixtures: ['h0-0', 'v1-0', 'h0-1', 'v0-0'].flatMap((w, i) => [f(`p${i}`, w, 'prise'), f(`q${i}`, w, 'rj45')].map((x, k) => ({ ...x, along: 1 + k }))),
    };
    const deux = feuilles(buildScanPdf(scan as never, false, { metre: false, elevations: true } as never)).filter(
      (p) => p.filter((m) => m.corps === 13 && m.mot.startsWith('\xc9l\xe9vation')).length === 2 || dit(p).includes('SUR CES DEUX FACES'),
    );
    expect(deux.length).toBeGreaterThan(0);
    for (const p of deux) {
      const titre = p.filter((m) => m.mot === 'SUR CES DEUX FACES');
      expect(titre).toHaveLength(1);
      const lignes = p.filter((m) => m.y < titre[0].y && m.y > 96 && m.x > 60);
      const noms = lignes.map((m) => m.mot);
      expect(noms.length).toBeGreaterThan(1);
      expect(new Set(noms).size).toBe(noms.length);
    }
  });
});

describe('le DXF d’une pièce étroite', () => {
  it.each([
    ['Salle de bains', 1.7, 3],
    ['Couloir', 1.2, 4],
    ['WC', 1.3, 1.7],
    ['Bureau', 2.6, 1.8],
  ])('%s : ni le nom ni les chiffres ne passent sur une cote', (name, l, h) => {
    const o = { epaisseur: 0.1, auNu: true };
    const walls = [mur('n', 0, 0, l, 0, o), mur('e', l, 0, l, h, o), mur('s', l, h, 0, h, o), mur('o', 0, h, 0, 0, o)];
    const lu = buildDxf({ walls, openings: [], rooms: [{ id: 'r', name, wallIds: ['n', 'e', 's', 'o'] }], fixtures: [], ceiling: [{ id: 'l', kind: 'dcl', at: { x: l / 2, z: h / 2 } }] } as never).split('\n');
    const ent: Record<string, string>[] = [];
    for (let i = 0; i + 1 < lu.length; i += 2) {
      if (lu[i].trim() === '0') ent.push({ type: lu[i + 1].trim() });
      else if (ent.length > 0) ent[ent.length - 1][lu[i].trim()] ??= lu[i + 1].trim();
    }
    // Un texte tel qu'un logiciel l'écrit : six dixièmes de sa hauteur par lettre.
    // (Le nom du plafonnier, plus long que la pièce, n'est pas en cause ici.)
    const textes = ent.filter((e) => e.type === 'TEXT' && !e['1'].startsWith('Point')).map((e) => {
      const [x, y, ht, r] = [+e['11'], +e['21'], +e['40'], (+e['50'] * Math.PI) / 180];
      const demi = (e['1'].length * ht * 0.6) / 2;
      const xs = [-demi, demi].flatMap((s) => [0, ht].map((k) => x + Math.cos(r) * s - Math.sin(r) * k));
      const ys = [-demi, demi].flatMap((s) => [0, ht].map((k) => y + Math.sin(r) * s + Math.cos(r) * k));
      return { mot: e['1'], x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    });
    // Les traits de cote, pas leurs tirets ni leurs attaches.
    const traits = ent
      .filter((e) => e.type === 'LINE' && e['8'] === 'ECHOPLAN-COTES')
      .map((e) => ({
        mot: 'trait',
        x0: Math.min(+e['10'], +e['11']), x1: Math.max(+e['10'], +e['11']), y0: Math.min(+e['20'], +e['21']), y1: Math.max(+e['20'], +e['21']),
      }))
      .filter((t) => Math.hypot(t.x1 - t.x0, t.y1 - t.y0) > 700);
    expect(textes).toHaveLength(6);
    expect(traits).toHaveLength(4);
    const chocs = textes.flatMap((a, i) =>
      [...textes.slice(i + 1), ...traits].filter((b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0).map((b) => `${a.mot} / ${b.mot}`),
    );
    expect(chocs).toEqual([]);
  });
});

describe('un grand plan', () => {
  const scan = { name: 'Essai', openings: [], objects: [], ...grille(30, 6) };
  const s = sommaireDuDossier(scan as never, false, { metre: false });
  const p = feuilles(buildScanPdf(scan as never, false, { metre: false })).map((f) => f.map((m) => m.mot));
  it('se coupe en zones à une échelle qui se lit, annoncées par l’ensemble', () => {
    // 18 × 15 m : l'ensemble, et quatre zones ou plus.
    expect(s[0].titre).toBe('Plan coté');
    expect(s.slice(1).map((f) => f.titre)).toEqual(['A', 'B', 'C', 'D', 'E', 'F'].slice(0, s.length - 1).map((l) => `Plan coté, zone ${l}`));
    expect(s.length).toBeGreaterThan(3);
    for (const zone of p.slice(1)) expect(zone.find((m) => /^1:\d+$/.test(m))).toMatch(/^1:(50|75)$/);
    for (const l of ['A', 'B', 'C', 'D']) expect(p[0]).toContain(l);
  });
  it('et chaque pièce est nommée sur la feuille de sa zone', () => {
    const zones = p.slice(1).flat();
    for (let i = 1; i <= 30; i++) expect(zones.some((m) => m === `Chambre ${i}`)).toBe(true);
  });
  it('les gaines suivent la même coupe, chacune sur la feuille où elle arrive, et leur tirage à part', () => {
    const pose = { kind: 'plafond' as const, niveau: 2.5, depuis: 1.3, jusqua: 0.25 };
    const vers = (id: string, x: number, z: number) => ({ id, path: [{ x: 7, z: 9 }, { x, z }], pose });
    const rows = [1, 2].map((k) => ({ mark: `C${k}`, label: `Circuit ${k}`, breaker: 16, section: 2.5, wires: 3, points: '', circuitId: `c${k}`, conduit: 20 }));
    const avec = { ...scan, modeElec: true, fixtures: [], routes: [vers('p', 1, 1), vers('q', 17, 14)] };
    const o = { metre: false, schemas: { rows, differentials: [], multi: [], marks: new Map([['p', 'C1'], ['q', 'C2']]) } };
    const g = sommaireDuDossier(avec as never, false, o as never).filter((f) => f.genre === 'gaines').map((f) => f.titre);
    expect(g[0]).toBe('Plan des gaines, zone A');
    expect(g[g.length - 1]).toBe('Tirage des gaines');
    const pages = feuilles(buildScanPdf(avec as never, false, o as never)).map(dit);
    const zone = (l: string) => pages.find((t) => t.startsWith(`Plan des gaines, zone ${l}`) || t.includes(`|Plan des gaines, zone ${l}|`))!;
    expect(zone('A')).toContain('Gaine du circuit C1');
    expect(zone('A')).not.toContain('Gaine du circuit C2');
  });
  it('un logement courant garde son plan sur une feuille', () => {
    const t3 = { name: 'Essai', openings: [], objects: [], ...grille(9, 3) };
    expect(sommaireDuDossier(t3 as never, false, { metre: false }).map((f) => f.titre)).toEqual(['Plan coté']);
  });
});

describe('la page de garde', () => {
  const scan = { name: 'Appartement', address: '8 rue Pasteur, Lyon', openings: [], objects: [], ...grille(4, 2) };
  const flux = (o: object) =>
    Buffer.from(buildScanPdf(scan as never, true, { garde: true, metre: true, ...o } as never)).toString('latin1').split('stream\n')[1];
  it('dit le logement sans slogan, la marque une seule fois', () => {
    const page = flux({});
    expect(page).not.toContain('Scan 3D');
    expect(page.split('(EchoPlan) Tj')).toHaveLength(2);
    for (const mot of ['(Appartement) Tj', '(8 rue Pasteur, Lyon) Tj', 'SURFACE AU SOL', 'Contenu du dossier']) expect(page).toContain(mot);
  });
  it('et donne à la vue la place que la liste ne prend pas', () => {
    const [, , , , haut] = /([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) re W n/.exec(flux({}))!.map(Number);
    expect(haut).toBeGreaterThan(330);
  });
});
