/**
 * TOUR 3 — les murs qui partaient de travers, la douche qui « ne passe pas »,
 * le meuble posé dans le battant d'une porte.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { facesDesMurs, roomParts, segLength, type WallSeg } from '../src/geometry/floorplan';
import { battantsDesPortes, meublesQuiBloquent, passageDuMeuble } from '../src/geometry/passage';
import { CATALOG_ITEMS } from '../src/geometry/catalogue';

const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg =>
  ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as WallSeg;

/** Un petit logement de 5 × 6 : un séjour en haut, deux pièces en bas. */
const LOGEMENT = () => ({
  walls: [
    mur('haut', 0, 0, 5, 0),
    mur('droite', 5, 0, 5, 4.2),
    mur('droite#1', 5, 4.2, 5, 6),
    mur('bas', 5, 6, 2.6, 6),
    mur('bas#1', 2.6, 6, 0, 6),
    mur('gauche', 0, 6, 0, 4.2),
    mur('gauche#1', 0, 4.2, 0, 0),
    mur('refend', 0, 4.2, 2.6, 4.2),
    mur('refend#1', 2.6, 4.2, 5, 4.2),
    mur('cloison', 2.6, 4.2, 2.6, 6),
  ],
  rooms: [
    { id: 'r1', name: 'Séjour', wallIds: ['haut', 'droite', 'refend#1', 'refend', 'gauche#1'] },
    { id: 'r2', name: 'Bureau', wallIds: ['bas#1', 'gauche', 'refend', 'cloison'] },
    { id: 'r3', name: 'Chambre', wallIds: ['bas', 'cloison', 'refend#1', 'droite#1'] },
  ],
});
const poser = (plus = {}) =>
  useScanStore.setState({ ...LOGEMENT(), openings: [], objects: [], fixtures: [], ceiling: [], photos: [], niveauCourant: 0, ...plus } as never);
const longueur = (id: string) => Math.round(segLength(st().walls.find((w) => w.id === id)!) * 100) / 100;

describe('corriger une longueur en façade', () => {
  beforeEach(() => poser());

  it('déplace la cloison sans laisser de bout de mur, et la cote d’en face suit', () => {
    st().setWallLength('bas#1', 2.8);
    // La chambre poussée garde sa taille (choix 80) : elle dépasse le séjour de 20 cm, seul mur de plus.
    expect(st().walls).toHaveLength(11);
    expect(longueur('bas#1')).toBe(2.8);
    expect(longueur('refend')).toBe(2.8);
    const entre = st().walls.filter((w) => st().rooms.filter((r) => r.wallIds?.includes(w.id)).map((r) => r.id).join() === 'r1,r3');
    expect(entre.map((w) => longueur(w.id))).toEqual([2.2]);
    expect(longueur('bas')).toBe(2.4);
    // Aucune pièce ne garde un mur disparu.
    const ids = new Set(st().walls.map((w) => w.id));
    for (const r of st().rooms) for (const id of r.wallIds ?? []) expect(ids.has(id)).toBe(true);
  });

  it('dix retouches ne font pas dix murs de plus, l’aller-retour rend le plan', () => {
    for (let i = 1; i <= 10; i++) st().setWallLength('bas#1', 2.6 + i * 0.02);
    expect(st().walls).toHaveLength(11);
    st().setWallLength('bas#1', 2.6);
    expect(st().walls).toHaveLength(10);
    expect(longueur('refend')).toBe(2.6);
  });

  it('une cloison entre deux pièces reste centrée, même quand un bout de mur traîne', () => {
    // Un plan d'avant la correction, avec son bout de mur (2,60 → 2,80).
    const murs = [
      mur('n1', 0, 0, 5, 0), mur('n2', 5, 0, 8, 0),
      mur('s1', 8, 6, 5, 6), mur('s2', 5, 6, 2.8, 6), mur('s3', 2.8, 6, 0, 6),
      mur('c1', 5, 0, 5, 3.6), mur('c2', 5, 3.6, 5, 4.2), mur('c3', 5, 4.2, 5, 6),
      mur('e1', 8, 0, 8, 3.6), mur('e2', 8, 3.6, 8, 6),
      mur('o1', 0, 6, 0, 4.2), mur('o2', 0, 4.2, 0, 0),
      mur('t1', 0, 4.2, 2.6, 4.2), mur('t2', 2.8, 4.2, 5, 4.2),
      mur('d1', 5, 3.6, 8, 3.6), mur('d2', 2.8, 4.2, 2.8, 6),
      mur('bout', 2.6, 4.2, 2.8, 4.2),
    ];
    const faces = facesDesMurs(murs);
    for (const id of ['c1', 'c2', 'c3', 't1', 't2', 'd1', 'd2']) {
      const f = faces.get(id)!;
      expect([id, f.plus]).toEqual([id, f.moins]);
    }
  });
});

const PORTE = {
  id: 'porte', type: 'door', a: { x: 1, z: 4.2 }, b: { x: 1.83, z: 4.2 }, height: 2.04, yCenter: 1.02,
};
const article = (motif: RegExp) => CATALOG_ITEMS.find((i) => motif.test(i.label))!;

describe('les portes et les meubles', () => {
  it('la douche se monte sur place : rien à dire des portes ; la baignoire, si', () => {
    poser({ openings: [PORTE] });
    const plan = { walls: st().walls, openings: st().openings, rooms: st().rooms } as never;
    const douche = article(/^Douche/);
    const objet = (item: typeof douche) => {
      const id = st().addObject(item, 1.3, 5.2);
      return st().objects.find((o) => o.id === id)!;
    };
    expect(passageDuMeuble(objet(douche), plan)).toBeNull();
    expect(passageDuMeuble(objet(article(/^Baignoire/)), plan)).not.toBeNull();
  });

  it('posé d’un appui, un meuble s’écarte du battant ; lâché au doigt, il reste là', () => {
    const table = CATALOG_ITEMS.find((i) => i.key === 'table-basse') ?? article(/^Table basse/);
    const gene = () => {
      const s = st();
      return meublesQuiBloquent(battantsDesPortes(s.openings, s.walls, s.rooms), s.objects).size;
    };
    // Trouver un point du battant, où la pose au doigt gêne bien la porte.
    poser({ openings: [PORTE] });
    const pieces = roomParts(st().walls, st().rooms).filter((p) => p.surface);
    expect(pieces).toHaveLength(3);
    const points = [
      { x: 1.4, z: 3.8 },
      { x: 1.4, z: 4.75 },
    ];
    const genant = points.find((p) => {
      poser({ openings: [PORTE] });
      st().addObject(table, p.x, p.z);
      return gene() > 0;
    })!;
    expect(genant).toBeDefined();
    poser({ openings: [PORTE] });
    st().addObject(table, genant.x, genant.z, true);
    expect(gene()).toBe(0);
    expect(st().objects).toHaveLength(1);
  });
});
