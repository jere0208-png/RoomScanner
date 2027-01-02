/**
 * LA POIGNÉE D'UN MUR LE FAIT GLISSER, ELLE NE PLIE RIEN.
 *
 * Constat (02/01/2027), entre le séjour et la chambre de l'exemple : tirée de
 * côté, la poignée ne faisait rien et ne disait rien ; tirée de soixante
 * centimètres vers le bas, elle pliait la façade en V, ses deux fenêtres avec.
 * Ici : chaque mur de chaque pièce, ses deux bouts, dans tous les sens, sur
 * chaque logement ; et ce qui se tirait déjà (retour, mur seul, mur détaché).
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { simuler, useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';
import { checkPlan } from '../src/geometry/diagnostics';
import { murEntier } from '../src/geometry/murEntier';
import { roomParts, segLength, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { baiesEnFaute } from '../tools/epreuves/baiesEnFaute';

const st = () => useScanStore.getState();
const PLANS: Record<string, () => void> = {
  exemple: () => st().ouvrirExemple(),
  studio: () => st().ouvrirLogement('studio'),
  t2: () => st().ouvrirLogement('t2'),
  t3: () => st().ouvrirLogement('t3'),
};
const mot = () => [useAstuce.getState().courante, ...useAstuce.getState().file].map((a) => a?.texte ?? '').join(' ').trim();
const taire = () => { while (useAstuce.getState().courante) useAstuce.getState().fermer(); };
const photo = () => JSON.stringify([st().walls, st().openings, st().rooms, st().objects, st().fixtures, st().ceiling]);
const fermees = () => roomParts(st().walls, st().rooms).filter((p) => p.surface?.exact).length;
const rouges = () => [...checkPlan(st().walls, st().rooms, st().openings).filter((i) => i.severity === 'alerte').map((i) => i.message), ...baiesEnFaute(st().walls, st().openings)];
/** Ce que l'œil voit des murs : un bout sans longueur n'en est pas un. */
const traits = (walls: WallSeg[]) => walls.filter((w) => segLength(w) > 0.005).map((w) => `${w.id} ${[w.a.x, w.a.z, w.b.x, w.b.z].map((v) => (v + 0).toFixed(3).replace('-0.000', '0.000')).join(' ')}`).sort().join('\n');
/** La direction d'un mur, en degrés, sans son sens. */
const angle = (w: WallSeg) => ((Math.atan2(w.b.z - w.a.z, w.b.x - w.a.x) * 180) / Math.PI + 360) % 180;
const plies = (avant: WallSeg[]) =>
  st().walls.flatMap((w) => {
    const v = avant.find((x) => x.id === w.id);
    if (!v || segLength(w) < 0.02 || segLength(v) < 0.02) return [];
    const e = Math.abs(angle(w) - angle(v));
    return Math.min(e, 180 - e) > 0.2 ? [`${w.id} plié de ${Math.min(e, 180 - e).toFixed(1)}°`] : [];
  });
/** La poignée que l'éditeur montre à ce bout du mur tenu depuis cette pièce. */
const poignee = (id: string, piece: string, end: 'a' | 'b') => {
  const vu = murEntier(st().walls, roomParts(st().walls, st().rooms), id, piece)!;
  const m = vu.morceaux[end === 'a' ? 0 : vu.morceaux.length - 1];
  return { id: m.id, end: (m.sens > 0) === (end === 'a') ? ('a' as const) : ('b' as const), p: vu.mur[end] };
};
const tirer = (id: string, piece: string, end: 'a' | 'b', d: Pt) => {
  const h = poignee(id, piece, end);
  const a = (k: number) => (s: ReturnType<typeof st>) => s.tirerLeBout(h.id, h.end, { x: h.p.x + d.x * k, z: h.p.z + d.z * k }, piece);
  const geste = a(1);
  // Comme un vrai doigt, image après image : sous lui, l'app regarde devant et ne relit pas tout.
  for (const k of [0.2, 0.5, 0.8]) simuler(a(k));
  const vol = simuler(geste);
  taire();
  geste(st());
  return vol;
};
const murEn = (x0: number, z0: number, x1: number, z1: number) =>
  st().walls.find((w) => [[w.a, w.b], [w.b, w.a]].some(([p, q]) => Math.hypot(p.x - x0, p.z - z0) < 0.05 && Math.hypot(q.x - x1, q.z - z1) < 0.05))!;
const piece = (nom: RegExp) => st().rooms.find((r) => nom.test(r.name))!.id;

