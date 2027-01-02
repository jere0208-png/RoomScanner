/**
 * LA LONGUEUR TAPÉE S'APPLIQUE AU MUR QU'ON A TOUCHÉ, MÊME S'IL CONTINUE.
 *
 * Sur l'exemple, le refend descend de la façade nord au mur de la chambre, à
 * 3,60 m, puis continue. 4,00 tapé : la cloison du bout se décalait bien, mais
 * le mur choisi restait à 3,60 et un tronçon neuf de 40 cm naissait derrière
 * lui. La cote relue disait 3,60 : la saisie semblait refusée.
 */
const mockMagasin = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockMagasin.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    mockMagasin.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockMagasin.delete(k);
  }),
}));

import { useScanStore } from '../src/store/scanStore';
import { useAccountStore } from '../src/store/accountStore';
import { longueurCotee, roomParts, segLength, type WallSeg } from '../src/geometry/floorplan';

const st = () => useScanStore.getState();
const mur = (id: string) => st().walls.find((w) => w.id === id)!;
const lue = (id: string) => longueurCotee(st().walls, mur(id), roomParts(st().walls, st().rooms));
const aire = (nom: string) =>
  roomParts(st().walls, st().rooms).find((p) => p.roomId === st().rooms.find((r) => r.name?.startsWith(nom))!.id)!
    .surface!.area;
/** Où sont les appareils, dans le plan : le bout `a` de leur mur, plus leur distance. */
const prises = () =>
  st()
    .fixtures.map((f) => {
      const w = mur(f.wallId);
      const L = segLength(w);
      return [f.id, w.a.x + ((w.b.x - w.a.x) / L) * f.along, w.a.z + ((w.b.z - w.a.z) / L) * f.along] as const;
    })
    .sort((p, q) => (p[0] < q[0] ? -1 : 1));
/** Les mètres que deux murs du plan occupent l'un sur l'autre. */
const chevauchements = () => {
  const ws = st().walls;
  let total = 0;
  const surLaDroite = (p: { x: number; z: number }, w: WallSeg) =>
    Math.abs((p.x - w.a.x) * (w.b.z - w.a.z) - (p.z - w.a.z) * (w.b.x - w.a.x)) / segLength(w) < 1e-3;
  ws.forEach((v, i) =>
    ws.slice(i + 1).forEach((w) => {
      if (!surLaDroite(w.a, v) || !surLaDroite(w.b, v)) return;
      const L = segLength(v);
      const t = (p: { x: number; z: number }) => ((p.x - v.a.x) * (v.b.x - v.a.x) + (p.z - v.a.z) * (v.b.z - v.a.z)) / L;
      total += Math.max(0, Math.min(L, Math.max(t(w.a), t(w.b))) - Math.max(0, Math.min(t(w.a), t(w.b))));
    }),
  );
  return total;
};

beforeEach(() => {
  mockMagasin.clear();
  useAccountStore.setState({ plansUtilises: 0, pro: true, bonusEssais: 0 });
  st().reset();
  st().ouvrirExemple();
});

describe('4,00 tapé sur le refend de 3,60 m', () => {
  it('l’allonge, sans tronçon de plus, et la cote relue est celle qu’on a tapée', () => {
    const avant = prises();
    const eau = aire('Salle');
    expect(st().walls).toHaveLength(16);
    st().setWallLength('refend', 4);
    // La salle d'eau recule de 40 cm d'un bloc (choix 80) : son flanc dépasse la façade de l'entrée, seul mur de plus.
    expect(st().walls).toHaveLength(17);
    expect(aire('Salle')).toBeCloseTo(eau, 2);
    expect(segLength(mur('refend'))).toBeCloseTo(4, 6);
    expect(chevauchements()).toBeCloseTo(0, 6);
    // Le séjour longe toute la ligne : il ne change pas. La chambre, si.
    expect(aire('Séjour')).toBeCloseTo(20.36, 2);
    expect(aire('Chambre')).toBeGreaterThan(11);
    // Aucune pièce ne garde l'identifiant d'un mur qui n'existe plus.
    const ids = new Set(st().walls.map((w) => w.id));
    for (const r of st().rooms) for (const x of r.wallIds ?? []) expect(ids.has(x)).toBe(true);
    // Les prises et les interrupteurs restent où ils sont posés ; ceux de la salle d'eau la suivent (un interrupteur garde sa marge au bout du mur).
    const deLaSalle = ['exemple-inter-sde', 'exemple-prise-lave-linge'];
    const apres = prises();
    expect(avant.length).toBeGreaterThan(0);
    apres.forEach((p, i) => {
      const suitLaCloison = Math.abs(avant[i][2] - 3.6) < 1e-6;
      expect(p[0]).toBe(avant[i][0]);
      if (suitLaCloison) return;
      if (deLaSalle.includes(p[0])) {
        expect(p[1]).toBeCloseTo(avant[i][1], 6);
        expect(Math.abs(p[2] - avant[i][2] - 0.4)).toBeLessThan(0.03);
        return;
      }
      expect(p[1]).toBeCloseTo(avant[i][1], 6);
      expect(p[2]).toBeCloseTo(avant[i][2], 6);
    });
  });

  it('de même par la cote affichée, celle du champ de saisie', () => {
    st().setWallLength('refend', 4, { auNu: false });
    expect(lue('refend')).toBeCloseTo(4, 6);
    expect(st().walls).toHaveLength(17);
  });

  it('un seul « Annuler » revient en arrière', () => {
    const avant = JSON.stringify(st().walls);
    st().setWallLength('refend', 4);
    st().undo();
    expect(JSON.stringify(st().walls)).toBe(avant);
  });

  it('et 3,60 retapé ensuite se relit 3,60', () => {
    st().setWallLength('refend', 4);
    st().setWallLength('refend', 3.6);
    expect(segLength(mur('refend'))).toBeCloseTo(3.6, 6);
    expect(aire('Séjour')).toBeCloseTo(20.36, 2);
    expect(aire('Chambre')).toBeCloseTo(10.34, 2);
    expect(st().walls).toHaveLength(16);
    expect(chevauchements()).toBeCloseTo(0, 6);
  });
});

it('4,50 passe par-dessus le tronçon suivant : un seul mur, et le séjour ne change pas', () => {
  /*
    De 3,60 à 4,20 le refend continue avec un autre tronçon, plus court que les
    90 cm demandés. Le geste laissait 90 cm de mur l'un sur l'autre, et le séjour
    passait de 20,36 à 20,69 m².
  */
  st().setWallLength('refend', 4.5);
  expect(chevauchements()).toBeCloseTo(0, 6);
  expect(aire('Séjour')).toBeCloseTo(20.36, 2);
  expect(aire('Chambre')).toBeCloseTo(12.98, 2);
  // Sur la ligne du refend, le mur va de 0 au bas de la salle d'eau poussée de 90 cm, sans trou ni doublon.
  const ligne = st().walls.filter((w) => Math.abs(w.a.x - 5) < 1e-3 && Math.abs(w.b.x - 5) < 1e-3);
  expect(ligne.reduce((t, w) => t + segLength(w), 0)).toBeCloseTo(6.9, 3);
});
