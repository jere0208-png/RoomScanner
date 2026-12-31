/** UNE PORTE DANS UN DOUBLAGE — voir `geometry/doublages`. */
import { percerLesDoublages } from '../src/geometry/doublages';
import { detectRooms, roomParts, toSegment, type WallSeg } from '../src/geometry/floorplan';
import { releveSoude } from '../src/geometry/logique';
import { logement } from '../tools/epreuves/logements';
import { aire } from '../tools/epreuves/retoursDeRoomPlan';
import { hasard } from '../tools/epreuves/scenesDuScan';

type Coin = [number, number];
const trait = (id: string, a: Coin, b: Coin, plus: Partial<WallSeg> = {}): WallSeg => ({
  id, type: 'wall', a: { x: a[0], z: a[1] }, b: { x: b[0], z: b[1] }, height: 2.5, yCenter: 1.25, ...plus,
});
/**
 * Deux pièces de 4 × 3, une cloison de 8 cm dans l'axe x = 4,04, vue de ses deux
 * faces. Côté gauche, un doublage de `fond` cm part à z = 1. Déjà soudé, coupé aux T.
 */
const plan = (fond: number, porte: [number, number] = [1.6, 2.4], surLaCloison = false) => {
  const deux = { epaisseur: 0.08, deuxFaces: true };
  const f = 4 - fond;
  return {
    murs: [
      trait('n1', [0, 0], [4.04, 0]), trait('n2', [4.04, 0], [8.08, 0]), trait('e', [8.08, 0], [8.08, 3]),
      trait('s2', [8.08, 3], [4.04, 3]), trait('sm', [4.04, 3], [f, 3]), trait('s1', [f, 3], [0, 3]), trait('o', [0, 3], [0, 0]),
      trait('c1', [4.04, 0], [4.04, 1], deux), trait('c2', [4.04, 1], [4.04, 3], deux),
      trait('j', [4.04, 1], [f, 1]), trait('d', [f, 1], [f, 3]),
    ],
    baies: [trait('p', [surLaCloison ? 4.08 : f, porte[0]], [surLaCloison ? 4.08 : f, porte[1]], { type: 'door', height: 2.04, yCenter: 1.02 })],
  };
};
const pieces = (w: WallSeg[], o: WallSeg[]) => detectRooms(w, undefined, o);
const sols = (w: WallSeg[], o: WallSeg[]) =>
  roomParts(w, pieces(w, o).map((p, i) => ({ id: `${i}`, name: '', wallIds: p.wallIds }))).map((p) => (p.surface?.exact ? p.surface.area : 0));

it.each([[0.08, false], [0.15, false], [0.19, false], [0.28, false], [0.15, true]])('fond de %s m : un seul mur épais, la porte dedans, deux pièces', (fond, surLaCloison) => {
  const { murs, baies } = plan(fond, undefined, surLaCloison);
  const { walls, openings } = percerLesDoublages(murs, baies);
  const epais = walls.filter((w) => w.id.startsWith('d'));
  const axe = (4 - fond + 4.08) / 2;
  expect(walls.some((w) => w.id === 'c2')).toBe(false);
  expect(epais).toHaveLength(1);
  expect(epais[0].epaisseur).toBeCloseTo(fond + 0.08, 6);
  for (const p of [epais[0].a, epais[0].b, openings[0].a, openings[0].b]) expect(p.x).toBeCloseTo(axe, 6);
  // La porte n'a pas glissé le long du mur.
  expect([openings[0].a.z, openings[0].b.z]).toEqual([1.6, 2.4]);
  const s = sols(walls, openings).sort((a, b) => b - a);
  expect(s).toHaveLength(2);
  // La cloison, elle, n'a pas bougé : chaque pièce s'arrête à la face qu'on a vue.
  expect(s[0]).toBeCloseTo(12, 2);
  expect(s[1]).toBeCloseTo(12 - 2 * fond, 2);
});

it('la cloison cachée derrière le doublage, vue d’une seule face, prend l’épaisseur qu’elle a plus loin', () => {
  const { murs, baies } = plan(0.28);
  const r = percerLesDoublages(murs.map((w) => (w.id === 'c2' ? { ...w, epaisseur: undefined, deuxFaces: undefined } : w)), baies);
  expect(r.walls.filter((w) => w.id.startsWith('d')).map((w) => +w.epaisseur!.toFixed(6))).toEqual([0.36]);
  expect(sols(r.walls, r.openings).filter((s) => s > 0)).toHaveLength(2);
});

