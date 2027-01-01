/**
 * LA HOTTE ET LE BAS DU MEUBLE HAUT, lus devant le mur (`geometry/facades`).
 * Cases synthétiques, écrites comme le natif les écrit (`DevantDeMur`).
 */
import type { DevantDeMur, ObjectData, ScanResult } from 'react-native-room-scan';
import { avecLesFacadesLues } from '../src/geometry/facades';
import { rangerLaCuisine } from '../src/geometry/cuisineRelevee';

const ANGLE = -0.8;
const [C, S] = [Math.cos(ANGLE), Math.sin(ANGLE)];
const PIED = -1.2;
const L = 2.4;
/** Ce qui se tient devant le mur, de haut en bas : de u0 à u1, de y0 à y1, à tant d'avance. Le premier qui couvre gagne. */
type Pan = [number, number, number, number, number];
function cases(pans: Pan[]): string {
  const octets: number[] = [];
  let bruit = 1;
  for (let i = 0; i < L / 0.02; i++) {
    for (let k = 0; k < 24; k++) {
      // Quatre points par bande : une bande à cheval montre les deux.
      for (let q = 0; q < 4; q++) {
        const [u, v] = [(i + 0.5) * 0.02, (k + (q + 0.5) / 4) * 0.1];
        const w = (pans.find(([u0, u1, y0, y1]) => u > u0 && u < u1 && v > y0 && v < y1)?.[4] ?? 0) + (((bruit = (bruit * 73 + 11) % 101) % 3) - 1) / 100;
        const cle = i + k * 1024 + Math.round((w + 0.4) * 100) * 32768 + (3 + 8) * 16777216;
        octets.push(cle % 256, Math.floor(cle / 256) % 256, Math.floor(cle / 65536) % 256, Math.floor(cle / 16777216));
      }
    }
  }
  return Buffer.from(octets).toString('base64');
}
/** Un meuble contre le mur, de u0 à u1 ; `cap` −1 : sa largeur court à l'envers du mur. */
const meuble = (id: string, category: string, u0: number, u1: number, d: number, bas: number, haut: number, cap: 1 | -1 = 1): ObjectData => {
  const [u, w] = [(u0 + u1) / 2 - L / 2, d / 2];
  return {
    id, category, width: u1 - u0, depth: d, height: haut - bas,
    transform: [cap * C, 0, cap * S, 0, 0, 1, 0, 0, -cap * S, 0, cap * C, 0, 2 + u * C - w * S, PIED + (bas + haut) / 2, -1 + u * S + w * C, 1],
  };
};
const MUR = 'mur-1';
const releve = (pans: Pan[], objects: ObjectData[]): ScanResult =>
  ({
    surfaces: [{ id: MUR, type: 'wall', length: L, height: 2.5, transform: [C, 0, S, 0, 0, 1, 0, 0, -S, 0, C, 0, 2, PIED + 1.25, -1, 1] }],
    objects,
    devants: [{ id: MUR, longueur: L, hauteur: 2.5, cote: 1, cases: cases(pans), baies: [], meubles: [], place: [2, -1, C, S] } satisfies DevantDeMur],
  }) as unknown as ScanResult;
const BAS = (cap: 1 | -1 = 1) => meuble('bas', 'storage', 0, 2.4, 0.62, 0, 0.92, cap);
const FRIGO = meuble('frigo', 'refrigerator', 4, 4.6, 0.65, 0, 2);
const PLAN: Pan = [0, 2.4, 0, 0.92, 0.61];
const HAUT: Pan = [0, 2.4, 1.7, 2.3, 0.33];
const lue = (pans: Pan[], objets = [BAS(), FRIGO]) => avecLesFacadesLues(releve(pans, objets)).objects!;

