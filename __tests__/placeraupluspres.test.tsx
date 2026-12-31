/**
 * « PLACER LE MEUBLE » NE TRAVERSE RIEN — refus « fonction », 31/12/2026 :
 * « 60 » demandé à un canapé qui n'a que 21 cm l'envoyait dans le mur sans un
 * mot, « 900 » sortait le lit de la maison, et une table de biais se posait
 * sur le fauteuil.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { ecartsDuMeuble, facesDesMurs, meublesQuiSeChevauchent, placerAuPlusPres, roomParts, toFootprint, type WallSeg } from '../src/geometry/floorplan';
import { pointInPolygon } from '../src/geometry/appearance';
import { useScanStore } from '../src/store/scanStore';
import type { ObjectData } from 'react-native-room-scan';

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25,
});
const meuble = (id: string, category: string, x: number, z: number, w: number, d: number, h: number, cap = 0) => {
  const [c, s] = [Math.cos(cap), Math.sin(cap)];
  return { id, category, width: w, depth: d, height: h, transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, h / 2, z, 1] } as unknown as ObjectData;
};
const murs = [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('o', 0, 4, 0, 0)];
const faces = facesDesMurs(murs);
const piece = roomParts(murs)[0];

function placer(o: ObjectData, vers: { x: number; z: number }, voulu: number, autres: ObjectData[] = []) {
  const cote = ecartsDuMeuble(o, autres, piece, murs, faces)
    .map((e, i) => [i, e.dir.x * vers.x + e.dir.z * vers.z])
    .sort((a, b) => b[1] - a[1])[0][0];
  const p = placerAuPlusPres(o, cote, voulu, [o, ...autres], piece, murs, faces)!;
  const t = [...o.transform];
  t[12] = p.centre.x;
  t[14] = p.centre.z;
  return { ...p, relu: ecartsDuMeuble({ ...o, transform: t }, autres, piece, murs, faces)[cote].ecart!, pose: { ...o, transform: t } };
}
const G = { x: -1, z: 0 };
const D = { x: 1, z: 0 };

it('la place y est : la distance demandée, à deux millimètres', () => {
  const lit = meuble('lit', 'bed', 2.5, 2, 1.4, 1.9, 0.5);
  for (const v of [0, 0.35, 1.2]) {
    const r = placer(lit, G, v);
    expect(r.ecart).toBeCloseTo(v, 2);
    expect(r.relu).toBeCloseTo(v, 2);
  }
});

it('trop loin : il s’arrête au mur d’en face, et dit ce qu’il a', () => {
  const lit = meuble('lit', 'bed', 2.5, 2, 1.4, 1.9, 0.5);
  const r = placer(lit, G, 9);
  expect(r.ecart).toBeLessThan(3.6);
  expect(r.ecart).toBeGreaterThan(3.3);
  expect(r.relu).toBeCloseTo(r.ecart, 2);
  expect(r.centre.x + 0.7).toBeLessThanOrEqual(5.001);
});

it('déjà contre le mur, il ne bouge pas', () => {
  const lit = meuble('lit', 'bed', 2.5, 2, 1.4, 1.9, 0.5);
  const contre = placer(lit, D, 0).pose;
  const x = contre.transform[12];
  const table = meuble('basse', 'table', 2.6, 2, 1, 0.6, 0.4);
  const r = placer(contre, G, 0.9, [table]);
  expect(r.centre.x).toBeCloseTo(x, 3);
});

it('un meuble qui ne dépasse que d’un coin l’arrête quand même', () => {
  const lit = meuble('lit', 'bed', 2.5, 2, 1.4, 1.9, 0.5);
  const chevet = meuble('chevet', 'storage', 4, 1.2, 0.4, 0.4, 0.5);
  const r = placer(lit, D, 0, [chevet]);
  expect(r.centre.x + 0.7).toBeCloseTo(3.8, 2);
  expect(r.ecart).toBeGreaterThan(0.9);
});

it('de biais : aucun coin dans un mur ni dans le fauteuil', () => {
  const table = meuble('table', 'table', 2, 2, 1.6, 0.9, 0.75, (37 * Math.PI) / 180);
  const fauteuil = meuble('fauteuil', 'chair-large', 4, 2.4, 0.8, 0.8, 0.9);
  for (const vers of [D, G, { x: 0, z: 1 }, { x: 0, z: -1 }]) {
    const r = placer(table, vers, 0, [fauteuil]);
    const f = toFootprint(r.pose);
    const [c, s] = [Math.cos(f.yaw), Math.sin(f.yaw)];
    for (const [i, j] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
      const x = f.cx + (i * f.width * c) / 2 - (j * f.depth * s) / 2;
      const z = f.cz + (i * f.width * s) / 2 + (j * f.depth * c) / 2;
      expect([vers, x > -0.02 && x < 5.02 && z > -0.02 && z < 4.02]).toEqual([vers, true]);
      expect([vers, Math.abs(x - 4) < 0.38 && Math.abs(z - 2.4) < 0.38]).toEqual([vers, false]);
    }
  }
});

/* Chaque meuble de l'appartement exemple, chaque côté : ni dehors, ni dans un voisin (les chaises rangées sous leur table exceptées). */
it('l’appartement exemple : aucun meuble ne sort ni n’entre dans un autre', () => {
  useScanStore.getState().ouvrirExemple();
  const { walls, rooms, objects } = useScanStore.getState();
  const pieces = roomParts(walls, rooms);
  const f = facesDesMurs(walls);
  const chocs = (l: ObjectData[]) =>
    meublesQuiSeChevauchent(
      l.map((o) => {
        const e = toFootprint(o);
        return { ...e, id: o.id, y0: e.yCenter - e.height / 2, y1: e.yCenter + e.height / 2 };
      }),
    )
      .filter((p) => !(p.some((x) => /tableRepas|bureau-/.test(x)) && p.some((x) => /chaise|fauteuilBureau/.test(x))))
      .map((p) => p.join(' × '));
  const avant = chocs(objects);
  const fautes: string[] = [];
  let essais = 0;
  for (const o of objects) {
    const part = pieces.find((p) => p.roomId === o.roomId);
    if (!part) continue;
    for (let cote = 0; cote < 4; cote++) {
      for (const voulu of [0, 0.6, 9]) {
        const p = placerAuPlusPres(o, cote, voulu, objects, part, walls, f);
        if (!p) continue;
        essais += 1;
        const t = [...o.transform];
        t[12] = p.centre.x;
        t[14] = p.centre.z;
        const ici = `${o.id} côté ${cote} à ${voulu}`;
        if (!pieces.some((r) => pointInPolygon(p.centre, r.surface!.pts))) fautes.push(`${ici} : dehors`);
        for (const c of chocs(objects.map((x) => (x.id === o.id ? { ...o, transform: t } : x)))) if (!avant.includes(c)) fautes.push(`${ici} : ${c}`);
      }
    }
  }
  expect(essais).toBeGreaterThan(150);
  expect(fautes).toEqual([]);
});

