/**
 * UNE PIÈCE DESSINÉE GARDE LA COTE QU'ON LUI A VOULUE — et ses voisines les leurs.
 *
 * Le patron veut qu'on crée soi-même un appartement complet, pièce par pièce.
 * Une largeur tapée devenait celle du mur d'appui, et retailler le salon
 * rognait la chambre d'à côté.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';
import { etendueDeLaPiece, insidePoly, roomParts, type WallSeg } from '../src/geometry/floorplan';

const st = () => useScanStore.getState();
const surface = (id: string) => roomParts(st().walls, st().rooms).find((p) => p.roomId === id)!.surface!;
/** Ce que le plan écrit : gauche-droite × haut-bas, au nu. */
const cotes = (id: string) => {
  const s = surface(id);
  const q = s.nu ?? s.pts;
  const e = (k: 'x' | 'z') => Math.max(...q.map((p) => p[k])) - Math.min(...q.map((p) => p[k]));
  return `${e('x').toFixed(2)} × ${e('z').toFixed(2)}${s.exact ? '' : ' ouverte'}`;
};
const plan = () => Object.fromEntries(st().rooms.map((r) => [r.name, cotes(r.id)]));
const nu = (id: string) => {
  const s = surface(id);
  const q = s.nu ?? s.pts;
  return { x0: Math.min(...q.map((p) => p.x)), x1: Math.max(...q.map((p) => p.x)), z0: Math.min(...q.map((p) => p.z)), z1: Math.max(...q.map((p) => p.z)) };
};
const communs = (a: string, b: string) => {
  const de = (id: string) => st().rooms.find((r) => r.id === id)!.wallIds!;
  return de(a).filter((w) => de(b).includes(w)).length;
};
/** Deux pièces l'une sur l'autre. */
const chevauchent = () => {
  const c = st().rooms.map((r) => surface(r.id).pts);
  return c.some((a, i) =>
    c.slice(i + 1).some((b) => {
      const g = (p: { x: number; z: number }[]) => ({ x: p.reduce((s, q) => s + q.x, 0) / p.length, z: p.reduce((s, q) => s + q.z, 0) / p.length });
      return insidePoly(g(a), b) || insidePoly(g(b), a);
    }),
  );
};
/** Une pièce telle que l'iPhone la rend. */
const relever = (id: string, x: number, z: number, L: number, P: number) => {
  const murs = [
    [x, z, x + L, z],
    [x + L, z, x + L, z + P],
    [x + L, z + P, x, z + P],
    [x, z + P, x, z],
  ].map((s, i) => ({ id: `${id}${i + 1}`, type: 'wall', a: { x: s[0], z: s[1] }, b: { x: s[2], z: s[3] }, height: 2.5, yCenter: 1.25, roomId: id }));
  useScanStore.setState({
    walls: [...st().walls, ...murs],
    rooms: [...st().rooms, { id, name: id, floor: null, wallIds: murs.map((w) => w.id) }],
  } as never);
  return id;
};
/** Posée au large : une pièce ajoutée s'accole seule, ici c'est le doigt qui l'accroche. */
const dessiner = (nom: string, L: number, P: number) => {
  const id = st().addRoomLibre(L, P, nom, { auNu: true })!;
  if (st().rooms.length > 1) st().moveRoom(id, 40, 40, false);
  return id;
};
type Cote = 'droite' | 'gauche' | 'haut' | 'bas';
/** Lâchée à dix centimètres près contre `a`, alignée sur son début. */
const coller = (b: string, a: string, cote: Cote) => {
  const [A, B] = [nu(a), nu(b)];
  const [dx, dz] = {
    droite: [A.x1 + 0.24 - B.x0, A.z0 - B.z0],
    gauche: [A.x0 - 0.24 - B.x1, A.z0 - B.z0],
    haut: [A.x0 - B.x0, A.z0 - 0.24 - B.z1],
    bas: [A.x0 - B.x0, A.z1 + 0.24 - B.z0],
  }[cote];
  st().moveRoom(b, dx, dz);
  expect(communs(a, b)).toBeGreaterThan(0);
};
const retailler = (id: string, L: number, P: number) => st().resizeRoom(id, L, P, { auNu: true });

beforeEach(() => st().reset());

