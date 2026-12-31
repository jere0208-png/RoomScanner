/**
 * LE CATALOGUE ET LES RÉGLAGES NE SE RÉPÈTENT PAS — quinze modèles se choisissent ;
 * le nombre de panneaux, le miroir, les portes qui battent et les volets se règlent
 * ensuite, sur la menuiserie posée. Un réglage ne change pas de case dans le
 * catalogue, et ne survit pas au modèle qui le portait.
 */
import { CATALOGUE, champsDuModele, ficheDe, modeleDe, nomDuModele, panneauxDe } from '../src/geometry/modelesOuvertures';
import { voletsPossibles } from '../src/geometry/volets';
import type { WallSeg } from '../src/geometry/floorplan';

const poser = (type: WallSeg['type'], l: number, plus: Partial<WallSeg> = {}): WallSeg =>
  ({ id: 'o', type, a: { x: 0, z: 0 }, b: { x: l, z: 0 }, height: 2.04, yCenter: 1.02, ...plus }) as WallSeg;

it('quinze cases, quinze noms complets, et jamais deux fois le même nom dans une section', () => {
  expect(CATALOGUE).toHaveLength(15);
  expect(new Set(CATALOGUE.map((f) => f.cle)).size).toBe(15);
  expect(new Set(CATALOGUE.map((f) => f.nomLong)).size).toBe(15);
  expect(new Set(CATALOGUE.map((f) => `${f.famille} ${f.nom}`)).size).toBe(15);
});

it.each([2, 3, 4, 6])('un placard à %s panneaux, en miroir ou à portes battantes, reste « Placard »', (panneaux) => {
  for (const reglage of [{}, { miroir: true }, { battant: true }] as Partial<WallSeg>[]) {
    const o = poser('door', 2.4, { placard: true, panneaux, ...reglage });
    expect([modeleDe(o), panneauxDe(o)]).toEqual(['placard', panneaux]);
  }
});

it('la double coulissante est la « Porte coulissante » du catalogue, pas une seizième case', () => {
  const o = poser('door', 2, { modele: 'coulissante', vantaux: 2 });
  expect(modeleDe(o)).toBe('coulissante');
  expect(nomDuModele(o)).toBe('Porte double coulissante');
});

it('changer de modèle efface les réglages du placard', () => {
  for (const f of CATALOGUE) {
    expect(champsDuModele(f.cle)).toMatchObject({ panneaux: undefined, miroir: undefined, battant: undefined });
  }
});

it('ni volet ni garde-corps dans le catalogue ; les volets vont aux fenêtres, jamais aux portes', () => {
  expect(CATALOGUE.filter((f) => /volet|garde/i.test(`${f.nom} ${f.nomLong}`))).toEqual([]);
  for (const f of CATALOGUE) {
    const o = poser(f.type, f.largeur, { ...champsDuModele(f.cle), height: f.hauteur, yCenter: f.allege + f.hauteur / 2 });
    expect([f.cle, voletsPossibles(o).length > 0]).toEqual([f.cle, ficheDe(f.cle).type === 'window' && f.cle !== 'hublot']);
  }
});