/* La poignée « Pivoter » lâche le meuble là où il est : la table à manger partait à 1,20 m, chassée par ses chaises. */
it('tourner un meuble ne le fait pas sauter', () => {
  const st = () => useScanStore.getState();
  const sauts: string[] = [];
  st().ouvrirExemple();
  for (const { id } of st().objects) {
    for (const deg of [21, 37, 60]) {
      st().ouvrirExemple();
      const o = st().objects.find((x) => x.id === id)!;
      const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
      const [a, b] = [o.transform[0], o.transform[2]];
      const t = [...o.transform];
      t[0] = a * c - b * s;
      t[2] = b * c + a * s;
      t[8] = -t[2];
      t[10] = t[0];
      useScanStore.setState({ objects: st().objects.map((x) => (x.id === id ? { ...x, transform: t } : x)) });
      st().rangerMeuble(id, t[12], t[14], `yaw:${id}`);
      const p = st().objects.find((x) => x.id === id)!.transform;
      const d = Math.hypot(p[12] - t[12], p[14] - t[14]);
      if (d > Math.max(0.6, Math.hypot(o.width, o.depth) / 2)) sauts.push(`${id} ${deg}° ${d.toFixed(2)}`);
    }
  }
  expect(sauts).toEqual([]);
  // La table à manger, elle, ne bouge pas : ses chaises ne la chassent plus.
  st().ouvrirExemple();
  const table = st().objects.find((x) => /tableRepas/.test(x.id))!;
  st().rangerMeuble(table.id, table.transform[12], table.transform[14] + 0.5);
  const p = st().objects.find((x) => x.id === table.id)!.transform;
  expect(Math.hypot(p[12] - table.transform[12], p[14] - table.transform[14] - 0.5)).toBeLessThan(0.05);
});
