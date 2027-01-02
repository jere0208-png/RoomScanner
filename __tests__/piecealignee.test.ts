/**
 * LA PIÈCE RESTE OÙ LE DOIGT LA MET, ALIGNÉE ; c'est sa porte qui s'arrange.
 *
 * Recul (02/01/2027) : sur l'exemple, des WC menés à l'angle de la façade s'en
 * écartaient de trente centimètres, puis de soixante-seize, pour que leur porte
 * évite un meuble. La maison vidée de ses meubles dit où la pièce doit aller :
 * meublée, elle doit aller au même endroit, et sa porte glisse, change de sens,
 * coulisse, ou le meuble fait un pas de côté.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { ceQuElleA, motDeLaPiece } from '../src/ui/motDeLaPiece';
import { pointInPolygon } from '../src/geometry/appearance';
import { battantsDesPortes, meublesQuiBloquent } from '../src/geometry/passage';
import { roomParts, segLength, solDesMurs, type Pt } from '../src/geometry/floorplan';

const st = () => useScanStore.getState();
const PLANS: Record<string, () => void> = {
  exemple: () => st().ouvrirExemple(),
  studio: () => st().ouvrirLogement('studio'),
  t2: () => st().ouvrirLogement('t2'),
  t3: () => st().ouvrirLogement('t3'),
};
const TUILES: [string, number, number][] = [['WC', 1.4, 1], ['Salle de bains', 2.4, 2], ['Chambre', 3.4, 3]];
const contour = (id: string) => roomParts(st().walls, st().rooms).find((p) => p.roomId === id)?.surface?.pts ?? [];
const boite = (id: string) => {
  const pts = contour(id);
  return [Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x)), Math.min(...pts.map((p) => p.z)), Math.max(...pts.map((p) => p.z))];
};
const bloquees = () => meublesQuiBloquent(battantsDesPortes(st().openings, st().walls, st().rooms), st().objects, solDesMurs(st().walls));

/** Dehors, le long de chaque façade, à quarante centimètres : aux deux bouts et au milieu. */
const points = (): Pt[] =>
  st().walls.flatMap((w) => {
    const siennes = st().rooms.filter((r) => r.wallIds?.includes(w.id));
    const L = segLength(w);
    if (w.type !== 'wall' || siennes.length !== 1 || L < 0.9) return [];
    const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
    const en = (t: number, d: number) => ({ x: w.a.x + u.x * L * t - u.z * d, z: w.a.z + u.z * L * t + u.x * d });
    const k = pointInPolygon(en(0.5, 0.2), contour(siennes[0].id)) ? -1 : 1;
    return [0.1, 0.5, 0.9].map((t) => en(t, 0.4 * k));
  });

describe('l’angle de l’exemple', () => {
  it.each([6.6, 5.2])('des WC au doigt, z = %s : au ras de l’angle, et la porte s’ouvre', (z) => {
    st().ouvrirExemple();
    const photo = () => JSON.stringify([st().walls, st().openings, st().rooms, st().objects, st().fixtures]);
    const avant = photo();
    const id = st().poserUnePiece(1.4, 1, 'WC', { doigt: { x: 0.8, z } })!;
    expect(boite(id)[0]).toBeCloseTo(0, 1);
    expect(bloquees().has(ceQuElleA(st(), id).entree!)).toBe(false);
    st().undo();
    expect(photo()).toBe(avant);
  });
});

/** Un évier, une baignoire, un lit que rien n'écarte derrière tout le mur : elle fait un pas, et sa porte s'ouvre ; sinon elle reste, et c'est dit. */
const UN_PAS: Record<string, number> = { exemple: 5, studio: 2, t2: 7, t3: 2 };

it.each(Object.keys(PLANS))('%s : meublé ou vide, la pièce va à la même place', (plan) => {
  PLANS[plan]();
  const mal: string[] = [];
  let [pas, essais] = [0, 0];
  for (const doigt of points()) for (const [nom, l, p] of TUILES) {
    PLANS[plan]();
    useScanStore.setState({ objects: [] });
    const la = boite(st().poserUnePiece(l, p, nom, { doigt })!);
    PLANS[plan]();
    const meubles = JSON.stringify(st().objects);
    const id = st().poserUnePiece(l, p, nom, { doigt })!;
    const ecart = Math.max(...boite(id).map((v, i) => Math.abs(v - la[i])));
    const q = ceQuElleA(st(), id);
    const bute = bloquees().has(q.entree ?? '');
    essais++;
    if (ecart > 0.01) pas++;
    if (ecart > 1 || (ecart > 0.01 && bute)) mal.push(`${nom} au doigt ${doigt.x.toFixed(2)} ; ${doigt.z.toFixed(2)} : à ${ecart.toFixed(2)} m de là${bute ? ', et la porte bute' : ''}`);
    // Un meuble s'est écarté : la porte s'ouvre, sinon on l'aurait bougé pour rien.
    if (bute && JSON.stringify(st().objects) !== meubles) mal.push(`${nom} au doigt ${doigt.x.toFixed(2)} ; ${doigt.z.toFixed(2)} : un meuble s’écarte, et la porte bute`);
    if (bute && !/la porte bute sur/.test(motDeLaPiece(nom, q))) mal.push(`${nom} au doigt ${doigt.x.toFixed(2)} ; ${doigt.z.toFixed(2)} : la porte bute, sans un mot`);
  }
  expect(essais).toBeGreaterThan(50);
  expect(mal).toEqual([]);
  expect(pas).toBe(UN_PAS[plan]);
}, 90000);
