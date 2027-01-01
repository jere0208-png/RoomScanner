/**
 * LE CHAUFFAGE SUIT LES RADIATEURS DU PLAN, L'ANTENNE NE S'IMPOSE PAS.
 *
 * La NF C 15-100 n'exige pas de chauffage électrique ; elle veut, quand il y en
 * a, une sortie de câble sur un circuit à lui. Un radiateur au plan reçoit donc
 * la sienne, derrière lui ; avec une chaudière, c'est l'eau qui le chauffe, et
 * rien ne se pose. La télévision passe par les deux RJ45 du séjour : le coaxial
 * ne vient qu'en plus, au choix du client (sources au carnet).
 */
import type { Fixture } from '../src/geometry/electrical';
import type { WallSeg } from '../src/geometry/floorplan';
import { installer } from '../tools/placement-elec/installer';
import { LOGEMENTS, planDuBanc, type PlanDuBanc } from '../tools/placement-elec/logements';

const COINS = [[0, 0], [5, 0], [5, 4], [0, 4]];
const MURS = COINS.map(([x, z], i) => {
  const [bx, bz] = COINS[(i + 1) % 4];
  return { id: `p-m${i}`, type: 'wall', a: { x, z }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'p' } as WallSeg;
});
const PORTE = { id: 'porte', type: 'door', a: { x: 1.4, z: 4 }, b: { x: 0.6, z: 4 }, height: 2.04, yCenter: 1.02 } as WallSeg;
const FENETRE = { id: 'fen', type: 'window', a: { x: 2, z: 0 }, b: { x: 3.2, z: 0 }, height: 1.2, yCenter: 1.55 } as WallSeg;
const auNord = (category: string, modele: string, x: number, t: { w: number; d: number; h: number; base: number }) => ({
  id: modele, category, modele, width: t.w, depth: t.d, height: t.h, roomId: 'p', transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, t.base + t.h / 2, t.d / 2 + 0.02, 1],
});
const RADIATEUR = auNord('radiateur', 'radiateur', 2.6, { w: 0.8, d: 0.1, h: 0.6, base: 0.15 });
const piece = (objects: unknown[], fixtures: Fixture[] = []) =>
  ({ walls: MURS, openings: [PORTE, FENETRE], rooms: [{ id: 'p', name: 'Séjour', kind: 'living', area: 20, wallIds: MURS.map((m) => m.id), outline: COINS.map(([x, z]) => ({ x, z })) }], objects, fixtures }) as unknown as PlanDuBanc;
const de = (l: Fixture[], usage: string) => l.filter((f) => f.usage === usage);

describe('le chauffage', () => {
  it.each([RADIATEUR, auNord('radiateur', 'radiateurVertical', 4.2, { w: 0.45, d: 0.1, h: 1.8, base: 0.15 })])('$modele : une sortie de câble derrière lui, en bas', (o) => {
    const r = installer(piece([o]));
    const [f, ...trop] = de(r.fixtures, 'CH');
    expect(trop).toEqual([]);
    expect(f).toMatchObject({ kind: 'sortieCable', wallId: 'p-m0' });
    expect(Math.abs(f.along - o.transform[12])).toBeLessThan(o.width / 2);
    expect(f.height).toBeLessThan(0.4);
    expect(r.rapport.join()).toMatch(/radiateur/);
    // Un second appui n'en ajoute pas.
    expect(de(installer(piece([o], r.fixtures)).fixtures, 'CH')).toHaveLength(1);
  });

  it('le climatiseur au mur a la sienne aussi', () => {
    const r = installer(piece([auNord('climatiseur', 'clim', 4.2, { w: 0.8, d: 0.22, h: 0.3, base: 2 })]));
    expect(de(r.fixtures, 'CL')).toHaveLength(1);
    expect(de(r.fixtures, 'CL')[0].height).toBeGreaterThan(1.9);
  });

  it.each([['chaudiere', 'chaudiere'], ['pompeachaleur', 'pompeAChaleur']])('avec %s au plan, les radiateurs sont à eau', (cat, modele) => {
    expect(de(installer(piece([RADIATEUR, auNord(cat, modele, 4.4, { w: 0.45, d: 0.35, h: 0.8, base: 1.2 })])).fixtures, 'CH')).toEqual([]);
  });

  it('un radiateur mobile se branche sur une prise, et rien ne se devine sans radiateur', () => {
    expect(de(installer(piece([{ ...RADIATEUR, modele: 'radiateurHuile' }])).fixtures, 'CH')).toEqual([]);
    for (const l of LOGEMENTS) expect(de(installer(planDuBanc(l)).fixtures, 'CH')).toEqual([]);
  });

  it('la sortie que l’électricien a déjà mise là suffit, même sans nom', () => {
    const sienne = { id: 'el-1', kind: 'sortieCable', wallId: 'p-m0', along: 2.5, height: 0.25, side: 1 } as Fixture;
    expect(installer(piece([RADIATEUR], [sienne])).fixtures.filter((f) => f.kind === 'sortieCable')).toEqual([sienne]);
  });
});

it('le séjour a ses deux RJ45, et pas d’antenne qu’on n’a pas demandée', () => {
  for (const l of LOGEMENTS) {
    const r = installer(planDuBanc(l));
    expect(r.fixtures.filter((f) => f.kind === 'tv' || f.kind === 'tvPrise')).toEqual([]);
    expect(r.constats.filter((c) => c.severity === 'alerte' && /Séjour.*RJ45/.test(c.message))).toEqual([]);
    expect(r.rapport.join()).not.toMatch(/antenne/);
  }
});
