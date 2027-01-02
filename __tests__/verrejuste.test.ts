/**
 * LE VERRE A UN BORD, ET LE BANC DIT CE QUE L'IPHONE MONTRE — 02/01/2027.
 *
 * Une paroi de douche claire ne se voyait pas : un voile bleuté, sans tranche ni reflet. Et le banc web
 * dessinait un autre verre que l'iPhone ; on jugeait une matière que personne ne verrait.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { CATALOG_ITEMS } from '../src/geometry/catalogue';
import { modeleDe, PAR_SOMMET, TEINTES } from '../src/geometry/modeles3d';

const lire = (f: string) => readFileSync(join(__dirname, '..', f), 'utf8');
const nombres = (s: string) => (s.match(/(?<![\w.])\d+\.\d*/g) ?? []).map(Number);

it('le verre du banc porte les nombres de celui de l’iPhone, dans le même ordre', () => {
  const swift = lire('modules/react-native-room-scan/ios/RoomScanVisite.swift');
  const a = swift.indexOf('"""', swift.indexOf('static let nuanceurVerreTeinte'));
  const iphone = nombres(swift.slice(a, swift.indexOf('"""', a + 3)).split('float x =')[1]);
  const web = lire('tools/essai-web/doublures/rendu-visite.js');
  const b = web.indexOf('const VERRE = `');
  const banc = nombres(web.slice(b, web.indexOf('`;', b)).split('float x =')[1]);
  // Les conversions de repère s'écrivent autrement (un `0.0` et un `1.0` de plus en Metal) : elles ne disent rien de la matière.
  const utiles = (l: number[]) => l.filter((n) => n !== 0 && n !== 1);
  expect(utiles(iphone).length).toBeGreaterThan(30);
  expect(utiles(banc)).toEqual(utiles(iphone));
});

const pose = (cle: string, attributes: string[] = []) => {
  const i = CATALOG_ITEMS.find((c) => c.key === cle)!;
  return modeleDe({ id: cle, category: i.category, modele: cle, width: i.w, depth: i.d, height: i.h, cx: 0, cz: 0, yaw: 0, yb: 0, attributes } as never);
};

it.each(['douche', 'doucheAngle', 'doucheItalienne', 'baignoireDouche', 'tableBasseVerre'])('%s : le verre a sa tranche, sans un dessin de plus', (cle) => {
  const verres = pose(cle).groupes.filter((g) => g.mat === 'verre');
  expect(verres).toHaveLength(1);
  expect(verres[0].couleur).toBe(TEINTES.verre);
  const jours = Array.from({ length: verres[0].v.length / PAR_SOMMET }, (_, k) => verres[0].v[k * PAR_SOMMET + 6]);
  expect(jours.some((j) => j < 0.35)).toBe(true);
  expect(jours.some((j) => j === 1)).toBe(true);
});

it('un plateau de verre choisi dans les réglages a la même tranche', () => {
  const g = pose('tableTreteaux', ['Plateau:verre']).groupes.filter((q) => q.mat === 'verre');
  expect(g).toHaveLength(1);
  expect(g[0].v.some((j, k) => k % PAR_SOMMET === 6 && j < 0.35)).toBe(true);
});

it('la serviette d’un sèche-serviettes part dans le blanc du radiateur', () => {
  expect(pose('secheServiettes').groupes).toHaveLength(1);
});
