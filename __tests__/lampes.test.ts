/**
 * LES LAMPES, ET RIEN D'AUTRE — le tri, le nom, le retrait, le dossier.
 * Décision du patron : elles se voient pour tout le monde. Le reste de
 * l'électricité attend son mode.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { appartementExemple } from '../src/data/exemple';
import { buildScanPdf } from '../src/export/pdf';
import type { CeilingFixture } from '../src/geometry/ceiling';
import type { Fixture } from '../src/geometry/electrical';
import { dessinDuPlafond, estUneLampe, lampesDeLaPiece, lesAppliques, lesLampes, nomDeLaLampe, sansCesLampes } from '../src/geometry/lampes';
import { useUsage } from '../src/store/usage';

const ex = appartementExemple();
const piece = ex.rooms[0].id;
const cl = (id: string, kind: CeilingFixture['kind'], plus: Partial<CeilingFixture> = {}): CeilingFixture =>
  ({ id, kind, roomId: piece, at: { x: 2, z: 1.5 }, ...plus }) as CeilingFixture;
const mur = (id: string, kind: Fixture['kind'], plus: Partial<Fixture> = {}): Fixture =>
  ({ id, kind, wallId: ex.walls[0].id, along: 1, height: 1.8, side: 1, ...plus }) as Fixture;

describe('le tri', () => {
  it('ce qui éclaire, sans la bouche d’air, le détecteur ni le ventilateur', () => {
    expect((['dcl', 'spot', 'led', 'applique'] as const).every(estUneLampe)).toBe(true);
    expect((['vmc', 'daaf', 'ventilateur'] as const).some(estUneLampe)).toBe(false);
    expect(lesAppliques([mur('a', 'applique'), mur('b', 'prise'), mur('c', 'inter')]).map((f) => f.id)).toEqual(['a']);
  });

  it('la même liste rend le même tableau : aucune vue ne se rebâtit pour rien', () => {
    const l = [cl('a', 'dcl'), cl('b', 'vmc')];
    expect(lesLampes(l)).toBe(lesLampes(l));
    expect(lesLampes([])).toBe(lesLampes(undefined));
    expect(lesLampes([cl('b', 'vmc')])).toBe(lesLampes([]));
  });

  it('chaque lampe de l’exemple est comptée dans une pièce, une seule fois', () => {
    const total = ex.rooms.reduce((t, r) => t + lampesDeLaPiece(ex as never, r.id), 0);
    expect(total).toBe(lesLampes(ex.ceiling).length + lesAppliques(ex.fixtures).length);
    expect(total).toBeGreaterThan(0);
  });
});

it('une lampe porte le nom du magasin, jamais celui de la norme', () => {
  for (const l of lesLampes(ex.ceiling)) expect(nomDeLaLampe(l, ex.rooms, ex.walls, ex.objects)).not.toMatch(/DCL|Point lumineux/);
  expect(nomDeLaLampe(cl('a', 'dcl', { luminaire: { modele: 'plafonnier-carre' } as never }), ex.rooms, ex.walls)).toBe('Carré plat');
});

it('un ruban garde son tracé, le reste a une taille raisonnable sur le plan', () => {
  const pts = [{ x: 0, z: 0 }, { x: 2, z: 0 }];
  expect(dessinDuPlafond(cl('r', 'led', { trace: pts }), ex.rooms, ex.walls)).toMatchObject({ forme: 'trait', pts });
  for (const l of lesLampes(ex.ceiling)) {
    const d = dessinDuPlafond(l, ex.rooms, ex.walls, ex.objects);
    if (d.forme === 'rond') expect(d.r).toBeLessThanOrEqual(0.28);
  }
});

describe('retirer', () => {
  const inter = (id: string, plus: Partial<Fixture> = {}) => mur(id, 'inter', plus);
  it('la dernière lampe emmène l’interrupteur caché ; l’avant-dernière, non', () => {
    const plan = { ceiling: [cl('ecl-1', 'dcl', { commands: ['ecl-i'] }), cl('ecl-2', 'spot', { commands: ['ecl-i'] })], fixtures: [inter('ecl-i')] };
    expect(sansCesLampes(plan, ['ecl-1']).retirer).toEqual(['ecl-1']);
    expect(sansCesLampes(plan, ['ecl-1', 'ecl-2']).retirer.sort()).toEqual(['ecl-1', 'ecl-2', 'ecl-i']);
  });
  it('celui de l’électricien ne part jamais tout seul', () => {
    const plan = { ceiling: [cl('ecl-1', 'dcl', { commands: ['i'] })], fixtures: [inter('i')] };
    expect(sansCesLampes(plan, ['ecl-1']).retirer).toEqual(['ecl-1']);
  });
  it('un spot resté seul n’est plus une ligne', () => {
    const plan = { ceiling: [cl('a', 'spot', { row: 'L' }), cl('b', 'spot', { row: 'L' })], fixtures: [] };
    expect(sansCesLampes(plan, ['a']).ceiling).toEqual([expect.objectContaining({ id: 'b', row: undefined })]);
  });
});

describe('le mode Électricité ne s’allume pas pour une belle lampe', () => {
  beforeEach(() => useUsage.setState({ charge: true, modeElec: false, choisi: false }));
  it('des lampes posées par une idée : non', () => {
    useUsage.getState().deduireDuPasse([{ ceiling: [cl('ecl-1', 'dcl')], fixtures: [mur('ecl-i', 'inter')] }] as never);
    expect(useUsage.getState().modeElec).toBe(false);
  });
  it('un vrai plan d’électricien : oui', () => {
    useUsage.getState().deduireDuPasse([{ ceiling: [cl('ecl-1', 'dcl')], fixtures: [mur('p', 'prise')] }] as never);
    expect(useUsage.getState().modeElec).toBe(true);
  });
});

describe('le dossier', () => {
  const latin1 = (b: Uint8Array) => { let s = ''; for (const x of b) s += String.fromCharCode(x); return s; };
  const pdf = (plus: object) => latin1(buildScanPdf({ name: 'Essai', walls: ex.walls, openings: ex.openings, objects: ex.objects, rooms: ex.rooms, ...plus } as never, false, { metre: false }));
  const mots = (s: string) => (s.match(/\(((?:[^()\\]|\\.)*)\) Tj/g) ?? []).join(' ');
  const pages = (s: string) => (s.match(/\/Type \/Page\b/g) ?? []).length;
  const nu = pdf({});
  const lampes = { plafond: lesLampes(ex.ceiling), appliques: lesAppliques(ex.fixtures) };
  const eclaire = pdf({ lampes });

  it('les lampes s’ajoutent, sans une page ni un mot d’électricien de plus', () => {
    expect(eclaire).not.toBe(nu);
    expect(pages(eclaire)).toBe(pages(nu));
    expect(pages(nu)).toBeGreaterThan(0);
    expect(mots(eclaire)).toMatch(/Séjour|S.jour/);
    expect(mots(eclaire)).not.toMatch(/DCL|VMC|Interrupteur|[Cc]ircuit|NF C/);
  });
  it('à côté de sa lampe, le nom de la salle d’eau tient sur le blanc, plus sur la machine à laver', () => {
    // En entier, il ne tenait que sur la machine : son fond blanc l'effaçait.
    expect(mots(eclaire)).toMatch(/\(SdE\)/);
  });
  it('un plan sans lampe : le même dossier qu’avant', () => {
    expect(pdf({ lampes: undefined })).toBe(nu);
  });
});
