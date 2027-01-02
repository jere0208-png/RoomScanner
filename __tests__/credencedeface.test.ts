/**
 * LA CRÉDENCE DE LA 3D SE VOIT AUSSI DE FACE ET DANS LE DOSSIER — superviseur
 * design, 02/01/2027. Mesurée contre les panneaux que la 3D pose vraiment, dans
 * l'exemple et les logements tout prêts, pour chaque matière proposée.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));
import type { ObjectData } from 'react-native-room-scan';
import { appartementExemple } from '../src/data/exemple';
import { CLES_DES_LOGEMENTS, logementPret } from '../src/data/logements';
import { buildScanPdf } from '../src/export/pdf';
import { credencesDeFace } from '../src/geometry/credenceDeFace';
import { wallFace } from '../src/geometry/electrical';
import { solDesMurs, wallQuadsOf, type WallSeg } from '../src/geometry/floorplan';
import { CREDENCES_AU_MUR } from '../src/geometry/modelesFinitions3d';
import { aUneCredence, appliquerLeReglage } from '../src/geometry/reglagesDuMeuble';
import { buildScene } from '../src/geometry/scene3d';
import { solsDesPieces } from '../src/ui/habillage';
import { MAQUETTE, matieresDesSols, plinthesDesPieces } from '../src/ui/maquette';

interface Plan { walls: WallSeg[]; openings: WallSeg[]; objects: ObjectData[]; rooms: { id: string; name: string }[] }
const PLANS: [string, () => Plan][] = [['exemple', () => appartementExemple() as never], ...CLES_DES_LOGEMENTS.map((c): [string, () => Plan] => [c, () => logementPret(c) as never])];
const avec = (p: Plan, valeur: string): Plan => ({ ...p, objects: p.objects.map((o) => (aUneCredence(o) ? ({ ...o, ...appliquerLeReglage(o, 'Credence', valeur) } as ObjectData) : o)) });
const toutes = (p: Plan) => {
  const quads = wallQuadsOf(p.walls);
  return p.walls.filter((w) => w.type === 'wall').flatMap((w) => ([1, -1] as const).flatMap((side) => {
    const face = wallFace(w, quads.get(w.id), side);
    return credencesDeFace(face, p.objects, solDesMurs(p.walls), w.height, p.rooms as never).map((q) => ({ ...q, mur: w, face }));
  }));
};
const deLa3D = (p: Plan, hex: string) =>
  buildScene(p.walls, p.openings, p.objects as never, { palette: MAQUETTE, showSurfaces: true, showSol: true, rooms: p.rooms as never, matieres: matieresDesSols(p.rooms as never), sols: solsDesPieces(p.rooms as never), plinthes: plinthesDesPieces(p.rooms as never) })
    .faces.filter((f) => f.wallId && !f.meuble && f.panId === undefined && f.fill === hex && Math.abs(f.normal?.y ?? 1) < 1e-6 && Math.min(...f.pts.map((c) => c.y)) > 0.5);

describe.each(PLANS)('%s', (_n, plan) => {
  it('au même endroit que la 3D, au centimètre', () => {
    const p = avec(plan(), 'blanc');
    const [q, ...reste] = toutes(p);
    expect(q).toBeDefined();
    expect(reste).toEqual([]);
    const panneaux = deLa3D(p, '#F1F0EC');
    expect(panneaux.length).toBeGreaterThan(0);
    const us = panneaux.flatMap((f) => f.pts.map((c) => (c.x - q.face.A.x) * q.face.ux + (c.z - q.face.A.z) * q.face.uz));
    const ys = panneaux.flatMap((f) => f.pts.map((c) => c.y));
    const ecarts = [q.from - Math.min(...us), q.to - Math.max(...us), q.base - Math.min(...ys), q.top - Math.max(...ys)];
    expect(ecarts.map((e) => Math.abs(e) < 0.01)).toEqual([true, true, true, true]);
  });

  it('chaque matière a la sienne, les carreaux leurs joints, et « Sans » l’enlève', () => {
    for (const m of CREDENCES_AU_MUR) {
      const [q] = toutes(avec(plan(), m.valeur));
      expect([m.valeur, q.teinte, q.joints.length > 0]).toEqual([m.valeur, m.hex, !!m.carreaux]);
      for (const [a, b] of q.joints) for (const c of [a, b]) expect(c.x >= q.from - 1e-6 && c.x <= q.to + 1e-6 && c.y >= q.base - 1e-6 && c.y <= q.top + 1e-6).toBe(true);
    }
    expect(toutes(avec(plan(), 'assortie'))).toHaveLength(1);
    expect(toutes(avec(plan(), 'sans'))).toEqual([]);
  });

  it('sans choix ou assortie, sur tous les sols et toutes les façades : la teinte de la 3D', () => {
    const vues = new Set<string>();
    for (const sol of ['carrelage', 'parquet', 'beton']) for (const teinte of [undefined, '#39544C', '#F4F2EC']) for (const choix of ['office', 'assortie']) {
      const q = avec(plan(), choix);
      const p = { ...q, rooms: q.rooms.map((r) => ({ ...r, sol })), objects: q.objects.map((o) => (teinte ? { ...o, teinte } : o)) } as Plan;
      const [c, ...reste] = toutes(p);
      expect([sol, teinte, choix, reste.length, deLa3D(p, c.teinte).length > 0]).toEqual([sol, teinte, choix, 0, true]);
      vues.add(c.teinte);
    }
    // Les trois sols, et sans choix hors du carrelage une teinte par façade.
    expect(vues.size).toBe(6);
  });

  it('sans évier, plaque ni four, pas de crédence', () => {
    const p = plan();
    expect(toutes({ ...p, objects: p.objects.filter((o) => !/stove|oven|cooktop|sink/i.test(o.category) && !/^(evier|plaque|four)/i.test(o.modele ?? '')) })).toEqual([]);
  });
});

it('le dossier la dessine', () => {
  const ex = avec(appartementExemple() as never, 'vert');
  const [q] = toutes(ex);
  const fixtures = [{ id: 'p', kind: 'prise', wallId: q.mur.id, along: 1, height: 1.1, side: 1 }, { id: 'p2', kind: 'prise', wallId: q.mur.id, along: 1, height: 1.1, side: -1 }];
  const pdf = (p: Plan) => Array.from(buildScanPdf({ name: 'x', walls: p.walls, openings: p.openings, objects: p.objects, rooms: p.rooms, fixtures } as never, false, { metre: false, elevations: true } as never), (b) => String.fromCharCode(b)).join('');
  // « Carreaux verts », éclaircis pour le papier.
  const vert = [0x7f, 0x8c, 0x76].map((v) => v + (255 - v) * 0.35);
  const teinte = (s: string) => (s.match(/(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) rg/g) ?? []).some((t) => t.split(' ').slice(0, 3).every((v, k) => Math.abs(Number(v) * 255 - vert[k]) < 2));
  expect(teinte(pdf(ex))).toBe(true);
  expect(teinte(pdf(avec(ex, 'sans')))).toBe(false);
});
