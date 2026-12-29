/**
 * DEUX PIÈCES AUX NOMS LONGS NE SE CONFONDENT PAS SUR LE PAPIER.
 *
 * L'app accepte quarante caractères pour un nom de pièce, et la liste d'achats
 * d'une maison y ajoute le niveau. Les colonnes des tableaux, elles, coupaient
 * au bout d'une vingtaine : « Chambre d'amis et… » deux fois de suite au métré,
 * « Rez-de-chaussée · Séjour –… » aux achats. Le nom se réduit maintenant, puis
 * passe sur deux lignes, avant qu'on n'en coupe un signe. À la liste du
 * matériel, c'était l'usage de la pièce qui se collait à son nom.
 */
import { buildMaterialPdf, buildScanPdf, largeurDuTexte } from '../src/export/pdf';
import type { WallSeg } from '../src/geometry/floorplan';
import type { MaterialList } from '../src/geometry/nfc15100';
import { HYPOTHESES, type PieceTravaux } from '../src/geometry/travaux';

const latin1 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return s;
};
interface Mot {
  x: number;
  y: number;
  large: number;
  mot: string;
}
const pagesDe = (pdf: Uint8Array): Mot[][] =>
  latin1(pdf)
    .split('stream\n')
    .filter((_, i) => i % 2 === 1)
    .map((page) =>
      [...page.matchAll(/BT \/(F\d) ([\d.]+) Tf ([^()]*?)([-\d.]+) ([-\d.]+) Tm \(((?:[^()\\]|\\.)*)\) Tj/g)].map((m) => {
        const mot = m[6].replace(/\\([()\\])/g, '$1');
        return { x: +m[4], y: +m[5], mot, large: largeurDuTexte(mot, +m[2], m[1] === 'F2') };
      }),
    );

/**
 * Les lignes d'un tableau : la première colonne (à `x0`), recollée quand elle
 * tient sur deux lignes, et ce qui l'entoure sur sa rangée.
 */
const rangees = (page: Mot[], x0: number) => {
  const noms = page.filter((m) => Math.abs(m.x - x0) < 0.6).sort((a, b) => b.y - a.y);
  const out: { nom: string; bord: number; y: number }[] = [];
  let dernier: { y: number } | null = null;
  for (const m of noms) {
    // Deux lignes d'un même nom se suivent de près, deux rangées non.
    if (dernier && dernier.y - m.y < 10) {
      const r = out[out.length - 1];
      r.nom = `${r.nom} ${m.mot}`;
      r.bord = Math.max(r.bord, m.x + m.large);
    } else out.push({ nom: m.mot, bord: m.x + m.large, y: m.y });
    dernier = m;
  }
  return out;
};
/** L'écart entre un nom et le premier chiffre de sa rangée. */
const ecartADroite = (page: Mot[], r: { bord: number; y: number }, x0: number) =>
  Math.min(...page.filter((m) => m.x > x0 + 1 && Math.abs(m.y - r.y) < 7).map((m) => m.x)) - r.bord;

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id,
  type: 'wall',
  a: { x: ax, z: az },
  b: { x: bx, z: bz },
  height: 2.5,
  yCenter: 1.25,
});
const walls = [
  mur('n1', 0, 0, 4, 0),
  mur('n2', 4, 0, 8, 0),
  mur('e', 8, 0, 8, 4),
  mur('s2', 8, 4, 4, 4),
  mur('s1', 4, 4, 0, 4),
  mur('o', 0, 4, 0, 0),
  mur('r', 4, 0, 4, 4),
];
const rooms = [
  { id: 'r1', wallIds: ['n1', 'r', 's1', 'o'] },
  { id: 'r2', wallIds: ['n2', 'e', 's2', 'r'] },
];
const porte = { ...mur('p', 4, 1, 4, 1.9), type: 'door' } as WallSeg;
const UN = 'Chambre des enfants sur le grand jardin 1';
const DEUX = 'Chambre des enfants sur le grand jardin 2';
const dossier = (opts: object, noms = { r1: UN, r2: DEUX }, ceiling?: unknown[]) =>
  pagesDe(
    buildScanPdf(
      { name: 'Essai', walls, openings: [porte], objects: [], rooms, roomNames: noms } as never,
      false,
      { ceiling, ...opts } as never,
    ),
  );
const page = (pages: Mot[][], titre: RegExp) => pages.find((p) => p.some((m) => titre.test(m.mot)))!;
const X0 = 54;