describe('le mur entre le séjour et la chambre, sur l’exemple', () => {
  beforeEach(() => st().ouvrirExemple());
  it('tiré de côté, il glisse tout entier le long de la façade', () => {
    const avant = st().walls;
    tirer(murEn(5, 0, 5, 3.6).id, piece(/^Séjour/), 'a', { x: -0.3, z: 0.02 });
    expect(st().walls).not.toBe(avant);
    expect(plies(avant)).toEqual([]);
    for (const z of [0, 3.6]) expect(st().walls.some((w) => [w.a, w.b].some((p) => Math.abs(p.x - 4.7) < 0.011 && Math.abs(p.z - z) < 0.011))).toBe(true);
    st().undo();
    expect(JSON.stringify(st().walls)).toBe(JSON.stringify(avant));
  });
  it('tiré de soixante centimètres vers le bas, la façade descend droite, ses fenêtres avec elle', () => {
    const avant = st().walls;
    tirer(murEn(5, 0, 5, 3.6).id, piece(/^Séjour/), 'a', { x: 0.05, z: 0.6 });
    expect(st().walls).not.toBe(avant);
    expect(plies(avant)).toEqual([]);
    const fenetres = st().openings.filter((o) => /fenetre-sejour|porte-fenetre/.test(o.id));
    expect(fenetres).toHaveLength(2);
    for (const o of fenetres) expect([o.a.z, o.b.z].map((z) => z.toFixed(2))).toEqual(['0.60', '0.60']);
  });
  it('tiré bien trop loin, il s’arrête au dernier endroit qui va, et l’app le dit', () => {
    tirer(murEn(5, 0, 5, 3.6).id, piece(/^Séjour/), 'a', { x: 4, z: 0 });
    expect(rouges()).toEqual([]);
    expect(mot()).toMatch(/^Mur arrêté là : plus loin, /);
    // La chambre sert encore : ni réduite à un couloir, ni son lit dehors.
    const chambre = roomParts(st().walls, st().rooms).find((p) => p.roomId === piece(/^Chambre/))!.surface!.pts;
    expect(Math.max(...chambre.map((p) => p.x)) - Math.min(...chambre.map((p) => p.x))).toBeGreaterThan(1.75);
  });
});

it('ce qui se tirait déjà se tire encore : un retour s’allonge, un mur détaché s’incline', () => {
  st().ouvrirExemple();
  const deja = new Set(st().walls.map((w) => w.id));
  st().addWallBetween({ x: 2.5, z: 1 }, { x: 2.5, z: 2 });
  const neuf = () => st().walls.find((w) => !deja.has(w.id))!;
  st().tirerLeBout(neuf().id, neuf().a.z > neuf().b.z ? 'a' : 'b', { x: 2.5, z: 2.6 });
  expect(segLength(neuf())).toBeCloseTo(1.6, 1);
  st().ouvrirExemple();
  const w = murEn(5, 0, 5, 3.6);
  st().detacherMur(w.id);
  const bout = Math.abs(w.a.z) < 0.1 ? 'a' : 'b';
  st().tirerLeBout(w.id, bout, { x: 4, z: 0.4 });
  expect(st().walls.find((x) => x.id === w.id)![bout].x).toBeLessThan(4.2);
});

it('un mur de biais garde son biais : tiré, il glisse parallèle à lui-même', () => {
  st().reset();
  const coins = [[0, 0], [5, 0], [4, 3], [0, 3]];
  const murs = coins.map(([x, z], i) => ({ id: `m${i}`, type: 'wall', a: { x, z }, b: { x: coins[(i + 1) % 4][0], z: coins[(i + 1) % 4][1] }, height: 2.5, yCenter: 1.25 }));
  useScanStore.setState({ screen: 'result', walls: murs as never, rooms: [{ id: 's', name: 'Séjour', floor: null, wallIds: murs.map((m) => m.id) }] as never, openings: [], objects: [], fixtures: [] });
  const avant = st().walls;
  tirer('m1', 's', 'a', { x: 0.5, z: 0 });
  expect(st().walls).not.toBe(avant);
  expect(plies(avant)).toEqual([]);
  expect(fermees()).toBe(1);
});

describe.each(Object.keys(PLANS))('%s', (plan) => {
  it('chaque bout de chaque mur, dans tous les sens : rien de plié, rien d’ouvert, rien en silence', () => {
    PLANS[plan]();
    const mal: string[] = [];
    let [n, bouges, arretes, restes] = [0, 0, 0, 0];
    const vus = new Set<string>();
    for (const r of st().rooms) for (const id of r.wallIds ?? []) for (const end of ['a', 'b'] as const) {
      const h = poignee(id, r.id, end);
      const cle = `${h.id}:${h.end}:${r.id}`;
      if (vus.has(cle)) continue;
      vus.add(cle);
      for (const [x, z] of [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6], [1.5, 0.1], [-0.1, 1.5], [0.5, -0.4]]) {
        const avant = photo();
        const murs = st().walls;
        const deja = new Set(rouges());
        const closes = fermees();
        const vol = tirer(id, r.id, end, { x, z });
        const bouge = photo() !== avant;
        n++;
        if (bouge) bouges++;
        if (/arrêté là/.test(mot())) arretes++;
        if (!bouge) restes++;
        const ici = [
          ...rouges().filter((m) => !deja.has(m)),
          ...plies(murs),
          ...(fermees() < closes ? ['une pièce ouverte'] : []),
          ...(!bouge && !mot() ? ['rien, et rien de dit'] : []),
          ...(vol && traits(vol.walls) !== traits(st().walls) ? ['le vol montrait autre chose'] : []),
        ];
        if (bouge) {
          st().undo();
          if (photo() !== avant) ici.push('« Annuler » ne rend pas tout');
        }
        mal.push(...ici.map((m) => `${r.name}, ${id} ${end} (${x} ; ${z}) : ${m}`));
      }
    }
    if (process.env.COMPTES) process.stdout.write(`${plan} : ${n} gestes, ${bouges} bougent, dont ${arretes} arrêtés ; ${restes} ne bougent pas\n`);
    expect(mal).toEqual([]);
    // Aucun mur de ces logements n'est coincé : trop loin, il va jusqu'où il peut.
    expect(restes).toBe(0);
  });
});