describe.each(['dessiné', 'relevé'])('un salon %s de 5,00 × 4,00', (genre) => {
  const salon = () => (genre === 'relevé' ? relever('Salon', 0, 0, 5, 4) : dessiner('Salon', 5, 4));
  const murDroit = () => st().walls.find((w) => Math.abs(w.a.x - w.b.x) < 1e-3 && nu(st().rooms[0].id).x1 - 0.2 < w.a.x)!;

  it.each([3, 3.6, 3.8, 3.86, 3.95, 4, 4.05, 4.15, 5.2])('une chambre accolée à son mur fait les %s m qu’on a tapés', (L) => {
    const s = salon();
    const c = st().addRoomBox(L, 2.9, 'Chambre', murDroit().id, { auNu: true })!;
    expect(plan()).toEqual({ Salon: '5.00 × 4.00', Chambre: `2.90 × ${L.toFixed(2)}` });
    expect(communs(s, c)).toBe(1);
  });

  it.each(['droite', 'gauche', 'haut', 'bas'] as const)('retaillé, il garde la chambre accrochée %s à ses cotes', (cote) => {
    const s = salon();
    const c = dessiner('Chambre', 3.2, 2.9);
    coller(c, s, cote);
    for (const [L, P] of [
      [5.4, 4.3],
      [4.1, 3.5],
      [5, 4],
    ]) {
      retailler(s, L, P);
      expect(plan()).toEqual({ Salon: `${L.toFixed(2)} × ${P.toFixed(2)}`, Chambre: '3.20 × 2.90' });
      expect(communs(s, c)).toBeGreaterThan(0);
      expect(chevauchent()).toBe(false);
    }
  });

  it('pris entre deux pièces, il s’élargit en poussant la seconde, et ce qui est derrière elle', () => {
    const s = salon();
    const g = dessiner('Gauche', 2, 3);
    coller(g, s, 'gauche');
    const d = dessiner('Droite', 3, 3);
    coller(d, s, 'droite');
    const b = dessiner('Bout', 2, 2);
    coller(b, d, 'droite');
    const avant = nu(b).x0;
    retailler(s, 5.6, 4);
    expect(plan()).toEqual({ Salon: '5.60 × 4.00', Gauche: '2.00 × 3.00', Droite: '3.00 × 3.00', Bout: '2.00 × 2.00' });
    expect(nu(b).x0 - avant).toBeCloseTo(0.6, 3);
    for (const [p, q] of [[g, s], [s, d], [d, b]]) expect(communs(p, q)).toBeGreaterThan(0);
  });

  it('quatre pièces en carré : chacune garde les siennes', () => {
    const s = salon();
    const c = dessiner('Chambre', 3, 4);
    coller(c, s, 'droite');
    const k = dessiner('Cuisine', 5, 3);
    coller(k, s, 'bas');
    const b = dessiner('Bain', 3, 3);
    coller(b, c, 'bas');
    retailler(s, 5.5, 4.2);
    expect(plan()).toEqual({ Salon: '5.50 × 4.20', Chambre: '3.00 × 4.00', Cuisine: '5.00 × 3.00', Bain: '3.00 × 3.00' });
    expect(chevauchent()).toBe(false);
    // La cuisine mesure autant après coup : elle se retaille aussi, et personne d'autre ne change.
    retailler(k, 5.5, 3);
    expect(plan()).toEqual({ Salon: '5.50 × 4.20', Chambre: '3.00 × 4.00', Cuisine: '5.50 × 3.00', Bain: '3.00 × 3.00' });
    expect(chevauchent()).toBe(false);
  });

  it('la chambre poussée emporte ses meubles, ses prises et sa porte ; « Annuler » rend tout', () => {
    const s = salon();
    const c = dessiner('Chambre', 3.2, 2.9);
    coller(c, s, 'droite');
    const loin = st().walls.reduce((p, w) => (Math.min(w.a.x, w.b.x) > Math.min(p.a.x, p.b.x) ? w : p));
    const N = nu(c);
    useScanStore.setState({
      openings: [{ id: 'porte', type: 'door', a: { x: loin.a.x, z: N.z0 + 1 }, b: { x: loin.a.x, z: N.z0 + 1.8 }, height: 2.04, yCenter: 1.02 }],
      fixtures: [{ id: 'prise', kind: 'prise', wallId: loin.id, along: 1, height: 0.25, side: 1 }],
      objects: [{ id: 'lit', category: 'bed', width: 1.4, depth: 1.9, height: 0.5, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, N.x0 + 1.5, 0.25, N.z0 + 1.4, 1], roomId: c }],
      notes: [{ id: 'note', at: { x: N.x0 + 1, z: N.z0 + 1 }, text: 'ici' }],
    } as never);
    const avant = { walls: st().walls, rooms: st().rooms, openings: st().openings, objects: st().objects, fixtures: st().fixtures, notes: st().notes };
    st().resizeRoomSide(s, 'largeur+', 0.5);
    const pas = nu(c).x0 - N.x0;
    expect(pas).toBeCloseTo(0.5, 3);
    expect(st().openings[0].a.x - loin.a.x).toBeCloseTo(0.5, 3);
    expect(st().objects[0].transform[12] - (N.x0 + 1.5)).toBeCloseTo(0.5, 3);
    expect(st().notes[0].at.x - (N.x0 + 1)).toBeCloseTo(0.5, 3);
    const f = st().fixtures[0];
    const w = st().walls.find((x) => x.id === f.wallId) as WallSeg;
    expect(Math.min(w.a.x, w.b.x)).toBeCloseTo(loin.a.x + 0.5, 3);
    st().undo();
    expect({ walls: st().walls, rooms: st().rooms, openings: st().openings, objects: st().objects, fixtures: st().fixtures, notes: st().notes }).toEqual(avant);
  });
});

