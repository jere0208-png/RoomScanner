/**
 * AVANT L'ENVOI, L'APP CITE LES NOMS QUE LE PLAN PORTE.
 *
 * L'avertissement annonçait « Pièce 1 », « Pièce 2 » quoi qu'il arrive ; le
 * plan, lui, montrait « Pièce 4 » et « Pièce 5 ». On cherchait sur le plan
 * deux pièces qui n'y étaient pas.
 */
import { pointsAvantEnvoi } from '../src/export/avantEnvoi';
import type { WallSeg } from '../src/geometry/floorplan';

const REGLAGES = { client: 'C', adresse: 'A', particulier: false, modeElec: false };
/** Des pièces côte à côte, fermées ; une par nom. */
const detail = (noms: [string, number?][]) => {
  const walls: WallSeg[] = [];
  const rooms = noms.map(([name, niveau], i) => {
    const mur = (id: string, ax: number, az: number, bx: number, bz: number) =>
      walls.push({ id: `${i}${id}`, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, ...(niveau ? { niveau } : {}) } as WallSeg);
    const x = i * 5;
    mur('n', x, 0, x + 4, 0); mur('e', x + 4, 0, x + 4, 3); mur('s', x + 4, 3, x, 3); mur('o', x, 3, x, 0);
    return { id: `r${i}`, name, wallIds: ['n', 'e', 's', 'o'].map((c) => `${i}${c}`), ...(niveau ? { niveau } : {}) };
  });
  const pts = pointsAvantEnvoi({ walls, rooms, openings: [], objects: [], fixtures: [] }, REGLAGES);
  return pts.find((p) => p.cle === 'sansNom')?.detail;
};

it('cite les pièces par le nom affiché sur le plan', () => {
  expect(detail([['Salon'], ['Chambre'], ['WC'], ['Pièce 4'], ['Pièce 5']])).toMatch(
    /^Elles s’imprimeront « Pièce 4 » et « Pièce 5 »\./,
  );
});

it('une seule pièce : la phrase est au singulier', () => {
  const d = detail([['Salon'], ['Pièce 2']]);
  expect(d).toMatch(/^Elle s’imprimera « Pièce 2 »\./);
  expect(d).not.toMatch(/Elles/);
});

it('une pièce au nom vide porte le numéro que le dossier lui donne', () => {
  expect(detail([['Salon'], ['']])).toMatch(/^Elle s’imprimera « Pièce 1 »\./);
});

it('au-delà de trois, la phrase s’arrête', () => {
  const d = detail([['Pièce 1'], ['Pièce 2'], ['Pièce 3'], ['Pièce 4'], ['Pièce 5']])!;
  expect(d).toMatch(/^Elles s’imprimeront « Pièce 1 », « Pièce 2 », « Pièce 3 »…/);
  expect(d).not.toMatch(/Pièce 4/);
});

it('sur deux niveaux, chaque niveau compte les siennes comme le dossier, et se nomme', () => {
  expect(detail([[''], ['Séjour'], ['', 1]])).toMatch(
    /^Elles s’imprimeront « Pièce 1 » \(Rez-de-chaussée\) et « Pièce 1 » \(1er étage\)\./,
  );
});

it('tout est nommé : rien à dire', () => {
  expect(detail([['Salon'], ['Cuisine']])).toBeUndefined();
});