describe('au métré', () => {
  const dcl = [{ id: 'd', kind: 'dcl', roomId: 'r1', at: { x: 1, z: 1 }, commands: [] }];
  it.each([
    ['sans plafond', undefined],
    ['avec la colonne des points au plafond, plus serrée', dcl],
  ])('les deux chambres se lisent en entier, %s', (_, ceiling) => {
    const p = page(dossier({ metre: true }, undefined, ceiling), /^M.tr. par pi.ce$/);
    const rs = rangees(p, X0);
    for (const nom of [UN, DEUX]) {
      const r = rs.find((x) => x.nom === nom);
      expect(r).toBeDefined();
      expect(ecartADroite(p, r!, X0)).toBeGreaterThan(4);
    }
  });

  it('un nom court garde son corps et sa ligne', () => {
    const p = page(dossier({ metre: true }, { r1: 'Chambre 1', r2: 'Chambre 2' }), /^M.tr. par pi.ce$/);
    const c1 = p.find((m) => m.mot === 'Chambre 1')!;
    expect(c1.large).toBeCloseTo(largeurDuTexte('Chambre 1', 10, true), 3);
    expect(p.some((m) => m.x > 100 && Math.abs(m.y - c1.y) < 0.01)).toBe(true);
  });

  it('même sans espace où couper, la fin du nom reste', () => {
    const colle = `${'Chambre-des-enfants-sur-le-grand-jardin'}`;
    const p = page(dossier({ metre: true }, { r1: `${colle}1`, r2: `${colle}2` }, dcl), /^M.tr. par pi.ce$/);
    const noms = rangees(p, X0).map((r) => r.nom);
    expect(noms.some((n) => n.endsWith('1'))).toBe(true);
    expect(noms.some((n) => n.endsWith('2'))).toBe(true);
  });
});

it('à la liste d’achats d’une maison, le niveau et le nom entier', () => {
  const p0 = (roomId: string, nom: string): PieceTravaux => ({
    roomId, nom, sol: 1234.56, plafond: 16, perimetre: 16, hauteur: 2.5, murs: 38, plinthes: 15, portes: 1, fenetres: 0,
  } as PieceTravaux);
  const un = `Rez-de-chaussée · ${UN}`;
  const deux = `Rez-de-chaussée · ${DEUX}`;
  const p = page(
    dossier({ metre: false, achats: { pieces: [p0('r1', un), p0('r2', deux)], hypotheses: HYPOTHESES } }),
    /^Pi.ce par pi.ce$/,
  );
  const rs = rangees(p, X0);
  for (const nom of [un, deux]) {
    const r = rs.find((x) => x.nom === nom);
    expect(r).toBeDefined();
    expect(ecartADroite(p, r!, X0)).toBeGreaterThan(4);
  }
});

it('au carnet des menuiseries, la porte dit ses deux pièces', () => {
  const p = page(dossier({ metre: true }), /^Menuiseries$/);
  const x = p.find((m) => /^Pi.ce$/.test(m.mot))!.x;
  const r = rangees(p, x).find((q) => q.nom.includes('jardin 1'));
  expect(r?.nom).toBe(`${UN} / ${DEUX}`);
  expect(ecartADroite(p, r!, x)).toBeGreaterThan(4);
});

describe('à la liste du matériel', () => {
  const liste = (noms: string[]): MaterialList => ({
    rooms: noms.map((room) => ({
      room, use: 'Chambre', area: 16.5, rows: [{ code: 'prise', label: 'Prise 16 A', quantity: 2 }],
    })) as never,
    circuits: [], differentials: [], board: [], issues: [],
  });
  const usageDe = (nom: string) => {
    const p = pagesDe(buildMaterialPdf('Essai', liste([nom])))[0];
    const n = p.find((m) => m.mot === nom);
    const u = p.find((m) => /m.$/.test(m.mot) && m.mot.includes('16,50'))!;
    return { n, u };
  };

  it('l’usage ne touche plus un nom long', () => {
    for (const nom of [UN, `Rez-de-chaussée · ${DEUX}`]) {
      const { n, u } = usageDe(nom);
      expect(n).toBeDefined();
      expect(u.x - (n!.x + n!.large)).toBeGreaterThan(8);
      expect(u.x + u.large).toBeLessThanOrEqual(541.5);
    }
  });

  it('sous un nom court, il garde sa colonne', () => {
    expect(usageDe('Salon').u.x).toBe(254);
  });
});
