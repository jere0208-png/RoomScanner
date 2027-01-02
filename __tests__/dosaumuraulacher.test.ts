/**
 * LÂCHÉ PRÈS D'UN MUR, IL LUI TOURNE LE DOS — novice : un meuble télé glissé du
 * mur du haut vers celui d'en face, lâché à quinze centimètres, montrait son dos
 * au canapé. Seul le cap change, et seulement au bout d'un glissé : la place reste
 * celle du doigt, et la rotation choisie à la main ne se touche pas.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import type { ObjectData } from 'react-native-room-scan';
import { catalogItem } from '../src/geometry/catalogue';
import { roomParts } from '../src/geometry/floorplan';
import { mursDAccroche, useScanStore } from '../src/store/scanStore';
import { PRETS } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
const objet = (id: string) => st().objects.find((o) => o.id === id)!;
const cap = (o: ObjectData) => Math.atan2(o.transform[2], o.transform[0]);
const ou = (o: ObjectData) => ({ x: o.transform[12], z: o.transform[14] });
/** Le regard du meuble (−z local) : où va sa façade. */
const dos = (o: ObjectData) => ({ x: o.transform[8], z: o.transform[10] });
const meme = (a: number, b: number) => Math.abs(Math.sin((a - b) / 2)) < 1e-3;

/** Le lâcher de la poignée, tel que `ObjectDragHandle` l'écrit ; en route, l'image d'avant a pu le tourner. */
function glisser(id: string, x: number, z: number) {
  const o = objet(id);
  const accroche = mursDAccroche(st(), id)?.(x, z, null) ?? null;
  st().setObjectCenter(id, x, z, true, accroche?.yaw);
  st().rangerMeuble(id, x, z, undefined, false);
  return { avant: o, apres: objet(id) };
}
const L = 5;
const P = 4;
/** Une pièce de 5 × 4 (axes), tournée de `angle` ; `monde` mène de la pièce au plan. */
function piece(angle = 0) {
  st().reset();
  st().commencerAuClavier();
  st().addRoomBox(L, P, 'Séjour');
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const b = { x: Math.min(...st().walls.flatMap((w) => [w.a.x, w.b.x])), z: Math.min(...st().walls.flatMap((w) => [w.a.z, w.b.z])) };
  const t = (p: { x: number; z: number }) => ({ x: (p.x - b.x) * c - (p.z - b.z) * s, z: (p.x - b.x) * s + (p.z - b.z) * c });
  useScanStore.setState({ walls: st().walls.map((w) => ({ ...w, a: t(w.a), b: t(w.b) })) });
  return (x: number, z: number) => ({ x: x * c - z * s, z: x * s + z * c });
}
const poser = (cle: string, p: { x: number; z: number }, yaw: number) => {
  const id = st().addObject(catalogItem(cle)!, p.x, p.z);
  useScanStore.setState({
    objects: st().objects.map((o) => {
      if (o.id !== id) return o;
      const t = [...o.transform];
      [t[0], t[2], t[8], t[10], t[12], t[14]] = [Math.cos(yaw), Math.sin(yaw), -Math.sin(yaw), Math.cos(yaw), p.x, p.z];
      return { ...o, transform: t };
    }),
  });
  return id;
};
/** Chaque mur : sa direction vers dehors, et le point à `d` de son axe. */
const MURS = {
  haut: { n: [0, -1], a: (d: number) => [2.5, d] },
  bas: { n: [0, 1], a: (d: number) => [2.5, P - d] },
  gauche: { n: [-1, 0], a: (d: number) => [d, 2] },
  droite: { n: [1, 0], a: (d: number) => [L - d, 2] },
} as const;
const EN_FACE = { haut: 'bas', bas: 'haut', gauche: 'droite', droite: 'gauche' } as const;
const capDos = ([x, z]: readonly [number, number] | readonly number[], angle: number) => Math.atan2(-x, z) + angle;

describe.each([0, 0.3, 1.2])('pièce tournée de %s rad', (angle) => {
  describe.each(['meubleTv', 'canape3', 'commode', 'lit90', 'biblio', 'bureau'])('%s', (cle) => {
    it.each(['haut', 'bas', 'gauche', 'droite'] as const)('d’un mur à celui d’en face (%s)', (vers) => {
      for (const jour of [0.02, 0.08, 0.15, 0.22]) {
        const monde = piece(angle);
        const item = catalogItem(cle)!;
        const de = MURS[EN_FACE[vers]];
        const [x0, z0] = de.a(0.07 + item.d / 2 + 0.005);
        const id = poser(cle, monde(x0, z0), capDos(de.n, angle));
        const [x, z] = MURS[vers].a(0.07 + item.d / 2 + jour);
        const p = monde(x, z);
        const { apres } = glisser(id, p.x, p.z);
        expect([jour, meme(cap(apres), capDos(MURS[vers].n, angle))]).toEqual([jour, true]);
        // Aucun aimant : la place est celle du doigt.
        expect(Math.hypot(ou(apres).x - p.x, ou(apres).z - p.z)).toBeLessThan(0.002);
      }
    });
  });
});

