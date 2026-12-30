/**
 * LE PLAN 2D D'APRÈS LES IMAGES DE RÉFÉRENCE DU PATRON (30/12/2026) : une teinte
 * par usage, deux cotes totales dehors, un seul contour par meuble.
 */
import { horsToutDuPlan, RECUL_TOTAL } from '../src/geometry/horsTout';
import { symboleDuMeuble, traceFerme } from '../src/geometry/furniture';
import { pastelDeLaPiece } from '../src/ui/teintesDesPieces';

const CARRE = [{ x: 1, z: 2 }, { x: 9, z: 2 }, { x: 9, z: 7 }, { x: 1, z: 7 }];
const tourne = (a: number) => (p: { x: number; z: number }) => ({
  x: p.x * Math.cos(a) - p.z * Math.sin(a),
  z: p.x * Math.sin(a) + p.z * Math.cos(a),
});
const ecran = (rot: number) => (p: { x: number; z: number }) => {
  const q = tourne(rot)(p);
  return { x: 200 + q.x * 30, y: 300 + q.z * 30 };
};

describe('les deux cotes totales', () => {
  it('disent la largeur en bas et la profondeur à gauche, hors du logement', () => {
    const [bas, gauche] = horsToutDuPlan([CARRE], 0, ecran(0));
    expect(bas.longueur).toBeCloseTo(8, 9);
    expect(gauche.longueur).toBeCloseTo(5, 9);
    expect(bas.a.y).toBeCloseTo(300 + 7 * 30 + RECUL_TOTAL, 6);
    expect(gauche.a.x).toBeCloseTo(200 + 30 - RECUL_TOTAL, 6);
  });

  it('gardent les vraies longueurs d’un relevé de travers, sous toutes les rotations', () => {
    for (const trame of [0.2, 0.7, 1.3]) {
      for (const rot of [0, 0.4, 1.6, 3, -2]) {
        const cotes = horsToutDuPlan([CARRE.map(tourne(trame))], trame, ecran(rot));
        expect(cotes).toHaveLength(2);
        expect(cotes.map((c) => c.longueur).sort((a, b) => a - b).map((v) => Number(v.toFixed(6)))).toEqual([5, 8]);
        for (const c of cotes) expect(Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y) / 30).toBeCloseTo(c.longueur, 6);
      }
    }
  });

  it('se taisent sans mur', () => {
    expect(horsToutDuPlan([], 0, ecran(0))).toEqual([]);
    expect(horsToutDuPlan([[]], 0, ecran(0))).toEqual([]);
  });
});

describe('la teinte de chaque pièce', () => {
  it('suit l’usage, lu dans le nom', () => {
    const t = (n: string) => pastelDeLaPiece(n, null);
    expect(t('Chambre 2')).toBe(t('Chambre'));
    expect(t('WC')).toBe(t('Salle d’eau'));
    expect(new Set([t('Chambre'), t('Séjour'), t('Cuisine'), t('Salle de bain'), t('Entrée')]).size).toBe(5);
  });

  it('reste assez claire pour le texte, et s’éteint dans le fond en sombre', () => {
    const l = (h: string) => [1, 3, 5].reduce((s, i) => s + parseInt(h.slice(i, i + 2), 16), 0) / 3;
    for (const n of ['Chambre', 'Séjour', 'Cuisine', 'Bureau', 'WC', 'Entrée', 'Balcon', 'Garage']) {
      expect(l(pastelDeLaPiece(n, null))).toBeGreaterThan(225);
      expect(l(pastelDeLaPiece(n, null, '#151A21'))).toBeLessThan(75);
    }
  });
});

describe('le symbole d’un meuble', () => {
  it('ne double plus le contour d’une table, d’une chaise, d’un WC, d’une plante', () => {
    for (const k of ['table', 'chair', 'toilet', 'plante']) expect(symboleDuMeuble(k, 60, 60).corps).toBe(false);
    for (const k of ['bed', 'sofa', 'storage', 'refrigerator', 'radiateur']) expect(symboleDuMeuble(k, 60, 60).corps).toBe(true);
  });

  it('sans emprise tracée, il a toujours une forme fermée, dans son emprise', () => {
    for (const k of ['table', 'chair', 'toilet', 'plante', 'lampe', 'pouf', 'vase', 'poele', 'television']) {
      for (const [w, d] of [[60, 60], [120, 40], [30, 90]]) {
        const s = symboleDuMeuble(k, w, d);
        if (s.corps) continue;
        expect(s.traits.some(traceFerme)).toBe(true);
        for (const p of s.traits.flat()) {
          expect(Math.abs(p.x)).toBeLessThanOrEqual(w / 2 + 1e-6);
          expect(Math.abs(p.y)).toBeLessThanOrEqual(d / 2 + 1e-6);
        }
      }
    }
  });
});
