/**
 * L'ÉVIER ET LE LAVE-LINGE — vrai scan du patron : « l'évier semble être mal
 * fait », et un lave-linge blanc, scanné de nuit, dessiné en boîte brune.
 */
import { teinteDAppareil } from '../src/geometry/appearance';
import { fabriquer, PAR_SOMMET, TEINTES, type ModeleLocal } from '../src/geometry/modeles3d';

const faire = (modele: string, W: number, D = 0.6, H = 0.9): ModeleLocal =>
  fabriquer('sink', { W, D, H }, { modele, attributs: [], hasard: () => 0.5 } as never);
type S = { x: number; y: number; z: number; ny: number; jour: number };
const sommets = (m: ModeleLocal, mat: string): S[] =>
  m.groupes.filter((g) => g.mat === mat).flatMap((g) => Array.from({ length: g.v.length / PAR_SOMMET }, (_, k) => {
    const [x, y, z, , ny, , jour] = g.v.slice(k * PAR_SOMMET, (k + 1) * PAR_SOMMET);
    return { x, y, z, ny, jour };
  }));

describe('L’évier de cuisine', () => {
  // Les largeurs que pose le découpage d'une cuisine relevée, bouts de rangée compris.
  it.each([['evier', 0.5, 1], ['evier', 0.59, 1], ['evier', 0.8, 1], ['evier', 0.95, 1], ['evierDouble', 0.9, 2], ['evierDouble', 1.2, 2]])(
    '%s de %s m : une vraie profondeur, une bonde par cuve, rien hors de l’emprise',
    (cle, W, cuves) => {
      const m = faire(cle, W);
      const fonds = sommets(m, 'inox').filter((s) => Math.abs(s.y - 0.72) < 1e-6 && s.ny > 0.99);
      const gauche = fonds.filter((s) => s.x < 0);
      expect(fonds.length).toBeGreaterThanOrEqual(16 * cuves);
      expect(gauche.length).toBeGreaterThan(0);
      // Dix-huit centimètres sous le plan, et moins de jour qu'au bord.
      expect(Math.max(...fonds.map((s) => s.jour))).toBeLessThan(0.7);
      expect(sommets(m, 'noir').filter((s) => s.y > 0.71 && s.y < 0.73).length).toBe(10 * cuves);
      for (const g of m.groupes) {
        for (let k = 0; k < g.v.length; k += PAR_SOMMET) {
          expect(Math.abs(g.v[k])).toBeLessThanOrEqual(W / 2 + 1e-6);
          expect(Math.abs(g.v[k + 2])).toBeLessThanOrEqual(0.3 + 1e-6);
        }
      }
    },
  );

  it('le plan de travail est ouvert au droit de la cuve', () => {
    const plan = sommets(faire('evier', 0.59), 'pierre').filter((s) => s.y > 0.89);
    expect(plan.filter((s) => Math.abs(s.x) < 0.2 && s.z > -0.19 && s.z < 0.17)).toEqual([]);
  });

  it('l’égouttoir vient avec la largeur : pas à 60 cm, oui à 80', () => {
    const rainures = (W: number) => sommets(faire('evier', W), 'inox').filter((s) => s.y > 0.903 && s.y < 0.904).length / 4;
    expect(rainures(0.59)).toBe(0);
    expect(rainures(0.8)).toBe(7);
  });

  it('reste dans le budget d’un meuble courant', () => {
    expect(faire('evier', 0.8).triangles).toBeLessThan(720);
    expect(faire('evierDouble', 1.2).triangles).toBeLessThan(1200);
  });
});

describe('La couleur lue d’un appareil ménager', () => {
  it('scanné de nuit, un lave-linge blanc ne sort pas brun', () => {
    expect(teinteDAppareil('washerDryer', '#6E685C')).toBeUndefined();
    expect(teinteDAppareil('refrigerator', '#7A736C')).toBeUndefined();
  });
  it('un noir reste noir, un blanc reste blanc, un rouge reste rouge', () => {
    expect(teinteDAppareil('washerDryer', '#26282B')).toBe('#3A3C40');
    expect(teinteDAppareil('refrigerator', '#EFEEEA')).toBe(TEINTES.laque);
    expect(teinteDAppareil('refrigerator', '#B3221F')).toBe('#B3221F');
  });
  it('les autres meubles gardent leur couleur lue', () => {
    expect(teinteDAppareil('storage', '#776C5E')).toBe('#776C5E');
    expect(teinteDAppareil('washerDryer', undefined)).toBeUndefined();
  });
});
