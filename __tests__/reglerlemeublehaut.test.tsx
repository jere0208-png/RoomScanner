/**
 * LE MEUBLE HAUT DE CUISINE SE RÈGLE — ses portes, sa largeur, sa hauteur, sa profondeur, au
 * mur comme dans « Décorer » (vote 99). Une seule liste : ce que l'un propose, l'autre aussi.
 */
jest.mock('react-native-room-scan', () => ({
  scanEvents: { addListener: () => ({ remove() {} }) }, RoomScan: {}, RoomScanVisite: null, saitTenir: () => true,
  tenirUnObjet: jest.fn(), bougerUnObjet: jest.fn(), lacherUnObjet: jest.fn(), estomperDesObjets: jest.fn(),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}), removeItem: jest.fn(async () => {}) }));
import type { ObjectData } from 'react-native-room-scan';
import { catalogItem, catalogTransform } from '../src/geometry/catalogue';
import { modeleDe, PAR_SOMMET, type ModeleLocal } from '../src/geometry/modeles3d';
import { appliquerLeReglage, reglagesDuMeuble, sansLesChoix, type Reglage } from '../src/geometry/reglagesDuMeuble';
import { useScanStore } from '../src/store/scanStore';

const HAUTS = ['meubleHaut40', 'meubleHaut', 'meubleHaut120', 'meubleHautVitre'];
const meuble = (cle: string, plus: Partial<ObjectData> = {}): ObjectData => {
  const i = catalogItem(cle)!;
  return { id: `t-${cle}`, category: i.category, modele: cle, width: i.w, depth: i.d, height: i.h, transform: catalogTransform(i, 0, 0), ...plus } as ObjectData;
};
const dessin = (o: ObjectData): ModeleLocal => modeleDe({ ...o, cx: 0, cz: 0, yaw: 0, yb: 1.4 } as never);
const st = () => useScanStore.getState();
const lu = () => st().objects[0];
const nombre = (o: ObjectData, cle: string) => reglagesDuMeuble(o).find((r) => r.cle === cle) as Extract<Reglage, { sorte: 'nombre' }> | undefined;
/** Une porte pleine a une poignée, une porte vitrée un verre : on les compte sur le dessin. */
const portesVues = (o: ObjectData): number => {
  const mat = /vitre/i.test(o.modele!) ? 'verre' : 'inox';
  const milieux = new Set<number>();
  for (const g of dessin(o).groupes) {
    if (g.mat !== mat) continue;
    // Chaque forme de la façade : ses sommets reliés, devant la caisse.
    const ou = new Map<string, number>();
    const pere: number[] = [];
    const tete = (k: number): number => (pere[k] === k ? k : (pere[k] = tete(pere[k])));
    for (let k = 0; k < g.v.length; k += PAR_SOMMET) {
      const cle = [0, 1, 2].map((a) => Math.round(g.v[k + a] * 1e4)).join();
      const n = k / PAR_SOMMET;
      pere[n] = n;
      if (ou.has(cle)) pere[n] = tete(ou.get(cle)!);
      else ou.set(cle, n);
    }
    for (let k = 0; k < g.i.length; k += 3) for (const q of [1, 2]) pere[tete(g.i[k + q])] = tete(g.i[k]);
    const boites = new Map<number, { x0: number; x1: number; z: number }>();
    for (let n = 0; n < pere.length; n++) {
      const [x, z] = [g.v[n * PAR_SOMMET], g.v[n * PAR_SOMMET + 2]];
      const b = boites.get(tete(n)) ?? { x0: 9, x1: -9, z: 9 };
      boites.set(tete(n), { x0: Math.min(b.x0, x), x1: Math.max(b.x1, x), z: Math.min(b.z, z) });
    }
    for (const b of boites.values()) if (b.z < -o.depth / 2 + 0.02 && (mat === 'verre' || b.x1 - b.x0 < 0.06)) milieux.add(Math.round((b.x0 + b.x1) * 500));
  }
  return milieux.size;
};

it.each(HAUTS)('%s : ses dimensions se règlent, et ses portes quand il y a la place d’en changer', (cle) => {
  const noms = reglagesDuMeuble(meuble(cle)).map((r) => r.nom);
  expect(noms).toEqual(['Portes', 'Largeur', 'Hauteur', 'Profondeur']);
});