it('rogné, il garde chez lui sa prise et sa porte du bout de mur disparu', () => {
  const s = dessiner('Salon', 6, 4);
  const c = dessiner('Chambre', 3.2, 2.9);
  coller(c, s, 'bas');
  // Le bas du salon : 3,34 m partagés avec la chambre, le reste à lui seul.
  const N = nu(s);
  const reste = st().walls.find((w) => Math.abs(w.a.z - w.b.z) < 1e-3 && Math.abs(w.a.z - (N.z1 + 0.07)) < 1e-3 && Math.max(w.a.x, w.b.x) > N.x1)!;
  const partage = st().walls.find((w) => st().rooms.every((r) => r.wallIds!.includes(w.id)))!;
  const vers = (w: WallSeg) => ((w.b.x - w.a.x > 0) === (N.z1 < w.a.z) ? -1 : 1);
  useScanStore.setState({
    openings: [{ id: 'porte', type: 'door', a: { x: N.x1 - 1.2, z: reste.a.z }, b: { x: N.x1 - 0.4, z: reste.a.z }, height: 2.04, yCenter: 1.02 }],
    fixtures: [
      { id: 'bout', kind: 'prise', wallId: reste.id, along: 1, height: 0.25, side: vers(reste) },
      { id: 'mitoyen', kind: 'prise', wallId: partage.id, along: partage.a.x < partage.b.x ? 3 : 0.34, height: 0.25, side: vers(partage) },
    ],
  } as never);
  retailler(s, 2.5, 4);
  expect(plan()).toEqual({ Salon: '2.50 × 4.00', Chambre: '3.20 × 2.90' });
  const siens = st().rooms.find((r) => r.id === s)!.wallIds!;
  expect(st().fixtures.map((f) => siens.includes(f.wallId))).toEqual([true, true]);
  const [p] = st().openings;
  expect(Math.abs(p.a.x - p.b.x)).toBeCloseTo(0.8, 3);
  expect(Math.max(p.a.x, p.b.x)).toBeLessThan(nu(s).x1 + 0.07);
  expect(Math.min(p.a.x, p.b.x)).toBeGreaterThan(nu(s).x0);
});

/*
  AU HASARD, POUR CE QU'ON N'A PAS IMAGINÉ : des appartements de quatre à six
  pièces, accolées ou glissées, puis retaillées dans tous les sens.
*/
it('dans des appartements tirés au sort, seule la pièce retaillée change, et elle fait ce qu’on a tapé', () => {
  let g = 1;
  const de = (a: number, b: number) => {
    g = (g * 16807) % 2147483647;
    return Math.round((a + (g / 2147483647) * (b - a)) * 100) / 100;
  };
  const un = <T,>(l: T[]) => l[Math.min(l.length - 1, Math.floor(de(0, l.length)))];
  let [faits, cedent, refus] = [0, 0, 0];
  for (let graine = 1; graine <= 30; graine++) {
    g = graine * 7919;
    st().reset();
    if (graine % 2) relever('P0', 0, 0, de(3, 6), de(3, 5));
    else dessiner('P0', de(2, 6), de(2, 5));
    for (let i = 1; i < 4 + (graine % 3); i++) st().addRoomBox(de(1.5, 5), de(1.5, 4), `P${i}`, un(st().walls).id, { auNu: true });
    if (chevauchent() || Object.values(plan()).some((c) => c.includes('ouverte'))) continue;
    for (let k = 0; k < 3; k++) {
      const elle = un(st().rooms);
      const [L, P] = [de(1.5, 6), de(1.5, 5)];
      const avant = plan();
      useAstuce.setState({ courante: null, file: [] });
      retailler(elle.id, L, P);
      // Un vide se comble : la voisine qui cède est nommée (choix 101). Ou bien, là où rien ne va, la taille ne bouge pas et l'app le dit.
      const mot = useAstuce.getState().courante?.texte ?? '';
      const apres = plan();
      if (/^Taille inchangée/.test(mot)) {
        expect(apres).toEqual(avant);
        refus++;
        continue;
      }
      if (/aussi de taille/.test(mot)) cedent++;
      else expect({ graine, k, ...apres }).toEqual({ graine, k, ...avant, [elle.name]: `${L.toFixed(2)} × ${P.toFixed(2)}` });
      expect(apres[elle.name]).toBe(`${L.toFixed(2)} × ${P.toFixed(2)}`);
      expect(chevauchent()).toBe(false);
      faits++;
    }
  }
  expect(faits).toBeGreaterThan(60);
  expect(cedent).toBeLessThan(faits / 10);
  expect(refus).toBeLessThan(2);
});

