/**
 * LA BIBLIOTHÈQUE — relevé du patron, sur son téléphone : « pas très réaliste.
 * Les livres sont beaucoup trop enfoncés à l'intérieur des étagères. »
 *
 * Ils partaient du fond du meuble ; ils s'alignent près du bord, comme on les
 * range à la main, quelle que soit la profondeur relevée.
 */
import { PLINTHE_EP } from '../src/geometry/plinthes';
import { precisionsDe } from '../src/geometry/precisions';
import { Atelier, CODE_OMBRE, ENTETE_GROUPE, fabriquer, graineDe, livres, maillageDesMeubles, PAR_SOMMET, type ModeleLocal } from '../src/geometry/modeles3d';

const faire = (modele: string, W: number, D: number, H: number, graine = 'a'): ModeleLocal =>
  fabriquer('storage', { W, D, H }, { modele, attributs: precisionsDe(modele, []), hasard: graineDe(graine) } as never);

/** Les sommets d'une matière, chacun [x, y, z]. */
const points = (m: { groupes: ModeleLocal['groupes'] }, mat: string) =>
  m.groupes.filter((g) => g.mat === mat).flatMap((g) => Array.from({ length: g.v.length / PAR_SOMMET }, (_, k) => [0, 1, 2].map((q) => g.v[k * PAR_SOMMET + q])));

const garnie = (rang: number, x1 = 0.76) => {
  const a = new Atelier();
  livres(a, { x0: 0, x1, y: 0, h: 0.32, zBord: -0.2, zFond: 0.2 }, graineDe('rang'), rang);
  return a.finir();
};

describe('les livres sont au bord', () => {
  it.each([0.22, 0.28, 0.35, 0.45, 0.6])('meuble de %s m de profondeur : les dos à moins de 4 cm du bord', (D) => {
    const m = faire('biblio', 0.8, D, 2.02);
    const papier = points(m, 'papier');
    // Le point le plus avancé de chaque tranche de 5 cm de large, tablette par tablette.
    const devant = new Map<string, number>();
    for (const [x, y, z] of papier) {
      const cle = `${Math.floor((y - 0.06) / 0.3245)}|${Math.floor(x / 0.05)}`;
      devant.set(cle, Math.min(devant.get(cle) ?? 9, z));
    }
    const retraits = [...devant.values()].map((z) => z + D / 2).sort((p, q) => p - q);
    expect(retraits[0]).toBeGreaterThan(0.005);
    expect(retraits[Math.floor(retraits.length * 0.8)]).toBeLessThan(0.04);
  });

  it('étagère murale et casiers : pareil, et rien ne dépasse du meuble', () => {
    for (const [modele, W, D, H] of [['etagereBureau', 0.8, 0.25, 0.25], ['etagereFlottante', 1, 0.22, 0.25], ['casiers2', 0.77, 0.39, 0.77], ['casiers4', 1.47, 0.39, 1.47]] as const) {
      for (const g of ['a', 'b', 'c', 'd', 'e', 'f']) {
        const m = faire(modele, W, D, H, g);
        const papier = points(m, 'papier');
        if (papier.length) expect(Math.min(...papier.map((p) => p[2])) + D / 2).toBeLessThan(0.04);
        for (const { v } of m.groupes) {
          for (let k = 0; k < v.length; k += PAR_SOMMET) {
            expect(Math.abs(v[k])).toBeLessThan(W / 2 + 0.002);
            expect(v[k + 1]).toBeLessThan(H + 0.002);
            expect(Math.abs(v[k + 2])).toBeLessThan(D / 2 + 0.002);
          }
        }
      }
    }
  });
});

