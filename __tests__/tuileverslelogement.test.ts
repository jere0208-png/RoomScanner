/**
 * UN PLACARD S'OUVRE, UN BALCON A SA PORTE-FENÊTRE, où qu'on les glisse.
 *
 * Constat (02/01/2027), sur l'exemple : « Placard » glissé contre une façade
 * verticale arrivait « sans porte » : il y présentait son petit côté. « Balcon »
 * glissé au-dessus du séjour sautait au coin, débordait de 2,44 m et n'avait pas
 * de porte : aucune place ne convenait derrière une fenêtre. Ici : chaque façade
 * de chaque logement, en cinq points, au ras, à un mètre et plus loin.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { ceQuElleA, motDeLaPiece } from '../src/ui/motDeLaPiece';
import { checkPlan } from '../src/geometry/diagnostics';
import { eclatsDe } from '../src/geometry/placeDePiece';
import { pointInPolygon } from '../src/geometry/appearance';
import { murPorteurDe, roomParts, segLength, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { baiesEnFaute } from '../tools/epreuves/baiesEnFaute';

const st = () => useScanStore.getState();
const PLANS: Record<string, () => void> = {
  exemple: () => st().ouvrirExemple(),
  studio: () => st().ouvrirLogement('studio'),
  t2: () => st().ouvrirLogement('t2'),
  t3: () => st().ouvrirLogement('t3'),
};
const TUILES = { Placard: [1.5, 0.65], Balcon: [3, 1.4] } as const;
const photo = () => JSON.stringify([st().walls, st().openings, st().rooms, st().objects, st().fixtures]);
const surfaces = () => new Map(roomParts(st().walls, st().rooms).map((p) => [p.roomId, p.surface]));
const boite = (id: string) => {
  const pts = surfaces().get(id)?.pts ?? [];
  return { x0: Math.min(...pts.map((p) => p.x)), x1: Math.max(...pts.map((p) => p.x)), z0: Math.min(...pts.map((p) => p.z)), z1: Math.max(...pts.map((p) => p.z)) };
};
const rouges = () => [
  ...checkPlan(st().walls, st().rooms, st().openings).filter((i) => i.severity === 'alerte' || i.kind === 'murCourt').map((i) => i.message),
  ...eclatsDe(st().walls).map((w) => `éclat de ${(segLength(w) * 100).toFixed(0)} cm`),
  ...baiesEnFaute(st().walls, st().openings),
];
const poser = (nom: keyof typeof TUILES, ou: Parameters<ReturnType<typeof st>['poserUnePiece']>[3]) => st().poserUnePiece(TUILES[nom][0], TUILES[nom][1], nom, ou)!;

/** Pose, juge, annule. */
const juger = (quoi: string, nom: keyof typeof TUILES, ou: Parameters<typeof poser>[1]): { mal: string[]; loin: number } => {
  const avant = photo();
  const deja = new Set(rouges());
  const aires = surfaces();
  const fenetres = st().openings.map((o) => o.id);
  const id = poser(nom, ou);
  const q = ceQuElleA(st(), id);
  const b = boite(id);
  const mal = [
    ...rouges().filter((m) => !deja.has(m)),
    ...(!q.accolee || !q.porte || q.dehors ? [motDeLaPiece(nom, q)] : []),
    ...[...surfaces()].flatMap(([r, s]) => (Math.abs((s?.area ?? 0) - (r === id ? TUILES[nom][0] * TUILES[nom][1] : aires.get(r)?.area ?? 0)) > 0.02 ? [`surface de ${r}`] : [])),
    ...fenetres.filter((f) => !st().openings.some((o) => o.id === f)).map((f) => `${f} perdue`),
  ];
  const d = ou && 'doigt' in ou && ou.doigt ? Math.hypot(Math.max(b.x0 - ou.doigt.x, ou.doigt.x - b.x1, 0), Math.max(b.z0 - ou.doigt.z, ou.doigt.z - b.z1, 0)) : 0;
  st().undo();
  if (photo() !== avant) mal.push('« Annuler » ne rend pas tout');
  return { mal: mal.map((m) => `${quoi} : ${m}`), loin: d };
};

/** Les murs qui donnent dehors, et de quel côté. */
const facades = (): { w: WallSeg; en: (t: number, d: number) => Pt }[] =>
  st().walls.flatMap((w) => {
    const siennes = st().rooms.filter((r) => r.wallIds?.includes(w.id));
    const L = segLength(w);
    if (w.type !== 'wall' || siennes.length !== 1 || L < 0.9) return [];
    const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
    const en = (t: number, d: number, k = 1) => ({ x: w.a.x + u.x * L * t - u.z * d * k, z: w.a.z + u.z * L * t + u.x * d * k });
    const k = pointInPolygon(en(0.5, 0.2), surfaces().get(siennes[0].id)!.pts) ? -1 : 1;
    return [{ w, en: (t: number, d: number) => en(t, d, k) }];
  });

/** Ce qui d'un balcon dépasse de toute façade (m) : le plus long de ses côtés que des murs du logement portent. */
const deborde = (id: string): number => {
  const b = boite(id);
  const murs = st().walls.filter((w) => w.nature !== 'gardecorps');
  const porte = ([['x', 'z', b.z0], ['x', 'z', b.z1], ['z', 'x', b.x0], ['z', 'x', b.x1]] as const).map(([k, l, c]) => {
    const [d, f] = k === 'x' ? [b.x0, b.x1] : [b.z0, b.z1];
    return murs.reduce((n, w) => (Math.abs(w.a[l] - c) < 0.05 && Math.abs(w.b[l] - c) < 0.05 ? n + Math.max(0, Math.min(f, Math.max(w.a[k], w.b[k])) - Math.max(d, Math.min(w.a[k], w.b[k]))) : n), 0);
  });
  return Math.max(b.x1 - b.x0, b.z1 - b.z0) - Math.max(...porte);
};