it.each(HAUTS)('%s : chaque nombre de portes se voit, à toutes les largeurs', (cle) => {
  const vus: string[] = [];
  for (const width of [0.3, 0.4, 0.6, 0.8, 1, 1.2]) {
    const o = meuble(cle, { width });
    const r = nombre(o, 'Portes');
    // Sans choix, le dessin d'hier : une porte par quarante-cinq centimètres.
    expect([width, portesVues(o)]).toEqual([width, Math.max(1, Math.round(width / 0.45))]);
    if (!r) { expect(width).toBe(0.3); continue; }
    expect(r.valeur).toBe(portesVues(o));
    for (let n = r.min; n <= r.max; n++) {
      const neuf = { ...o, attributes: appliquerLeReglage(o, 'Portes', n).attributes };
      expect([width, n, portesVues(neuf), nombre(neuf, 'Portes')!.valeur]).toEqual([width, n, n, n]);
      expect(width / n).toBeGreaterThanOrEqual(0.199);
      vus.push(`${width}/${n}`);
    }
  }
  expect(vus.length).toBeGreaterThan(10);
});

it('rétréci, il ne garde pas six portes de cinq centimètres ; élargi, il retrouve celles qu’on avait choisies', () => {
  const o = meuble('meubleHaut120', { attributes: ['Portes:6'] });
  expect(portesVues(o)).toBe(6);
  expect(portesVues({ ...o, width: 0.4 })).toBe(2);
  expect(portesVues({ ...o, width: 0.3 })).toBe(1);
  expect(portesVues({ ...o, width: 1.2 })).toBe(6);
});

it('ses portes ne passent pas au meuble qui le remplace', () => {
  expect(sansLesChoix(['Portes:3', 'Autre:1'])).toEqual(['Autre:1']);
});

it.each(HAUTS)('%s : réglé depuis « Décorer », son dos reste au mur, son dessous à sa hauteur, et « Annuler » le rend', (cle) => {
  const o = meuble(cle);
  for (const [quoi, valeur, lire, attendu] of [
    ['Largeur', 60, () => lu().width, 0.6],
    ['Hauteur', 90, () => lu().height, 0.9],
    ['Profondeur', 30, () => lu().depth, 0.3],
    ['Portes', 2, () => nombre(lu(), 'Portes')!.valeur, 2],
  ] as [string, number, () => number, number][]) {
    st().reset();
    useScanStore.setState({ objects: [o], walls: [], rooms: [], openings: [] });
    const avant = lu();
    const [bas, dos] = [avant.transform[13] - avant.height / 2, avant.transform[14] + avant.depth / 2];
    st().reglerMeuble(o.id, quoi, valeur);
    expect([quoi, lire()]).toEqual([quoi, expect.closeTo(attendu, 3)]);
    expect(lu().transform[13] - lu().height / 2).toBeCloseTo(bas, 3);
    expect(lu().transform[14] + lu().depth / 2).toBeCloseTo(dos, 3);
    if (lu() !== avant) {
      st().undo();
      expect(lu()).toEqual(avant);
    }
  }
});

it('chaque cote, aux deux bouts, tient dans sa caisse', () => {
  for (const cle of HAUTS) for (const quoi of ['Largeur', 'Hauteur', 'Profondeur']) {
    const r = nombre(meuble(cle), quoi)!;
    for (const v of [r.min, r.max]) {
      const g = appliquerLeReglage(meuble(cle), quoi, v);
      const o = { ...meuble(cle), width: g.width, depth: g.depth, height: g.height };
      let dehors = 0;
      for (const { v: s } of dessin(o).groupes) for (let k = 0; k < s.length; k += PAR_SOMMET) if (Math.abs(s[k]) > o.width / 2 + 0.003 || Math.abs(s[k + 2]) > o.depth / 2 + 0.003 || s[k + 1] < -0.02 || s[k + 1] > o.height + 0.003) dehors++;
      expect([cle, quoi, v, dehors]).toEqual([cle, quoi, v, 0]);
    }
  }
});