describe('la hotte', () => {
  it('une lame de soixante qui avance de cinquante, le mur nu dessous : une plaque, dessous', () => {
    for (const cap of [1, -1] as const) {
      const [b] = lue([[1.4, 2, 1.63, 1.75, 0.5], HAUT, PLAN], [BAS(cap), FRIGO]);
      expect(b.hotte).toBeDefined();
      // Le long du mur, de 1,40 à 2 m ; dans le repère du meuble, dont l'axe peut courir à l'envers.
      const milieu = ((b.hotte!.u0 + b.hotte!.u1) / 2) * cap + 1.2;
      expect(Math.abs(milieu - 1.7)).toBeLessThan(0.03);
      const o = rangerLaCuisine([b, FRIGO], []);
      const p = o.find((x) => x.category === 'stove')!;
      expect(p.modele).toBe('plaque');
      const u = (p.transform[12] - 2) * C + (p.transform[14] + 1) * S + L / 2;
      expect(Math.abs(u - 1.7)).toBeLessThan(0.05);
      expect(o.every((x) => !('hotte' in x))).toBe(true);
    }
  });

  it('une hotte en pyramide, sans meuble haut', () => {
    expect(lue([[0.8, 1.6, 1.6, 1.72, 0.48], [1.05, 1.35, 1.72, 2.4, 0.28], PLAN])[0].hotte).toBeDefined();
  });

  it('rien d’autre n’en est une', () => {
    const cas: Record<string, Pan[]> = {
      'un meuble haut seul': [HAUT, PLAN],
      'un four à micro-ondes': [[1.4, 2, 1.45, 1.75, 0.45], HAUT, PLAN],
      'une porte ouverte': [[1.4, 1.44, 1.7, 2.3, 0.6], HAUT, PLAN],
      'une colonne': [[1.4, 2, 0, 2.1, 0.6], HAUT, PLAN],
      'une étagère de bout en bout': [[0, 2.4, 1.6, 1.7, 0.5], PLAN],
      'une étagère profonde et courte, le mur nu au-dessus': [[1.4, 2.1, 1.63, 1.68, 0.47], PLAN],
      'une grande suspension devant le mur': [[1.4, 1.9, 1.6, 1.78, 0.5], PLAN],
      'un four posé sur le plan': [[1.4, 2, 1.63, 1.75, 0.5], [1.4, 2, 0.92, 1.4, 0.4], HAUT, PLAN],
    };
    for (const [nom, pans] of Object.entries(cas)) expect([nom, lue(pans)[0].hotte]).toEqual([nom, undefined]);
  });

  it('sans relevé du mur, les mêmes objets', () => {
    const r = { ...releve([HAUT, PLAN], [BAS()]), devants: undefined };
    expect(avecLesFacadesLues(r)).toBe(r);
  });
});

describe('le bas du meuble haut', () => {
  const boite = () => meuble('haut', 'storage', 0, 1.2, 0.36, 0.98, 2.3);
  const basDe = (pans: Pan[], h = boite()) => {
    const o = rangerLaCuisine(lue(pans, [BAS(), h, FRIGO]), []).find((x) => x.id === 'haut')!;
    return o.transform[13] - o.height / 2 - PIED;
  };

  it('se lit là où la façade s’arrête, à quelques centimètres', () => {
    for (const vrai of [1.35, 1.42, 1.5]) expect(Math.abs(basDe([[0, 1.2, vrai, 2.3, 0.35], PLAN]) - vrai)).toBeLessThan(0.05);
  });

  it('même quand sa boîte déborde sur le mur nu d’à côté', () => {
    expect(Math.abs(basDe([[0, 1.2, 1.35, 2.3, 0.35], PLAN], meuble('haut', 'storage', 0, 1.8, 0.36, 0.98, 2.3)) - 1.35)).toBeLessThan(0.05);
  });

  it('une façade qui descend jusqu’au plan ne se coupe pas', () => {
    expect(basDe([[0, 1.2, 0.92, 2.3, 0.35], PLAN])).toBeCloseTo(0.98, 5);
  });

  it('pas assez vue : la hauteur d’usage', () => {
    expect(basDe([[0, 1.2, 1.2, 2.3, 0.02], PLAN])).toBeCloseTo(1.42, 2);
  });
});