it.each([...Object.keys(PLANS), 'un séjour et son placard'])('la tuile « Balcon » touchée, %s : tout contre une façade, rien ne dépasse de l’angle', (plan) => {
  if (PLANS[plan]) PLANS[plan]();
  else {
    st().commencerAuClavier();
    st().poserUnePiece(6, 5, 'Séjour');
    st().poserUnePiece(1.5, 0.65, 'Placard');
  }
  expect(deborde(poser('Balcon', {}))).toBeLessThan(0.1);
});

describe('les cas signalés, sur l’exemple', () => {
  beforeEach(() => st().ouvrirExemple());
  it.each([
    ['la façade ouest du séjour', { x: -0.6, z: 2 }, { x0: -1, x1: 0 }],
    ['le mur est de la chambre', { x: 8.6, z: 1.8 }, { x0: 8, x1: 9 }],
  ])('un placard contre %s : là, dans le long du mur, et il s’ouvre', (_, doigt, ou) => {
    const id = poser('Placard', { doigt });
    const b = boite(id);
    expect(b.x1 - b.x0).toBeLessThan(b.z1 - b.z0);
    expect(b.x0).toBeGreaterThan(ou.x0 - 0.01);
    expect(b.x1).toBeLessThan(ou.x1 + 0.01);
    expect(motDeLaPiece('Placard', ceQuElleA(st(), id))).toBe('Placard posé');
  });

  it('un balcon au-dessus du séjour : contre sa façade, sous le doigt, avec la porte-fenêtre déjà là', () => {
    const avant = st().openings.length;
    const id = poser('Balcon', { doigt: { x: 2.5, z: -1 } });
    const b = boite(id);
    expect(b.z1).toBeLessThan(0.1);
    expect(b.x0).toBeLessThan(2.6);
    expect(b.x1).toBeGreaterThan(2.5);
    expect(st().openings).toHaveLength(avant);
    expect(motDeLaPiece('Balcon', ceQuElleA(st(), id))).toBe('Balcon posé');
  });

  it('un balcon devant la chambre : sa fenêtre devient la porte-fenêtre, on le dit ; le balcon parti, elle redevient fenêtre', () => {
    const fenetre = () => st().openings.find((o) => o.id.endsWith('fenetre-chambre'))!;
    const avant = { ...fenetre() };
    const combien = st().openings.length;
    const id = poser('Balcon', { doigt: { x: 6.5, z: -1 } });
    const { sol } = murPorteurDe(fenetre(), st().walls);
    expect(st().openings).toHaveLength(combien);
    expect(fenetre().yCenter - fenetre().height / 2 - sol).toBeCloseTo(0, 2);
    expect(segLength(fenetre())).toBeCloseTo(segLength(avant), 3);
    expect(motDeLaPiece('Balcon', ceQuElleA(st(), id))).toBe('Balcon posé, la fenêtre devient sa porte');
    st().removeRoom(id);
    expect(fenetre()).toMatchObject({ type: 'window', height: avant.height, yCenter: avant.yCenter });
    expect(fenetre().pourLeBalcon).toBeUndefined();
  });

  it('renommé « Bureau », le balcon rend la fenêtre aussi', () => {
    const fenetre = () => st().openings.find((o) => o.id.endsWith('fenetre-chambre'))!;
    const avant = { ...fenetre() };
    const id = poser('Balcon', { doigt: { x: 6.5, z: -1 } });
    st().setRoomName(id, 'Bureau');
    expect(fenetre()).toMatchObject({ height: avant.height, yCenter: avant.yCenter });
  });

  it('le balcon glissé ailleurs rend la fenêtre ; une porte-fenêtre qu’on a choisie reste', () => {
    const fenetre = () => st().openings.find((o) => o.id.endsWith('fenetre-chambre'))!;
    const haute = fenetre().yCenter - fenetre().height / 2;
    let id = poser('Balcon', { doigt: { x: 6.5, z: -1 } });
    st().moveRoom(id, 5, 1);
    expect(fenetre().yCenter - fenetre().height / 2).toBeCloseTo(haute, 3);
    st().ouvrirExemple();
    id = poser('Balcon', { doigt: { x: 6.5, z: -1 } });
    st().setModeleOuverture(fenetre().id, 'baie2');
    st().removeRoom(id);
    expect(fenetre().modele).toBe('baie2');
  });
});

describe.each(Object.keys(PLANS))('%s', (plan) => {
  it.each(Object.keys(TUILES) as (keyof typeof TUILES)[])('« %s » glissé contre chaque façade, et contre chaque mur touché', (nom) => {
    PLANS[plan]();
    const mal: string[] = [];
    const loins: number[] = [];
    for (const { w, en } of facades()) {
      for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) for (const d of [0.3, 1, 1.8]) {
        const p = en(t, d);
        const r = juger(`${w.id} à ${t}, ${d} m (${p.x.toFixed(2)} ; ${p.z.toFixed(2)})`, nom, { doigt: p });
        mal.push(...r.mal);
        loins.push(r.loin);
        // Entre les deux fenêtres du séjour, aucun placard ne s'ouvre : il va au mur d'après.
        if (r.loin > (nom === 'Placard' ? 4.5 : 2)) mal.push(`${w.id} à ${t}, ${d} m : posé à ${r.loin.toFixed(1)} m du doigt`);
      }
      mal.push(...juger(`${w.id} touché`, nom, { mur: w.id }).mal);
    }
    expect(loins.length).toBeGreaterThan(60);
    expect(mal).toEqual([]);
  });
});