it('le flanc près du mur : il tourne s’il en a la place', () => {
  piece();
  const id = poser('commode', { x: 2.5, z: 0.32 }, capDos([0, -1], 0));
  const w = catalogItem('commode')!.w;
  const { apres } = glisser(id, 0.07 + w / 2 + 0.12, 2);
  expect(dos(apres).x).toBeCloseTo(-1, 3);
});

it('au large, et longeant son mur, son cap ne bouge pas', () => {
  piece();
  const id = poser('meubleTv', { x: 2.5, z: 0.3 }, capDos([0, -1], 0));
  const avant = cap(objet(id));
  for (const [x, z] of [[2.5, 2], [1.2, 0.4], [0.95, 0.45], [3.9, 0.3], [2.5, 3.2]]) expect([x, z, meme(cap(glisser(id, x, z).apres), avant)]).toEqual([x, z, true]);
});

it('tourné à la main, il garde ce sens ; les flèches et « à tant du mur » ne tournent rien', () => {
  piece();
  const id = poser('meubleTv', { x: 2.5, z: 2 }, capDos([0, -1], 0));
  const avant = cap(objet(id));
  st().setObjectCenter(id, 2.5, P - 0.45);
  expect(meme(cap(objet(id)), avant)).toBe(true);
  st().rotateObject(id, 1);
  const choisi = cap(objet(id));
  for (const [x, z] of [[2.5, 3.6], [1, 2], [2.5, 0.5]]) expect(meme(cap(glisser(id, x, z).apres), choisi)).toBe(true);
});

it('ce qu’il porte tourne avec lui, et un seul « Annuler » rend tout', () => {
  piece();
  const id = poser('meubleTv', { x: 2.5, z: 0.35 }, capDos([0, -1], 0));
  const m = objet(id);
  const tv = st().addObject(catalogItem('tvPied')!, ou(m).x + 0.2, ou(m).z);
  const d = { x: ou(objet(tv)).x - ou(m).x, z: ou(objet(tv)).z - ou(m).z };
  const [avantM, avantTv] = [objet(id).transform, objet(tv).transform];
  const { apres } = glisser(id, 2.5, P - 0.45);
  expect(dos(apres).z).toBeCloseTo(1, 3);
  const e = { x: ou(objet(tv)).x - ou(apres).x, z: ou(objet(tv)).z - ou(apres).z };
  // Un demi-tour : sa télé est passée de l'autre côté, et regarde comme lui.
  expect([e.x, e.z]).toEqual([expect.closeTo(-d.x, 3), expect.closeTo(-d.z, 3)]);
  expect(meme(cap(objet(tv)), Math.atan2(avantTv[2], avantTv[0]) + Math.PI)).toBe(true);
  st().undo();
  expect(objet(id).transform).toEqual(avantM);
  expect(objet(tv).transform).toEqual(avantTv);
});

it('s’il fallait l’écarter d’un voisin pour le tourner, il garde son sens', () => {
  piece();
  const id = poser('biblio', { x: 2.5, z: 0.3 }, capDos([0, -1], 0));
  const w = catalogItem('biblio')!.w;
  const x = 0.07 + w / 2 + 0.1;
  // Une plante juste à côté : tourné, il la mordrait.
  poser('planteHaute', { x, z: 2 + (catalogItem('biblio')!.d + catalogItem('planteHaute')!.d) / 2 + 0.05 }, 0);
  const { avant, apres } = glisser(id, x, 2);
  expect(meme(cap(apres), cap(avant))).toBe(true);
  expect(ou(apres).x).toBeCloseTo(x, 3);
});

it.each(['exemple', 'Studio', 'T2', 'T3'])('les meubles du logement %s aussi se retournent', (plan) => {
  PRETS[plan]();
  const o = st().objects.find((m) => /^(meubleTv|canape|commode)/.test(m.modele ?? ''))!;
  const part = roomParts(st().walls, st().rooms).find((p) => p.roomId === o.roomId)!;
  // Seul dans sa pièce, amené au milieu puis tourné de dos par un lâcher en face.
  useScanStore.setState({ objects: [o] });
  const nu = part.surface!.nu ?? part.surface!.pts;
  const face = { x: -dos(o).x, z: -dos(o).z };
  const loin = Math.max(...nu.map((p) => (p.x - ou(o).x) * face.x + (p.z - ou(o).z) * face.z));
  const d = loin - o.depth / 2 - 0.12;
  const avant = cap(o);
  const { apres } = glisser(o.id, ou(o).x + face.x * d, ou(o).z + face.z * d);
  expect([meme(cap(apres), avant), meme(cap(apres), avant + Math.PI)]).toEqual([false, true]);
});