it('ce qui n’est pas un doublage percé reste tel quel', () => {
  const etire = (w: WallSeg): WallSeg => ({ ...w, a: { x: w.a.x, z: w.a.z === 3 ? 6 : w.a.z }, b: { x: w.b.x, z: w.b.z === 3 ? 6 : w.b.z } });
  const petit = plan(0.25);
  const grand = { ...petit, murs: petit.murs.map(etire) };
  const cas: [string, ReturnType<typeof plan>][] = [
    ['un placard de 35 cm de fond', plan(0.35)],
    ['un placard de 25 cm, grand comme une pièce', grand],
    ['une gaine technique : la porte en fait toute la largeur', plan(0.18, [1.15, 2.85])],
    ['aucune porte', { ...plan(0.15), baies: [] }],
    ['une fenêtre', { ...plan(0.15), baies: plan(0.15).baies.map((o) => ({ ...o, type: 'window' as const })) }],
    ['une porte ailleurs', { ...plan(0.15), baies: [trait('p', [0, 1], [0, 1.8], { type: 'door', height: 2.04, yCenter: 1.02 })] }],
  ];
  for (const [nom, { murs, baies }] of cas) {
    const r = percerLesDoublages(murs, baies);
    expect([nom, r.walls === murs, r.openings === baies]).toEqual([nom, true, true]);
  }
});

it('une cloison de la voisine qui bute sur le doublage suit le mur épais : trois pièces', () => {
  const { murs, baies } = plan(0.15, [1.9, 2.7]);
  const refend = [trait('c2', [4.04, 1], [4.04, 1.7], { epaisseur: 0.08, deuxFaces: true }), trait('c3', [4.04, 1.7], [4.04, 3], { epaisseur: 0.08, deuxFaces: true }),
    trait('r', [4.04, 1.7], [8.08, 1.7]), trait('e', [8.08, 0], [8.08, 1.7]), trait('e2', [8.08, 1.7], [8.08, 3])];
  const r = percerLesDoublages([...murs.filter((w) => !['c2', 'e'].includes(w.id)), ...refend], baies);
  expect(sols(r.walls, r.openings).filter((s) => s > 1)).toHaveLength(3);
  expect(pieces(r.walls, r.openings)).toHaveLength(3);
});

it.each([[[0.13, 0.28], [0.07, 0.1], 0.21], [[0.13, 0.2], [0.3, 0.36], 0.3]])('dans un logement entier, tel que RoomPlan le rend, doublage %s, cloison %s : cinq pièces, le doublage et la porte à leur place', (avance, cloison, travers) => {
  let justes = 0;
  for (let i = 0; i < 12; i++) {
    const l = logement(hasard(905 + i), 'doublageCloison', { avance, cloison });
    const [, , , [x], [, z1]] = l.pieces[0];
    const milieu = (1 + z1) / 2;
    const porte = { ...l.surfaces.find((s) => s.type === 'door')!, id: '00000009-0000-4000-8000-000000000099', transform: [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, x, -0.23, milieu, 1] };
    const segments = [...l.surfaces, porte].map((s) => toSegment(s as never));
    const fini = releveSoude(segments.filter((s) => s.type === 'wall'), segments.filter((s) => s.type !== 'wall'));
    const s = sols(fini.walls, fini.openings);
    expect(s).toHaveLength(5);
    const posee = fini.openings.find((o) => o.id === porte.id)!;
    expect(Math.abs((posee.a.z + posee.b.z) / 2 - milieu)).toBeLessThan(0.05);
    // En travers : au milieu du mur épais, à moins d'une demi-épaisseur de la face vue.
    expect(Math.abs((posee.a.x + posee.b.x) / 2 - x)).toBeLessThan(travers);
    const vrai = aire(l.pieces[0].map(([a, z]) => ({ x: a, z })));
    if (s.some((q) => Math.abs(q - vrai) < 0.15)) justes++;
  }
  expect(justes).toBe(12);
});