it('accrochée, une pièce neuve se tire encore par ses bords', () => {
  const s = dessiner('Salon', 5, 4);
  const c = dessiner('Chambre', 3.2, 2.9);
  coller(c, s, 'droite');
  st().resizeRoomSide(c, 'largeur+', 0.4);
  expect(plan()).toEqual({ Salon: '5.00 × 4.00', Chambre: '3.60 × 2.90' });
});

it('une pièce qui se pose à quelques centimètres d’un mur s’y accroche, fermée et à ses cotes', () => {
  // La place libre tombe à 5 cm de l'alignement : deux côtés se prenaient l'un pour l'autre, de travers.
  const s = dessiner('Salon', 5, 4);
  const { x1, z0 } = nu(s);
  for (const jeu of [0, 0.04, 0.08]) {
    const r = st().addRoomRect({ x: x1 + 0.07 + jeu, z: z0 - 0.07 + jeu }, { x: x1 + 3.21 + jeu, z: z0 + 4.07 + jeu }, 'Pièce')!;
    expect(cotes(r)).toBe('3.00 × 4.00');
    expect(cotes(s)).toBe('5.00 × 4.00');
    expect(communs(s, r)).toBe(1);
    st().undo();
  }
});

it('la salle d’eau découpée dans un studio : c’est la cloison qui bouge, pas le studio', () => {
  const s = dessiner('Studio', 6, 5);
  const e = { x0: nu(s).x0 - 0.07, z0: nu(s).z0 - 0.07 };
  st().addWallBetween({ x: e.x0 + 2, z: e.z0 }, { x: e.x0 + 2, z: e.z0 + 1.6 });
  st().addWallBetween({ x: e.x0 + 2, z: e.z0 + 1.6 }, { x: e.x0, z: e.z0 + 1.6 });
  expect(st().rooms).toHaveLength(2);
  const petite = st().rooms.reduce((a, b) => (surface(a.id).area < surface(b.id).area ? a : b)).id;
  const grande = st().rooms.find((r) => r.id !== petite)!.id;
  const avant = etendueDeLaPiece(surface(grande));
  retailler(petite, 2.1, 1.7);
  expect(cotes(petite)).toBe('2.10 × 1.70');
  expect(etendueDeLaPiece(surface(grande)).width).toBeCloseTo(avant.width, 3);
  expect(etendueDeLaPiece(surface(grande)).depth).toBeCloseTo(avant.depth, 3);
});

it('posée contre des murs relevés puis décollée, une pièce dessinée garde ses cotes', () => {
  for (const [L, P] of [[3, 3], [5, 3], [2, 5], [1.4, 1]]) {
    st().reset();
    relever('Salon', 0, 0, 5, 4);
    dessiner('Chambre', 3, 4);
    for (const [dx, dz] of [[0, 0], [20, 3]]) {
      const id = st().addRoomLibre(L, P, `P${dx}`, { auNu: true })!;
      const voulue = `${L.toFixed(2)} × ${P.toFixed(2)}`;
      expect(cotes(id)).toBe(voulue);
      st().moveRoom(id, 90 + dx, 90 + dz, false);
      expect(cotes(id)).toBe(voulue);
      expect(cotes('Salon')).toBe('5.00 × 4.00');
    }
  }
});