describe('une tablette vivante', () => {
  it('six compositions, toutes différentes, et toutes dans leur tablette', () => {
    const vues = new Set<string>();
    for (let rang = 0; rang < 12; rang++) {
      const m = garnie(rang);
      vues.add(m.groupes.map((g) => `${g.mat}${g.couleur}${g.i.length}`).join());
      for (const { v } of m.groupes) {
        for (let k = 0; k < v.length; k += PAR_SOMMET) {
          expect(v[k]).toBeGreaterThan(-0.005);
          expect(v[k]).toBeLessThan(0.765);
          expect(v[k + 1]).toBeLessThan(0.32);
        }
      }
    }
    expect(vues.size).toBeGreaterThanOrEqual(6);
  });

  it('pas de bloc rayé : jamais plus de trois dos de la même couleur à la suite', () => {
    const suites: number[] = [];
    for (let g = 0; g < 40; g++) {
      const a = new Atelier();
      livres(a, { x0: 0, x1: 0.76, y: 0, h: 0.32, zBord: -0.2, zFond: 0.2 }, graineDe(`s${g}`), 3);
      // Un dos : des sommets penchés vers la gauche ou la droite (la nappe), à hauteur de tablette.
      const dos: [number, string][] = [];
      for (const { v, mat, couleur } of a.finir().groupes) {
        if (mat !== 'papier') continue;
        for (let k = 0; k < v.length; k += PAR_SOMMET) if (v[k + 1] === 0 && v[k + 3] < -0.2 && v[k + 5] < -0.5) dos.push([v[k], couleur]);
      }
      dos.sort((p, q) => p[0] - q[0]);
      let n = 0;
      dos.forEach(([, c], k) => { n = k > 0 && dos[k - 1][1] === c ? n + 1 : 1; suites.push(n); });
    }
    expect(suites.length).toBeGreaterThan(600);
    expect(Math.max(...suites)).toBe(3);
  });

  it('une tablette minuscule ne fait rien tourner sans fin', () => {
    for (const x1 of [0.02, 0.07, 0.15, 0.3, 0.49]) for (let r = 0; r < 6; r++) expect(garnie(r, x1).triangles).toBeLessThan(400);
  });

  it('une bibliothèque large a un montant tous les mètres, au plus', () => {
    const montants = (W: number) => new Set(points(faire('biblio', W, 0.3, 2), 'bois').filter((p) => Math.abs(p[1] - 0.06) < 1e-6 && Math.abs(p[2] + 0.148) < 1e-6).map((p) => p[0].toFixed(3))).size / 2;
    expect(montants(0.8)).toBe(0);
    expect(montants(1.6)).toBe(1);
    expect(montants(2.6)).toBe(2);
  });

  it('le fond passe devant la plinthe du mur : elle ne traverse plus le bas du meuble', () => {
    const fond = Math.min(...points(faire('biblio', 0.8, 0.28, 2.02), 'bois').filter((p) => p[2] > 0.1).map((p) => p[2]));
    expect(0.14 - fond).toBeGreaterThan(PLINTHE_EP);
  });
});

it('le meuble est posé : sa plinthe au sol, au nu ou presque, et son ombre sur toute sa largeur', () => {
  const plinthe = points(faire('biblio', 1.5, 0.44, 2.02), 'bois').filter((p) => p[1] === 0 && Math.abs(p[0]) < 0.74);
  expect(plinthe.length).toBeGreaterThan(0);
  expect(Math.min(...plinthe.map((p) => p[2])) + 0.22).toBeLessThan(0.015);
  // Étirée d'un bout à l'autre, l'image d'ombre s'éteignait aux angles : le ventre du milieu faisait flotter le meuble.
  const flux = maillageDesMeubles([{ id: 'b', category: 'storage', modele: 'biblio', width: 1.5, depth: 0.44, height: 2.02, cx: 0, cz: 0, yaw: 0, yb: 0 } as never]);
  expect(flux[0]).toBe(CODE_OMBRE);
  const coeur = Array.from({ length: flux[6] }, (_, k) => flux.slice(ENTETE_GROUPE + k * PAR_SOMMET)).filter((v) => v[6] === 0.5).map((v) => Math.abs(v[0]));
  expect(Math.min(...coeur)).toBeGreaterThan(0.5);
});

it('et cela ne pèse rien de plus', () => {
  const moyenne = (modele: string, W: number, D: number, H: number) => {
    let n = 0;
    for (let k = 0; k < 20; k++) n += faire(modele, W, D, H, `g${k}`).triangles / 20;
    return n;
  };
  // 1 099, 1 370, 405 et 338 triangles avant.
  expect(moyenne('biblio', 0.8, 0.28, 2.02)).toBeLessThan(1130);
  expect(moyenne('biblio', 1.2, 0.35, 1.8)).toBeLessThan(1370);
  expect(moyenne('etagereFlottante', 1, 0.22, 0.25)).toBeLessThan(340);
  // Mesurée telle qu'elle se pose : ses équerres, et la place d'y mettre des livres.
  expect(moyenne('etagereBureau', 0.8, 0.25, 0.45)).toBeLessThan(240);
});
