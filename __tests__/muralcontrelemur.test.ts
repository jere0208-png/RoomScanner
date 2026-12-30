/**
 * CE QUI SE FIXE AU MUR Y RESTE, MÊME DANS UNE PIÈCE PLEINE — testeur 3D du
 * tour 5 : dans une salle d'eau déjà meublée, le sèche-serviettes trouvait
 * bien son mur, puis le rangement l'écartait de ses voisins… vers le milieu
 * de la pièce, à 60 cm du mur et 30 cm du sol, en l'air. 18 muraux sur 169.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { CATALOG_ITEMS, catalogItem, seFixeAuMur } from '../src/geometry/catalogue';
import { useScanStore } from '../src/store/scanStore';
import type { ObjectData } from 'react-native-room-scan';

const st = () => useScanStore.getState();
const NU = 0.07;
const objet = (id: string) => st().objects.find((o) => o.id === id)!;
/** L'emprise, d'équerre : les pièces de ces épreuves le sont. */
const emprise = (o: ObjectData) => {
  const enLong = Math.abs(o.transform[0]) > 0.5;
  const [w, d] = enLong ? [o.width, o.depth] : [o.depth, o.width];
  return { x0: o.transform[12] - w / 2, x1: o.transform[12] + w / 2, z0: o.transform[14] - d / 2, z1: o.transform[14] + d / 2 };
};
/** Ce qui sépare son DOS du nu du mur qu'il regarde (le dos est en +z local). */
const jourAuDos = (o: ObjectData, W: number, D: number) => {
  const e = emprise(o);
  const ez = { x: o.transform[8], z: o.transform[10] };
  if (Math.abs(ez.z) > 0.5) return ez.z > 0 ? D - NU - e.z1 : e.z0 - NU;
  return ez.x > 0 ? W - NU - e.x1 : e.x0 - NU;
};
const mord = (a: ObjectData, b: ObjectData) => {
  const [p, q] = [emprise(a), emprise(b)];
  const haut = (o: ObjectData) => [o.transform[13] - o.height / 2, o.transform[13] + o.height / 2];
  const [ha, hb] = [haut(a), haut(b)];
  return (
    Math.min(ha[1], hb[1]) - Math.max(ha[0], hb[0]) > 0.05 &&
    Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) > 0.002 &&
    Math.min(p.z1, q.z1) - Math.max(p.z0, q.z0) > 0.002
  );
};
const piece = (W: number, D: number) => {
  st().reset();
  st().commencerAuClavier();
  return st().addRoomRect({ x: 0, z: 0 }, { x: W, z: D }, 'Pièce')!;
};
const murDe = (cote: 'n' | 's' | 'e' | 'o', W: number, D: number) =>
  st().walls.find((w) => {
    const m = { x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 };
    return { n: Math.abs(m.z) < 0.01, s: Math.abs(m.z - D) < 0.01, o: Math.abs(m.x) < 0.01, e: Math.abs(m.x - W) < 0.01 }[cote];
  })!;
const pose = (key: string, x: number, z: number) => objet(st().addObject(catalogItem(key)!, x, z));

it('le sèche-serviettes d’une salle d’eau pleine se pose contre un mur, sans rien chevaucher', () => {
  piece(2.2, 1.8);
  st().addOpening(murDe('e', 2.2, 1.8).id, 'door');
  for (const [k, x, z] of [['doucheItalienne', 0.7, 1.3], ['meubleVasque', 1.7, 0.3], ['wcSuspendu', 0.4, 0.4], ['ll', 1.6, 1.5]] as const) pose(k, x, z);
  const o = pose('secheServiettes', 0.05, 0.9);
  expect(Math.abs(jourAuDos(o, 2.2, 1.8))).toBeLessThan(0.01);
  for (const v of st().objects) if (v.id !== o.id) expect([v.modele, mord(o, v)]).toEqual([v.modele, false]);
});

it('la place voulue est prise : il glisse le long du même mur', () => {
  piece(4, 3);
  const a = pose('meubleHaut', 2, 0.1);
  const b = pose('meubleHaut', 2.2, 0.1);
  expect(jourAuDos(b, 4, 3)).toBeCloseTo(0, 2);
  expect(emprise(b).z0).toBeCloseTo(NU, 2);
  expect(mord(a, b)).toBe(false);
  // Juste à côté, et non à l'autre bout de la pièce.
  expect(Math.abs(b.transform[12] - 2.2)).toBeLessThan(0.65);
});

it('le mur est plein : il va sur un autre, jamais devant une porte', () => {
  piece(3, 2.4);
  pose('armoire', 0.9, 0.4);
  pose('dressing', 2.1, 0.4);
  st().addOpening(murDe('e', 3, 2.4).id, 'door');
  const o = pose('tableauMural', 1.6, 0.1);
  expect(jourAuDos(o, 3, 2.4)).toBeCloseTo(0, 2);
  for (const v of st().objects) if (v.id !== o.id) expect([v.modele, mord(o, v)]).toEqual([v.modele, false]);
  const porte = st().openings[0];
  const e = emprise(o);
  const devant = e.x1 > 3 - NU - 0.05 && Math.min(e.z1, Math.max(porte.a.z, porte.b.z)) - Math.max(e.z0, Math.min(porte.a.z, porte.b.z)) > 0.05;
  expect(devant).toBe(false);
});

it('aucune place nulle part : il garde la sienne, au mur', () => {
  piece(1.6, 1.6);
  for (const [x, z] of [[0.8, 0.4], [0.8, 1.2]] as const) pose('armoire', x, z);
  const o = pose('radiateur', 0.8, 0.1);
  expect(Math.abs(jourAuDos(o, 1.6, 1.6))).toBeLessThan(0.01);
});

it('cent cinquante pièces meublées au hasard : aucun mural en l’air', () => {
  let g = 11;
  const al = () => (g = (g * 16807) % 2147483647) / 2147483647;
  let muraux = 0;
  let chevauchent = 0;
  const enLair: string[] = [];
  for (let e = 0; e < 150; e++) {
    const W = 2 + al() * 2.5;
    const D = 1.7 + al() * 2;
    piece(W, D);
    st().addOpening(murDe('e', W, D).id, 'door');
    for (let i = 0; i < 7; i++) {
      const it = CATALOG_ITEMS[Math.floor(al() * CATALOG_ITEMS.length)];
      if (it.w > W - 0.3 || it.d > D - 0.3) continue;
      const c = Math.floor(al() * 4);
      const p = c === 0 ? [al() * W, 0.15] : c === 1 ? [al() * W, D - 0.15] : c === 2 ? [0.15, al() * D] : [W - 0.15, al() * D];
      const o = pose(it.key, Math.min(W - 0.1, Math.max(0.1, p[0])), Math.min(D - 0.1, Math.max(0.1, p[1])));
      if (!seFixeAuMur(it.key)) continue;
      muraux++;
      const jour = jourAuDos(o, W, D);
      if (Math.abs(jour) > 0.02) enLair.push(`${it.key} ${jour.toFixed(2)}`);
      if (st().objects.some((v) => v.id !== o.id && mord(o, v))) chevauchent++;
    }
  }
  expect(muraux).toBeGreaterThan(150);
  expect(enLair).toEqual([]);
  // Dans une pièce vraiment pleine, au mur et à cheval : cela se voit, et se corrige d'un doigt.
  expect(chevauchent).toBeLessThan(muraux * 0.05);
});
