/**
 * L'ÉTAGÈRE QU'ON TIRE PAR UN BOUT : ce qui est posé dessus garde sa place sur le mur.
 * De soixante centimètres à deux mètres, par la droite puis par la gauche.
 */
import { modeleDe, type PoseDeMeuble } from '../src/geometry/modeles3d';
import { decorFixe, origineDuDecor, precisionsDe } from '../src/geometry/precisions';

const H = 0.95;
const D = 0.25;
/** Les sommets posés sur les planches, dans le repère du MUR : la gauche du mur à zéro. */
function surLeMur(modele: string, gauche: number, w: number, attributes: string[]) {
  const m = modeleDe({ id: 'etagere-1', category: 'storage', modele, width: w, depth: D, height: H, cx: 0, cz: 0, yaw: 0, yb: 1, attributes } as PoseDeMeuble);
  const vus = new Set<string>();
  // La planche, les équerres et les rails suivent la longueur : on ne garde que le décor, sa profondeur le distingue.
  for (const g of m.groupes) {
    for (let i = 0; i < g.v.length; i += 8) {
      const [x, y, z] = [g.v[i], g.v[i + 1], g.v[i + 2]];
      vus.add([Math.round((gauche + w / 2 - x) * 1000), Math.round(y * 1000), Math.round(z * 1000)].join('/'));
    }
  }
  return { vus, triangles: m.triangles };
}
/** Le décor : ce qui reste quand on ôte ce que dessine la même étagère vide. */
function decor(modele: string, gauche: number, w: number, attributes: string[]) {
  const plein = surLeMur(modele, gauche, w, attributes);
  const vide = surLeMur(modele, gauche, w, [...attributes.filter((a) => !a.startsWith('Garniture')), 'Garniture:vide']);
  return [...plein.vus].filter((p) => !vide.vus.has(p));
}
const posees = (modele: string) => precisionsDe(modele, ['Garniture:melange']);

describe.each(['etagereFlottante', 'etagereEquerres', 'etagereTablettes', 'etagereCremaillere'])('%s', (modele) => {
  // Vide, une étagère n'a pas d'air au-dessus : on compare à caisse égale sur les seuls livres, à une planche.
  const attributs = [...posees(modele).filter((a) => !/^(Tablettes|Support)/.test(a)), 'Tablettes:1', 'Support:cache'];

  it('tirée par la droite, rien ne bouge ; ce qui vient s’ajoute au bout', () => {
    let avant = decor(modele, 1, 0.6, attributs);
    expect(avant.length).toBeGreaterThan(20);
    for (let w = 0.61; w <= 2.001; w += 0.01) {
      const ici = new Set(decor(modele, 1, w, attributs));
      expect(avant.filter((p) => !ici.has(p))).toEqual([]);
      avant = [...ici];
    }
  });

  it('tirée par la gauche, rien ne bouge non plus', () => {
    const droite = 3;
    let avant = decor(modele, droite - 0.6, 0.6, attributs);
    for (let w = 0.61; w <= 2.001; w += 0.01) {
      const ici = new Set(decor(modele, droite - w, w, decorFixe(attributs, w - 0.6)));
      expect(avant.filter((p) => !ici.has(p))).toEqual([]);
      avant = [...ici];
    }
  });

  it('raccourcie puis rallongée, chaque chose revient à sa place', () => {
    const grand = decor(modele, 1, 2, attributs);
    const rentree = decorFixe(attributs, -0.7);
    expect(origineDuDecor(rentree)).toBeCloseTo(-0.7);
    const petit = decor(modele, 1.7, 1.3, rentree);
    const la = new Set(grand);
    expect(petit.length).toBeGreaterThan(20);
    expect(petit.filter((p) => !la.has(p))).toEqual([]);
    expect(decorFixe(rentree, 0.7)).toEqual(attributs);
  });
});

it('un plan d’hier, sans précision, part du bord gauche', () => {
  expect(origineDuDecor(undefined)).toBe(0);
  expect(origineDuDecor(['Tablettes:3'])).toBe(0);
});
